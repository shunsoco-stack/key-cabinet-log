import { formatDate, isDateTimestamp } from "./dates.ts";
import { sameKey } from "./keys.ts";
import { loanStatus } from "./overdue.ts";
import type { LoanStatus } from "./overdue.ts";
import { MAX_BORROWER_LENGTH, MAX_PURPOSE_LENGTH } from "./types.ts";
import type { CabinetData, CabinetKey, Loan, LoanDraft, Result } from "./types.ts";

interface CreateLoanOptions {
  id: string;
  now: number;
  masterConfirmed?: boolean;
  expectedKey?: CabinetKey;
}

type LoanDetails = Pick<LoanDraft, "borrower" | "purpose" | "dueAt">;

export interface LoanFilters {
  status?: LoanStatus | "all" | "open";
  keyId?: string;
  borrower?: string;
  from?: string;
  to?: string;
}

export function activeLoanFor(data: CabinetData, keyId: string): Loan | undefined {
  return data.loans.find((loan) => loan.keyId === keyId && loan.returnedAt === null);
}

function sameLoan(first: Loan, second: Loan): boolean {
  return (
    first.id === second.id &&
    first.keyId === second.keyId &&
    first.borrower === second.borrower &&
    first.purpose === second.purpose &&
    first.borrowedAt === second.borrowedAt &&
    first.dueAt === second.dueAt &&
    first.returnedAt === second.returnedAt &&
    first.keyName === second.keyName &&
    first.keyNumber === second.keyNumber &&
    first.keyKind === second.keyKind
  );
}

function validateDetails(draft: LoanDetails, borrowedAt: number): Result<LoanDetails> {
  const borrower = draft.borrower.trim();
  const purpose = draft.purpose.trim();

  if (!borrower || borrower.length > MAX_BORROWER_LENGTH) {
    return { ok: false, message: `借りる人を1〜${MAX_BORROWER_LENGTH}文字で入力してください。` };
  }
  if (!purpose || purpose.length > MAX_PURPOSE_LENGTH) {
    return { ok: false, message: `用途を1〜${MAX_PURPOSE_LENGTH}文字で入力してください。` };
  }
  if (!isDateTimestamp(draft.dueAt)) {
    return { ok: false, message: "有効な返却予定日時を入力してください。" };
  }
  if (draft.dueAt <= borrowedAt) {
    return { ok: false, message: "返却予定日時は貸出日時より後にしてください。" };
  }

  return { ok: true, value: { borrower, purpose, dueAt: draft.dueAt } };
}

export function createLoan(
  data: CabinetData,
  draft: LoanDraft,
  { id, now, masterConfirmed, expectedKey }: CreateLoanOptions,
): Result<CabinetData> {
  const key = data.keys.find((entry) => entry.id === draft.keyId);
  if (!key)
    return { ok: false, message: "選択した鍵・カードが見つかりません。選び直してください。" };
  if (expectedKey && !sameKey(key, expectedKey)) {
    return { ok: false, message: "選択した鍵・カードの情報が変更されました。選び直してください。" };
  }

  const active = activeLoanFor(data, key.id);
  if (active) {
    return { ok: false, message: `「${key.name}」は${active.borrower}さんに貸出中です。` };
  }
  if (!isDateTimestamp(now)) {
    return { ok: false, message: "端末の現在日時を確認してください。" };
  }
  if (!id.trim() || data.loans.some((loan) => loan.id === id)) {
    return { ok: false, message: "貸出の識別子を登録できませんでした。もう一度お試しください。" };
  }

  const details = validateDetails(draft, now);
  if (!details.ok) return details;
  if (key.kind === "master" && masterConfirmed !== true) {
    return { ok: false, message: "マスターキーの貸出を確認してください。" };
  }

  const loan: Loan = {
    ...details.value,
    id,
    keyId: key.id,
    keyName: key.name,
    keyNumber: key.number,
    keyKind: key.kind,
    borrowedAt: now,
    returnedAt: null,
  };
  return { ok: true, value: { ...data, loans: [...data.loans, loan] } };
}

function getUnchangedOpenLoan(data: CabinetData, expected: Loan): Result<Loan> {
  const current = data.loans.find((loan) => loan.id === expected.id);
  if (!current || !sameLoan(current, expected)) {
    return { ok: false, message: "この貸出記録は別の画面で変更されました。開き直してください。" };
  }
  if (current.returnedAt !== null) {
    return { ok: false, message: "この鍵・カードはすでに返却されています。" };
  }
  return { ok: true, value: current };
}

export function updateLoan(
  data: CabinetData,
  expected: Loan,
  draft: LoanDetails,
): Result<CabinetData> {
  const unchanged = getUnchangedOpenLoan(data, expected);
  if (!unchanged.ok) return unchanged;

  const details = validateDetails(draft, unchanged.value.borrowedAt);
  if (!details.ok) return details;

  return {
    ok: true,
    value: {
      ...data,
      loans: data.loans.map((loan) =>
        loan.id === expected.id ? { ...loan, ...details.value } : loan,
      ),
    },
  };
}

export function returnLoan(data: CabinetData, expected: Loan, now: number): Result<CabinetData> {
  const unchanged = getUnchangedOpenLoan(data, expected);
  if (!unchanged.ok) return unchanged;

  if (!isDateTimestamp(now) || now < unchanged.value.borrowedAt) {
    return {
      ok: false,
      message: "端末の現在日時が貸出日時より前です。端末の時計を確認してください。",
    };
  }

  return {
    ok: true,
    value: {
      ...data,
      loans: data.loans.map((loan) =>
        loan.id === expected.id ? { ...loan, returnedAt: now } : loan,
      ),
    },
  };
}

export function filterLoans(data: CabinetData, filters: LoanFilters, now: number): Loan[] {
  const borrower = filters.borrower?.normalize("NFKC").trim().toLowerCase();

  function matchesDate(timestamp: number): boolean {
    const date = formatDate(timestamp);
    return (!filters.from || date >= filters.from) && (!filters.to || date <= filters.to);
  }

  return data.loans
    .filter((loan) => {
      if (filters.keyId && loan.keyId !== filters.keyId) return false;
      if (borrower && !loan.borrower.normalize("NFKC").toLowerCase().includes(borrower))
        return false;
      if (filters.status === "open" && loan.returnedAt !== null) return false;
      if (
        filters.status &&
        filters.status !== "open" &&
        filters.status !== "all" &&
        loanStatus(loan, now) !== filters.status
      ) {
        return false;
      }

      return (
        (!filters.from && !filters.to) ||
        matchesDate(loan.borrowedAt) ||
        (loan.returnedAt !== null && matchesDate(loan.returnedAt))
      );
    })
    .sort(
      (first, second) =>
        (second.returnedAt ?? second.borrowedAt) - (first.returnedAt ?? first.borrowedAt),
    );
}
