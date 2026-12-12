"use client";

import Link from "next/link";
import { useActionState, useEffect, useRef } from "react";
import type { GapRecipient } from "@/gap-contract";
import { submitGapAction } from "@/components/gaps/actions";
import { Button } from "@/components/ui/button";
import { Icon } from "@/components/ui/icon";

export function GapSubmitDialog({
  workspace,
  question,
  preferredDocument,
  recipients,
  onClose,
}: {
  workspace: string;
  question: string;
  preferredDocument?: string;
  recipients: GapRecipient[];
  onClose: () => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [state, submit, pending] = useActionState(
    submitGapAction.bind(null, workspace),
    null,
  );
  useEffect(() => {
    const element = dialog.current;
    if (!element) return;
    element.showModal();
    return () => {
      if (element.open) element.close();
    };
  }, []);
  const selected =
    preferredDocument &&
    recipients.some((recipient) => recipient.document === preferredDocument)
      ? preferredDocument
      : recipients[0]?.document;
  return (
    <dialog
      ref={dialog}
      className="gap-dialog"
      aria-labelledby="gap-dialog-title"
      aria-describedby="gap-dialog-description"
      onCancel={(event) => {
        if (pending) event.preventDefault();
      }}
      onClose={onClose}
    >
      <header>
        <h2 id="gap-dialog-title">Submit a knowledge gap</h2>
        <button
          type="button"
          aria-label="Close gap submission"
          disabled={pending}
          onClick={() => dialog.current?.close()}
        >
          <Icon name="close" />
        </button>
      </header>
      {state && !state.error && state.gapId ? (
        <div className="gap-dialog-success" role="status">
          <span className="gap-success-mark">
            <Icon name="check" />
          </span>
          <h3>Gap submitted</h3>
          <p>The question was sent to the document owner for review.</p>
          <div className="gap-dialog-actions">
            <Link
              className="gap-primary"
              href={"/workspaces/" + workspace + "/gaps/" + state.gapId}
              prefetch={false}
            >
              View your submission
            </Link>
            <button
              type="button"
              className="secondary-button"
              onClick={() => dialog.current?.close()}
            >
              Close
            </button>
          </div>
        </div>
      ) : (
        <form action={submit} className="gap-form" aria-busy={pending}>
          <p id="gap-dialog-description" className="hint">
            Only this question and the selected document are shared. Your
            conversation and other questions are not included.
          </p>
          <label>
            Question to send
            <textarea
              name="question"
              defaultValue={question}
              maxLength={800}
              rows={4}
              required
            />
          </label>
          <label>
            Send to
            <select name="document" defaultValue={selected} required>
              {recipients.map((recipient) => (
                <option key={recipient.document} value={recipient.document}>
                  {recipient.title} — {recipient.ownerName}
                </option>
              ))}
            </select>
          </label>
          <div className="gap-dialog-actions">
            <button
              type="button"
              className="secondary-button"
              disabled={pending}
              onClick={() => dialog.current?.close()}
            >
              Cancel
            </button>
            <Button type="submit" disabled={pending}>
              {pending ? "Submitting…" : "Submit gap"}
            </Button>
          </div>
          {state?.error && (
            <p className="notice error" role="alert">
              {state.message}
            </p>
          )}
        </form>
      )}
    </dialog>
  );
}
