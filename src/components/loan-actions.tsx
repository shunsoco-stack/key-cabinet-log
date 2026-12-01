"use client";

import { useState, type FormEvent } from "react";
import { formatDateTimeInput, parseDateTimeInput } from "@/lib/dates";
import { returnLoan, updateLoan } from "@/lib/loans";
import type { CabinetData, Loan, Result } from "@/lib/types";
import { useCabinet } from "./cabinet-provider";
import { LoanFields } from "./loan-fields";
import { Confirmation, Modal } from "./modal";
import { Notice } from "./ui";

export type LoanAction = { loan: Loan; kind: "edit" | "return" };

export function LoanDialog({
  action,
  close,
  onSaved,
}: {
  action: LoanAction;
  close: () => void;
  onSaved: (message: string) => void;
}) {
  const { loan, kind } = action;
  const { commit } = useCabinet();
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);

  async function save(
    update: (fresh: CabinetData, now: number) => Result<CabinetData>,
    message: string,
  ) {
    setPending(true);
    setError("");
    const result = await commit(update);
    setPending(false);
    if (result.ok) onSaved(message);
    else setError(result.message);
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const dueInput = String(form.get("dueAt") ?? "");
    const dueAt =
      dueInput === formatDateTimeInput(loan.dueAt) ? loan.dueAt : parseDateTimeInput(dueInput);
    if (dueAt === null || dueAt <= loan.borrowedAt) {
      setError("返却予定は、貸出時刻より後の日本時間を入力してください。");
      return;
    }

    const borrower = String(form.get("borrower") ?? "");
    const purpose = String(form.get("purpose") ?? "");
    void save(
      (fresh) => updateLoan(fresh, loan, { borrower, purpose, dueAt }),
      "貸出内容を更新しました。",
    );
  }

  if (kind === "return") {
    return (
      <Confirmation
        title="返却を登録しますか？"
        confirmLabel="返却を確定"
        onCancel={close}
        onConfirm={() =>
          void save(
            (fresh, now) => returnLoan(fresh, loan, now),
            `${loan.keyName}をキャビネットに戻しました。`,
          )
        }
        pending={pending}
        error={error}
      >
        <p>
          {loan.borrower}が借りている {loan.keyName}（{loan.keyNumber}）を返却済みにします。
        </p>
      </Confirmation>
    );
  }

  return (
    <Modal title="貸出内容を変更" onCancel={close} pending={pending}>
      <p className="modal-description">
        {loan.keyName}（{loan.keyNumber}）
      </p>
      <form onSubmit={submit} className="modal-form">
        <fieldset className="form-grid" disabled={pending}>
          <LoanFields initial={loan} dueAt={loan.dueAt} />
        </fieldset>
        {error && <Notice error>{error}</Notice>}
        <button className="button primary" type="submit" disabled={pending}>
          {pending ? "保存中…" : "変更を保存"}
        </button>
      </form>
    </Modal>
  );
}
