const assert = require("node:assert/strict");
const { test } = require("node:test");
const { backupFilename, parseBackup, serializeBackup } = require("../src/lib/backup.ts");
const { csvFilename, loansCsv } = require("../src/lib/csv.ts");
const { initializeStorage, readStorage, STORAGE_KEY, transact } = require("../src/lib/storage.ts");

const hour = 60 * 60 * 1000;
const now = Date.UTC(2026, 0, 31, 15);

function sample() {
  return {
    version: 1,
    keys: [{ id: "key-1", kind: "key", number: "A-1", name: "通用口", notes: "" }],
    loans: [
      {
        id: "loan-1",
        keyId: "key-1",
        keyName: "通用口",
        keyNumber: "A-1",
        keyKind: "key",
        borrower: "巡回担当",
        purpose: "設備点検",
        borrowedAt: now - hour,
        dueAt: now + hour,
        returnedAt: null,
      },
    ],
  };
}

function memoryStorage(initial = null) {
  let raw = initial;
  let writes = 0;
  return {
    get raw() {
      return raw;
    },
    get writes() {
      return writes;
    },
    getItem(key) {
      assert.equal(key, STORAGE_KEY);
      return raw;
    },
    setItem(key, value) {
      assert.equal(key, STORAGE_KEY);
      raw = value;
      writes += 1;
    },
  };
}

function success(value) {
  return { ok: true, value };
}

test("バックアップはJSONで往復できる", () => {
  const data = sample();
  assert.deepEqual(parseBackup(serializeBackup(data), now), success(data));
});

test("BOM付きのJSONバックアップを読める", () => {
  const data = sample();
  assert.deepEqual(parseBackup(`\uFEFF${serializeBackup(data)}`, now), success(data));
});

test("空の鍵マスタと履歴を含むバックアップを読める", () => {
  const data = { version: 1, keys: [], loans: [] };
  assert.deepEqual(parseBackup(serializeBackup(data), now), success(data));
});

test("期限が未来でもバックアップを読める", () => {
  const data = sample();
  data.loans[0].dueAt = now + 24 * hour;
  assert.deepEqual(parseBackup(serializeBackup(data), now), success(data));
});

test("期限を超過してもバックアップを読める", () => {
  const data = sample();
  data.loans[0].dueAt = now - hour / 2;
  assert.deepEqual(parseBackup(serializeBackup(data), now), success(data));
});

test("削除された鍵の返却済み記録を復元できる", () => {
  const data = sample();
  data.keys = [];
  data.loans[0].returnedAt = now;
  assert.deepEqual(parseBackup(serializeBackup(data), now), success(data));
});

test("鍵マスタ変更前の対象と種別を履歴に残せる", () => {
  const data = sample();
  Object.assign(data.keys[0], { name: "倉庫", kind: "master" });
  assert.deepEqual(parseBackup(serializeBackup(data), now), success(data));
});

test("貸出時刻と同じ時刻の返却を復元できる", () => {
  const data = sample();
  data.loans[0].returnedAt = data.loans[0].borrowedAt;
  assert.deepEqual(parseBackup(serializeBackup(data), now), success(data));
});

const invalidBackups = [
  ["バージョン違い", (data) => (data.version = 2)],
  ["バージョンが文字列", (data) => (data.version = "1")],
  ["鍵マスタ配列が欠落", (data) => delete data.keys],
  ["貸出配列が欠落", (data) => delete data.loans],
  ["鍵マスタに無効な中身", (data) => data.keys.push(null)],
  ["貸出に無効な中身", (data) => data.loans.push([])],
  ["鍵マスタのIDが空", (data) => (data.keys[0].id = "  ")],
  ["鍵マスタの種別が範囲外", (data) => (data.keys[0].kind = "room")],
  ["鍵マスタの番号が空", (data) => (data.keys[0].number = "　")],
  ["鍵マスタの対象が空", (data) => (data.keys[0].name = "")],
  ["鍵マスタの備考が文字列以外", (data) => (data.keys[0].notes = 123)],
  ["貸出の鍵IDが空", (data) => (data.loans[0].keyId = "")],
  ["貸出の鍵スナップショットが欠落", (data) => delete data.loans[0].keyName],
  ["貸出の借りる人が空", (data) => (data.loans[0].borrower = "")],
  ["貸出の用途が長すぎる", (data) => (data.loans[0].purpose = "点".repeat(161))],
  ["貸出日時が文字列", (data) => (data.loans[0].borrowedAt = `${now}`)],
  ["貸出日時が小数", (data) => (data.loans[0].borrowedAt = now - 0.5)],
  ["貸出日時が未来", (data) => (data.loans[0].borrowedAt = now + 1)],
  ["返却日時が未来", (data) => (data.loans[0].returnedAt = now + 1)],
  ["返却日時が貸出より前", (data) => (data.loans[0].returnedAt = now - 2 * hour)],
  ["期限が貸出日時と同じ", (data) => (data.loans[0].dueAt = now - hour)],
  ["期限が貸出日時より前", (data) => (data.loans[0].dueAt = now - 2 * hour)],
  ["期限が範囲外の日時", (data) => (data.loans[0].dueAt = Number.MAX_SAFE_INTEGER)],
  ["返却日時が欠落", (data) => delete data.loans[0].returnedAt],
  ["鍵IDが重複", (data) => data.keys.push({ ...data.keys[0], number: "A-2" })],
  [
    "全角・大文字小文字を含む鍵番号が重複",
    (data) => data.keys.push({ ...data.keys[0], id: "key-2", number: "ａ－１" }),
  ],
  ["貸出IDが重複", (data) => data.loans.push({ ...data.loans[0], returnedAt: now })],
  ["存在しない鍵が未返却", (data) => (data.keys = [])],
  ["同じ鍵が二重に貸出中", (data) => data.loans.push({ ...data.loans[0], id: "loan-2" })],
];

