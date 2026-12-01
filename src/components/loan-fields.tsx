import { formatDateTimeInput } from "@/lib/dates";
import { MAX_BORROWER_LENGTH, MAX_PURPOSE_LENGTH, type Loan } from "@/lib/types";

export function LoanFields({ initial, dueAt }: { initial?: Loan; dueAt: number }) {
  return (
    <>
      <div className="field">
        <label htmlFor="borrower">借りる人（仮名）</label>
        <input
          id="borrower"
          name="borrower"
          maxLength={MAX_BORROWER_LENGTH}
          defaultValue={initial?.borrower}
          placeholder="例：受付担当"
          autoComplete="off"
          required
        />
      </div>
      <div className="field">
        <label htmlFor="purpose">用途</label>
        <input
          id="purpose"
          name="purpose"
          maxLength={MAX_PURPOSE_LENGTH}
          defaultValue={initial?.purpose}
          placeholder="例：閉館後の施錠確認"
          required
        />
      </div>
      <div className="field field-full">
        <label htmlFor="due-at">
          返却予定日時 <span>日本時間</span>
        </label>
        <input
          id="due-at"
          type="datetime-local"
          name="dueAt"
          defaultValue={formatDateTimeInput(dueAt)}
          required
        />
      </div>
    </>
  );
}
