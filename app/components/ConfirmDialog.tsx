"use client";

import { useEffect, useRef, useState } from "react";

/**
 * MyJoby's own "are you sure?" pop-up, used instead of the browser's
 * confirm/alert/prompt bars. If onConfirm throws, its message shows in the
 * pop-up. With `typed`, the user must type that word first.
 */
export default function ConfirmDialog({
  title,
  text,
  action,
  typed,
  onConfirm,
  onClose,
}: {
  title: string;
  text: string;
  action: string;
  typed?: string;
  onConfirm: () => Promise<void> | void;
  onClose: () => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [word, setWord] = useState("");

  useEffect(() => {
    if (!ref.current?.open) ref.current?.showModal();
  }, []);

  async function confirm(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      await onConfirm();
      onClose();
    } catch (err) {
      setError((err as Error).message);
      setBusy(false);
    }
  }

  return (
    <dialog
      ref={ref}
      className="modal-card jb-dialog jb-confirm"
      aria-label={title}
      onCancel={(e) => {
        e.preventDefault();
        if (!busy) onClose();
      }}
      onClick={(e) => e.target === ref.current && !busy && onClose()}
    >
      <form onSubmit={confirm}>
        <h2>{title}</h2>
        <p>{text}</p>
        {typed && (
          <div className="jb-field">
            <label htmlFor="confirm-word">Type {typed} to confirm</label>
            <input id="confirm-word" type="text" autoComplete="off" value={word} onChange={(e) => setWord(e.target.value)} />
          </div>
        )}
        {error && <div className="jb-error" role="alert">{error}</div>}
        <div className="jb-confirm-actions">
          <button type="button" className="jb-btn jb-btn-outline" disabled={busy} onClick={onClose}>
            Cancel
          </button>
          <button className="jb-btn jb-btn-red" disabled={busy || (!!typed && word.trim().toUpperCase() !== typed)}>
            {busy ? "One moment…" : action}
          </button>
        </div>
      </form>
    </dialog>
  );
}