for (const [description, mutate] of invalidBackups) {
  test(`不正バックアップを拒否 ${description}`, () => {
    const data = sample();
    mutate(data);
    const result = parseBackup(serializeBackup(data), now);
    assert.equal(result.ok, false);
    assert.ok(result.message);
  });
}

test("壊れたJSONの拒否メッセージにファイルの形式が出る", () => {
  assert.match(parseBackup("{", now).message, /JSON/);
});

test("初回表示時に既定データを一度だけ保存する", () => {
  const store = memoryStorage();
  const first = initializeStorage(store, now);
  const later = initializeStorage(store, now + hour);
  assert.equal(first.status, "ready");
  assert.equal(first.raw, store.raw);
  assert.equal(store.writes, 1);
  assert.deepEqual(later, first);
});

test("保存領域の読み取り成功だけでは既定データを書き込まない", () => {
  const store = memoryStorage();
  assert.equal(readStorage(store, now).status, "ready");
  assert.equal(store.raw, null);
});

for (const raw of ["", " ", "{", "null", "{}", '{"version":1,"keys":[],"loans":[null]}']) {
  test(`壊れた保存コピーを保護する ${JSON.stringify(raw)}`, () => {
    const store = memoryStorage(raw);
    let updateCalled = false;
    assert.equal(initializeStorage(store, now).status, "error");
    assert.equal(
      transact(store, now, () => {
        updateCalled = true;
        return success(sample());
      }).ok,
      false,
    );
    assert.equal(updateCalled, false);
    assert.equal(store.raw, raw);
    assert.equal(store.writes, 0);
  });
}

test("時計を巻き戻しても保存済みの貸出日時・返却日時が読める", () => {
  const data = sample();
  data.loans[0].returnedAt = now;
  const raw = JSON.stringify(data);
  const store = memoryStorage(raw);
  const rewind = now - 24 * hour;
  assert.deepEqual(initializeStorage(store, rewind), { status: "ready", data, raw });
  assert.equal(store.writes, 0);
  assert.equal(transact(store, rewind, success).ok, true);
  assert.equal(store.raw, raw);
});

test("トランザクションは保存直前の内容で別タブの変更を引き継ぐ", () => {
  const store = memoryStorage(JSON.stringify(sample()));
  assert.equal(
    transact(store, now, (latest) => {
      latest.keys[0].notes = "別タブの変更";
      return success(latest);
    }).ok,
    true,
  );
  assert.equal(
    transact(store, now, (latest) => {
      latest.loans[0].purpose = "施錠確認";
      return success(latest);
    }).ok,
    true,
  );
  assert.equal(readStorage(store, now).data.keys[0].notes, "別タブの変更");
  assert.equal(readStorage(store, now).data.loans[0].purpose, "施錠確認");
});

test("バックアップ復元の確認後に別タブが保存したら上書きを拒否する", () => {
  const store = memoryStorage(JSON.stringify(sample()));
  const before = readStorage(store, now).raw;
  const newer = sample();
  newer.keys[0].name = "新しい対象";
  assert.equal(transact(store, now, () => success(newer)).ok, true);
  const result = transact(store, now, () => success(sample()), before);
  assert.equal(result.ok, false);
  assert.match(result.message, /別のタブ/);
  assert.equal(store.writes, 1);
  assert.equal(JSON.parse(store.raw).keys[0].name, "新しい対象");
});

