"use client";

import { useEffect, useId, useRef, type ReactNode } from "react";
import { Notice } from "./ui";

export function Modal({
  title,
  children,
  onCancel,
  actions,
  pending = false,
}: {
  title: string;
  children: ReactNode;
  onCancel: () => void;
  actions?: ReactNode;
  pending?: boolean;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const cancel = useRef<HTMLButtonElement>(null);
  const titleId = useId();

  useEffect(() => {
    const element = dialog.current;
    if (!element) return;

    const previousFocus = document.activeElement;
    element.showModal();
    cancel.current?.focus();
    return () => {
      element.close();
      if (previousFocus instanceof HTMLElement && previousFocus.isConnected) previousFocus.focus();
    };
  }, []);

  return (
    <dialog
      ref={dialog}
      className="modal surface"
      aria-labelledby={titleId}
      onCancel={(event) => {
        event.preventDefault();
        if (!pending) onCancel();
      }}
    >
      <h2 id={titleId}>{title}</h2>
      {children}
      <div className="modal-actions">
        <button
          type="button"
          className="button secondary"
          ref={cancel}
          disabled={pending}
          onClick={onCancel}
        >
          キャンセル
        </button>
        {actions}
      </div>
    </dialog>
  );
}

export function Confirmation({
  title,
  children,
  onCancel,
  onConfirm,
  confirmLabel,
  pending,
  error,
  destructive = false,
}: {
  title: string;
  children: ReactNode;
  onCancel: () => void;
  onConfirm: () => void;
  confirmLabel: string;
  pending: boolean;
  error: string;
  destructive?: boolean;
}) {
  return (
    <Modal
      title={title}
      onCancel={onCancel}
      pending={pending}
      actions={
        <button
          type="button"
          className={destructive ? "button danger" : "button primary"}
          onClick={onConfirm}
          disabled={pending}
        >
          {pending ? "処理中…" : confirmLabel}
        </button>
      }
    >
      <div className="modal-description">{children}</div>
      {error && <Notice error>{error}</Notice>}
    </Modal>
  );
}
