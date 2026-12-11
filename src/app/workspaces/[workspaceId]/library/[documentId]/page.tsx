import Link from "next/link";
import { notFound } from "next/navigation";
import { headers } from "next/headers";
import {
  DisplayDate,
  DocumentText,
} from "@/components/documents/document-text";
import { FocusParagraph } from "@/components/documents/reader-effects";
import { inlineParts } from "@/server/documents/content";
import { readDocument } from "@/server/documents/documents";
import { workspacePage } from "@/server/identity/workspace-page";

export default async function ReaderPage({
  params,
  searchParams,
}: {
  params: Promise<{ workspaceId: string; documentId: string }>;
  searchParams: Promise<{ v?: string; p?: string }>;
}) {
  const [{ workspaceId, documentId }, query, request] = await Promise.all([
    params,
    searchParams,
    headers(),
  ]);
  const result = await workspacePage(
    readDocument(request, workspaceId, documentId, query.v),
  );
  const library = "/workspaces/" + workspaceId + "/library";
  const base = library + "/" + documentId;
  if (result.stale) {
    return (
      <section className="reader-page">
        <Link className="back-link" href={library} prefetch={false}>
          ← Library
        </Link>
        <h1>Publication unavailable</h1>
        <p className="intro">The linked version is no longer current.</p>
        <Link href={base} prefetch={false}>
          Open current publication
        </Link>
      </section>
    );
  }
  const anchor = query.p;
  if (
    anchor !== undefined &&
    (!query.v ||
      !result.blocks.some(
        (block) => block.kind !== "heading" && block.id === anchor,
      ))
  )
    notFound();
  const headings = result.blocks.filter((block) => block.kind === "heading");
  const deepLink = (id: string) =>
    base + "?v=" + result.version_id + "&p=" + id + "#" + id;

  return (
    <div className="reader-page">
      <Link className="back-link" href={library} prefetch={false}>
        ← Library
      </Link>
      <article>
        <header className="reader-heading">
          <h1>{result.title}</h1>
          <dl className="publication-metadata">
            <div>
              <dt>Owner</dt>
              <dd>{result.owner_name}</dd>
            </div>
            <div>
              <dt>Audience</dt>
              <dd>{result.everyone ? "Everyone" : "Selected teams"}</dd>
            </div>
            <div>
              <dt>Published</dt>
              <dd>
                <DisplayDate value={result.published_at} />
              </dd>
            </div>
            {result.effective_on && (
              <div>
                <dt>Effective</dt>
                <dd>
                  <DisplayDate value={result.effective_on} />
                </dd>
              </div>
            )}
          </dl>
        </header>
        <div className={headings.length ? "reader-layout" : undefined}>
          {headings.length > 0 && (
            <nav className="reader-toc" aria-label="In this document">
              <p>In this document</p>
              <ul>
                {headings.map((section) => (
                  <li key={section.id}>
                    <a href={"#" + section.id}>
                      {inlineParts(section.text)
                        .map((part) => part.text)
                        .join("")}
                    </a>
                  </li>
                ))}
              </ul>
            </nav>
          )}
          <DocumentText
            blocks={result.blocks}
            format={result.format}
            anchor={anchor}
            deepLink={deepLink}
          />
        </div>
      </article>
      {anchor && <FocusParagraph anchor={anchor} />}
    </div>
  );
}
