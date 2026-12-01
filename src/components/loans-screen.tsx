"use client";

import { useState } from "react";
import { csvFilename, loansCsv } from "@/lib/csv";
import { filterLoans, type LoanFilters } from "@/lib/loans";
import type { CabinetData, Loan } from "@/lib/types";
import { useCabinet } from "./cabinet-provider";
import { downloadFile } from "./download";
import { Icon } from "./icon";
import { LoanDialog, type LoanAction } from "./loan-actions";
import { DateLabel, ItemIcon, LoanBadge } from "./loan-display";
import { useQueryValue } from "./query";
import { EmptyState, NewLoanLink, Notice, PageHeading } from "./ui";

const statusOptions = [
  { value: "all", label: "すべて" },
  { value: "open", label: "未返却" },
  { value: "overdue", label: "期限超過" },
  { value: "soon", label: "まもなく期限" },
  { value: "returned", label: "返却済み" },
] as const;

type Status = (typeof statusOptions)[number]["value"];

function LoanTable({
  loans,
  now,
  onAction,
}: {
  loans: Loan[];
  now: number;
  onAction: (action: LoanAction) => void;
}) {
  if (loans.length === 0)
    return <EmptyState>条件に一致する貸出・返却記録はありません。</EmptyState>;
  return (
    <div className="table-wrap" role="region" aria-label="貸出・返却記録" tabIndex={0}>
      <table className="data-table loan-table">
        <thead>
          <tr>
            <th scope="col">鍵・カード</th>
            <th scope="col">借りる人・用途</th>
            <th scope="col">貸出日時</th>
            <th scope="col">返却予定</th>
            <th scope="col">状態・実際の返却</th>
            <th scope="col">操作</th>
          </tr>
        </thead>
        <tbody>
          {loans.map((loan) => (
            <tr key={loan.id}>
              <th scope="row">
                <span className="asset-cell">
                  <ItemIcon kind={loan.keyKind} />
                  <span>
                    <strong>{loan.keyName}</strong>
                    <span className="asset-number">{loan.keyNumber}</span>
                  </span>
                </span>
              </th>
              <td>
                <strong>{loan.borrower}</strong>
                <small>{loan.purpose}</small>
              </td>
              <td>
                <DateLabel value={loan.borrowedAt} />
              </td>
              <td>
                <DateLabel value={loan.dueAt} />
              </td>
              <td>
                <LoanBadge loan={loan} now={now} />
                {loan.returnedAt !== null && <DateLabel value={loan.returnedAt} />}
              </td>
              <td>
                {loan.returnedAt === null ? (
                  <div className="table-actions">
                    <button
                      className="button secondary"
                      onClick={() => onAction({ kind: "edit", loan })}
                      aria-label={`${loan.keyName}の貸出内容を変更`}
                    >
                      変更
                    </button>
                    <button
                      className="button secondary"
                      onClick={() => onAction({ kind: "return", loan })}
                      aria-label={`${loan.keyName}の返却を登録`}
                    >
                      返却を登録
                    </button>
                  </div>
                ) : (
                  "—"
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function LoansBoard({
  data,
  now,
  initialStatus,
}: {
  data: CabinetData;
  now: number;
  initialStatus: Status;
}) {
  const [status, setStatus] = useState(initialStatus);
  const [filters, setFilters] = useState<LoanFilters>({});
  const [action, setAction] = useState<LoanAction | null>(null);
  const [message, setMessage] = useState("");
  const badRange = Boolean(filters.from && filters.to && filters.from > filters.to);
  const visible = badRange ? [] : filterLoans(data, { ...filters, status }, now);

  const choices = new Map(data.keys.map((key) => [key.id, `${key.number}　${key.name}`]));
  for (const loan of data.loans) {
    if (!choices.has(loan.keyId))
      choices.set(loan.keyId, `${loan.keyNumber}　${loan.keyName}（履歴）`);
  }
  return (
    <>
      {message && <Notice>{message}</Notice>}
      <section className="surface records" aria-label="貸出・返却を絞り込む">
        <div className="status-filter" role="group" aria-label="状態">
          {statusOptions.map((option) => (
            <button
              key={option.value}
              type="button"
              aria-pressed={status === option.value}
              onClick={() => setStatus(option.value)}
            >
              {option.label}
            </button>
          ))}
        </div>
        <div className="filters">
          <div className="field">
            <label htmlFor="filter-key">鍵・カード</label>
            <select
              id="filter-key"
              value={filters.keyId ?? ""}
              onChange={(event) => setFilters({ ...filters, keyId: event.target.value })}
            >
              <option value="">すべての鍵・カード</option>
              {[...choices].map(([id, label]) => (
                <option value={id} key={id}>
                  {label}
                </option>
              ))}
            </select>
          </div>
          <div className="field">
            <label htmlFor="filter-borrower">借りる人</label>
            <input
              id="filter-borrower"
              value={filters.borrower ?? ""}
              onChange={(event) => setFilters({ ...filters, borrower: event.target.value })}
              placeholder="仮名で検索"
            />
          </div>
          <div className="field">
            <label htmlFor="filter-from">開始日</label>
            <input
              id="filter-from"
              type="date"
              value={filters.from ?? ""}
              onChange={(event) => setFilters({ ...filters, from: event.target.value })}
            />
          </div>
          <div className="field">
            <label htmlFor="filter-to">終了日</label>
            <input
              id="filter-to"
              type="date"
              value={filters.to ?? ""}
              onChange={(event) => setFilters({ ...filters, to: event.target.value })}
            />
          </div>
        </div>
        {badRange && (
          <Notice error>終了日は開始日と同じ日か、それ以降の日を選んでください。</Notice>
        )}
        <div className="record-summary">
          <p aria-live="polite">{visible.length} 件</p>
          <button
            className="button secondary"
            disabled={badRange}
            onClick={() =>
              downloadFile(
                loansCsv(data, visible),
                csvFilename(Date.now()),
                "text/csv;charset=utf-8",
              )
            }
          >
            <Icon name="download" />
            絞り込み結果をCSV
          </button>
        </div>
        <LoanTable
          loans={visible}
          now={now}
          onAction={(next) => {
            setMessage("");
            setAction(next);
          }}
        />
      </section>
      {action && (
        <LoanDialog
          action={action}
          close={() => setAction(null)}
          onSaved={(text) => {
            setMessage(text);
            setAction(null);
          }}
        />
      )}
    </>
  );
}

export function LoansScreen() {
  const { state, now } = useCabinet();
  const requested = useQueryValue("status");
  const initialStatus = statusOptions.find(({ value }) => value === requested)?.value ?? "all";
  return (
    <>
      <PageHeading
        title="貸出・履歴"
        description="現在の貸出と、返却済みの記録を確認できます。日付の絞り込みは貸出日・返却日の両方が対象です。"
      >
        <NewLoanLink />
      </PageHeading>
      {state.status === "loading" && <EmptyState>貸出・返却記録を読み込んでいます…</EmptyState>}
      {state.status === "ready" && now !== null && (
        <LoansBoard key={requested} data={state.data} now={now} initialStatus={initialStatus} />
      )}
    </>
  );
}
