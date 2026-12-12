import { sql } from "drizzle-orm";
import {
  boolean,
  check,
  date as pgDate,
  integer,
  customType,
  foreignKey,
  index,
  jsonb,
  pgSchema,
  primaryKey,
  text,
  timestamp,
  unique,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";
import type { GapVerificationResult } from "../../gap-contract";

export const clearance = pgSchema("clearance");
const date = (name: string) => timestamp(name, { withTimezone: true });
const created = () => date("created_at").notNull().defaultNow();

export const user = clearance.table("auth_user", {
  id: text().primaryKey(),
  name: text().notNull(),
  email: text().notNull().unique(),
  emailVerified: boolean("email_verified").notNull().default(false),
  image: text(),
  createdAt: created(),
  updatedAt: date("updated_at").notNull().defaultNow(),
});

export const session = clearance.table(
  "auth_session",
  {
    id: text().primaryKey(),
    expiresAt: date("expires_at").notNull(),
    token: text().notNull().unique(),
    createdAt: created(),
    updatedAt: date("updated_at").notNull(),
    ipAddress: text("ip_address"),
    userAgent: text("user_agent"),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
  },
  (table) => [index().on(table.userId)],
);

export const account = clearance.table(
  "auth_account",
  {
    id: text().primaryKey(),
    accountId: text("account_id").notNull(),
    providerId: text("provider_id").notNull(),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    accessToken: text("access_token"),
    refreshToken: text("refresh_token"),
    idToken: text("id_token"),
    accessTokenExpiresAt: date("access_token_expires_at"),
    refreshTokenExpiresAt: date("refresh_token_expires_at"),
    scope: text(),
    password: text(),
    createdAt: created(),
    updatedAt: date("updated_at").notNull(),
  },
  (table) => [
    index().on(table.userId),
    unique().on(table.providerId, table.accountId),
  ],
);

export const verification = clearance.table(
  "auth_verification",
  {
    id: text().primaryKey(),
    identifier: text().notNull(),
    value: text().notNull(),
    expiresAt: date("expires_at").notNull(),
    createdAt: created(),
    updatedAt: date("updated_at").notNull().defaultNow(),
  },
  (table) => [index().on(table.identifier)],
);

export const founderAdmission = clearance
  .table(
    "founder_admission",
    {
      email: text().primaryKey(),
      expiresAt: date("expires_at").notNull(),
      consumedAt: date("consumed_at"),
    },
    (table) => [
      check(
        "founder_normalized_email",
        sql`${table.email} = lower(${table.email})`,
      ),
    ],
  )
  .enableRLS();

export const workspace = clearance
  .table("workspace", {
    id: uuid().primaryKey().defaultRandom(),
    name: text().notNull(),
    createdAt: created(),
  })
  .enableRLS();

export const membership = clearance
  .table(
    "membership",
    {
      workspaceId: uuid("workspace_id")
        .notNull()
        .references(() => workspace.id),
      userId: text("user_id")
        .notNull()
        .references(() => user.id),
      role: text({ enum: ["owner", "admin", "member"] })
        .notNull()
        .default("member"),
      publishEveryone: boolean("publish_everyone").notNull().default(false),
      createdAt: created(),
    },
    (table) => [
      primaryKey({ columns: [table.workspaceId, table.userId] }),
      index().on(table.userId),
      check(
        "membership_role",
        sql`${table.role} in ('owner', 'admin', 'member')`,
      ),
      uniqueIndex()
        .on(table.workspaceId)
        .where(sql`${table.role} = 'owner'`),
    ],
  )
  .enableRLS();

export const team = clearance
  .table(
    "team",
    {
      workspaceId: uuid("workspace_id")
        .notNull()
        .references(() => workspace.id),
      id: uuid().notNull().defaultRandom(),
      name: text().notNull(),
      createdAt: created(),
    },
    (table) => [
      primaryKey({ columns: [table.workspaceId, table.id] }),
      uniqueIndex("team_workspace_name").on(
        table.workspaceId,
        sql`lower(${table.name})`,
      ),
    ],
  )
  .enableRLS();

export const teamMember = clearance
  .table(
    "team_member",
    {
      workspaceId: uuid("workspace_id").notNull(),
      teamId: uuid("team_id").notNull(),
      userId: text("user_id").notNull(),
    },
    (table) => [
      primaryKey({ columns: [table.workspaceId, table.teamId, table.userId] }),
      foreignKey({
        columns: [table.workspaceId, table.teamId],
        foreignColumns: [team.workspaceId, team.id],
      }).onDelete("cascade"),
      foreignKey({
        columns: [table.workspaceId, table.userId],
        foreignColumns: [membership.workspaceId, membership.userId],
      }).onDelete("cascade"),
    ],
  )
  .enableRLS();

export const publisherTeam = clearance
  .table(
    "publisher_team",
    {
      workspaceId: uuid("workspace_id").notNull(),
      teamId: uuid("team_id").notNull(),
      userId: text("user_id").notNull(),
    },
    (table) => [
      primaryKey({ columns: [table.workspaceId, table.teamId, table.userId] }),
      foreignKey({
        columns: [table.workspaceId, table.teamId],
        foreignColumns: [team.workspaceId, team.id],
      }).onDelete("cascade"),
      foreignKey({
        columns: [table.workspaceId, table.userId],
        foreignColumns: [membership.workspaceId, membership.userId],
      }).onDelete("cascade"),
    ],
  )
  .enableRLS();

export const invitation = clearance
  .table(
    "invitation",
    {
      workspaceId: uuid("workspace_id")
        .notNull()
        .references(() => workspace.id),
      id: uuid().notNull().defaultRandom(),
      email: text().notNull(),
      tokenHash: text("token_hash").notNull().unique(),
      expiresAt: date("expires_at").notNull(),
      consumedAt: date("consumed_at"),
      revokedAt: date("revoked_at"),
      createdAt: created(),
    },
    (table) => [
      primaryKey({ columns: [table.workspaceId, table.id] }),
      check(
        "invite_normalized_email",
        sql`${table.email} = lower(${table.email})`,
      ),
      uniqueIndex("one_open_invite")
        .on(table.workspaceId, table.email)
        .where(sql`${table.consumedAt} is null and ${table.revokedAt} is null`),
    ],
  )
  .enableRLS();

export const auditEvent = clearance
  .table(
    "audit_event",
    {
      id: uuid().primaryKey().defaultRandom(),
      workspaceId: uuid("workspace_id")
        .notNull()
        .references(() => workspace.id),
      actorId: text("actor_id")
        .notNull()
        .references(() => user.id),
      operation: text().notNull(),
      details: jsonb()
        .$type<Record<string, string | boolean | string[]>>()
        .notNull(),
      createdAt: created(),
    },
    (table) => [index().on(table.workspaceId, table.createdAt)],
  )
  .enableRLS();

const tsvector = customType<{ data: string }>({ dataType: () => "tsvector" });

export const document = clearance
  .table(
    "document",
    {
      workspaceId: uuid("workspace_id")
        .notNull()
        .references(() => workspace.id),
      id: uuid().notNull().defaultRandom(),
      ownerId: text("owner_id")
        .notNull()
        .references(() => user.id),
      createdAt: created(),
    },
    (t) => [primaryKey({ columns: [t.workspaceId, t.id] })],
  )
  .enableRLS();

export const documentEditor = clearance
  .table(
    "document_editor",
    {
      workspaceId: uuid("workspace_id").notNull(),
      documentId: uuid("document_id").notNull(),
      userId: text("user_id").notNull(),
    },
    (t) => [
      primaryKey({ columns: [t.workspaceId, t.documentId, t.userId] }),
      foreignKey({
        columns: [t.workspaceId, t.documentId],
        foreignColumns: [document.workspaceId, document.id],
      }).onDelete("cascade"),
      foreignKey({
        columns: [t.workspaceId, t.userId],
        foreignColumns: [membership.workspaceId, membership.userId],
      }).onDelete("cascade"),
    ],
  )
  .enableRLS();

export const documentDraft = clearance
  .table(
    "document_draft",
    {
      workspaceId: uuid("workspace_id").notNull(),
      documentId: uuid("document_id").notNull(),
      revision: integer().notNull().default(1),
      title: text().notNull(),
      source: text().notNull(),
      format: text({ enum: ["text", "markdown"] }).notNull(),
      effectiveOn: pgDate("effective_on"),
      everyone: boolean().notNull(),
      teamIds: uuid("team_ids").array().notNull(),
    },
    (t) => [
      primaryKey({ columns: [t.workspaceId, t.documentId] }),
      foreignKey({
        columns: [t.workspaceId, t.documentId],
        foreignColumns: [document.workspaceId, document.id],
      }).onDelete("cascade"),
      check("draft_format", sql`${t.format} in ('text', 'markdown')`),
      check(
        "draft_audience",
        sql`${t.everyone} = (cardinality(${t.teamIds}) = 0)`,
      ),
      check(
        "draft_bounds",
        sql`char_length(${t.title}) between 1 and 160 and octet_length(${t.source}) between 1 and 65536 and ${t.revision} > 0`,
      ),
    ],
  )
  .enableRLS();

export const documentVersion = clearance
  .table(
    "document_version",
    {
      workspaceId: uuid("workspace_id").notNull(),
      documentId: uuid("document_id").notNull(),
      id: uuid().notNull().defaultRandom(),
      revision: integer().notNull(),
      title: text().notNull(),
      source: text().notNull(),
      format: text({ enum: ["text", "markdown"] }).notNull(),
      effectiveOn: pgDate("effective_on"),
      blocks: jsonb().notNull(),
      createdAt: created(),
    },
    (t) => [
      primaryKey({ columns: [t.workspaceId, t.documentId, t.id] }),
      foreignKey({
        columns: [t.workspaceId, t.documentId],
        foreignColumns: [document.workspaceId, document.id],
      }).onDelete("cascade"),
      check(
        "version_blocks",
        sql`jsonb_typeof(${t.blocks}) = 'array' and jsonb_array_length(${t.blocks}) > 0`,
      ),
    ],
  )
  .enableRLS();

export const documentPublication = clearance
  .table(
    "document_publication",
    {
      workspaceId: uuid("workspace_id").notNull(),
      documentId: uuid("document_id").notNull(),
      versionId: uuid("version_id").notNull(),
      everyone: boolean().notNull(),
      teamIds: uuid("team_ids").array().notNull(),
      publishedAt: date("published_at").notNull(),
    },
    (t) => [
      primaryKey({ columns: [t.workspaceId, t.documentId] }),
      foreignKey({
        columns: [t.workspaceId, t.documentId, t.versionId],
        foreignColumns: [
          documentVersion.workspaceId,
          documentVersion.documentId,
          documentVersion.id,
        ],
      }).onDelete("cascade"),
      check(
        "publication_audience",
        sql`not ${t.everyone} or cardinality(${t.teamIds}) = 0`,
      ),
    ],
  )
  .enableRLS();

export const documentPassage = clearance
  .table(
    "document_passage",
    {
      workspaceId: uuid("workspace_id").notNull(),
      documentId: uuid("document_id").notNull(),
      versionId: uuid("version_id").notNull(),
      ordinal: integer().notNull(),
      headingPath: text("heading_path").array().notNull(),
      paragraphIds: text("paragraph_ids").array().notNull(),
      body: text().notNull(),
      searchText: text("search_text").notNull(),
      embedding: customType<{ data: string }>({
        dataType: () => "vector",
      })().notNull(),
      embeddingModel: text("embedding_model").notNull(),
      keyword: tsvector()
        .notNull()
        .generatedAlwaysAs(sql`to_tsvector('english'::regconfig, search_text)`),
    },
    (t) => [
      primaryKey({
        columns: [t.workspaceId, t.documentId, t.versionId, t.ordinal],
      }),
      foreignKey({
        columns: [t.workspaceId, t.documentId, t.versionId],
        foreignColumns: [
          documentVersion.workspaceId,
          documentVersion.documentId,
          documentVersion.id,
        ],
      }).onDelete("cascade"),
      index("passage_keyword").using("gin", t.keyword),
      check(
        "passage_embedding_dimensions",
        sql`(${t.embeddingModel} = 'local-sha256-v1' and public.vector_dims(${t.embedding}) = 32) or (${t.embeddingModel} = 'embeddinggemma-2-search-v1' and public.vector_dims(${t.embedding}) = 768)`,
      ),
    ],
  )
  .enableRLS();

export const gap = clearance
  .table(
    "gap",
    {
      workspaceId: uuid("workspace_id")
        .notNull()
        .references(() => workspace.id),
      id: uuid().notNull().defaultRandom(),
      submitterId: text("submitter_id")
        .notNull()
        .references(() => user.id, { onDelete: "cascade" }),
      recipientId: text("recipient_id")
        .notNull()
        .references(() => user.id, { onDelete: "cascade" }),
      documentId: uuid("document_id").notNull(),
      documentTitle: text("document_title").notNull(),
      question: text().notNull(),
      status: text({
        enum: ["submitted", "in_review", "awaiting_submitter", "resolved"],
      })
        .notNull()
        .default("submitted"),
      verificationState: text("verification_state", {
        enum: ["completed", "failed"],
      }),
      verificationFailure: text("verification_failure", {
        enum: ["insufficient", "unavailable", "budget", "changed"],
      }),
      ownerCanInspect: boolean("owner_can_inspect"),
      verificationAt: date("verification_at"),
      verificationBy: text("verification_by").references(() => user.id, {
        onDelete: "set null",
      }),
      submitterDecision: text("submitter_decision", {
        enum: ["confirmed", "rejected", "stale"],
      }),
      submitterDecidedAt: date("submitter_decided_at"),
      createdAt: created(),
      updatedAt: date("updated_at").notNull().defaultNow(),
      resolvedAt: date("resolved_at"),
      resolvedBy: text("resolved_by").references(() => user.id, {
        onDelete: "set null",
      }),
    },
    (t) => [
      primaryKey({ columns: [t.workspaceId, t.id] }),
      foreignKey({
        columns: [t.workspaceId, t.documentId],
        foreignColumns: [document.workspaceId, document.id],
      }).onDelete("cascade"),
      index("gap_submitter").on(t.workspaceId, t.submitterId, t.updatedAt),
      index("gap_recipient").on(t.workspaceId, t.recipientId, t.updatedAt),
      index("gap_status").on(t.workspaceId, t.status),
      check("gap_question", sql`char_length(${t.question}) between 1 and 800`),
      check(
        "gap_document_title",
        sql`char_length(${t.documentTitle}) between 1 and 160`,
      ),
      check(
        "gap_status",
        sql`${t.status} in ('submitted', 'in_review', 'awaiting_submitter', 'resolved')`,
      ),
      check(
        "gap_verification_state",
        sql`${t.verificationState} is null or ${t.verificationState} in ('completed', 'failed')`,
      ),
      check(
        "gap_verification_failure",
        sql`${t.verificationFailure} is null or ${t.verificationFailure} in ('insufficient', 'unavailable', 'budget', 'changed')`,
      ),
      check(
        "gap_verification_failure_state",
        sql`(${t.verificationState} = 'failed' and ${t.verificationFailure} is not null) or (${t.verificationState} is distinct from 'failed' and ${t.verificationFailure} is null)`,
      ),
      check(
        "gap_submitter_decision",
        sql`${t.submitterDecision} is null or ${t.submitterDecision} in ('confirmed', 'rejected', 'stale')`,
      ),
      check(
        "gap_submitter_decided",
        sql`(${t.submitterDecision} is null) = (${t.submitterDecidedAt} is null)`,
      ),
      check(
        "gap_resolution",
        sql`(${t.status} = 'resolved') = (${t.resolvedAt} is not null and ${t.resolvedBy} is not null)`,
      ),
    ],
  )
  .enableRLS();

export const gapVerification = clearance
  .table(
    "gap_verification",
    {
      workspaceId: uuid("workspace_id").notNull(),
      gapId: uuid("gap_id").notNull(),
      result: jsonb().$type<GapVerificationResult>().notNull(),
      outcome: text({
        enum: [
          "answered",
          "partial",
          "insufficient",
          "unavailable",
          "budget",
          "changed",
        ],
      }).notNull(),
      ownerCanInspect: boolean("owner_can_inspect").notNull(),
      verifiedBy: text("verified_by")
        .notNull()
        .references(() => user.id, { onDelete: "cascade" }),
      submitterDecision: text("submitter_decision", {
        enum: ["confirmed", "rejected", "stale"],
      }),
      decidedAt: date("decided_at"),
      createdAt: created(),
    },
    (t) => [
      primaryKey({ columns: [t.workspaceId, t.gapId] }),
      foreignKey({
        columns: [t.workspaceId, t.gapId],
        foreignColumns: [gap.workspaceId, gap.id],
      }).onDelete("cascade"),
      check(
        "gap_verification_outcome",
        sql`${t.outcome} in ('answered', 'partial', 'insufficient', 'unavailable', 'budget', 'changed')`,
      ),
      check(
        "gap_verification_result",
        sql`jsonb_typeof(${t.result}) = 'object' and octet_length(${t.result}::text) <= 200000`,
      ),
      check(
        "gap_verification_decision",
        sql`${t.submitterDecision} is null or ${t.submitterDecision} in ('confirmed', 'rejected', 'stale')`,
      ),
      check(
        "gap_verification_decided",
        sql`(${t.submitterDecision} is null) = (${t.decidedAt} is null)`,
      ),
    ],
  )
  .enableRLS();

export const aiUsage = clearance
  .table(
    "ai_usage",
    {
      day: pgDate().notNull(),
      workspaceId: uuid("workspace_id").references(() => workspace.id, {
        onDelete: "cascade",
      }),
      credits: integer().notNull(),
    },
    (t) => [
      unique("ai_usage_scope").on(t.day, t.workspaceId).nullsNotDistinct(),
    ],
  )
  .enableRLS();

export const indexJob = clearance
  .table(
    "index_job",
    {
      workspaceId: uuid("workspace_id").notNull(),
      documentId: uuid("document_id").notNull(),
      versionId: uuid("version_id").notNull(),
      requestedBy: text("requested_by")
        .notNull()
        .references(() => user.id),
      status: text({
        enum: ["queued", "indexing", "failed", "published", "superseded"],
      })
        .notNull()
        .default("queued"),
      leaseToken: uuid("lease_token"),
      leaseUntil: date("lease_until"),
      failure: text({ enum: ["embedding", "authority", "index"] }),
      publishedAt: date("published_at"),
      createdAt: created(),
    },
    (t) => [
      primaryKey({ columns: [t.workspaceId, t.documentId, t.versionId] }),
      foreignKey({
        columns: [t.workspaceId, t.documentId, t.versionId],
        foreignColumns: [
          documentVersion.workspaceId,
          documentVersion.documentId,
          documentVersion.id,
        ],
      }).onDelete("cascade"),
      index("index_job_ready")
        .on(t.createdAt)
        .where(sql`${t.status} in ('queued', 'indexing')`),
      check(
        "index_job_status",
        sql`${t.status} in ('queued', 'indexing', 'failed', 'published', 'superseded')`,
      ),
      check(
        "index_job_lease",
        sql`(${t.status} = 'indexing') = (${t.leaseToken} is not null and ${t.leaseUntil} is not null)`,
      ),
    ],
  )
  .enableRLS();

// Public demo ledgers. They exist in the shared schema but are reachable only
// through the demo SECURITY DEFINER functions granted to the demo app role.
export const demoVisitorUsage = clearance
  .table(
    "demo_visitor_usage",
    {
      day: pgDate().notNull(),
      visitor: text().notNull(),
      credits: integer().notNull(),
    },
    (t) => [primaryKey({ columns: [t.day, t.visitor] })],
  )
  .enableRLS();

export const demoRateLimit = clearance
  .table(
    "demo_rate_limit",
    {
      visitor: text().notNull(),
      windowStart: date("window_start").notNull(),
      credits: integer().notNull(),
    },
    (t) => [primaryKey({ columns: [t.visitor, t.windowStart] })],
  )
  .enableRLS();

export const demoEntryLog = clearance
  .table(
    "demo_entry_log",
    {
      ipHash: text("ip_hash").notNull(),
      windowStart: date("window_start").notNull(),
      count: integer().notNull(),
    },
    (t) => [primaryKey({ columns: [t.ipHash, t.windowStart] })],
  )
  .enableRLS();

export const demoRequestLog = clearance
  .table(
    "demo_request_log",
    {
      visitor: text().notNull(),
      windowStart: date("window_start").notNull(),
      count: integer().notNull(),
    },
    (t) => [primaryKey({ columns: [t.visitor, t.windowStart] })],
  )
  .enableRLS();
