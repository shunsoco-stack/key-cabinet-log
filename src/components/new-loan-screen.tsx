"use client";

import { useState, type FormEvent } from "react";
import { parseDateTimeInput } from "@/lib/dates";
import { activeLoanFor, createLoan } from "@/lib/loans";
import { KEY_KIND_LABELS, type CabinetData, type CabinetKey, type LoanDraft } from "@/lib/types";
import { useCabinet } from "./cabinet-provider";
import { DateLabel, ItemIcon } from "./loan-display";
import { LoanFields } from "./loan-fields";
import { Confirmation } from "./modal";
import { newRecordId, useQueryValue } from "./query";
import { AppLink, EmptyState, Notice, PageHeading } from "./ui";

type Submission = { key: CabinetKey; draft: LoanDraft };

function NewLoanForm({
  data,
  now,
  initialKey,
}: {
  data: CabinetData;
  now: number;
  initialKey: string;
}) {
  const { commit } = useCabinet();
  const [keyId, setKeyId] = useState(initialKey);
  const [pending, setPending] = useState(false);
  const [confirmation, setConfirmation] = useState<Submission | null>(null);
  const [error, setError] = useState("");
  const [completed, setCompleted] = useState<Submission | null>(null);
  const [initialDue] = useState(() => (Math.floor(now / 300_000) + 13) * 300_000);
  const selected = data.keys.find((key) => key.id === keyId);
  const hasAvailable = data.keys.some((key) => !activeLoanFor(data, key.id));

  async function register(submission: Submission, masterConfirmed: boolean) {
    setError("");
    setPending(true);
    const id = newRecordId();
    const result = await commit((fresh, instant) =>
      createLoan(fresh, submission.draft, {
        id,
        now: instant,
        masterConfirmed,
        expectedKey: submission.key,
      }),
    );
    setPending(false);
    if (result.ok) {
      setConfirmation(null);
      setCompleted(submission);
    } else {
      setError(result.message);
    }
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    const input = new FormData(event.currentTarget);
    if (!selected) {
      setError("貸し出す鍵・カードを選んでください。");
      return;
    }
    if (activeLoanFor(data, selected.id)) {
      setError("選んだ鍵・カードは貸出中です。保管中のものを選び直してください。");
      return;
    }

    const dueAt = parseDateTimeInput(String(input.get("dueAt") ?? ""));
    if (dueAt === null || dueAt <= Date.now()) {
      setError("返却予定は、現在の貸出時刻より後の日本時間を入力してください。");
      return;
    }

    const borrower = String(input.get("borrower") ?? "").trim();
    const purpose = String(input.get("purpose") ?? "").trim();
    if (!borrower || !purpose) {
      setError("借りる人（仮名）と用途を入力してください。");
      return;
    }

    const submission = { key: selected, draft: { keyId, borrower, purpose, dueAt } };
    if (selected.kind === "master") setConfirmation(submission);
    else void register(submission, false);
  }

  if (completed) {
    return (
      <section className="surface form-card">
        <Notice>
          {completed.key.name}を{completed.draft.borrower}に貸し出しました。
        </Notice>
        <p className="result-due">
          返却予定 <DateLabel value={completed.draft.dueAt} />
        </p>
        <div className="form-actions">
          <AppLink className="button primary" href="/loans?status=open">
            貸出中の一覧へ
          </AppLink>
          <AppLink className="button secondary" href="/loans/new">
            続けて貸し出す
          </AppLink>
        </div>
      </section>
    );
  }

  return (
    <>
      <section className="surface form-card">
        {!hasAvailable ? (
          <EmptyState>
            保管中の鍵・カードがありません。返却を登録するか、鍵マスタから追加してください。
          </EmptyState>
        ) : (
          <form onSubmit={submit}>
            <fieldset disabled={pending} className="form-grid">
              <div className="field field-full">
                <label htmlFor="key-id">鍵・カード</label>
                <select
                  id="key-id"
                  name="keyId"
                  value={keyId}
                  onChange={(event) => setKeyId(event.target.value)}
                  required
                >
                  <option value="">貸し出す鍵・カードを選ぶ</option>
                  {data.keys.map((key) => {
                    const busy = Boolean(activeLoanFor(data, key.id));
                    return (
                      <option key={key.id} value={key.id} disabled={busy}>
                        {key.number}　{key.name}（{busy ? "貸出中" : KEY_KIND_LABELS[key.kind]}）
                      </option>
                    );
                  })}
                </select>
              </div>
              {selected && (
                <div className="selection-summary field-full">
                  <ItemIcon kind={selected.kind} />
                  <div>
                    <strong>{selected.name}</strong>
                    <span>
                      {selected.kind === "master"
                        ? "登録前に貸出内容を確認します。"
                        : selected.notes || KEY_KIND_LABELS[selected.kind]}
                    </span>
                  </div>
                </div>
              )}
              <LoanFields dueAt={initialDue} />
            </fieldset>
            {error && !confirmation && <Notice error>{error}</Notice>}
            <div className="form-actions">
              <button type="submit" className="button primary" disabled={pending}>
                {pending ? "登録中…" : "貸出を登録"}
              </button>
              <AppLink className="button secondary" href="/loans">
                貸出・履歴に戻る
              </AppLink>
            </div>
          </form>
        )}
      </section>
      {confirmation && (
        <Confirmation
          title="マスターキーを貸し出しますか？"
          confirmLabel="貸出を確定"
          onCancel={() => {
            setConfirmation(null);
            setError("");
          }}
          onConfirm={() => void register(confirmation, true)}
          pending={pending}
          error={error}
        >
          <p>
            {confirmation.key.name}（{confirmation.key.number}）を {confirmation.draft.borrower}{" "}
            に貸し出します。
          </p>
          <p>
            返却予定 <DateLabel value={confirmation.draft.dueAt} />
          </p>
        </Confirmation>
      )}
    </>
  );
}

export function NewLoanScreen() {
  const { state, now } = useCabinet();
  const requested = useQueryValue("key");
  return (
    <>
      <PageHeading
        title="新規貸出"
        description="保管中の鍵・カードを選び、借りる人と返却予定を記録します。"
      />
      {state.status === "loading" && <EmptyState>鍵マスタを読み込んでいます…</EmptyState>}
      {state.status === "ready" && now !== null && (
        <NewLoanForm
          key={requested}
          data={state.data}
          now={now}
          initialKey={
            state.data.keys.some(
              (key) => key.id === requested && !activeLoanFor(state.data, key.id),
            )
              ? requested
              : ""
          }
        />
      )}
    </>
  );
}
