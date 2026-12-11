import Link from "next/link";
import { headers } from "next/headers";
import {
  DisplayDate,
  DocumentText,
} from "@/components/documents/document-text";
import { getEditorialVersion } from "@/server/documents/documents";
import { workspacePage } from "@/server/identity/workspace-page";

export default async function VersionPage({
  params,
}: {
  params: Promise<{
    workspaceId: string;
    documentId: string;
    versionId: string;
  }>;
}) {
  const { workspaceId, documentId, versionId } = await params;
  const version = await workspacePage(
    getEditorialVersion(await headers(), workspaceId, documentId, versionId),
  );
  return (
    <article className="reader-page editorial-version">
      <Link
        className="back-link"
        href={
          "/workspaces/" +
          workspaceId +
          "/documents/" +
          documentId +
          "/edit#history"
        }
        prefetch={false}
      >
        ← Version history
      </Link>
      <header className="reader-heading">
        <h1>{version.title}</h1>
        <p className="intro">Editorial snapshot · Draft {version.revision}</p>
        <dl className="publication-metadata">
          <div>
            <dt>Saved for indexing</dt>
            <dd>
              <DisplayDate value={version.createdAt} />
            </dd>
          </div>
          {version.publishedAt && (
            <div>
              <dt>Published</dt>
              <dd>
                <DisplayDate value={version.publishedAt} />
              </dd>
            </div>
          )}
          {version.effectiveOn && (
            <div>
              <dt>Effective</dt>
              <dd>
                <DisplayDate value={version.effectiveOn} />
              </dd>
            </div>
          )}
        </dl>
      </header>
      <DocumentText blocks={version.blocks} format={version.format} />
    </article>
  );
}
