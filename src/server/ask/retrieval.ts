import { sql } from "drizzle-orm";
import {
  type Citation,
  type SourceDetail,
  type SourceRef,
  sourceKey,
} from "../../ask-contract";
import {
  inlineParts,
  splitLongText,
  type ContentBlock,
  type DocumentFormat,
} from "../documents/content";
import type { Transaction } from "../identity/workspaces";

type Candidate = {
  document: string;
  version: string;
  title: string;
  ordinal: number;
  heading: string[];
  paragraphs: string[];
  body: string;
};

export type RetrievalMode = "keyword" | "vector" | "hybrid";

export async function retrieve(
  tx: Transaction,
  workspace: string,
  query: string,
  vector?: { model: string; values: number[] },
  mode: RetrievalMode = "hybrid",
) {
  // The measured evaluation compares the two retrieval branches and their
  // fusion on the same corpus and cutoff. Production always uses the default
  // hybrid mode; the branch modes exist so the comparison cannot drift from
  // the query that actually serves Ask.
  const useVector = mode !== "keyword" && !!vector;
  const useKeyword = mode !== "vector";
  const compatible = useVector
    ? sql`
    vector_eligible as materialized (
      select s.document_id, s.version_id, s.ordinal, s.embedding
      from clearance.readable_publication p
        join clearance.document_passage s using (workspace_id, document_id, version_id)
      where p.workspace_id = ${workspace}::uuid and s.embedding_model = ${vector.model}
    ),
  `
    : sql.empty();
  const vectorBranch = useVector
    ? sql`
    select document_id, version_id, ordinal,
      row_number() over (order by distance, document_id, ordinal) as rank
    from (
      select authorized.*, embedding operator(public.<=>) ${JSON.stringify(vector.values)}::public.vector as distance
      from vector_eligible authorized
    ) ranked order by rank limit 18
  `
    : sql`select * from keyword where false`;
  const keywordRanks = sql`
    select document_id, version_id, ordinal, 1.0 / (60 + rank) score from keyword
  `;
  const semanticRanks = sql`
    select document_id, version_id, ordinal, 1.0 / (60 + rank) score from semantic
  `;
  const ranks =
    useKeyword && useVector
      ? sql`${keywordRanks} union all ${semanticRanks}`
      : useKeyword
        ? keywordRanks
        : semanticRanks;
  const rows = await tx.execute<Candidate>(sql`
    with terms as (
      select coalesce(string_agg(quote_literal(lexeme), ' | '), '')::tsquery as query
      from unnest(tsvector_to_array(to_tsvector('english', ${query}))) lexeme
    ), keyword as (
      select document_id, version_id, ordinal,
        row_number() over (order by relevance desc, document_id, ordinal) as rank
      from (
        select s.document_id, s.version_id, s.ordinal,
          ts_rank_cd(s.keyword, terms.query) +
          ts_rank(to_tsvector('english', p.title), terms.query) as relevance
        from clearance.readable_publication p join clearance.document_passage s
          using (workspace_id, document_id, version_id)
        cross join terms
        where p.workspace_id = ${workspace}::uuid and
          (s.keyword @@ terms.query or to_tsvector('english', p.title) @@ terms.query)
      ) ranked order by rank limit 18
    ), ${compatible} semantic as (${vectorBranch}),
    ranks as (
      ${ranks}
    ), fused as (
      select document_id, version_id, ordinal, sum(score) as score
      from ranks group by document_id, version_id, ordinal
      order by score desc, document_id, ordinal limit 12
    )
    select s.document_id as document, s.version_id as version, p.title, s.ordinal,
      s.heading_path as heading, s.paragraph_ids as paragraphs, s.body
    from fused f
      join clearance.readable_publication p on (p.document_id, p.version_id) = (f.document_id, f.version_id)
      join clearance.document_passage s on (s.workspace_id, s.document_id, s.version_id) =
        (p.workspace_id, p.document_id, p.version_id)
    where p.workspace_id = ${workspace}::uuid and s.ordinal = f.ordinal
    order by f.score desc, s.document_id, s.ordinal
  `);
  const refs = rows.flatMap((row) =>
    row.paragraphs.map((paragraph) => ({
      document: row.document,
      version: row.version,
      paragraph,
    })),
  );
  const details = await readSources(tx, workspace, refs);
  const evidence = new Map<string, { source: Citation; excerpt: string }>();
  let remaining = 9600;
  for (const row of rows) {
    for (const paragraph of row.paragraphs) {
      const key = sourceKey({
        document: row.document,
        version: row.version,
        paragraph,
      });
      const detail = details.get(key);
      if (!detail) continue;
      const { text, format } = detail;
      const { document, version, title } = row;
      const source = {
        document,
        version,
        title,
        paragraph,
        heading: detail.heading,
      };
      const searchable =
        format === "markdown"
          ? inlineParts(text)
              .map((part) => part.text)
              .join("")
          : text;
      const excerpt = splitLongText(searchable)
        .filter((fragment) => fragment && row.body.includes(fragment))
        .join("\n\n");
      const existing = evidence.get(key);
      if (!excerpt || existing?.excerpt.includes(excerpt)) continue;
      const excerptSize =
        excerpt.length +
        (existing ? 2 : source.title.length + source.heading.join(" ").length);
      if (excerptSize > remaining || (!existing && evidence.size >= 20))
        continue;
      remaining -= excerptSize;
      evidence.set(key, {
        source,
        excerpt: existing ? existing.excerpt + "\n\n" + excerpt : excerpt,
      });
    }
  }
  return [...evidence.values()];
}

export async function readSources(
  tx: Transaction,
  workspace: string,
  refs: readonly SourceRef[],
) {
  const sources = new Map<string, SourceDetail>();
  if (!refs.length) return sources;
  const rows = await tx.execute<{
    document: string;
    version: string;
    title: string;
    blocks: ContentBlock[];
    format: DocumentFormat;
    published: string;
    effective: string | null;
  }>(sql`
    select p.document_id as document, p.version_id as version, p.title, p.blocks, p.format,
      p.published_at::text as published, p.effective_on::text as effective
    from clearance.readable_publication p
    join (select distinct document, version
      from jsonb_to_recordset(${JSON.stringify(refs)}::jsonb) as r(document uuid, version uuid)
    ) r on (p.document_id, p.version_id) = (r.document, r.version)
    where p.workspace_id = ${workspace}::uuid
  `);
  for (const { blocks, ...row } of rows) {
    const wanted = new Set(
      refs
        .filter(
          (ref) => ref.document === row.document && ref.version === row.version,
        )
        .map((ref) => ref.paragraph),
    );
    let headings: { depth: number; text: string }[] = [];
    for (const block of blocks) {
      if (block.kind === "heading") {
        headings = headings.filter((heading) => heading.depth < block.depth);
        headings.push(block);
      } else if (wanted.has(block.id)) {
        const item = {
          ...row,
          format: block.kind === "code" ? ("text" as const) : row.format,
          paragraph: block.id,
          text: block.text,
          heading: headings.map((heading) =>
            inlineParts(heading.text)
              .map((part) => part.text)
              .join(""),
          ),
        };
        sources.set(sourceKey(item), item);
      }
    }
  }
  return sources;
}
