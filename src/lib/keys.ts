import {
  KEY_KINDS,
  MAX_KEY_NAME_LENGTH,
  MAX_KEY_NOTES_LENGTH,
  MAX_KEY_NUMBER_LENGTH,
} from "./types.ts";
import type { CabinetData, CabinetKey, KeyDraft, Result } from "./types.ts";

export function normalizeKeyNumber(value: string): string {
  return value.normalize("NFKC").trim().toUpperCase();
}

export function sameKey(first: CabinetKey, second: CabinetKey): boolean {
  return (
    first.id === second.id &&
    first.kind === second.kind &&
    first.number === second.number &&
    first.name === second.name &&
    first.notes === second.notes
  );
}

export function saveKey(
  data: CabinetData,
  draft: KeyDraft,
  id: string,
  expected?: CabinetKey,
): Result<CabinetData> {
  const current = data.keys.find((key) => key.id === id);
  if (expected && (!current || !sameKey(current, expected))) {
    return { ok: false, message: "この鍵・カードは別の画面で変更されました。開き直してください。" };
  }

  if (!expected && (current || data.loans.some((loan) => loan.keyId === id))) {
    return { ok: false, message: "登録に使う識別子が重複しました。もう一度登録してください。" };
  }

  if (!id.trim()) return { ok: false, message: "鍵・カードの識別子が無効です。" };
  if (!KEY_KINDS.includes(draft.kind)) return { ok: false, message: "種別を選んでください。" };

  const number = draft.number.normalize("NFKC").trim();
  const name = draft.name.trim();
  const notes = draft.notes.trim();

  if (!number || number.length > MAX_KEY_NUMBER_LENGTH) {
    return { ok: false, message: `番号を1〜${MAX_KEY_NUMBER_LENGTH}文字で入力してください。` };
  }
  if (!name || name.length > MAX_KEY_NAME_LENGTH) {
    return { ok: false, message: `対象を1〜${MAX_KEY_NAME_LENGTH}文字で入力してください。` };
  }
  if (notes.length > MAX_KEY_NOTES_LENGTH) {
    return { ok: false, message: `備考は${MAX_KEY_NOTES_LENGTH}文字以内で入力してください。` };
  }

  const normalizedNumber = normalizeKeyNumber(number);
  const duplicate = data.keys.find(
    (key) => key.id !== id && normalizeKeyNumber(key.number) === normalizedNumber,
  );
  if (duplicate) {
    return {
      ok: false,
      message: `番号「${duplicate.number}」は「${duplicate.name}」で使用中です。`,
    };
  }

  const key = { id, kind: draft.kind, number, name, notes };
  const keys = expected
    ? data.keys.map((entry) => (entry.id === id ? key : entry))
    : [...data.keys, key];

  return { ok: true, value: { ...data, keys } };
}

export function deleteKey(data: CabinetData, expected: CabinetKey): Result<CabinetData> {
  const current = data.keys.find((key) => key.id === expected.id);
  if (!current || !sameKey(current, expected)) {
    return { ok: false, message: "この鍵・カードは別の画面で変更されました。開き直してください。" };
  }

  if (data.loans.some((loan) => loan.keyId === expected.id && loan.returnedAt === null)) {
    return {
      ok: false,
      message: "貸出中のため削除できません。返却を記録してから削除してください。",
    };
  }

  return {
    ok: true,
    value: { ...data, keys: data.keys.filter((key) => key.id !== expected.id) },
  };
}
