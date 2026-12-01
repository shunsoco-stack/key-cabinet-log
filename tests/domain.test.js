const assert = require("node:assert/strict");
const { test } = require("node:test");
const { MINUTE_MS } = require("../src/lib/dates.ts");
const { deleteKey, normalizeKeyNumber, saveKey, sameKey } = require("../src/lib/keys.ts");
const {
  activeLoanFor,
  createLoan,
  filterLoans,
  returnLoan,
  updateLoan,
} = require("../src/lib/loans.ts");
const { SOON_MINUTES, loanStatus, summarizeCabinet } = require("../src/lib/overdue.ts");

const now = Date.parse("2026-11-30T23:48:00+09:00");
const dueAt = now + 80 * MINUTE_MS;
const key = { id: "door", kind: "key", number: "01", name: "通用口", notes: "" };
const card = { id: "card", kind: "card", number: "C-02", name: "入館カード", notes: "青" };
const master = { id: "master", kind: "master", number: "M-01", name: "西棟マスター", notes: "" };
const draft = { keyId: key.id, borrower: "Ａ担当", purpose: "搬入の案内", dueAt };

function emptyCabinet() {
  return { version: 1, keys: [key, card, master], loans: [] };
}

function loaned() {
  const result = createLoan(emptyCabinet(), draft, { id: "event-1", now });
  assert.equal(result.ok, true);
  return result.value;
}

test("Adding a key trims text and preserves the original data", () => {
  const data = emptyCabinet();
  const result = saveKey(
    data,
    { ...key, number: " Ｋｰ０７ ", name: "  書庫  ", notes: " 北側 " },
    "new",
  );
  assert.equal(result.ok, true);
  assert.deepEqual(result.value.keys.at(-1), {
    ...key,
    id: "new",
    number: "Kー07",
    name: "書庫",
    notes: "北側",
  });
  assert.equal(data.keys.length, 3);
});

test("Number matching ignores Japanese character width, letter case and padding", () => {
  assert.equal(normalizeKeyNumber("　ｃ－０２　"), "C-02");
  const result = saveKey(emptyCabinet(), { ...key, number: "ｃ－０２" }, "duplicate");
  assert.equal(result.ok, false);
  assert.match(result.message, /C-02.*入館カード/);
});

for (const [field, value, expected] of [
  ["number", "  ", /番号/],
  ["number", "X".repeat(33), /番号/],
  ["name", "", /対象/],
  ["name", "書".repeat(81), /対象/],
  ["notes", "北".repeat(241), /備考/],
  ["kind", "badge", /種別/],
]) {
  test(`Refuses invalid master field ${field} with a specific message`, () => {
    const result = saveKey(emptyCabinet(), { ...key, [field]: value }, "new");
    assert.equal(result.ok, false);
    assert.match(result.message, expected);
  });
}

test("Key editing may keep its number and only replaces the edited entry", () => {
  const result = saveKey(emptyCabinet(), { ...key, name: "東側通用口" }, key.id, { ...key });
  assert.equal(result.ok, true);
  assert.equal(result.value.keys[0].name, "東側通用口");
  assert.equal(result.value.keys[1], card);
  assert.equal(sameKey(result.value.keys[0], key), false);
});

test("A second tab cannot save a master record it opened before someone edited it", () => {
  const first = saveKey(emptyCabinet(), { ...key, notes: "扉調整済" }, key.id, key);
  const second = saveKey(first.value, { ...key, name: "別の名称" }, key.id, key);
  assert.equal(second.ok, false);
  assert.match(second.message, /別の画面で変更/);
  assert.equal(first.value.keys[0].notes, "扉調整済");
});

test("A stale master form cannot recreate a deleted key", () => {
  const deleted = deleteKey(emptyCabinet(), key);
  assert.equal(deleted.ok, true);
  assert.equal(saveKey(deleted.value, key, key.id, key).ok, false);
});

test("A stale delete is refused after master editing", () => {
  const edited = saveKey(emptyCabinet(), { ...key, number: "11" }, key.id, key);
  assert.equal(deleteKey(edited.value, key).ok, false);
});

test("A key with an active loan cannot be deleted", () => {
  const result = deleteKey(loaned(), key);
  assert.equal(result.ok, false);
  assert.match(result.message, /返却を記録/);
});

test("Deleting a returned key preserves loan history and the lending-time snapshot", () => {
  const data = loaned();
  const returned = returnLoan(data, data.loans[0], now + MINUTE_MS);
  const deleted = deleteKey(returned.value, key);
  assert.equal(deleted.ok, true);
  assert.equal(
    deleted.value.keys.some((entry) => entry.id === key.id),
    false,
  );
  assert.equal(deleted.value.loans[0].keyName, key.name);
  assert.equal(deleted.value.loans[0].keyNumber, key.number);
  assert.equal(deleted.value.loans[0].keyKind, key.kind);
});

