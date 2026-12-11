import Link from "next/link";
import { headers } from "next/headers";
import { publicationAction } from "@/components/documents/actions";
import { DocumentEditor } from "@/components/documents/editor";
import {
  DisplayDate,
  DocumentText,
} from "@/components/documents/document-text";
import { PublicationRefresh } from "@/components/documents/reader-effects";
import { ActionForm } from "@/components/identity/action-form";
import { parseDocument } from "@/server/documents/content";
import { getDocumentEditor } from "@/server/documents/documents";
import { workspacePage } from "@/server/identity/workspace-page";

export default async function EditPage({
  params,
}: {
  params: Promise<{ workspaceId: string; documentId: string }>;
}) {
  const { workspaceId, documentId } = await params;
  const { draft, options, canPublish, canRead, canReindex, history } =
    await workspacePage(
      getDocumentEditor(await headers(), workspaceId, documentId),
    );
  const workspace = "/workspaces/" + workspaceId;
  const base = workspace + "/documents";
  const candidate = history.find(
    (version) => version.revision === draft.revision,
  );
  const pending =
    candidate?.status === "queued" || candidate?.status === "indexing";
  const failure = candidate?.status === "failed";
  const active = options.publication;
  const audience = draft.everyone
    ? "Everyone in this workspace"
    : options.teams
        .filter(({ id }) => draft.teams.includes(id))
        .map(({ name }) => name)
        .join(", ");
  const change = (operation: string) =>
    publicationAction.bind(
      null,
      workspaceId,
      documentId,
      draft.revision,
      operation,
    );

  return (
    <>
      <Link className="back-link" href={base} prefetch={false}>
        ← Manage documents
      </Link>
      <h1>{draft.title}</h1>
      <p className="intro">
        Edit the draft, preview your changes, and manage publication.
      </p>
      <section
        className="publication-panel"
        aria-labelledby="publication-state"
      >
        <div className="publication-information">
          <h2 id="publication-state" tabIndex={-1}>
            Publication
          </h2>
          <div aria-live="polite" aria-atomic="true">
            {active ? (
              <p>
                <strong>Live in the Library.</strong> Published{" "}
                <DisplayDate value={active.publishedAt} />.
              </p>
            ) : (
              <p>
                <strong>
                  {history.some((version) => version.publishedAt)
                    ? "Withdrawn from the Library."
                    : "No publication yet."}
                </strong>
              </p>
            )}
            {pending && (
              <p className="hint">
                Indexing the saved draft.{" "}
                {active
                  ? "The current publication remains available to its audience."
                  : "It will appear after indexing finishes."}
              </p>
            )}
            {failure && (
              <p className="failure-line">
                {candidate.failure === "authority"
                  ? "Publishing access changed during indexing."
                  : "Indexing failed."}{" "}
                {active
                  ? "The current publication remains available."
                  : "Nothing was published."}
              </p>
            )}
            {!canPublish && (
              <p className="hint">
                Publishing requires access to the proposed audience and any
                current audience.
              </p>
            )}
            {candidate?.status !== "published" && (
              <p className="publication-audience">
                Proposed audience <strong>{audience}</strong>
              </p>
            )}
          </div>
          <div className="publication-links">
            {active && canRead && (
              <Link
                href={workspace + "/library/" + documentId}
                prefetch={false}
              >
                Open in Library
              </Link>
            )}
            {history.length > 0 && <a href="#history">Version history</a>}
          </div>
        </div>
        <div className="publication-actions">
          {canReindex && (
            <ActionForm
              action={change("reindex")}
              label="Reindex for Ask"
              confirmation="Queue the current text and audience with the new embedding model? Existing citations will open the new version only after you ask again."
              focusAfter="publication-state"
            />
          )}
          {canPublish && failure && (
            <ActionForm action={change("retry")} label="Retry indexing" />
          )}
          {canPublish &&
            !pending &&
            !failure &&
            candidate?.status !== "published" && (
              <ActionForm
                action={change("publish")}
                label="Publish saved draft"
                triggerClass="link-button publish-trigger"
                confirmation={
                  "Send the saved draft to indexing for " +
                  audience +
                  "? Review the saved content and audience before continuing."
                }
                focusAfter="publication-state"
              >
                <div className="publish-preview">
                  <DocumentText
                    blocks={parseDocument(draft.source, draft.format)}
                    format={draft.format}
                  />
                </div>
              </ActionForm>
            )}
          {(active?.canChange || (!active && canPublish && pending)) && (
            <ActionForm
              action={change("withdraw")}
              label={active ? "Withdraw publication" : "Cancel publication"}
              confirmation={
                active
                  ? "Remove this publication from the Library and stop any replacement in progress?"
                  : "Stop indexing this draft?"
              }
              focusAfter="publication-state"
            />
          )}
        </div>
      </section>
      <PublicationRefresh pending={pending} />
      <DocumentEditor
        workspace={workspaceId}
        document={documentId}
        draft={draft}
        options={options}
      />
      {history.length > 0 && (
        <section className="version-history" id="history">
          <h2>Version history</h2>
          <ul className="document-list">
            {history.map((version) => (
              <li key={version.id}>
                <Link
                  className="document-row managed-row"
                  href={base + "/" + documentId + "/edit/" + version.id}
                  prefetch={false}
                >
                  <span>
                    <strong>{version.title}</strong>{" "}
                    <span className="hint">· Draft {version.revision}</span>
                  </span>
                  <span className="audience-tag">
                    {active?.id === version.id
                      ? "Current"
                      : version.status === "published"
                        ? "Previous publication"
                        : version.status}
                  </span>
                  <DisplayDate
                    value={version.publishedAt ?? version.createdAt}
                  />
                  <span className="row-arrow" aria-hidden="true">
                    ›
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}
    </>
  );
}
