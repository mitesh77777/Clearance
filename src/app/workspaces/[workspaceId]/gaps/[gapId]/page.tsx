import Link from "next/link";
import { headers } from "next/headers";
import { DisplayDate } from "@/components/documents/document-text";
import {
  confirmGapResolutionAction,
  rejectGapResolutionAction,
  resolveGapAction,
  returnGapAction,
  startGapReviewAction,
  verifyGapAction,
} from "@/components/gaps/actions";
import { GapAnswer } from "@/components/gaps/gap-answer";
import { GapStatusChip, gapStatusLabel } from "@/components/gaps/gap-status";
import { ActionForm } from "@/components/identity/action-form";
import type { ActionResult } from "@/components/identity/actions";
import { Icon } from "@/components/ui/icon";
import type { GapFailure } from "@/gap-contract";
import { getGap, type GapDetail } from "@/server/gaps/gaps";
import { workspacePage } from "@/server/identity/workspace-page";
import "../gaps.css";

function nextStep(gap: GapDetail) {
  if (gap.status === "resolved") {
    if (gap.resolvedBy === gap.submitter.id)
      return "The submitter confirmed that the verification resolves the question.";
    return "The owner resolved this gap after verification.";
  }
  if (!gap.submitterActive && gap.viewer === "recipient")
    return "The submitter is no longer a member. This gap cannot be verified and remains unresolved.";
  if (gap.viewer === "recipient") {
    if (gap.status === "submitted")
      return "Review the guidance and publish a revision, then verify the saved question under the submitter’s current access.";
    if (gap.status === "in_review") {
      if (gap.submitterDecision === "rejected")
        return "The submitter reviewed the verification and says the question is still unresolved. Revise the guidance and verify again.";
      if (gap.submitterDecision === "stale")
        return "The submitter could not review the verification because access or guidance changed. Verify again.";
      if (gap.verificationState === "failed")
        return "Verification did not produce a supported answer. Revise the guidance and verify again.";
      if (gap.verificationState === "completed" && gap.ownerCanInspect)
        return "Verification completed. Review the result and resolve the gap if it answers the question.";
      return "When the revision is published, verify the saved question under the submitter’s current access.";
    }
    if (gap.status === "awaiting_submitter")
      return "The verification uses guidance outside your readership. The submitter must review the result and confirm resolution.";
  }
  if (gap.viewer === "submitter") {
    if (gap.status === "submitted" || gap.status === "in_review")
      return "Waiting for " + gap.recipient.name + " to review this question.";
    if (gap.status === "awaiting_submitter")
      return "Review the verification result and confirm whether it resolves your question.";
  }
  return "This gap is resolved.";
}

function failureTitle(failure: GapFailure | null) {
  switch (failure) {
    case "insufficient":
      return "Insufficient evidence";
    case "unavailable":
      return "AI temporarily unavailable";
    case "budget":
      return "Daily AI limit reached";
    case "changed":
      return "Access or guidance changed";
    default:
      return "Verification failed";
  }
}

function failureCopy(failure: GapFailure | null) {
  switch (failure) {
    case "insufficient":
      return "The verification found insufficient evidence to answer the saved question. Revise the guidance and verify again.";
    case "unavailable":
      return "AI verification is temporarily unavailable. The gap remains unresolved. Try again later.";
    case "budget":
      return "The daily AI limit has been reached. The gap remains unresolved. Try again after the limit resets.";
    case "changed":
      return "Access or guidance changed during verification. The gap remains unresolved. Verify again.";
    default:
      return "The gap remains unresolved.";
  }
}

function noActionCopy(gap: GapDetail) {
  if (gap.status === "resolved") return "This gap is resolved.";
  if (!gap.submitterActive && gap.viewer === "recipient")
    return "The submitter is no longer a member. This gap cannot be verified and remains unresolved.";
  if (gap.viewer === "recipient" && gap.status === "awaiting_submitter")
    return "The submitter must review the verification result.";
  if (
    gap.viewer === "submitter" &&
    (gap.status === "submitted" || gap.status === "in_review")
  )
    return "Waiting for " + gap.recipient.name + " to review this question.";
  return "No action is available right now.";
}