test("A retired key identifier cannot be recycled while history references it", () => {
  const data = loaned();
  const retired = { ...data, keys: [card, master], loans: [{ ...data.loans[0], returnedAt: now }] };
  assert.equal(saveKey(retired, key, key.id).ok, false);
});

test("Loan creation records the current key name and normalized form fields", () => {
  const result = createLoan(
    emptyCabinet(),
    { ...draft, borrower: "　受付担当　", purpose: "  搬入  " },
    { id: "new", now },
  );
  assert.equal(result.ok, true);
  assert.deepEqual(result.value.loans[0], {
    ...draft,
    borrower: "受付担当",
    purpose: "搬入",
    id: "new",
    borrowedAt: now,
    returnedAt: null,
    keyName: key.name,
    keyKind: key.kind,
    keyNumber: key.number,
  });
});

test("Second lending of the same key reports who holds it", () => {
  const result = createLoan(loaned(), { ...draft, borrower: "Ｂ担当" }, { id: "two", now });
  assert.equal(result.ok, false);
  assert.match(result.message, /Ａ担当.*貸出中/);
});

test("One person can borrow two different keys in sequence", () => {
  const data = loaned();
  const result = createLoan(data, { ...draft, keyId: card.id }, { id: "two", now });
  assert.equal(result.ok, true);
  assert.equal(result.value.loans.length, 2);
  assert.deepEqual(
    result.value.loans.map((loan) => loan.borrower),
    ["Ａ担当", "Ａ担当"],
  );
});

test("A loan can be created again after the first one is returned", () => {
  const data = loaned();
  const returned = returnLoan(data, data.loans[0], now + MINUTE_MS);
  assert.equal(returned.ok, true);
  assert.equal(activeLoanFor(returned.value, key.id), undefined);
  const borrowedAgain = createLoan(returned.value, draft, { id: "two", now: now + MINUTE_MS });
  assert.equal(borrowedAgain.ok, true);
  assert.equal(activeLoanFor(borrowedAgain.value, key.id).id, "two");
  assert.equal(borrowedAgain.value.loans[0].returnedAt, now + MINUTE_MS);
});

for (const masterConfirmed of [undefined, false, "true", true]) {
  test(`Master checkout requires explicit true, given ${JSON.stringify(masterConfirmed)}`, () => {
    const result = createLoan(
      emptyCabinet(),
      { ...draft, keyId: master.id },
      { id: "master-event", now, masterConfirmed },
    );
    assert.equal(result.ok, masterConfirmed === true);
    if (masterConfirmed === true) assert.equal(result.value.loans[0].keyKind, "master");
    else assert.match(result.message, /マスターキーの貸出を確認/);
  });
}

test("Checkout rejects a master changed while confirmation was open", () => {
  const edited = saveKey(emptyCabinet(), { ...master, notes: "責任者承認済" }, master.id, master);
  const result = createLoan(
    edited.value,
    { ...draft, keyId: master.id },
    { id: "new", now, masterConfirmed: true, expectedKey: master },
  );
  assert.equal(result.ok, false);
  assert.match(result.message, /情報が変更/);
});

for (const [field, value, expected] of [
  ["keyId", "missing", /見つかりません/],
  ["borrower", " ", /借りる人/],
  ["borrower", "Ａ".repeat(51), /借りる人/],
  ["purpose", "", /用途/],
  ["purpose", "棚".repeat(161), /用途/],
  ["dueAt", now, /貸出日時より後/],
  ["dueAt", now - 1, /貸出日時より後/],
  ["dueAt", NaN, /有効な返却予定日時/],
]) {
  test(`Checkout rejects invalid field ${field} with a specific message`, () => {
    const result = createLoan(emptyCabinet(), { ...draft, [field]: value }, { id: "new", now });
    assert.equal(result.ok, false);
    assert.match(result.message, expected);
  });
}

test("Checkout does not overwrite an existing loan identifier", () => {
  const result = createLoan(loaned(), { ...draft, keyId: card.id }, { id: "event-1", now });
  assert.equal(result.ok, false);
  assert.match(result.message, /識別子/);
});

test("Borrower, purpose and due date update without rewriting a loan snapshot", () => {
  const data = loaned();
  const original = data.loans[0];
  const edited = updateLoan(data, original, {
    borrower: "別の担当",
    purpose: "施錠点検",
    dueAt: dueAt + 1,
  });
  assert.equal(edited.ok, true);
  assert.deepEqual(edited.value.loans[0], {
    ...original,
    borrower: "別の担当",
    purpose: "施錠点検",
    dueAt: dueAt + 1,
  });
  assert.equal(data.loans[0], original);
});

