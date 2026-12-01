import { formatDate, formatDateTime } from "./dates.ts";
import { KEY_KIND_LABELS, type CabinetData, type Loan } from "./types.ts";

const headers = [
  "状態",
  "種別",
  "番号",
  "対象",
  "借りる人",
  "用途",
  "貸出日時（日本時間）",
  "予定返却日時（日本時間）",
  "返却日時（日本時間）",
];

function spreadsheetValue(value: string): string {
  const normalized = value.normalize("NFKC").trimStart();
  let first = "";
  for (const character of normalized) {
    if (character <= " " || character.trim() === "") continue;
    first = character;
    break;
  }

  if (/^[=+@-]/.test(first) || /^\s*[\t\r\n]/.test(value)) {
    return `'${value}`;
  }
  return value;
}

function csvRow(values: string[]): string {
  return values.map((value) => `"${spreadsheetValue(value).replaceAll('"', '""')}"`).join(",");
}

export function loansCsv(data: CabinetData, loans: readonly Loan[] = data.loans): string {
  const rows = loans.map((loan) =>
    csvRow([
      loan.returnedAt === null ? "貸出中" : "返却済み",
      KEY_KIND_LABELS[loan.keyKind],
      loan.keyNumber,
      loan.keyName,
      loan.borrower,
      loan.purpose,
      formatDateTime(loan.borrowedAt),
      formatDateTime(loan.dueAt),
      loan.returnedAt === null ? "" : formatDateTime(loan.returnedAt),
    ]),
  );
  return `\uFEFF${[csvRow(headers), ...rows].join("\r\n")}\r\n`;
}

export function csvFilename(now: number): string {
  return `鍵・入館カード貸出履歴_${formatDate(now)}.csv`;
}
