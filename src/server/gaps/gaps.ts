import { sql } from "drizzle-orm";
import { z } from "zod";
import type { AskResult } from "../../ask-contract";
import {
  gapInput,
  type GapDecision,
  type GapFailure,
  type GapOutcome,
  type GapRecipient,
  type GapStatus,
  type GapVerificationResult,
} from "../../gap-contract";
import { answerAsActor } from "../ask/answer";
import { asActor, currentRole, WorkspaceError } from "../identity/workspaces";

const uuid = z.uuid();

export class GapError extends Error {
  constructor(
    readonly reason:
      | "signed-out"
      | "unavailable"
      | "forbidden"
      | "invalid"
      | "limit"
      | "conflict"
      | "submitter",
  ) {
    super(reason);
  }
}

function workspaceKey(value: unknown) {
  const parsed = uuid.safeParse(value);
  if (!parsed.success) throw new WorkspaceError("unavailable");
  return parsed.data;
}

function gapKey(value: unknown) {
  const parsed = uuid.safeParse(value);
  if (!parsed.success) throw new GapError("unavailable");
  return parsed.data;
}

export async function gapContext(headers: Headers, workspace: string) {
  const workspaceId = workspaceKey(workspace);
  return asActor(headers, workspaceId, async (tx, _actorId, isDemo) => {
    await currentRole(tx);
    const recipients = await tx.execute<GapRecipient>(sql`
      select document, title, owner, owner_name as "ownerName"
      from clearance.gap_recipients()
    `);
    return {
      canSubmit: !isDemo && recipients.length > 0,
      recipients: [...recipients],
    };
  });
}

export async function submitGap(
  headers: Headers,
  workspace: string,
  value: unknown,
) {
  const workspaceId = workspaceKey(workspace);
  const parsed = gapInput.safeParse(value);
  if (!parsed.success) throw new GapError("invalid");
  return asActor(headers, workspaceId, async (tx, _actorId, isDemo) => {
    if (isDemo) throw new GapError("forbidden");
    await currentRole(tx);
    const [row] = await tx.execute<{
      result: { id?: string; error?: string } | null;
    }>(sql`
      select clearance.submit_gap(
        ${parsed.data.document}::uuid, ${parsed.data.question}
      ) as result
    `);
    const result = row?.result;
    if (!result) throw new GapError("invalid");
    if (result.error === "limit") throw new GapError("limit");
    if (result.error || !result.id) throw new GapError("invalid");
    return result.id;
  });
}

type GapListRow = {
  id: string;
  question: string;
  documentId: string;
  documentTitle: string;
  status: GapStatus;
  verificationState: "completed" | "failed" | null;
  verificationFailure: GapFailure | null;
  ownerCanInspect: boolean | null;
  submitterDecision: GapDecision | null;
  submitterName: string;
  recipientName: string;
  isSubmitter: boolean;
  isRecipient: boolean;
  createdAt: string;
  updatedAt: string;
  resolvedAt: string | null;
};

export async function listGaps(headers: Headers, workspace: string) {
  const workspaceId = workspaceKey(workspace);
  return asActor(headers, workspaceId, async (tx, actorId, isDemo) => {
    if (isDemo) throw new WorkspaceError("unavailable");
    await currentRole(tx);
    const rows = await tx.execute<GapListRow>(sql`
      select g.id, g.question, g.document_id as "documentId",
        g.document_title as "documentTitle", g.status,
        g.verification_state as "verificationState",
        g.verification_failure as "verificationFailure",
        g.owner_can_inspect as "ownerCanInspect",
        g.submitter_decision as "submitterDecision",
        s.name as "submitterName", r.name as "recipientName",
        (g.submitter_id = ${actorId}) as "isSubmitter",
        (g.recipient_id = ${actorId}) as "isRecipient",
        g.created_at::text as "createdAt", g.updated_at::text as "updatedAt",
        g.resolved_at::text as "resolvedAt"
      from clearance.gap g
      join clearance.auth_user s on s.id = g.submitter_id
      join clearance.auth_user r on r.id = g.recipient_id
      where g.workspace_id = ${workspaceId}::uuid
        and (g.submitter_id = ${actorId} or g.recipient_id = ${actorId})
      order by g.updated_at desc, g.id
      limit 100
    `);
    const all = [...rows];
    return {
      submissions: all.filter((row) => row.isSubmitter),
      assigned: all.filter((row) => row.isRecipient),
    };
  });
}