export default async function GapPage({
  params,
}: {
  params: Promise<{ workspaceId: string; gapId: string }>;
}) {
  const { workspaceId, gapId } = await params;
  const gap = await workspacePage(getGap(await headers(), workspaceId, gapId));
  const base = "/workspaces/" + workspaceId;
  const gaps = base + "/gaps";
  const editor = base + "/documents/" + gap.document.id + "/edit";
  const library = base + "/library/" + gap.document.id;
  const statusLabel = gapStatusLabel(
    gap.status,
    gap.viewer,
    gap.submitterDecision,
  );
  const action = (
    operation: (workspace: string, gapId: string) => Promise<ActionResult>,
  ) => operation.bind(null, workspaceId, gapId);
  const hasAction =
    gap.actions.canStartReview ||
    gap.actions.canVerify ||
    gap.actions.canResolve ||
    gap.actions.canConfirm ||
    gap.actions.canReject ||
    gap.actions.canReturn;

  return (
    <>
      <Link className="back-link" href={gaps} prefetch={false}>
        ← Knowledge gaps
      </Link>
      <div className="page-heading">
        <div>
          <h1>Knowledge gap</h1>
          <p className="intro">
            Review the saved question and its verification.
          </p>
        </div>
        <GapStatusChip status={gap.status} label={statusLabel} />
      </div>
      <section className="gap-summary" aria-labelledby="gap-status">
        <h2 id="gap-status" tabIndex={-1}>
          Status
        </h2>
        <p className="gap-next-step">{nextStep(gap)}</p>
        <dl className="gap-metadata">
          <div>
            <dt>Submitted by</dt>
            <dd>{gap.viewer === "submitter" ? "You" : gap.submitter.name}</dd>
          </div>
          <div>
            <dt>Sent to</dt>
            <dd>{gap.viewer === "recipient" ? "You" : gap.recipient.name}</dd>
          </div>
          <div>
            <dt>Submitted</dt>
            <dd>
              <DisplayDate value={gap.createdAt} />
            </dd>
          </div>
          <div>
            <dt>Last updated</dt>
            <dd>
              <DisplayDate value={gap.updatedAt} />
            </dd>
          </div>
          {gap.resolvedAt && (
            <div>
              <dt>Resolved</dt>
              <dd>
                <DisplayDate value={gap.resolvedAt} />
              </dd>
            </div>
          )}
        </dl>
      </section>
      <section className="gap-panel" aria-labelledby="gap-question">
        <h2 id="gap-question">Question</h2>
        <blockquote className="gap-question">{gap.question}</blockquote>
      </section>
      <section className="gap-panel" aria-labelledby="gap-document">
        <h2 id="gap-document">Guidance document</h2>
        <p className="gap-document-title">{gap.document.title}</p>
        {gap.viewer === "recipient" && (
          <p className="hint">
            {gap.publication ? (
              <>
                Published <DisplayDate value={gap.publication.publishedAt} />.
              </>
            ) : (
              "No publication yet."
            )}
          </p>
        )}
        <div className="gap-document-actions">
          {gap.viewer === "recipient" && gap.document.canEdit && (
            <Link className="quiet-link" href={editor} prefetch={false}>
              Open document editor
            </Link>
          )}
          {gap.document.canRead && (
            <Link className="quiet-link" href={library} prefetch={false}>
              Open in Library
            </Link>
          )}
        </div>
        {gap.viewer === "recipient" && !gap.document.canEdit && (
          <p className="hint">
            You no longer have editorial access to this document. You can still
            verify the saved question if you can inspect the evidence.
          </p>
        )}
        {gap.viewer === "submitter" && !gap.document.canRead && (
          <p className="hint">This document is no longer available to you.</p>
        )}
      </section>
      <section className="gap-panel" aria-labelledby="gap-verification">
        <h2 id="gap-verification">Verification</h2>
        {gap.verification ? (
          <GapAnswer
            workspace={workspaceId}
            outcome={gap.verification.outcome}
            claims={gap.verification.claims}
            unresolved={gap.verification.unresolved}
            verifiedAt={gap.verification.verifiedAt}
            submitterName={gap.submitter.name}
            stale={gap.verification.stale}
          />
        ) : gap.verificationState === "failed" ? (
          <div className="gap-notice" data-tone="warning">
            <Icon name="info" />
            <div>
              <h3>{failureTitle(gap.verificationFailure)}</h3>
              <p>{failureCopy(gap.verificationFailure)}</p>
            </div>
          </div>
        ) : gap.verificationState === "completed" ? (
          <div className="gap-notice" data-tone="lavender">
            <Icon name="info" />
            <div>
              <h3>Verification completed</h3>
              <p>
                {gap.viewer === "recipient"
                  ? "The submitter must review this result because it uses guidance outside your readership."
                  : "The owner is reviewing the verification."}
              </p>
            </div>
          </div>
        ) : (
          <p className="hint">No verification yet.</p>
        )}
        {!gap.submitterActive && gap.viewer === "recipient" && (
          <div className="gap-notice" data-tone="warning">
            <Icon name="info" />
            <p>
              The submitter is no longer a member. This gap cannot be verified
              and remains unresolved.
            </p>
          </div>
        )}
      </section>
      <section className="gap-panel" aria-labelledby="gap-actions">
        <h2 id="gap-actions">Next step</h2>
        <div className="gap-actions">
          {gap.actions.canStartReview && (
            <ActionForm
              action={action(startGapReviewAction)}
              label="Start review"
              pendingLabel="Starting…"
              focusAfter="gap-status"
            />
          )}
          {gap.actions.canVerify && (
            <ActionForm
              action={action(verifyGapAction)}
              label="Verify resolution"
              pendingLabel="Verifying…"
              confirmation={
                "Run the saved question under " +
                gap.submitter.name +
                "’s current access? This uses the workspace AI budget and may take a moment."
              }
              focusAfter="gap-status"
              triggerClass="gap-primary"
            />
          )}
          {gap.actions.canResolve && (
            <ActionForm
              action={action(resolveGapAction)}
              label="Resolve gap"
              pendingLabel="Resolving…"
              confirmation="Resolve this gap? The submitter will see that it is resolved."
              focusAfter="gap-status"
              triggerClass="gap-primary"
            />
          )}
          {gap.actions.canConfirm && (
            <ActionForm
              action={action(confirmGapResolutionAction)}
              label="Confirm resolution"
              pendingLabel="Confirming…"
              confirmation="Confirm that this verification resolves your question?"
              focusAfter="gap-status"
              triggerClass="gap-primary"
            />
          )}
          {gap.actions.canReject && (
            <ActionForm
              action={action(rejectGapResolutionAction)}
              label="Still unresolved"
              pendingLabel="Sending…"
              confirmation={
                "Send this back to " +
                gap.recipient.name +
                " as still unresolved?"
              }
              focusAfter="gap-status"
              triggerClass="gap-secondary"
            />
          )}
          {gap.actions.canReturn && (
            <ActionForm
              action={action(returnGapAction)}
              label="Send back to owner"
              pendingLabel="Sending…"
              confirmation={
                "Send this back to " +
                gap.recipient.name +
                " because the verification is no longer valid?"
              }
              focusAfter="gap-status"
              triggerClass="gap-secondary"
            />
          )}
          {!hasAction && <p className="hint">{noActionCopy(gap)}</p>}
        </div>
      </section>
    </>
  );
}
