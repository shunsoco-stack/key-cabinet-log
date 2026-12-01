import { MINUTE_MS } from "./dates.ts";
import type { CabinetData, Loan } from "./types.ts";

export const SOON_MINUTES = 60;
export type LoanStatus = "returned" | "overdue" | "soon" | "active";

export function loanStatus(loan: Loan, now: number): LoanStatus {
  if (loan.returnedAt !== null) return "returned";
  const timeRemaining = loan.dueAt - now;
  if (timeRemaining < 0) return "overdue";
  if (timeRemaining <= SOON_MINUTES * MINUTE_MS) return "soon";
  return "active";
}

export function summarizeCabinet(data: CabinetData, now: number) {
  const openLoans = data.loans.filter((loan) => loan.returnedAt === null);
  const loansByKey = new Map(openLoans.map((loan) => [loan.keyId, loan]));

  return {
    open: openLoans.length,
    overdue: openLoans.filter((loan) => loanStatus(loan, now) === "overdue").length,
    soon: openLoans.filter((loan) => loanStatus(loan, now) === "soon").length,
    available: data.keys.filter((key) => !loansByKey.has(key.id)).length,
    masters: data.keys
      .filter((key) => key.kind === "master")
      .map((key) => ({ key, loan: loansByKey.get(key.id) })),
  };
}
