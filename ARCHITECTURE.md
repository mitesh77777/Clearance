# Clearance architecture

Clearance is a hosted knowledge desk for company policies. One application owns identity, publishing, evidence retrieval and gap resolution. The [PRD decision record](docs/product/PRD.md#approved-decisions--10-december-2026) governs product behavior. [PLANS.md](PLANS.md) defines the release gates.

## Runtime and boundaries

Use Next.js App Router, strict TypeScript and Tailwind with Radix/shadcn primitives. Server components, actions and route handlers call server-only domain operations. Use Better Auth for verified identity, sessions and recovery. Keep one membership authority in PostgreSQL. Any enabled auth-plugin endpoint that changes membership must enforce the same admission and delegation rules as the UI.

| Module | Owns |
|---|---|
| Identity and workspace | Founder admission, verified invitations, memberships, teams, delegated publishing authority, settings and administrative audit events |
| Documents | Markdown intake, drafts, editorial assignments, audience checks, immutable versions, indexing jobs and publication |
| Ask | Authorized search, evidence selection, provider adapters, daily budget reservations, validated claims and citation lookup |
| Gaps | Reviewed submissions, explicit recipients, owner inbox, revision verification and submitter confirmation |

Use Drizzle migrations and PostgreSQL with full-text search and pgvector. Neon is the intended hosted database. A worker from the same codebase runs durable indexing jobs recorded in PostgreSQL. Wake the worker on publication and ensure a host-supported retry mechanism can recover abandoned jobs without user traffic. Development and CI use local PostgreSQL with pgvector, a local mail sink and deterministic AI adapters. Sarvam generation and embedding adapters are independently switchable.

## Data model and access

| Records | Relationships and constraints |
|---|---|
| User, session, workspace, membership, invite | A user can join different workspaces. Membership is unique per user and workspace. Founder admission gates workspace creation. Member invitations bind workspace, email, expiry and single-use state. Verify email and consume an invitation atomically with membership creation. |
| Team, team membership, publisher delegation | Teams belong to a workspace. A person can belong to several. Bind each publisher’s allowed audiences explicitly, including permission to publish to everyone. |
| Document, assignment, draft, version, passage, index job | The document owns the current audience and active-version pointer. The version owns frozen text, publication metadata and paragraph anchors. Search chunks map to those anchors. Each index job targets one frozen candidate. |
| Gap, usage reservation, audit event | A gap binds a submitter, reviewed question, recipient and status. A reservation accounts for bounded provider use. Audit access-management and editorial changes using identifiers and necessary metadata. |

Carry workspace identity through tenant-owned records and composite foreign keys. Use a single server-side relation for readable publications: current workspace member, active publication, and either workspace-wide audience or membership of at least one selected team. Use this relation before ranking and limiting results in **each** retrieval branch, and for Library, citations, previews and suggestions. Expose only permitted metadata in counts, errors and admin views.

Use PostgreSQL row-level security as a backstop. Use a non-owner runtime role without RLS bypass, a separate migration role, and transaction-local actor/workspace context on the same connection as protected queries. Missing context denies access. Exclude private responses from shared caches. Verify isolation with reused connections. [PostgreSQL row security](https://www.postgresql.org/docs/current/ddl-rowsecurity.html) · [Neon pooling](https://neon.com/docs/connect/connection-pooling)

Owners and admins manage membership with an audit trail. Their roles grant no readership override. Editing an assigned document is a separate operation and includes authorized historical editorial access. Enforce audience delegation on the server. Narrowing takes effect immediately. A widening requested alongside revised text takes effect with that version, so an older text never becomes visible to the wider audience by accident.

## Publishing and source inspection

1. Paste plain text or upload size-bounded UTF-8 Markdown. Render a safe preview with remote resources disabled. Validate owner, audience and editorial authority.
2. Freeze a candidate and enqueue its job in one transaction. Stage paragraphs, heading paths, full-text entries and embeddings, recording embedding model and dimensions. Use stable paragraph IDs within a version. Represent policy effective date separately from publication time.
3. A worker claims a time-limited lease and indexes idempotently. Activate only after both hybrid indexes are complete. In one transaction check the candidate, expected revision, current publishing authority and withdrawal state, then switch the active pointer. Retry or stale completion cannot publish a superseded candidate.
4. An indexing failure leaves the previous publication readable. A failed first publication remains invisible. Withdrawal immediately invalidates employee access and pending activation. An embedding outage leaves a candidate pending or failed with retry while existing publications still support keyword search.
5. A citation identifies a version and paragraph. Opening it rechecks readership and active version. A stale link can offer the current publication if independently authorized. Immutable historical versions remain available through the editorial path within the agreed retention period.

## Answers and gap verification

Retrieve full-text and exact-vector candidates from readable publications, combine ranks, deduplicate overlapping passages and bound context size. Benchmark exact search before adding an approximate index. Keep model and preprocessing versions consistent between indexed passages and query vectors.

Treat source text as untrusted evidence. Request claims paired with supplied passage IDs plus any unresolved question parts. Validate the response, resolve references server-side and recheck access before provider dispatch and answer delivery. Render supported portions of a partial answer. Identify conflicts with citations to both sources. Invalid output or provider failure returns authorized keyword results and a service status. An empty evidence set produces an insufficient-evidence state. Citation validity is machine-checkable. Factual support is also evaluated by human review.

Reserve a bounded cost atomically before each provider call. Cap generation daily by workspace and globally, account for embedding and retry costs, and reconcile usage once. Use a separate demo allowance and visitor throttling. Keep ordinary questions and answers transient.

Locally, each accepted reservation charges the maximum fixed credit amount for its bounded request, including failed calls. The UTC day ledger uses 360 credits per workspace and 1,200 globally. Query embedding costs 1 credit, a publication batch of up to 24 passages costs 2, contextual rewrite costs 6, and generation costs 12. No provider traffic is sent when a reservation is denied. The browser holds an encrypted short-lived conversation token for up to five preceding turns. It binds user questions and source references to the current actor and workspace, and the server rechecks those sources before reuse.

A gap submission previews the exact question and a visible recipient, such as the owner of a readable document. Verification binds the responsible owner, saved question and original submitter to one operation. Retrieve under the submitter’s current access. Show the result to the owner only if they can inspect every contributing passage. Otherwise the submitter reviews it and confirms resolution. Recheck access on review. A departed submitter or provider failure leaves the gap unresolved.

## Demo and customer release

Deploy the public demo with a synthetic corpus, separate database, credentials and cookie scope. Expose persona switching only there. Live calls use an independent capped budget. If unavailable, offer labelled recorded examples for the selected persona and example question, with working synthetic citations. Arbitrary visitor questions can fall back to authorized keyword results.

The local implementation runs the demo as a second process against `clearance_demo`. The demo database has its own migrator, app and indexer roles; the customer roles have no CONNECT privilege on it and the demo roles have no CONNECT privilege on the customer database. The demo app role receives SELECT on the synthetic publication tables and EXECUTE only on the read, demo-entry, demo-request and demo-reservation functions. Its row-level policies are separate from the customer policies. The demo entry sets a signed HttpOnly visitor key; the address is stored only as an HMAC. The demo budget, visitor window and request limits are enforced in PostgreSQL before provider dispatch. Recorded examples are resolved against the current readable publication under the visitor’s readership and are withheld if any cited passage is not readable.

Customer release depends on a commercially suitable host, recoverable worker execution, working verification/recovery email, quota enforcement and an exercised encrypted backup restore. Before sending customer passages for indexing or questions for inference, verify both endpoints’ training, retention, region and applicable terms, then obtain workspace-owner agreement. Define operational retention, deletion and recovery targets before admission. Restore testing must cover later revocations and deletions before reopening access. Current provider limits and account settings require a launch-time check. [Sarvam data retention](https://docs.sarvam.ai/api/platform/data-retention) · [Neon limits](https://neon.com/pricing)