test("Loan editing rejects a deadline before the original checkout", () => {
  const data = loaned();
  assert.equal(updateLoan(data, data.loans[0], { ...draft, dueAt: now - 1 }).ok, false);
});

test("Parallel loan edits preserve the first writer's change", () => {
  const data = loaned();
  const original = data.loans[0];
  const edited = updateLoan(data, original, { ...draft, borrower: "Ｂ担当" });
  const second = updateLoan(edited.value, original, { ...draft, purpose: "予備" });
  assert.equal(second.ok, false);
  assert.match(second.message, /別の画面で変更/);
  assert.equal(edited.value.loans[0].borrower, "Ｂ担当");
});

test("A stale edit cannot undo a return recorded in another tab", () => {
  const data = loaned();
  const original = data.loans[0];
  const returned = returnLoan(data, original, now + 20 * MINUTE_MS);
  const stale = updateLoan(returned.value, original, { ...draft, purpose: "古い入力" });
  assert.equal(stale.ok, false);
  assert.equal(returned.value.loans[0].returnedAt, now + 20 * MINUTE_MS);
});

test("Return refuses a rewound clock without creating an invalid record", () => {
  const data = loaned();
  const result = returnLoan(data, data.loans[0], now - 1);
  assert.equal(result.ok, false);
  assert.match(result.message, /端末の時計/);
  assert.equal(data.loans[0].returnedAt, null);
});

test("Returning an already returned record is refused", () => {
  const data = loaned();
  const returned = returnLoan(data, data.loans[0], now);
  assert.equal(returned.ok, true);
  assert.equal(returnLoan(returned.value, returned.value.loans[0], now + MINUTE_MS).ok, false);
});

for (const [delta, status] of [
  [-1, "overdue"],
  [0, "soon"],
  [1, "soon"],
  [SOON_MINUTES * MINUTE_MS, "soon"],
  [SOON_MINUTES * MINUTE_MS + 1, "active"],
]) {
  test(`Open loan due in ${delta} ms has state ${status}`, () => {
    const loan = { ...loaned().loans[0], dueAt: now + delta };
    assert.equal(loanStatus(loan, now), status);
  });
}

test("Returned loan stays returned after its due time", () => {
  const loan = { ...loaned().loans[0], returnedAt: now };
  assert.equal(loanStatus(loan, dueAt + 1), "returned");
});

test("Cabinet summary reports master availability and holder separately", () => {
  const initial = summarizeCabinet(loaned(), now);
  assert.deepEqual(initial, {
    open: 1,
    overdue: 0,
    soon: 0,
    available: 2,
    masters: [{ key: master, loan: undefined }],
  });
  const result = createLoan(
    loaned(),
    { ...draft, keyId: master.id, dueAt: now + MINUTE_MS },
    { id: "master-event", now, masterConfirmed: true },
  );
  const summary = summarizeCabinet(result.value, now);
  assert.equal(summary.available, 1);
  assert.equal(summary.soon, 1);
  assert.equal(summary.masters[0].loan.borrower, draft.borrower);
});

test("History matches a return on the next JST date", () => {
  const data = loaned();
  const returned = returnLoan(data, data.loans[0], now + 30 * MINUTE_MS).value;
  const findDay = (date) => filterLoans(returned, { from: date, to: date }, now);
  assert.equal(findDay("2026-12-01").length, 1);
  assert.equal(findDay("2026-11-30").length, 1);
  assert.equal(findDay("2026-11-29").length, 0);
});

test("History combines borrower, key and status filters", () => {
  const data = loaned();
  assert.equal(
    filterLoans(data, { borrower: " a ", keyId: key.id, status: "open" }, now).length,
    1,
  );
  assert.equal(
    filterLoans(data, { borrower: " a ", keyId: card.id, status: "open" }, now).length,
    0,
  );
  assert.equal(
    filterLoans(data, { borrower: " a ", keyId: key.id, status: "returned" }, now).length,
    0,
  );
  assert.equal(filterLoans(data, { borrower: "b" }, now).length, 0);
});

test("History sorting uses most recent activity and leaves the stored data in place", () => {
  const data = loaned();
  const first = data.loans[0];
  data.loans.push({ ...first, id: "newer", borrowedAt: now + 1 });
  assert.equal(filterLoans(data, {}, now)[0].id, "newer");
  assert.equal(data.loans[0].id, first.id);
});