type GapDetailRow = {
  id: string;
  question: string;
  status: GapStatus;
  documentId: string;
  documentTitle: string;
  submitterId: string;
  recipientId: string;
  submitterName: string;
  recipientName: string;
  createdAt: string;
  updatedAt: string;
  resolvedAt: string | null;
  resolvedBy: string | null;
  resolvedByName: string | null;
  verificationState: "completed" | "failed" | null;
  verificationFailure: GapFailure | null;
  ownerCanInspect: boolean | null;
  verificationAt: string | null;
  verificationBy: string | null;
  submitterDecision: GapDecision | null;
  submitterDecidedAt: string | null;
  submitterActive: boolean;
  canEdit: boolean;
  canRead: boolean;
  choices: {
    publication?: { publishedAt: string; revision: number } | null;
  } | null;
};

type GapVerificationRow = {
  outcome: GapOutcome;
  result: GapVerificationResult;
  ownerCanInspect: boolean;
  verifiedBy: string;
  submitterDecision: GapDecision | null;
  decidedAt: string | null;
  createdAt: string;
};

export async function getGap(
  headers: Headers,
  workspace: string,
  target: string,
) {
  const workspaceId = workspaceKey(workspace);
  const gapId = gapKey(target);
  return asActor(headers, workspaceId, async (tx, actorId, isDemo) => {
    if (isDemo) throw new WorkspaceError("unavailable");
    await currentRole(tx);
    const [row] = await tx.execute<GapDetailRow>(sql`
      select g.id, g.question, g.status, g.document_id as "documentId",
        g.document_title as "documentTitle", g.submitter_id as "submitterId",
        g.recipient_id as "recipientId", s.name as "submitterName",
        r.name as "recipientName", g.created_at::text as "createdAt",
        g.updated_at::text as "updatedAt", g.resolved_at::text as "resolvedAt",
        g.resolved_by as "resolvedBy", rb.name as "resolvedByName",
        g.verification_state as "verificationState",
        g.verification_failure as "verificationFailure",
        g.owner_can_inspect as "ownerCanInspect",
        g.verification_at::text as "verificationAt",
        g.verification_by as "verificationBy",
        g.submitter_decision as "submitterDecision",
        g.submitter_decided_at::text as "submitterDecidedAt",
        clearance.gap_submitter_active(g.workspace_id, g.id) as "submitterActive",
        clearance.can_edit_document(g.workspace_id, g.document_id) as "canEdit",
        clearance.can_read_publication(g.workspace_id, g.document_id) as "canRead",
        case when g.recipient_id = ${actorId}
          then clearance.document_choices(g.document_id) else null end as "choices"
      from clearance.gap g
      join clearance.auth_user s on s.id = g.submitter_id
      join clearance.auth_user r on r.id = g.recipient_id
      left join clearance.auth_user rb on rb.id = g.resolved_by
      where g.workspace_id = ${workspaceId}::uuid and g.id = ${gapId}::uuid
    `);
    if (!row) throw new WorkspaceError("unavailable");
    const viewer: "submitter" | "recipient" =
      row.recipientId === actorId ? "recipient" : "submitter";
    const [verification] = await tx.execute<GapVerificationRow>(sql`
      select outcome, result, owner_can_inspect as "ownerCanInspect",
        verified_by as "verifiedBy", submitter_decision as "submitterDecision",
        decided_at::text as "decidedAt", created_at::text as "createdAt"
      from clearance.gap_verification
      where workspace_id = ${workspaceId}::uuid and gap_id = ${gapId}::uuid
    `);
    const showVerification =
      !!verification &&
      ((viewer === "recipient" &&
        (row.status === "in_review" || row.status === "resolved") &&
        verification.ownerCanInspect) ||
        (viewer === "submitter" &&
          (row.status === "awaiting_submitter" || row.status === "resolved")));
    let stale = false;
    if (showVerification) {
      const [readable] = await tx.execute<{ readable: boolean }>(sql`
        select clearance.gap_sources_readable(
          ${workspaceId}::uuid, ${JSON.stringify(verification.result)}::jsonb
        ) as readable
      `);
      stale = !readable?.readable;
    }
    const publication = row.choices?.publication ?? null;
    const actions = {
      canStartReview:
        viewer === "recipient" &&
        row.status === "submitted" &&
        row.submitterActive,
      canVerify:
        viewer === "recipient" &&
        row.status === "in_review" &&
        row.submitterActive,
      canResolve:
        viewer === "recipient" &&
        row.status === "in_review" &&
        row.verificationState === "completed" &&
        row.ownerCanInspect === true &&
        !!verification &&
        !stale &&
        row.submitterActive,
      canConfirm:
        viewer === "submitter" &&
        row.status === "awaiting_submitter" &&
        !!verification &&
        !stale &&
        (verification.outcome === "answered" ||
          verification.outcome === "partial"),
      canReject:
        viewer === "submitter" &&
        row.status === "awaiting_submitter" &&
        !!verification &&
        !stale &&
        (verification.outcome === "answered" ||
          verification.outcome === "partial"),
      canReturn:
        viewer === "submitter" &&
        row.status === "awaiting_submitter" &&
        (!verification ||
          stale ||
          (verification.outcome !== "answered" &&
            verification.outcome !== "partial")),
    };
    return {
      id: row.id,
      question: row.question,
      status: row.status,
      document: {
        id: row.documentId,
        title: row.documentTitle,
        canEdit: row.canEdit,
        canRead: row.canRead,
      },
      submitter: { id: row.submitterId, name: row.submitterName },
      recipient: { id: row.recipientId, name: row.recipientName },
      viewer,
      createdAt: row.createdAt,
      updatedAt: row.updatedAt,
      resolvedAt: row.resolvedAt,
      resolvedBy: row.resolvedBy,
      resolvedByName: row.resolvedByName,
      submitterActive: row.submitterActive,
      verificationState: row.verificationState,
      verificationFailure: row.verificationFailure,
      ownerCanInspect: row.ownerCanInspect,
      verificationAt: row.verificationAt,
      verificationBy: row.verificationBy,
      submitterDecision: row.submitterDecision,
      submitterDecidedAt: row.submitterDecidedAt,
      publication: publication
        ? {
            publishedAt: publication.publishedAt,
            revision: publication.revision,
          }
        : null,
      verification: showVerification
        ? {
            outcome: verification.outcome,
            claims: verification.result.claims,
            unresolved: verification.result.unresolved,
            ownerCanInspect: verification.ownerCanInspect,
            verifiedAt: verification.createdAt,
            stale,
          }
        : null,
      actions,
    };
  });
}

