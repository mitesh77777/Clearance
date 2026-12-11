import Link from "next/link";
import { headers } from "next/headers";
import { Button } from "@/components/ui/button";
import {
  DisplayDate,
  DocumentIcon,
} from "@/components/documents/document-text";
import { library } from "@/server/documents/documents";
import { workspacePage } from "@/server/identity/workspace-page";

export default async function LibraryPage({
  params,
  searchParams,
}: {
  params: Promise<{ workspaceId: string }>;
  searchParams: Promise<{ q?: string; page?: string }>;
}) {
  const [{ workspaceId }, query, request] = await Promise.all([
    params,
    searchParams,
    headers(),
  ]);
  const result = await workspacePage(
    library(request, workspaceId, query.q, query.page),
  );
  const workspace = "/workspaces/" + workspaceId;
  const base = workspace + "/library";
  const first = (result.pageNumber - 1) * result.pageSize + 1;
  const last = first + result.documents.length - 1;
  const pageLink = (page: number) =>
    base + "?" + new URLSearchParams({ q: result.search, page: String(page) });

  return (
    <div className="library-page">
      <div className="page-heading">
        <div>
          <h1>Library</h1>
          <p className="intro">
            Published policies and guidance for your workspace.
          </p>
        </div>
        <div className="heading-actions">
          {(result.canEdit || result.canCreate) && (
            <Link
              className="quiet-link"
              href={workspace + "/documents"}
              prefetch={false}
            >
              Manage documents
            </Link>
          )}
          {result.canCreate && (
            <Button asChild>
              <Link href={workspace + "/documents/new"} prefetch={false}>
                New document
              </Link>
            </Button>
          )}
        </div>
      </div>
      <form className="library-search" action={base} role="search">
        <label htmlFor="library-query" className="sr-only">
          Search the Library
        </label>
        <span className="search-icon" aria-hidden="true" />
        <input
          id="library-query"
          name="q"
          type="search"
          maxLength={160}
          defaultValue={result.search}
          placeholder="Search titles and text"
        />
        <Button type="submit">Search</Button>
      </form>
      <div className="library-summary">
        <h2>{result.search ? "Search results" : "Published documents"}</h2>
        {result.search && (
          <Link href={base} prefetch={false}>
            Clear search
          </Link>
        )}
        <p className="hint">
          {result.total === null
            ? result.pageNumber > 1
              ? ""
              : "0 documents"
            : result.total + (result.total === 1 ? " document" : " documents")}
        </p>
      </div>
      {result.documents.length ? (
        <ul className="document-list">
          {result.documents.map((doc) => (
            <li key={doc.document_id}>
              <Link
                className="document-row"
                href={base + "/" + doc.document_id}
                prefetch={false}
              >
                <DocumentIcon />
                <div className="document-row-name">
                  <strong>{doc.title}</strong>
                  <span>{doc.owner_name}</span>
                </div>
                <span className="audience-tag">
                  {doc.everyone ? "Everyone" : "Selected teams"}
                </span>
                <span className="row-date">
                  <DisplayDate value={doc.published_at} />
                </span>
                <span className="row-arrow" aria-hidden="true">
                  ›
                </span>
              </Link>
            </li>
          ))}
        </ul>
      ) : (
        <section className="library-empty">
          <DocumentIcon />
          <h3>
            {result.search
              ? "No matching documents"
              : result.pageNumber > 1
                ? "No documents on this page"
                : "The Library is empty"}
          </h3>
          <p className="hint">
            {result.search
              ? "Try a different keyword or a shorter title."
              : "Documents you can read will appear here once they’re published."}
          </p>
          {!result.search && !result.canCreate && result.canManage && (
            <Link href={workspace + "/people"} prefetch={false}>
              Set publishing access
            </Link>
          )}
        </section>
      )}
      {(result.pageNumber > 1 || (result.total ?? 0) > last) && (
        <nav className="paging" aria-label="Library pages">
          {result.pageNumber > 1 && (
            <Link href={pageLink(result.pageNumber - 1)} prefetch={false}>
              Previous
            </Link>
          )}
          {result.documents.length > 0 && (
            <span className="hint">
              {first}–{last} of {result.total}
            </span>
          )}
          {(result.total ?? 0) > last && (
            <Link href={pageLink(result.pageNumber + 1)} prefetch={false}>
              Next
            </Link>
          )}
        </nav>
      )}
    </div>
  );
}
