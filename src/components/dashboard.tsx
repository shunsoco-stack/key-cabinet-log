"use client";

import { activeLoanFor } from "@/lib/loans";
import { summarizeCabinet } from "@/lib/overdue";
import type { CabinetData, Loan } from "@/lib/types";
import { useCabinet } from "./cabinet-provider";
import { DateLabel, ItemIcon, LoanBadge } from "./loan-display";
import { Icon } from "./icon";
import { AppLink, EmptyState, NewLoanLink, PageHeading } from "./ui";

function MasterLocation({ masters }: { masters: ReturnType<typeof summarizeCabinet>["masters"] }) {
  return (
    <section className="master-panel surface" aria-labelledby="master-title">
      <div className="master-heading">
        <span className="master-icon">
          <Icon name="shield" />
        </span>
        <div>
          <h2 id="master-title">マスターキーの所在</h2>
          <p>保管・貸出状況</p>
        </div>
      </div>
      {masters.length === 0 ? (
        <p className="master-empty">登録されたマスターキーはありません。</p>
      ) : (
        <ul className="master-list">
          {masters.map(({ key, loan }) => (
            <li key={key.id}>
              <div>
                <strong>{key.name}</strong>
                <span className="asset-number">{key.number}</span>
              </div>
              <span className={`badge ${loan ? "badge-active" : "badge-returned"}`}>
                <span className="status-dot" />
                {loan ? `${loan.borrower}が貸出中` : "キャビネット内"}
              </span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

function OpenLoans({ loans, now }: { loans: Loan[]; now: number }) {
  return (
    <section className="surface dashboard-card" aria-labelledby="open-title">
      <div className="section-heading">
        <div>
          <h2 id="open-title">返却待ち</h2>
          <p>返却予定が早い順</p>
        </div>
        <AppLink className="text-link" href="/loans?status=open">
          すべて見る <Icon name="arrow" />
        </AppLink>
      </div>
      {loans.length === 0 ? (
        <EmptyState>現在、返却待ちの鍵・カードはありません。</EmptyState>
      ) : (
        <ul className="open-list">
          {loans.slice(0, 6).map((loan) => (
            <li className="open-row" key={loan.id}>
              <ItemIcon kind={loan.keyKind} />
              <div className="open-main">
                <strong>{loan.keyName}</strong>
                <small>
                  {loan.borrower} <span>·</span> {loan.purpose}
                </small>
              </div>
              <div className="open-due">
                <LoanBadge loan={loan} now={now} />
                <DateLabel value={loan.dueAt} />
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

function CabinetSlots({ data }: { data: CabinetData }) {
  return (
    <section className="surface dashboard-card" aria-labelledby="slots-title">
      <div className="section-heading">
        <div>
          <h2 id="slots-title">キャビネット</h2>
          <p>フック・カードの配置</p>
        </div>
        <AppLink className="text-link" href="/keys">
          鍵マスタ <Icon name="arrow" />
        </AppLink>
      </div>
      {data.keys.length === 0 ? (
        <EmptyState>鍵マスタから鍵・カードを追加してください。</EmptyState>
      ) : (
        <ul className="slot-board">
          {data.keys.map((key) => {
            const loan = activeLoanFor(data, key.id);
            return (
              <li key={key.id}>
                {loan ? (
                  <div className="slot slot-out">
                    <span className="slot-number">{key.number}</span>
                    <Icon name={key.kind === "master" ? "shield" : key.kind} />
                    <span className="slot-label">{key.name}</span>
                    <small>貸出中</small>
                  </div>
                ) : (
                  <AppLink
                    className="slot slot-in"
                    href={`/loans/new?key=${encodeURIComponent(key.id)}`}
                  >
                    <span className="slot-number">{key.number}</span>
                    <Icon name={key.kind === "master" ? "shield" : key.kind} />
                    <span className="slot-label">{key.name}</span>
                    <small>保管中</small>
                  </AppLink>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}

function Board({ data, now }: { data: CabinetData; now: number }) {
  const { open, overdue, soon, available, masters } = summarizeCabinet(data, now);
  const metrics = [
    {
      label: "期限超過",
      value: overdue,
      icon: "alert",
      tone: "overdue",
      href: "/loans?status=overdue",
      unit: "件",
    },
    {
      label: "未返却",
      value: open,
      icon: "key",
      tone: "open",
      href: "/loans?status=open",
      unit: "件",
    },
    {
      label: "まもなく期限",
      value: soon,
      icon: "clock",
      tone: "soon",
      href: "/loans?status=soon",
      unit: "件",
    },
    {
      label: "キャビネット内",
      value: available,
      icon: "cabinet",
      tone: "in",
      href: "#slots-title",
      unit: "点",
    },
  ] as const;
  const loans = data.loans
    .filter((loan) => loan.returnedAt === null)
    .sort((a, b) => a.dueAt - b.dueAt);
  return (
    <>
      <div className="metrics">
        {metrics.map(({ label, value, icon, tone, href, unit }) => (
          <AppLink href={href} className={`metric surface metric-${tone}`} key={tone}>
            <span className="metric-title">
              <Icon name={icon} />
              {label}
            </span>
            <span className="metric-value">
              {value} <small>{unit}</small>
            </span>
          </AppLink>
        ))}
      </div>
      <MasterLocation masters={masters} />
      <div className="board-grid">
        <OpenLoans loans={loans} now={now} />
        <CabinetSlots data={data} />
      </div>
    </>
  );
}

export function Dashboard() {
  const { state, now } = useCabinet();
  return (
    <>
      <PageHeading
        title="鍵の貸出状況"
        description="いま誰が持っているか、返却期限とキャビネットの空きを確認できます。"
      >
        <NewLoanLink />
      </PageHeading>
      {state.status === "loading" && <EmptyState>貸出状況を読み込んでいます…</EmptyState>}
      {state.status === "ready" && now !== null && <Board data={state.data} now={now} />}
    </>
  );
}