export type GapDetail = Awaited<ReturnType<typeof getGap>>;

export async function startGapReview(
  headers: Headers,
  workspace: string,
  target: string,
) {
  const workspaceId = workspaceKey(workspace);
  const gapId = gapKey(target);
  return asActor(headers, workspaceId, async (tx, _actorId, isDemo) => {
    if (isDemo) throw new GapError("forbidden");
    await currentRole(tx);
    const [row] = await tx.execute<{ changed: boolean }>(sql`
      select clearance.start_gap_review(${gapId}::uuid) as changed
    `);
    if (!row?.changed) throw new GapError("conflict");
  });
}

export async function verifyGap(
  headers: Headers,
  workspace: string,
  target: string,
) {
  const workspaceId = workspaceKey(workspace);
  const gapId = gapKey(target);
  const gap = await asActor(
    headers,
    workspaceId,
    async (tx, actorId, isDemo) => {
      if (isDemo) throw new GapError("forbidden");
      await currentRole(tx);
      const [row] = await tx.execute<{
        question: string;
        submitterId: string;
        recipientId: string;
        status: GapStatus;
        submitterActive: boolean;
      }>(sql`
      select g.question, g.submitter_id as "submitterId",
        g.recipient_id as "recipientId", g.status,
        clearance.gap_submitter_active(g.workspace_id, g.id) as "submitterActive"
      from clearance.gap g
      where g.workspace_id = ${workspaceId}::uuid and g.id = ${gapId}::uuid
    `);
      if (!row) throw new GapError("unavailable");
      if (row.recipientId !== actorId) throw new GapError("forbidden");
      if (row.status !== "submitted" && row.status !== "in_review")
        throw new GapError("conflict");
      if (!row.submitterActive) throw new GapError("submitter");
      return row;
    },
  );
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 60_000);
  let result: AskResult;
  try {
    result = await answerAsActor(
      workspaceId,
      gap.submitterId,
      gap.question,
      controller.signal,
      () => {},
    );
  } catch {
    result = { kind: "unavailable", claims: [], matches: [] };
  } finally {
    clearTimeout(timeout);
  }
  const outcome: GapOutcome =
    result.kind === "fixture" ? "answered" : result.kind;
  const stored: GapVerificationResult =
    outcome === "answered" || outcome === "partial"
      ? {
          kind: outcome,
          claims: result.claims,
          unresolved: result.unresolved ?? [],
        }
      : { kind: outcome, claims: [], unresolved: [] };
  const recorded = await asActor(
    headers,
    workspaceId,
    async (tx, _actorId, isDemo) => {
      if (isDemo) throw new GapError("forbidden");
      await currentRole(tx);
      const [row] = await tx.execute<{ recorded: boolean }>(sql`
      select clearance.record_gap_verification(
        ${gapId}::uuid, ${JSON.stringify(stored)}::jsonb, ${outcome}
      ) as recorded
    `);
      return row?.recorded;
    },
  );
  if (!recorded) {
    const state = await asActor(
      headers,
      workspaceId,
      async (tx, _actorId, isDemo) => {
        if (isDemo) throw new GapError("forbidden");
        await currentRole(tx);
        const [row] = await tx.execute<{
          status: GapStatus;
          submitterActive: boolean;
        }>(sql`
        select g.status,
          clearance.gap_submitter_active(g.workspace_id, g.id) as "submitterActive"
        from clearance.gap g
        where g.workspace_id = ${workspaceId}::uuid and g.id = ${gapId}::uuid
      `);
        return row;
      },
    );
    if (state && !state.submitterActive) throw new GapError("submitter");
    throw new GapError("conflict");
  }
  return { outcome };
}

