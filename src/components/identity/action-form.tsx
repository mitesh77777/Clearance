"use client";

import { useActionState, useEffect, useRef, type ReactNode } from "react";
import type { ActionResult } from "./actions";
import { Button } from "@/components/ui/button";

export function ActionForm({
  action,
  children,
  label,
  compact,
  confirmation,
  focusAfter,
  pendingLabel = "Saving…",
  triggerClass = "link-button danger",
}: {
  action: (state: ActionResult | null, form: FormData) => Promise<ActionResult>;
  children?: ReactNode;
  label: string;
  compact?: boolean;
  confirmation?: string;
  focusAfter?: string;
  pendingLabel?: string;
  triggerClass?: string;
}) {
  const [result, submit, pending] = useActionState(action, null);
  const dialog = useRef<HTMLDialogElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const dialogOpen = useRef(false);

  useEffect(() => {
    if (!result || result.error) return;
    dialog.current?.close();
    if (focusAfter) document.getElementById(focusAfter)?.focus();
  }, [result, focusAfter]);

  useEffect(() => {
    return () => {
      // An accepted action can remove the dialog and its trigger in the server response.
      if (dialogOpen.current && focusAfter) {
        requestAnimationFrame(() =>
          document.getElementById(focusAfter)?.focus(),
        );
      }
    };
  }, [focusAfter]);

  const feedback = (
    <div className="action-feedback" aria-live="polite" aria-atomic="true">
      {pending && (
        <p className="hint" role="status">
          {pendingLabel}
        </p>
      )}
      {result && (
        <p className={`notice${result.error ? " error" : ""}`}>
          {result.message}
        </p>
      )}
    </div>
  );

  if (confirmation) {
    return (
      <>
        <button
          className={triggerClass}
          ref={trigger}
          onClick={() => {
            dialog.current?.showModal();
            dialogOpen.current = true;
          }}
          type="button"
        >
          {label}
        </button>
        <dialog
          className="confirm-dialog"
          ref={dialog}
          aria-label={label}
          onClose={() => {
            dialogOpen.current = false;
            if (result && !result.error) return;
            if (trigger.current?.isConnected) trigger.current.focus();
          }}
        >
          <p className="dialog-title">{label}</p>
          <p>{confirmation}</p>
          <form action={submit} className="fields">
            {children}
            <div className="dialog-actions">
              <button
                type="button"
                onClick={() => dialog.current?.close()}
                className="secondary-button"
              >
                Cancel
              </button>
              <Button type="submit" disabled={pending}>
                {pending ? pendingLabel : label}
              </Button>
            </div>
            {feedback}
          </form>
        </dialog>
      </>
    );
  }

  return (
    <form
      action={submit}
      className={compact ? "fields compact-form" : "fields"}
    >
      {children}
      <Button type="submit" disabled={pending}>
        {pending ? pendingLabel : label}
      </Button>
      {feedback}
    </form>
  );
}
