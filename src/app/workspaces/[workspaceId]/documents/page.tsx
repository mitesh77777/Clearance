import Link from "next/link";
import { headers } from "next/headers";
import { Button } from "@/components/ui/button";
import { DocumentIcon } from "@/components/documents/document-text";
import { getEditorialList } from "@/server/documents/documents";
import { workspacePage } from "@/server/identity/workspace-page";

export default async function DocumentsPage({
  params,
}: {
  params: Promise<{ workspaceId: string }>;
}) {
  const { workspaceId } = await params;
  const result = await workspacePage(
    getEditorialList(await headers(), workspaceId),
  );
  const workspace = "/workspaces/" + workspaceId;
  const base = workspace + "/documents";
  return (
    <>
      <Link
        className="back-link"
        href={workspace + "/library"}
        prefetch={false}
      >
        ← Library
      </Link>
      <div className="page-heading">
        <div>
          <h1>Manage documents</h1>
          <p className="intro">
            Drafts and publication history for documents you maintain.
          </p>
        </div>
        {result.canCreate && (
          <Button asChild>
            <Link href={base + "/new"} prefetch={false}>
              New document
            </Link>
          </Button>
        )}
      </div>
      {result.drafts.length ? (
        <ul className="document-list">
          {result.drafts.map((draft) => (
            <li key={draft.id}>
              <Link
                className="document-row managed-row"
                href={base + "/" + draft.id + "/edit"}
                prefetch={false}
              >
                <DocumentIcon />
                <strong>{draft.title}</strong>
                <span className="audience-tag">
                  {draft.status === "failed"
                    ? "Indexing failed"
                    : draft.status === "queued" || draft.status === "indexing"
                      ? "Indexing"
                      : draft.status === "published"
                        ? "Published"
                        : "Draft"}
                </span>
                <span className="row-arrow" aria-hidden="true">
                  ›
                </span>
              </Link>
            </li>
          ))}
        </ul>
      ) : (
        <div className="library-empty">
          <h2>No documents to manage</h2>
          <p className="hint">
            Documents you own or have been assigned will appear here.
          </p>
        </div>
      )}
    </>
  );
}