export async function resolveGap(
  headers: Headers,
  workspace: string,
  target: string,
) {
  const workspaceId = workspaceKey(workspace);
  const gapId = gapKey(target);
  return asActor(headers, workspaceId, async (tx, _actorId, isDemo) => {
    if (isDemo) throw new GapError("forbidden");
    await currentRole(tx);
    const [row] = await tx.execute<{ changed: boolean }>(sql`
      select clearance.resolve_gap(${gapId}::uuid) as changed
    `);
    if (!row?.changed) throw new GapError("conflict");
  });
}

export async function confirmGapResolution(
  headers: Headers,
  workspace: string,
  target: string,
) {
  const workspaceId = workspaceKey(workspace);
  const gapId = gapKey(target);
  return asActor(headers, workspaceId, async (tx, _actorId, isDemo) => {
    if (isDemo) throw new GapError("forbidden");
    await currentRole(tx);
    const [row] = await tx.execute<{ changed: boolean }>(sql`
      select clearance.confirm_gap_resolution(${gapId}::uuid) as changed
    `);
    if (!row?.changed) throw new GapError("conflict");
  });
}

export async function returnGap(
  headers: Headers,
  workspace: string,
  target: string,
  decision: GapDecision,
) {
  const workspaceId = workspaceKey(workspace);
  const gapId = gapKey(target);
  if (decision !== "rejected" && decision !== "stale")
    throw new GapError("invalid");
  return asActor(headers, workspaceId, async (tx, _actorId, isDemo) => {
    if (isDemo) throw new GapError("forbidden");
    await currentRole(tx);
    const [row] = await tx.execute<{ changed: boolean }>(sql`
      select clearance.return_gap(${gapId}::uuid, ${decision}) as changed
    `);
    if (!row?.changed) throw new GapError("conflict");
  });
}
