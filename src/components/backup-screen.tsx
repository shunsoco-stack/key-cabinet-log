"use client";

import { useState, type ChangeEvent } from "react";
import { backupFilename, parseBackup, serializeBackup } from "@/lib/backup";
import { csvFilename, loansCsv } from "@/lib/csv";
import { createSeed } from "@/lib/seed";
import type { CabinetData } from "@/lib/types";
import { useCabinet } from "./cabinet-provider";
import { downloadFile } from "./download";
import { Icon } from "./icon";
import { Confirmation } from "./modal";
import { Notice, PageHeading } from "./ui";

type Replacement = { expectedRaw: string | null } & (
  { kind: "reset" } | { kind: "import"; data: CabinetData; filename: string }
);

export function BackupScreen() {
  const { state, commit } = useCabinet();
  const [replacement, setReplacement] = useState<Replacement | null>(null);
  const [notice, setNotice] = useState<{ text: string; error?: boolean } | null>(null);
  const [error, setError] = useState("");
  const [reading, setReading] = useState(false);
  const [pending, setPending] = useState(false);
  const ready = state.status === "ready";

  async function loadBackup(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file || state.status !== "ready") return;

    setReading(true);
    setNotice(null);
    try {
      const result = parseBackup(await file.text(), Date.now());
      if (result.ok) {
        setReplacement({
          kind: "import",
          expectedRaw: state.raw,
          data: result.value,
          filename: file.name,
        });
      } else {
        setNotice({ error: true, text: result.message });
      }
    } catch {
      setNotice({
        error: true,
        text: "ファイルを読み取れませんでした。保存したバックアップ JSON を選び直してください。",
      });
    } finally {
      setReading(false);
    }
  }

  function close() {
    setReplacement(null);
    setError("");
  }

  async function replace() {
    if (!replacement) return;
    setPending(true);
    setError("");
    const result = await commit(
      (_fresh, now) => ({
        ok: true,
        value: replacement.kind === "reset" ? createSeed(now) : replacement.data,
      }),
      replacement.expectedRaw,
    );
    setPending(false);
    if (result.ok) {
      setNotice({
        text:
          replacement.kind === "reset"
            ? "既定のデモデータに戻しました。"
            : "バックアップを読み込みました。",
      });
      close();
    } else {
      setError(result.message);
    }
  }

  return (
    <>
      <PageHeading
        title="バックアップ"
        description="このブラウザの記録を書き出したり、保存したバックアップから復元したりできます。"
      />
      {notice && <Notice error={notice.error}>{notice.text}</Notice>}
      <div className="backup-grid">
        <section className="surface content-card">
          <Icon name="download" />
          <h2>書き出し</h2>
          <p>
            すべての貸出・返却記録を CSV に、鍵マスタと貸出・返却記録をまとめて JSON
            に保存できます。
          </p>
          <div className="form-actions">
            <button
              type="button"
              className="button secondary"
              disabled={!ready}
              onClick={() => {
                if (ready)
                  downloadFile(
                    loansCsv(state.data),
                    csvFilename(Date.now()),
                    "text/csv;charset=utf-8",
                  );
              }}
            >
              <Icon name="download" />
              履歴を書き出す（CSV）
            </button>
            <button
              type="button"
              className="button primary"
              disabled={!ready}
              onClick={() => {
                if (ready)
                  downloadFile(
                    serializeBackup(state.data),
                    backupFilename(Date.now()),
                    "application/json;charset=utf-8",
                  );
              }}
            >
              <Icon name="download" />
              バックアップを書き出す（JSON）
            </button>
          </div>
        </section>
        <section className="surface content-card">
          <Icon name="upload" />
          <h2>読み込み</h2>
          <p>
            書き出した JSON
            ファイルを選びます。読み込む内容を確認してから、現在の記録と入れ替えます。
          </p>
          <div className="file-field">
            <input
              type="file"
              id="backup-file"
              className="visually-hidden"
              accept=".json,application/json"
              disabled={!ready || reading}
              onChange={loadBackup}
            />
            <label htmlFor="backup-file" className="button secondary">
              <Icon name="upload" />
              バックアップを読み込む（JSON）
            </label>
            {reading && <span role="status">読み込み中…</span>}
          </div>
        </section>
        <section className="surface content-card reset-card">
          <Icon name="undo" />
          <h2>既定のデモデータ</h2>
          <p>現在の記録を、その時点の日本時間で生成したデモデータに入れ替えます。</p>
          <button
            type="button"
            className="button danger-text"
            disabled={!ready || reading}
            onClick={() => {
              if (ready) {
                setNotice(null);
                setReplacement({ kind: "reset", expectedRaw: state.raw });
              }
            }}
          >
            既定データに戻す
          </button>
        </section>
      </div>
      {replacement && (
        <Confirmation
          title={
            replacement.kind === "reset"
              ? "既定データに戻しますか？"
              : "バックアップを復元しますか？"
          }
          confirmLabel={replacement.kind === "reset" ? "既定データに戻す" : "このファイルで復元"}
          onCancel={close}
          onConfirm={() => void replace()}
          pending={pending}
          error={error}
          destructive
        >
          {replacement.kind === "import" && (
            <p>
              <strong>{replacement.filename}</strong>
              <br />
              鍵・カード {replacement.data.keys.length} 点、貸出・返却記録{" "}
              {replacement.data.loans.length} 件
            </p>
          )}
          <p>現在の鍵マスタと貸出・返却記録が入れ替わります。</p>
        </Confirmation>
      )}
    </>
  );
}