test("別タブでデータが除去されたら古い状態での置き換えを拒否する", () => {
  const store = memoryStorage();
  assert.equal(transact(store, now, () => success(sample()), JSON.stringify(sample())).ok, false);
  assert.equal(store.writes, 0);
});

test("業務ルールで失敗した更新は保存されない", () => {
  const original = JSON.stringify(sample());
  const store = memoryStorage(original);
  const refused = { ok: false, message: "別のタブでこの鍵が更新されました。" };
  assert.deepEqual(
    transact(store, now, () => refused),
    refused,
  );
  assert.equal(store.raw, original);
  assert.equal(store.writes, 0);
});

test("不正バックアップと不正な更新結果は有効な保存コピーを上書きしない", () => {
  const original = JSON.stringify(sample());
  const store = memoryStorage(original);
  assert.equal(transact(store, now, () => parseBackup("{", now)).ok, false);
  assert.equal(transact(store, now, () => success({ version: 1, keys: [] })).ok, false);
  assert.equal(store.raw, original);
  assert.equal(store.writes, 0);
});

test("読み取り時のブラウザーエラーを通知する", () => {
  const store = memoryStorage();
  store.getItem = () => {
    throw new Error("SecurityError");
  };
  assert.match(readStorage(store, now).message, /読み取れません/);
  assert.equal(store.writes, 0);
});

test("初回保存時の容量エラーを通知する", () => {
  const store = memoryStorage();
  store.setItem = () => {
    throw new Error("QuotaExceededError");
  };
  assert.match(initializeStorage(store, now).message, /保存できません/);
  assert.equal(store.raw, null);
});

test("更新保存時の容量エラーで以前のコピーが残る", () => {
  const raw = JSON.stringify(sample());
  const store = memoryStorage(raw);
  store.setItem = () => {
    throw new Error("QuotaExceededError");
  };
  assert.match(transact(store, now, success).message, /保存できません/);
  assert.equal(store.raw, raw);
});

test("CSVの先頭がUTF-8 BOMで行末がCRLFになる", () => {
  const output = loansCsv(sample());
  assert.equal(output.codePointAt(0), 0xfeff);
  assert.equal(output.split("\r\n").length, 3);
});

test("CSVには年月日と時分を日本時間で出力する", () => {
  assert.match(loansCsv(sample()), /"2026-01-31 23:00","2026-02-01 01:00",""/);
});

test("CSVの返却記録に日時・状態と貸出時の対象を出力する", () => {
  const data = sample();
  data.loans[0].returnedAt = now;
  data.keys[0].name = "変更後";
  const output = loansCsv(data);
  assert.match(output, /"返却済み","鍵","A-1","通用口"/);
  assert.match(output, /"2026-02-01 00:00"/);
  assert.doesNotMatch(output, /変更後/);
});

test("CSVは指定した貸出だけ出力する", () => {
  const data = sample();
  assert.doesNotMatch(loansCsv(data, []), /巡回担当/);
  assert.match(loansCsv(data, []), /借りる人/);
});

test("CSVのカンマ、引用符、改行をセルの中で保持する", () => {
  const data = sample();
  data.loans[0].purpose = '巡回,"夜間"\n施錠確認';
  assert.ok(loansCsv(data).includes('"巡回,""夜間""\n施錠確認"'));
});

for (const prefix of [
  "=",
  "+",
  "-",
  "@",
  "＝",
  "＋",
  "－",
  "＠",
  "  =",
  "\t",
  "\r",
  "\n",
  "\uFEFF=",
]) {
  test(`CSVの数式を無効化する ${JSON.stringify(prefix)}`, () => {
    const data = sample();
    data.loans[0].borrower = `${prefix}偽の数式`;
    assert.ok(loansCsv(data).includes(`"'${prefix}偽の数式"`));
  });
}

test("CSVは番号・対象・用途も数式として実行されない形にする", () => {
  const data = sample();
  Object.assign(data.loans[0], { keyNumber: "+10", keyName: "=仮の式", purpose: "@仮の式" });
  const output = loansCsv(data);
  for (const value of ["+10", "=仮の式", "@仮の式"]) {
    assert.ok(output.includes(`"'${value}"`));
  }
});

test("CSVとJSONのファイル名に日本時間での日付を含める", () => {
  assert.match(csvFilename(now), /2026-02-01\.csv$/);
  assert.match(backupFilename(now), /2026-02-01\.json$/);
});
