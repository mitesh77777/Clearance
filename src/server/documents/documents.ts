import { sql } from "drizzle-orm";
import { z } from "zod";
import { sarvamKey } from "../env";
import { sarvamEmbeddingModel } from "../ask/sarvam";
import {
  asActor,
  currentRole,
  WorkspaceError,
  type Transaction,
} from "../identity/workspaces";
import { demoSeed } from "../identity/local-demo";
import {
  parseDocument,
  type ContentBlock,
  type DocumentFormat,
} from "./content";

const uuid = z.uuid();
const userId = z.string().min(1).max(128);
const revision = z.number().int().positive();
const fields = z.object({
  title: z
    .string()
    .trim()
    .min(1)
    .max(160)
    .refine((value) => !value.includes("\0")),
  source: z
    .string()
    .refine(
      (value) =>
        value.trim() &&
        !value.includes("\0") &&
        Buffer.byteLength(value, "utf8") <= 65536,
    ),
  format: z.enum(["text", "markdown"]),
  effectiveOn: z.iso.date().nullable(),
  audience: z.enum(["everyone", "teams"]),
  teams: z.array(uuid).max(100),
  owner: userId.nullable(),
  editors: z.array(userId).max(100).nullable(),
});
export type DocumentInput = z.input<typeof fields>;

export class DocumentError extends Error {
  constructor(readonly reason: "conflict" | "invalid" | "denied") {
    super(reason);
  }
}

function workspaceKey(value: unknown) {
  const parsed = uuid.safeParse(value);
  if (!parsed.success) throw new WorkspaceError("unavailable");
  return parsed.data;
}

function problem(error: unknown): never {
  const cause = error instanceof Error ? error.cause : undefined;
  const code =
    cause && typeof cause === "object" && "code" in cause
      ? cause.code
      : undefined;
  if (code === "P1001") throw new DocumentError("invalid");
  if (code === "P1002") throw new DocumentError("denied");
  if (code === "P1003") throw new DocumentError("conflict");
  throw error;
}

export async function saveDocument(
  headers: Headers,
  workspace: string,
  target: string | null,
  expected: number | null,
  value: unknown,
) {
  const workspaceId = workspaceKey(workspace);
  const parsed = fields.safeParse(value);
  if (
    !parsed.success ||
    (target !== null &&
      (!uuid.safeParse(target).success ||
        !revision.safeParse(expected).success))
  ) {
    throw new DocumentError("invalid");
  }
  const input = parsed.data;
  const everyone = input.audience === "everyone";
  const teams = everyone ? [] : [...new Set(input.teams)];
  const blocks = parseDocument(input.source, input.format);
  if (
    (!everyone && !teams.length) ||
    blocks.length > 2000 ||
    !blocks.some((block) => block.kind !== "heading")
  ) {
    throw new DocumentError("invalid");
  }
  return asActor(headers, workspaceId, async (tx, _actorId, isDemo) => {
    if (isDemo && !demoSeed()) throw new DocumentError("denied");
    try {
      const [row] = await tx.execute<{ id: string }>(sql`
        select clearance.save_document(
          ${target}::uuid, ${expected}::integer, ${input.title}, ${input.source}, ${input.format},
          ${input.effectiveOn}::date, ${everyone}, array(select jsonb_array_elements_text(${JSON.stringify(teams)}::jsonb)::uuid),
          ${input.owner}, case when ${input.editors === null} then null
            else array(select jsonb_array_elements_text(${JSON.stringify(input.editors)}::jsonb)) end
        ) as id
      `);
      if (!row) throw new DocumentError("denied");
      return row.id;
    } catch (error) {
      problem(error);
    }
  });
}

export async function updatePublication(
  headers: Headers,
  workspace: string,
  target: string,
  expected: number,
  action: unknown,
) {
  const workspaceId = workspaceKey(workspace);
  const documentId = workspaceKey(target);
  const operation = z
    .enum(["publish", "retry", "withdraw", "reindex"])
    .safeParse(action);
  if (!revision.safeParse(expected).success || !operation.success)
    throw new DocumentError("invalid");
  return asActor(headers, workspaceId, async (tx, _actorId, isDemo) => {
    if (isDemo && !demoSeed()) throw new DocumentError("denied");
    try {
      if (operation.data === "reindex") {
        if (!sarvamKey(workspaceId, "embedding"))
          throw new DocumentError("denied");
        const [job] = await tx.execute<{ queued: boolean }>(sql`
          select clearance.reindex_publication(
            ${documentId}::uuid, ${expected}, ${sarvamEmbeddingModel}, true
          ) as queued
        `);
        if (!job?.queued) throw new DocumentError("conflict");
        return;
      }
      let blocks: ContentBlock[] | null = null;
      if (operation.data === "publish") {
        const [draft] = await tx.execute<{
          source: string;
          format: DocumentFormat;
          revision: number;
        }>(sql`
          select source, format, revision from clearance.document_draft
          where workspace_id = ${workspaceId}::uuid and document_id = ${documentId}::uuid
        `);
        if (!draft) throw new DocumentError("denied");
        if (draft.revision !== expected) throw new DocumentError("conflict");
        blocks = parseDocument(draft.source, draft.format);
      }
      await tx.execute(sql`
        select clearance.change_publication(
          ${documentId}::uuid, ${expected}, ${operation.data}, ${blocks ? JSON.stringify(blocks) : null}::jsonb
        )
      `);
    } catch (error) {
      problem(error);
    }
  });
}

