import { headers } from "next/headers";
import { AskDesk } from "@/components/ask/ask-desk";
import { library } from "@/server/documents/documents";
import { gapContext } from "@/server/gaps/gaps";
import { getWorkspace } from "@/server/identity/workspaces";
import { workspacePage } from "@/server/identity/workspace-page";
import "../gaps/gaps.css";
import "./ask.css";

const juniper = new Map([
  [
    "On-call Travel Policy",
    {
      label: "Weekend on-call",
      question: "Can I claim a cab after weekend on-call?",
    },
  ],
  [
    "Expense Claims Handbook",
    {
      label: "Missing receipts",
      question: "What should I do if I lost my cab receipt?",
    },
  ],
  [
    "Contractor Travel Guide",
    {
      label: "Contractor expenses",
      question: "How do travel expenses differ for employees and contractors?",
    },
  ],
  [
    "Finance Exception Desk Guide",
    {
      label: "Finance exceptions",
      question: "Who approves a missing cab receipt exception?",
    },
  ],
]);

export default async function AskPage({
  params,
}: {
  params: Promise<{ workspaceId: string }>;
}) {
  const { workspaceId } = await params;
  const request = await headers();
  const workspace = await workspacePage(getWorkspace(request, workspaceId));
  const [publications, gaps] = await workspacePage(
    Promise.all([
      library(request, workspaceId, "", undefined),
      workspace.isDemo
        ? Promise.resolve({ canSubmit: false, recipients: [] })
        : gapContext(request, workspaceId),
    ]),
  );
  const titles = publications.documents.map(({ title }) => title);
  const examples =
    workspaceId === process.env.CLEARANCE_FICTIONAL_WORKSPACE
      ? [...juniper].flatMap(([title, example]) =>
          titles.includes(title) ? [example] : [],
        )
      : [];
  const starters = examples.length
    ? examples
    : [...new Set(titles)].slice(0, 3).map((title) => ({
        label: title,
        question: "What should I know about " + title + "?",
      }));
  return (
    <AskDesk
      key={workspace.id + "/" + workspace.actorId}
      workspace={workspace.id}
      starters={starters}
      canSubmitGap={gaps.canSubmit}
      recipients={gaps.recipients}
      demo={workspace.isDemo}
    />
  );
}
