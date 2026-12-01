const assert = require("node:assert/strict");
const { test } = require("node:test");
const {
  MINUTE_MS,
  formatDate,
  formatDateTime,
  formatDateTimeInput,
  formatTime,
  isDateTimestamp,
  jstDayStart,
  parseDateTimeInput,
} = require("../src/lib/dates.ts");
const { summarizeCabinet } = require("../src/lib/overdue.ts");
const { createSeed } = require("../src/lib/seed.ts");

const now = Date.parse("2026-11-30T23:48:00+09:00");

for (const value of [
  "0001-01-01T00:00",
  "1969-12-31T23:59",
  "2024-02-29T08:31",
  "2026-04-30T23:59",
  "2026-05-01T00:02",
  "2026-12-31T23:58",
  "2027-01-01T00:00",
  "9999-12-31T23:59",
]) {
  test(`JST input round-trips ${value}`, () => {
    const timestamp = parseDateTimeInput(value);
    assert.equal(timestamp, Date.parse(`${value}:00+09:00`));
    assert.equal(formatDateTimeInput(timestamp), value);
  });
}

for (const value of [
  "",
  "0000-01-01T01:00",
  "2026-02-29T08:00",
  "2024-02-30T08:00",
  "2026-04-31T08:00",
  "2026-00-01T08:00",
  "2026-13-01T08:00",
  "2026-12-00T08:00",
  "2026-12-01T24:00",
  "2026-12-01T10:60",
  "2026-12-01T8:00",
  "2026-12-01 08:00",
  "2026-12-01T08:00Z",
  "2026-12-01T08:00:00",
  " 2026-12-01T08:00",
]) {
  test(`Rejects invalid or ambiguous JST input ${JSON.stringify(value)}`, () => {
    assert.equal(parseDateTimeInput(value), null);
  });
}

for (const value of [undefined, null, "0", NaN, Infinity, 0.1, Number.MAX_SAFE_INTEGER]) {
  test(`Rejects unsupported timestamp ${String(value)}`, () => {
    assert.equal(isDateTimestamp(value), false);
  });
}

test("JST display uses the next day once UTC crosses 15:00", () => {
  const timestamp = Date.parse("2026-11-30T15:01:00Z");
  assert.equal(formatDate(timestamp), "2026-12-01");
  assert.equal(formatTime(timestamp), "00:01");
  assert.equal(formatDateTime(timestamp), "2026-12-01 00:01");
  assert.equal(jstDayStart(timestamp), Date.parse("2026-11-30T15:00:00Z"));
});

test("JST day start works before the Unix epoch", () => {
  assert.equal(jstDayStart(-1), Date.parse("1970-01-01T00:00:00+09:00"));
});

for (const value of [
  "2026-12-01T00:00",
  "2026-12-01T00:08",
  "2026-02-28T23:58",
  "2024-02-29T00:36",
  "2026-12-31T23:59",
  "2027-01-01T13:58",
]) {
  test(`Seed has realistic mixed activity when opened at ${value} JST`, () => {
    const timestamp = parseDateTimeInput(value);
    const data = createSeed(timestamp);
    const summary = summarizeCabinet(data, timestamp);
    assert.equal(data.keys.length >= 6 && data.keys.length <= 10, true);
    assert.equal(summary.masters.length, 1);
    assert.equal(summary.masters[0].loan, undefined);
    assert.ok(summary.open >= 3);
    assert.ok(summary.overdue >= 1);
    assert.ok(summary.soon >= 1);
    assert.ok(
      data.loans.some(
        (loan) => loan.returnedAt === null && formatDate(loan.borrowedAt) === formatDate(timestamp),
      ),
    );
    assert.ok(
      data.loans.some(
        (loan) =>
          loan.returnedAt !== null &&
          loan.returnedAt < jstDayStart(timestamp) - 2 * 24 * 60 * MINUTE_MS,
      ),
    );
    assert.ok(
      data.loans.every((loan) => loan.borrowedAt <= timestamp && loan.dueAt > loan.borrowedAt),
    );
    assert.ok(
      data.loans.every(
        (loan) =>
          loan.returnedAt === null ||
          (loan.returnedAt >= loan.borrowedAt && loan.returnedAt <= timestamp),
      ),
    );
  });
}

test("Seed durations, purposes and responsible people vary naturally", () => {
  const data = createSeed(now);
  assert.ok(new Set(data.loans.map((loan) => loan.dueAt - loan.borrowedAt)).size >= 7);
  assert.ok(new Set(data.loans.map((loan) => loan.purpose)).size >= 7);
  assert.ok(new Set(data.loans.map((loan) => loan.borrower)).size >= 5);
  assert.ok(data.loans.some((loan) => loan.returnedAt > loan.dueAt));
  assert.ok(data.loans.some((loan) => loan.returnedAt !== null && loan.returnedAt < loan.dueAt));
});