type Publication = {
  document_id: string;
  version_id: string;
  everyone: boolean;
  published_at: string;
  owner_name: string;
  title: string;
  effective_on: string | null;
};

const metadata = sql`p.document_id, p.version_id, p.everyone, p.published_at::text, p.owner_name, p.title, p.effective_on::text`;

export async function library(
  headers: Headers,
  workspace: string,
  query: unknown,
  page: unknown,
) {
  const workspaceId = workspaceKey(workspace);
  const search = typeof query === "string" ? query.trim().slice(0, 160) : "";
  const pageNumber =
    typeof page === "string" && /^\d{1,5}$/.test(page)
      ? Math.max(1, Number(page))
      : 1;
  const pageSize = 20;
  return asActor(headers, workspaceId, async (tx, _actorId, isDemo) => {
    const role = await currentRole(tx);
    const [allowed] = await tx.execute<{ create: boolean; edit: boolean }>(sql`
      select clearance.can_create_document() as create, exists(select 1 from clearance.document_draft) as edit
    `);
    const rows = await tx.execute<Publication & { total: number }>(sql`
      with matched as (
        select ${metadata}
        from clearance.readable_publication p
        where p.workspace_id = ${workspaceId}::uuid and (
          ${search} = '' or strpos(lower(p.title), lower(${search})) > 0 or exists (
            select 1 from clearance.document_passage passage
            where (passage.workspace_id, passage.document_id, passage.version_id) = (p.workspace_id, p.document_id, p.version_id)
              and passage.keyword @@ websearch_to_tsquery('english', ${search})
          )
        )
      )
      select matched.*, (count(*) over ())::int as total from matched
      order by lower(title), document_id limit ${pageSize} offset ${(pageNumber - 1) * pageSize}
    `);
    return {
      documents: [...rows],
      search,
      pageNumber,
      pageSize,
      total: rows[0]?.total ?? null,
      // The public demo is read-only: no editorial or administrative actions.
      canCreate: isDemo ? false : (allowed?.create ?? false),
      canEdit: isDemo ? false : (allowed?.edit ?? false),
      canManage: isDemo ? false : role !== "member",
    };
  });
}

export async function readDocument(
  headers: Headers,
  workspace: string,
  target: string,
  version: unknown,
) {
  const workspaceId = workspaceKey(workspace);
  const documentId = workspaceKey(target);
  const versionId = version === undefined ? null : workspaceKey(version);
  return asActor(headers, workspaceId, async (tx) => {
    const [result] = await tx.execute<
      Publication & { blocks: ContentBlock[]; format: DocumentFormat }
    >(sql`
      select ${metadata}, p.format, p.blocks from clearance.readable_publication p
      where p.workspace_id = ${workspaceId}::uuid and p.document_id = ${documentId}::uuid
    `);
    if (!result) throw new WorkspaceError("unavailable");
    if (versionId && versionId !== result.version_id)
      return { stale: true as const };
    return { stale: false as const, ...result };
  });
}

type Choice = { id: string; name: string };
type Choices = {
  actorId: string;
  everyone: boolean;
  teams: (Choice & { granted: boolean })[];
  people: Choice[];
  publication: {
    id: string;
    title: string;
    revision: number;
    everyone: boolean;
    teamIds: string[];
    publishedAt: string;
    canChange: boolean;
  } | null;
};

export type Draft = {
  revision: number;
  title: string;
  source: string;
  format: DocumentFormat;
  effectiveOn: string | null;
  everyone: boolean;
  teams: string[];
  owner: string;
  editors: string[];
};

type JobStatus = "queued" | "indexing" | "failed" | "published" | "superseded";
type HistoryEntry = {
  id: string;
  revision: number;
  title: string;
  status: JobStatus;
  createdAt: string;
  publishedAt: string | null;
  failure: "authority" | "embedding" | "index" | null;
};

async function choices(tx: Transaction, documentId: string | null) {
  const [row] = await tx.execute<{ options: Choices | null }>(
    sql`select clearance.document_choices(${documentId}::uuid) as options`,
  );
  if (!row?.options) throw new WorkspaceError("unavailable");
  return row.options;
}

export async function getNewDocument(headers: Headers, workspace: string) {
  return asActor(headers, workspaceKey(workspace), (tx, _actorId, isDemo) => {
    if (isDemo) throw new WorkspaceError("unavailable");
    return choices(tx, null);
  });
}

