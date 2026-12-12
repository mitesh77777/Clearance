import Link from "next/link";
import { headers } from "next/headers";
import { DisplayDate } from "@/components/documents/document-text";
import { GapStatusChip, gapStatusLabel } from "@/components/gaps/gap-status";
import { listGaps } from "@/server/gaps/gaps";
import { workspacePage } from "@/server/identity/workspace-page";
import "./gaps.css";

type GapList = Awaited<ReturnType<typeof listGaps>>;
type GapRow = GapList["submissions"][number];

export default async function GapsPage({
  params,
}: {
  params: Promise<{ workspaceId: string }>;
}) {
  const { workspaceId } = await params;
  const data = await workspacePage(listGaps(await headers(), workspaceId));
  const base = "/workspaces/" + workspaceId + "/gaps";
  const ask = "/workspaces/" + workspaceId + "/ask";
  const row = (gap: GapRow, viewer: "submitter" | "recipient") => (
    <li key={gap.id}>
      <Link className="gap-row" href={base + "/" + gap.id} prefetch={false}>
        <span className="gap-row-main">
          <strong>{gap.question}</strong>
          <small>{gap.documentTitle}</small>
        </span>
        <span className="gap-row-party">
          {viewer === "submitter"
            ? "Sent to " + gap.recipientName
            : "From " + gap.submitterName}
        </span>
        <GapStatusChip
          status={gap.status}
          label={gapStatusLabel(gap.status, viewer, gap.submitterDecision)}
        />
        <span className="gap-row-date">
          <DisplayDate value={gap.updatedAt} />
        </span>
        <span className="row-arrow" aria-hidden="true">
          ›
        </span>
      </Link>
    </li>
  );
  return (
    <>
      <h1>Knowledge gaps</h1>
      <p className="intro">
        Review questions that the published guidance did not fully answer.
      </p>
      <section className="admin-panel" aria-labelledby="gap-submissions">
        <h2 id="gap-submissions">My submissions</h2>
        {data.submissions.length ? (
          <ul className="gap-list">
            {data.submissions.map((gap) => row(gap, "submitter"))}
          </ul>
        ) : (
          <p className="hint">
            You haven’t submitted a knowledge gap yet. When an answer leaves
            part of your question unresolved, you can report it from Ask.
          </p>
        )}
        <Link className="quiet-link" href={ask} prefetch={false}>
          Ask a question
        </Link>
      </section>
      <section className="admin-panel" aria-labelledby="gap-assigned">
        <h2 id="gap-assigned">Assigned to me</h2>
        {data.assigned.length ? (
          <ul className="gap-list">
            {data.assigned.map((gap) => row(gap, "recipient"))}
          </ul>
        ) : (
          <p className="hint">
            No gaps are assigned to you. Gaps submitted to you as a document
            owner appear here.
          </p>
        )}
      </section>
    </>
  );
}
