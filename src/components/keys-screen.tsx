"use client";

import { useState } from "react";
import { deleteKey } from "@/lib/keys";
import { activeLoanFor } from "@/lib/loans";
import { KEY_KIND_LABELS, type CabinetData, type CabinetKey } from "@/lib/types";
import { useCabinet } from "./cabinet-provider";
import { Icon } from "./icon";
import { KeyEditor } from "./key-editor";
import { ItemIcon } from "./loan-display";
import { Confirmation } from "./modal";
import { AppLink, EmptyState, Notice, PageHeading } from "./ui";

type KeyAction = { kind: "add" } | { kind: "edit" | "delete"; key: CabinetKey };

function KeyTable({
  data,
  onAction,
}: {
  data: CabinetData;
  onAction: (action: KeyAction) => void;
}) {
  if (data.keys.length === 0) return <EmptyState>鍵・カードが登録されていません。</EmptyState>;

  return (
    <div className="surface table-wrap" role="region" aria-label="鍵・カード一覧" tabIndex={0}>
      <table className="data-table key-table">
        <thead>
          <tr>
            <th scope="col">対象・種別</th>
            <th scope="col">フック・カード番号</th>
            <th scope="col">現在の所在</th>
            <th scope="col">備考</th>
            <th scope="col">操作</th>
          </tr>
        </thead>
        <tbody>
          {data.keys.map((key) => {
            const loan = activeLoanFor(data, key.id);
            return (
              <tr key={key.id}>
                <th scope="row">
                  <span className="asset-cell">
                    <ItemIcon kind={key.kind} />
                    <span>
                      <strong>{key.name}</strong>
                      <small>{KEY_KIND_LABELS[key.kind]}</small>
                    </span>
                  </span>
                </th>
                <td>
                  <span className="asset-number">{key.number}</span>
                </td>
                <td>
                  <span className={`badge ${loan ? "badge-active" : "badge-returned"}`}>
                    <span className="status-dot" />
                    {loan ? "貸出中" : "キャビネット内"}
                  </span>
                  {loan && <small>{loan.borrower}</small>}
                </td>
                <td>{key.notes || "—"}</td>
                <td>
                  <div className="table-actions">
                    {loan ? (
                      <button
                        className="button secondary"
                        aria-label={`${key.name}を変更`}
                        onClick={() => onAction({ kind: "edit", key })}
                      >
                        変更
                      </button>
                    ) : (
                      <AppLink
                        className="button secondary"
                        href={`/loans/new?key=${encodeURIComponent(key.id)}`}
                        aria-label={`${key.name}を貸し出す`}
                      >
                        貸し出す
                      </AppLink>
                    )}
                    {!loan && (
                      <button
                        className="button secondary"
                        aria-label={`${key.name}を変更`}
                        onClick={() => onAction({ kind: "edit", key })}
                      >
                        変更
                      </button>
                    )}
                    <button
                      className="button danger-text"
                      aria-label={`${key.name}を削除`}
                      onClick={() => onAction({ kind: "delete", key })}
                    >
                      削除
                    </button>
                  </div>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

export function KeysScreen() {
  const { state, commit } = useCabinet();
  const [action, setAction] = useState<KeyAction | null>(null);
  const [notice, setNotice] = useState<{ text: string; error?: boolean } | null>(null);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");

  function close() {
    setAction(null);
    setError("");
  }

  function saved(text: string) {
    close();
    setNotice({ text });
  }

  function open(next: KeyAction) {
    setNotice(null);
    if (
      next.kind === "delete" &&
      state.status === "ready" &&
      activeLoanFor(state.data, next.key.id)
    ) {
      setNotice({
        error: true,
        text: `${next.key.name}は貸出中です。返却を登録してから削除してください。`,
      });
      return;
    }
    setAction(next);
  }

  async function remove(key: CabinetKey) {
    setPending(true);
    setError("");
    const result = await commit((fresh) => deleteKey(fresh, key));
    setPending(false);
    if (result.ok) saved(`${key.name}を鍵マスタから削除しました。`);
    else setError(result.message);
  }

  return (
    <>
      <PageHeading
        title="鍵マスタ"
        description="キャビネットで管理する鍵・入館カードの番号、対象、種別を登録します。"
      >
        <button
          className="button primary"
          disabled={state.status !== "ready"}
          onClick={() => open({ kind: "add" })}
        >
          <Icon name="plus" />
          鍵・カードを追加
        </button>
      </PageHeading>
      {notice && <Notice error={notice.error}>{notice.text}</Notice>}
      {state.status === "loading" && <EmptyState>鍵マスタを読み込んでいます…</EmptyState>}
      {state.status === "ready" && <KeyTable data={state.data} onAction={open} />}
      {(action?.kind === "add" || action?.kind === "edit") && (
        <KeyEditor
          original={action.kind === "edit" ? action.key : undefined}
          close={close}
          onSaved={saved}
        />
      )}
      {action?.kind === "delete" && (
        <Confirmation
          title="鍵・カードを削除しますか？"
          confirmLabel="削除する"
          onCancel={close}
          onConfirm={() => void remove(action.key)}
          pending={pending}
          error={error}
          destructive
        >
          <p>
            {action.key.name}（{action.key.number}
            ）を鍵マスタから削除します。過去の貸出・返却記録は履歴に残ります。
          </p>
        </Confirmation>
      )}
    </>
  );
}
