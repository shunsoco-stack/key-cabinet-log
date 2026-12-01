"use client";

import { useState, type FormEvent } from "react";
import { saveKey } from "@/lib/keys";
import {
  KEY_KINDS,
  KEY_KIND_LABELS,
  MAX_KEY_NAME_LENGTH,
  MAX_KEY_NOTES_LENGTH,
  MAX_KEY_NUMBER_LENGTH,
  type CabinetKey,
  type KeyKind,
} from "@/lib/types";
import { useCabinet } from "./cabinet-provider";
import { Modal } from "./modal";
import { newRecordId } from "./query";
import { Notice } from "./ui";

export function KeyEditor({
  original,
  close,
  onSaved,
}: {
  original?: CabinetKey;
  close: () => void;
  onSaved: (message: string) => void;
}) {
  const { commit } = useCabinet();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setPending(true);
    const entry = new FormData(event.currentTarget);
    const draft = {
      kind: String(entry.get("kind")) as KeyKind,
      number: String(entry.get("number") ?? ""),
      name: String(entry.get("name") ?? ""),
      notes: String(entry.get("notes") ?? ""),
    };
    const id = original?.id ?? newRecordId();
    const result = await commit((fresh) => saveKey(fresh, draft, id, original));
    setPending(false);
    if (result.ok) onSaved(original ? "鍵マスタを更新しました。" : "鍵マスタに追加しました。");
    else setError(result.message);
  }

  return (
    <Modal
      title={original ? "鍵・カードを変更" : "鍵・カードを追加"}
      onCancel={close}
      pending={pending}
    >
      <form className="modal-form" onSubmit={submit}>
        <fieldset className="form-grid" disabled={pending}>
          <div className="field">
            <label htmlFor="edit-kind">種別</label>
            <select id="edit-kind" name="kind" defaultValue={original?.kind ?? "key"}>
              {KEY_KINDS.map((kind) => (
                <option key={kind} value={kind}>
                  {KEY_KIND_LABELS[kind]}
                </option>
              ))}
            </select>
          </div>
          <div className="field">
            <label htmlFor="edit-number">フック・カード番号</label>
            <input
              id="edit-number"
              name="number"
              placeholder="例：K-10"
              maxLength={MAX_KEY_NUMBER_LENGTH}
              defaultValue={original?.number}
              required
            />
          </div>
          <div className="field field-full">
            <label htmlFor="edit-name">対象</label>
            <input
              id="edit-name"
              name="name"
              placeholder="例：3階書庫"
              maxLength={MAX_KEY_NAME_LENGTH}
              defaultValue={original?.name}
              required
            />
          </div>
          <div className="field field-full">
            <label htmlFor="edit-notes">
              備考 <span>任意</span>
            </label>
            <textarea
              id="edit-notes"
              name="notes"
              rows={3}
              maxLength={MAX_KEY_NOTES_LENGTH}
              defaultValue={original?.notes}
            />
          </div>
        </fieldset>
        {error && <Notice error>{error}</Notice>}
        <button className="button primary" type="submit" disabled={pending}>
          {pending ? "保存中…" : original ? "変更を保存" : "追加する"}
        </button>
      </form>
    </Modal>
  );
}
