export const KEY_KINDS = ["key", "card", "master"] as const;
export type KeyKind = (typeof KEY_KINDS)[number];

export const KEY_KIND_LABELS: Record<KeyKind, string> = {
  key: "鍵",
  card: "カード",
  master: "マスター",
};

export const MAX_KEY_NUMBER_LENGTH = 32;
export const MAX_KEY_NAME_LENGTH = 80;
export const MAX_KEY_NOTES_LENGTH = 240;
export const MAX_BORROWER_LENGTH = 50;
export const MAX_PURPOSE_LENGTH = 160;

export interface KeyDraft {
  kind: KeyKind;
  number: string;
  name: string;
  notes: string;
}

export interface CabinetKey extends KeyDraft {
  id: string;
}

export interface LoanDraft {
  keyId: string;
  borrower: string;
  purpose: string;
  dueAt: number;
}

export interface Loan extends LoanDraft {
  id: string;
  borrowedAt: number;
  returnedAt: number | null;
  // 貸出時の表示を、後日マスタを変更・削除した場合にも履歴に残す。
  keyName: string;
  keyNumber: string;
  keyKind: KeyKind;
}

export interface CabinetData {
  version: 1;
  keys: CabinetKey[];
  loans: Loan[];
}

export type Result<T> = { ok: true; value: T } | { ok: false; message: string };
