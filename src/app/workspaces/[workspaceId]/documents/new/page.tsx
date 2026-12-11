import Link from "next/link";
import { headers } from "next/headers";
import { DocumentEditor } from "@/components/documents/editor";
import { getNewDocument } from "@/server/documents/documents";
import { workspacePage } from "@/server/identity/workspace-page";

export default async function NewPage({
  params,
}: {
  params: Promise<{ workspaceId: string }>;
}) {
  const { workspaceId } = await params;
  const choices = await workspacePage(
    getNewDocument(await headers(), workspaceId),
  );
  return (
    <>
      <Link
        className="back-link"
        href={"/workspaces/" + workspaceId + "/documents"}
        prefetch={false}
      >
        ← Manage documents
      </Link>
      <h1>New document</h1>
      <p className="intro">
        Write a policy and choose its audience. You can review the draft before
        publishing.
      </p>
      <DocumentEditor
        workspace={workspaceId}
        document={null}
        options={choices}
      />
    </>
  );
}
