import { formatDate, isDateTimestamp } from "./dates.ts";
import { normalizeKeyNumber } from "./keys.ts";
import {
  KEY_KINDS,
  MAX_BORROWER_LENGTH,
  MAX_KEY_NAME_LENGTH,
  MAX_KEY_NOTES_LENGTH,
  MAX_KEY_NUMBER_LENGTH,
  MAX_PURPOSE_LENGTH,
  type CabinetData,
  type CabinetKey,
  type KeyKind,
  type Loan,
  type Result,
} from "./types.ts";

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isText(value: unknown, limit = Infinity): value is string {
  return typeof value === "string" && value.trim().length > 0 && value.length <= limit;
}

function isKeyKind(value: unknown): value is KeyKind {
  return KEY_KINDS.some((kind) => kind === value);
}

function isKey(value: unknown): value is CabinetKey {
  return (
    isRecord(value) &&
    isText(value.id) &&
    isKeyKind(value.kind) &&
    isText(value.number, MAX_KEY_NUMBER_LENGTH) &&
    isText(value.name, MAX_KEY_NAME_LENGTH) &&
    typeof value.notes === "string" &&
    value.notes.length <= MAX_KEY_NOTES_LENGTH
  );
}

function isLoan(value: unknown): value is Loan {
  return (
    isRecord(value) &&
    isText(value.id) &&
    isText(value.keyId) &&
    isText(value.keyName, MAX_KEY_NAME_LENGTH) &&
    isText(value.keyNumber, MAX_KEY_NUMBER_LENGTH) &&
    isKeyKind(value.keyKind) &&
    isText(value.borrower, MAX_BORROWER_LENGTH) &&
    isText(value.purpose, MAX_PURPOSE_LENGTH) &&
    isDateTimestamp(value.borrowedAt) &&
    isDateTimestamp(value.dueAt) &&
    value.dueAt > value.borrowedAt &&
    (value.returnedAt === null ||
      (isDateTimestamp(value.returnedAt) && value.returnedAt >= value.borrowedAt))
  );
}

export function validateCabinetData(value: unknown): Result<CabinetData> {
  if (!isRecord(value) || value.version !== 1) {
    return { ok: false, message: "データ形式を認識できません。バージョン1の形式が必要です。" };
  }

  const { keys, loans } = value;
  if (!Array.isArray(keys) || !keys.every(isKey)) {
    return { ok: false, message: "鍵マスタの種別・番号・対象・備考を確認してください。" };
  }
  if (!Array.isArray(loans) || !loans.every(isLoan)) {
    return { ok: false, message: "貸出記録の必須項目と貸出・返却日時の順序を確認してください。" };
  }

  const keyIds = new Set(keys.map((key) => key.id));
  const keyNumbers = new Set(keys.map((key) => normalizeKeyNumber(key.number)));
  if (keyIds.size !== keys.length || keyNumbers.size !== keys.length) {
    return { ok: false, message: "鍵マスタに重複したIDまたは番号があります。" };
  }

  if (new Set(loans.map((loan) => loan.id)).size !== loans.length) {
    return { ok: false, message: "貸出記録に重複したIDがあります。" };
  }

  const activeKeyIds = new Set<string>();
  for (const loan of loans) {
    if (loan.returnedAt !== null) continue;
    if (!keyIds.has(loan.keyId)) {
      return { ok: false, message: "鍵マスタに存在しない鍵に未返却の貸出があります。" };
    }
    if (activeKeyIds.has(loan.keyId)) {
      return { ok: false, message: "同じ鍵に未返却の貸出が複数あります。" };
    }
    activeKeyIds.add(loan.keyId);
  }

  return { ok: true, value: { version: 1, keys, loans } };
}

export function parseBackup(text: string, now: number): Result<CabinetData> {
  let value: unknown;
  try {
    value = JSON.parse(text.replace(/^\uFEFF/, ""));
  } catch {
    return {
      ok: false,
      message: "JSONを読み取れません。書き出したバックアップを選択してください。",
    };
  }

  const validated = validateCabinetData(value);
  if (!validated.ok) return validated;

  const hasFutureEvent = validated.value.loans.some(
    (loan) => loan.borrowedAt > now || (loan.returnedAt !== null && loan.returnedAt > now),
  );
  if (hasFutureEvent) {
    return { ok: false, message: "現在時刻より後の貸出日時または返却日時が含まれています。" };
  }

  return validated;
}

export function serializeBackup(data: CabinetData): string {
  return `${JSON.stringify(data, null, 2)}\n`;
}

export function backupFilename(now: number): string {
  return `鍵・入館カードバックアップ_${formatDate(now)}.json`;
}
