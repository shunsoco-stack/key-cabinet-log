import { formatDate, formatTime } from "@/lib/dates";
import { loanStatus } from "@/lib/overdue";
import type { CabinetKey, Loan } from "@/lib/types";
import { Icon } from "./icon";

const labels = {
  overdue: "期限超過",
  soon: "まもなく期限",
  active: "貸出中",
  returned: "返却済み",
};

export function LoanBadge({ loan, now }: { loan: Loan; now: number }) {
  const status = loanStatus(loan, now);
  return (
    <span className={`badge badge-${status}`}>
      <span className="status-dot" />
      {labels[status]}
    </span>
  );
}

export function DateLabel({ value }: { value: number }) {
  return (
    <time className="date-label" dateTime={new Date(value).toISOString()}>
      {formatDate(value)} <span>{formatTime(value)}</span>
    </time>
  );
}

export function ItemIcon({ kind }: { kind: CabinetKey["kind"] }) {
  return (
    <span className={`item-icon item-${kind}`}>
      <Icon name={kind === "master" ? "shield" : kind} />
    </span>
  );
}