export async function getEditorialList(headers: Headers, workspace: string) {
  const workspaceId = workspaceKey(workspace);
  return asActor(headers, workspaceId, async (tx, _actorId, isDemo) => {
    if (isDemo) throw new WorkspaceError("unavailable");
    await currentRole(tx);
    const [allowed] = await tx.execute<{ create: boolean }>(
      sql`select clearance.can_create_document() as create`,
    );
    const drafts = await tx.execute<{
      id: string;
      title: string;
      status: JobStatus | null;
    }>(sql`
      select draft.document_id as id, draft.title, j.status
      from clearance.document_draft draft
      left join lateral (
        select job.status from clearance.index_job job join clearance.document_version v
          on (v.workspace_id, v.document_id, v.id) = (job.workspace_id, job.document_id, job.version_id)
        where (v.workspace_id, v.document_id, v.revision) = (draft.workspace_id, draft.document_id, draft.revision)
        order by job.created_at desc limit 1
      ) j on true
      where draft.workspace_id = ${workspaceId}::uuid order by lower(draft.title), draft.document_id
    `);
    return { drafts: [...drafts], canCreate: allowed?.create ?? false };
  });
}

export async function getDocumentEditor(
  headers: Headers,
  workspace: string,
  target: string,
) {
  const workspaceId = workspaceKey(workspace);
  const documentId = workspaceKey(target);
  // The worker can activate a version between reads of the publication and its history.
  return asActor(
    headers,
    workspaceId,
    async (tx, _actorId, isDemo) => {
      if (isDemo) throw new WorkspaceError("unavailable");
      const options = await choices(tx, documentId);
      const [draft] = await tx.execute<Draft>(sql`
      select draft.revision, draft.title, draft.source, draft.format, draft.effective_on::text as "effectiveOn",
        draft.everyone, draft.team_ids as teams, doc.owner_id as owner,
        array(select e.user_id from clearance.document_editor e
          where (e.workspace_id, e.document_id) = (doc.workspace_id, doc.id)) as editors
      from clearance.document_draft draft join clearance.document doc
        on (doc.workspace_id, doc.id) = (draft.workspace_id, draft.document_id)
      where draft.workspace_id = ${workspaceId}::uuid and draft.document_id = ${documentId}::uuid
    `);
      if (!draft) throw new WorkspaceError("unavailable");
      const history = await tx.execute<HistoryEntry>(sql`
      select v.id, v.revision, v.title, j.status, v.created_at::text as "createdAt",
        j.published_at::text as "publishedAt", j.failure
      from clearance.index_job j join clearance.document_version v
        on (v.workspace_id, v.document_id, v.id) = (j.workspace_id, j.document_id, j.version_id)
      where v.workspace_id = ${workspaceId}::uuid and v.document_id = ${documentId}::uuid
      order by v.revision desc, v.created_at desc
    `);
      const canPublish =
        (options.publication?.canChange ?? true) &&
        (draft.everyone
          ? options.everyone
          : draft.teams.every((id) =>
              options.teams.some((team) => team.id === id && team.granted),
            ));
      const [access] = await tx.execute<{ readable: boolean }>(sql`
      select clearance.can_read_publication(${workspaceId}::uuid, ${documentId}::uuid) as readable
    `);
      const reindex =
        canPublish &&
        options.publication &&
        sarvamKey(workspaceId, "embedding") &&
        (
          await tx.execute<{ allowed: boolean }>(sql`
        select clearance.reindex_publication(
          ${documentId}::uuid, ${draft.revision}, ${sarvamEmbeddingModel}, false
        ) as allowed
      `)
        )[0]?.allowed;
      return {
        options,
        draft,
        history: [...history],
        canPublish,
        canRead: access?.readable ?? false,
        canReindex: !!reindex,
      };
    },
    { isolationLevel: "repeatable read" },
  );
}

export async function getEditorialVersion(
  headers: Headers,
  workspace: string,
  target: string,
  version: string,
) {
  const workspaceId = workspaceKey(workspace);
  const documentId = workspaceKey(target);
  const versionId = workspaceKey(version);
  return asActor(headers, workspaceId, async (tx, _actorId, isDemo) => {
    if (isDemo) throw new WorkspaceError("unavailable");
    const [row] = await tx.execute<
      HistoryEntry & {
        blocks: ContentBlock[];
        format: DocumentFormat;
        effectiveOn: string | null;
      }
    >(sql`
      select v.id, v.revision, v.title, v.blocks, v.format, v.effective_on::text as "effectiveOn",
        j.status, v.created_at::text as "createdAt", j.published_at::text as "publishedAt"
      from clearance.index_job j join clearance.document_version v
        on (v.workspace_id, v.document_id, v.id) = (j.workspace_id, j.document_id, j.version_id)
      where v.workspace_id = ${workspaceId}::uuid and v.document_id = ${documentId}::uuid and v.id = ${versionId}::uuid
    `);
    if (!row) throw new WorkspaceError("unavailable");
    return row;
  });
}
