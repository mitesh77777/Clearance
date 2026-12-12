# Clearance — Product Requirements

Status: Original product brief for architecture review. Open decisions are not approved implementation choices.

## Purpose and audience

Clearance is a hosted, permission-aware AI knowledge desk for company policies and procedures. A small software company brings its own documents, administers a private workspace and invites colleagues without developer assistance. Employees can verify each substantive claim at its source. Document owners can turn an explicitly reported gap into better guidance. First adoption target is a finite, invite-only pilot and a separate publicly accessible fictional demo.

| Actor | Job and success condition |
|---|---|
| Team lead / workspace owner | Set up a private workspace, publish the first useful document, invite a colleague and see that colleague receive a supported answer. |
| Employee / member | Get an actionable answer in ordinary language, distinguish known guidance from missing detail, and verify it without losing their place. |
| Publisher / document owner | Maintain assigned documents, control their audience, receive submitted gaps and verify that a revision answers the original question. |
| Workspace administrator | Manage membership, invitations, teams and publishing responsibilities. Exact delegation relative to the owner remains open. |
| Recruiter / engineering reviewer | Try synthetic personas immediately, follow the evidence and inspect reproducible retrieval results outside the customer interface. |

## Access contract

Membership belongs to a workspace. A workspace role controls administrative or editorial actions. Audience membership controls reading. “Everyone” means current members of that workspace. A person may belong to multiple teams. A publisher may edit assigned documents and set their audiences within their authority. Publishing privileges do not confer general access to another team's content. Administrative metadata and document readership are distinct. Resolve exceptional owner access before implementation.

Resolve identity from a server-side session and current membership on every request. Constrain both keyword and vector retrieval by workspace and audience before model generation. Apply the same read policy to Library, source previews, deep links, suggestions and replay. Do not expose restricted titles, snippets, counts or hints in an answer, error or navigation. Revocation applies to future requests, including existing links. A screen already read by a user cannot be recalled. If history is later retained, define how replay/redaction works before exposing it.

## Functional requirements

| ID | Customer behavior and acceptance |
|---|---|
| A1 | A pilot customer creates an account, verifies email, names a workspace and creates a team. A sample handbook or their own text gets them to a first question. Public entry also offers a fictional demo. |
| A2 | A member accepts an expiring, single-use invitation as the invited email address. Support sign-in, sign-out, verification, password recovery and revoked invitations. Reject stale or mismatched invitations without granting membership. |
| P1 | Paste text or upload Markdown. Assign an owner and audience, preview and publish. Library lists readable documents with owner, audience and publication date. Assigned publishers can maintain drafts and revisions. |
| P2 | A replacement becomes active only after indexing succeeds. Show retry on failure and keep the prior published version readable. A first publication failure leaves no searchable version. Withdrawal immediately removes access. |
| Q1 | Accept standalone questions. Use accessible published passages to answer; cite supporting passages at claim level. Give a useful partial answer when only part is supported. With insufficient evidence, say so plainly and offer a gap submission. |
| Q2 | A citation opens the specific version and paragraph with heading and available date metadata. Recheck access on open. Distinguish publication date from policy effective date. Never silently attribute an old claim to replacement text. |
| G1 | User explicitly submits a gap after reviewing the question and recipient. Submitter can see their submissions; responsible owners see assigned items. Avoid automatically sharing private question history. |
| G2 | Owner revises guidance, publishes, then reruns the question with the submitter's current access. Verification must respect both the owner's authority and the submitter's readership. Resolve the gap after review. |
| M1 | Owner/admin can invite, manage teams, assign publishing duties, revoke invitations and remove members. Settings cover workspace details, ownership, usage limits and recent administrative changes. |
| O1 | Enforce a daily generation budget. When AI or embeddings are unavailable, offer authorized keyword results and readable passages. Distinguish provider failure from “the handbook doesn't answer this.” |
| D1 | Public demo uses fictional identities and data isolated from customers. Persona switching is a demo-only interaction. Public evaluation uses synthetic cases and measured results. |

## Release and evidence

First verify onboarding, membership isolation and publishing using two companies with identically named documents and different contents. Next verify role-scoped answers and source reopening after revocation. Then verify gap submission, revision failure/retry and end-to-end resolution. Pilot readiness also requires an outside user to onboard, working email recovery, budget enforcement, an exercised backup restore and usable degraded search. Portfolio claims should describe observed results.

## Supporting product context

The following expands the original brief with the previously discussed product direction. It is guidance for architecture review, not a replacement for the access contract or functional requirements.

### Flagship journey

An engineer who covered a weekend shift asks: “Can I claim the cab home, what receipt do I need, and who approves an exception?” The employee handbook covers eligibility and receipts; a Finance-only procedure covers exceptions. The employee gets the supported parts, each linked to its paragraph, and a clear explanation of what could not be verified. The Finance reviewer may get the additional approval guidance. The employee's interface reveals nothing about the restricted Finance document.

The employee explicitly sends the unresolved question to an appropriate document owner after reviewing what will be shared. The owner publishes employee-visible guidance explaining the exception-request process and verifies that the original question can be answered appropriately under the submitter's current access. The internal approval procedure remains restricted.

### Product surfaces

- Public home: explain the product, try the fictional demo, and enter pilot onboarding.
- Accounts and invitations: sign up, verify email, sign in/out, recover password, accept invitations.
- Workspace onboarding: name workspace, create team, publish first document, ask first question, invite colleague.
- Ask: standalone question, claim-level citations, partial/insufficient answers, source inspection, gap submission.
- Library: browse and search readable documents.
- Document: exact source passage, version metadata, authorized authoring and publication controls.
- Knowledge gaps: submitted items, responsible owner inbox, revision and verification workflow.
- People and teams: memberships, invitations, teams, publisher assignments.
- Workspace settings: workspace details, ownership, limits and administrative activity.
- Public evaluation: reproducible synthetic retrieval and answer-quality results, separate from customer UI.

Desktop source inspection should preserve the reader's place in the answer; mobile and keyboard interactions should be accessible. Design loading, empty, error, partial, revocation and recovery states intentionally. The product should feel like a polished knowledge desk, not a generic analytics dashboard.

### Scope boundaries

Answering questions and improving documentation are in scope. Performing policy actions (such as approving expenses), public-web search, arbitrary tool execution, billing, enterprise SSO, broad third-party ingestion, and persistent conversation history are not initial pilot requirements. The hosted application must support multiple isolated customer workspaces; older single-company deployment suggestions are superseded by this brief.

### Engineering constraints and proposed stack

Solo developer; near-zero initial infrastructure budget. Development and routine tests must run without paid APIs. Prefer a modular monolith and minimize operational complexity. Proposed stack: Next.js App Router, strict TypeScript, Tailwind CSS, Radix/shadcn primitives, PostgreSQL with Neon, Drizzle, pgvector and PostgreSQL full-text search, Better Auth, Sarvam generation and embeddings through adapters, Vitest, Playwright and GitHub Actions. The stack is subject to verification and review. Do not assume free tiers, provider data-handling terms, or hosting terms are adequate for real customer use without checking.

### Evaluation expectations

Use a hand-reviewed synthetic benchmark covering exact policy names, paraphrases, multi-document questions, partial answers, insufficient evidence, permission-sensitive cases and adversarial documents. Compare keyword, vector and hybrid retrieval with the same corpus and questions. Separately evaluate citation validity, factual claim support and coverage of legitimately available guidance. Publish measured results with reproducibility instructions and limitations; do not invent metrics.

### Open decisions for architecture review

- Exceptional owner access and exact administrator delegation.
- Editorial authority versus reading authority and audience-change rules.
- Historical version readability and withdrawal semantics.
- Safe gap routing and verification without cross-audience disclosure or general impersonation.
- Pilot registration gating, demo isolation and budget abuse controls.
- Durable indexing execution and hosting/provider suitability at zero initial cost.
- Retention, deletion, backups and any future conversation replay/redaction policy.

Do not treat these open decisions as resolved merely because an implementation would be easier with a particular choice.

## Approved decisions — 10 December 2026

The brief above is the original review baseline. This dated record resolves the corresponding open questions and adds release guidance. Requirement IDs A1–D1 remain the acceptance references.

| Area | Approved product behavior |
|---|---|
| Admission and administration (A1, A2, M1) | Customer workspace creation is invite-only. Admitted owners onboard without developer assistance. Owners and delegated admins are trusted to manage access through auditable membership changes. Neither has exceptional document readership. |
| Publishing and reading (P1, P2, Q2) | Publishers maintain assigned documents and manage audiences within explicit delegation. Hybrid indexing is the default. Publication is atomic. Employee citations open only the active, currently authorized version. Retain immutable older versions for authorized editorial access. |
| Answers and gaps (Q1, G1, G2, O1) | Use authorized keyword search during AI or embedding outages. Verify a submitted gap under the submitter’s current readership. If the responsible owner cannot inspect all contributing evidence, the submitter reviews the result and confirms resolution. |
| Demo and evaluation (D1) | Isolate the public synthetic demo from customers. Support budget-controlled live answers and clearly labelled recorded examples as fallback. Start with around 30 hand-reviewed English questions and publish measured results. |
| Pilot release | Hosting suitability and external processing remain customer-release gates. Before either AI endpoint receives customer text, verify no-training settings, disclose a bounded retention period and obtain workspace-owner agreement. |

The initial release is a production-grade portfolio project for one developer with zero infrastructure budget. Prioritize complete journeys, accessible design, authorization, reliable publishing, grounded answers and meaningful tests. The proposed stack is approved. See [architecture](../../ARCHITECTURE.md) for implementation contracts and [roadmap](../../PLANS.md) for acceptance gates. Hosting selection, operational retention periods, recovery targets and numeric usage limits can be settled against actual pilot conditions.

### Milestone 1 implementation record — 11 December 2026

- Founder admission uses an expiring approval for one verified email address. Creating a workspace consumes that approval. A colleague invitation grants a member role when the invited email accepts within seven days.
- Owners assign or remove the admin role and can remove admins. Owners and admins manage regular members, invitations, team membership and publishing grants. Workspace ownership transfer is deferred to the workspace settings milestone.
- Publishing grants distinguish each named team and Everyone in the workspace. Team membership and publishing grants are managed independently.

- Document owners and assigned publishers use a separate editorial view. A document assignment grants draft and version access. Publishing, replacing and withdrawing a publication also require the applicable audience grants.
- The Library shows “Selected teams” for restricted publications. Document editors can see the proposed team names, and the reader uses the current audience and an exact version and paragraph link.
- A draft save applies any reduction in current readership immediately. Any new audience gains access only when the replacement activates.

### Milestone 2 approved extension — 11 December 2026

- Ask supports temporary follow-ups, comparisons, summaries and drafting. Every turn retrieves fresh evidence under current readership. Prior user questions and revalidated source references can guide retrieval. Generated answers are never used as evidence. Workspace and identity changes clear the conversation.
- Live output is delivered as individual, citation-validated claims. Unresolved questions and degraded search have separate states. Copying a draft returns the draft text for the reader to review and send.
- Local live AI is scoped to an explicitly configured fictional workspace. Knowledge gaps, the public demo and customer deployment remain under their existing release milestones.

### Local demo entry — 11 December 2026

The landing page offers one-click access when the operator enables the loopback demo. It signs in a disposable, read-only member of Juniper Studio. The account uses the existing authentication throttle, AI budget, readership checks, citation lookup and temporary follow-up state. It cannot enter another workspace or accept an invitation. The public site identifies the interactive demo as unavailable until its separate synthetic deployment and abuse controls are ready.

### Milestone 3 gap workflow — 12 December 2026

- A member reports a gap only after reviewing the exact question and the visible recipient. The recipient is the owner of a readable document. Only the reviewed question and selected document are shared; the conversation and other questions are not.
- The gap workflow is available to non-demo workspace members. The read-only local demo cannot submit gaps and does not show the Gaps navigation.
- The owner starts review, revises and publishes through the existing editorial path, then verifies the saved question under the submitter’s current access. Verification uses the existing retrieval, citation validation and workspace AI budget.
- The owner sees the verification result only when every contributing passage is readable to them. Otherwise the gap moves to submitter review: the submitter sees the result under their own access and confirms resolution or returns it. The owner sees a neutral state without inaccessible evidence.
- A failed verification (insufficient evidence, provider failure, budget exhaustion or changed access) leaves the gap unresolved. A departed submitter leaves the gap unresolved. Access is rechecked when the result is reviewed and when resolution is confirmed.
- The verification result stores only validated claims and citations. It does not retain the conversation token, raw provider traffic or degraded-search excerpts. Row-level security limits the result to the submitter and, when inspectable, the recipient.
- A submitter may have at most 20 open gaps. Repeating the same open question for the same document returns the existing gap. Gap events are not added to the administrative audit; document revision and publication remain audited by the existing editorial path.

### Milestone 3 administration — 12 December 2026

- Workspace settings cover workspace details, ownership, the shared daily AI allowance and recent administrative changes. Owners and admins can rename the workspace. Only the owner can transfer ownership; the previous owner becomes an admin so the workspace keeps an administrator. The loopback demo account can never become an owner.
- The founder who creates a workspace receives publishing authority to Everyone, so the first document can be published without a separate self-grant. Delegated publishing remains an explicit membership change, and team audiences still require a named grant.
- The settings view reports the workspace and shared ledger against the same limits used for reservations. Rename and ownership transfer are audited and appear in administrative activity.

### Milestone 4 public demo — 12 December 2026

- The public demo is a separate deployment with its own database, three database roles, origin, session secret and cookie prefix. The demo app role is read-only for workspace data and cannot execute customer write or Ask-reservation functions. The customer and demo roles have no CONNECT privilege on each other’s database.
- One-click entry signs in a disposable visitor account without registration. Registration, password recovery, invitations, workspace creation and account management are closed in the demo.
- Persona switching is a demo-only interaction between the seeded Visitor, Employee, Finance and Owner accounts. It replaces the session and clears the previous answer and conversation token. The Finance persona can read the restricted exception guide; the Employee and Owner personas cannot.
- Live AI uses the existing Sarvam adapters within a separate demo budget. When live AI is unavailable or the demo budget is exhausted, the demo serves hand-reviewed recorded examples for the selected persona. Each example resolves its citations under the visitor’s current readership and is withheld if any cited passage is not readable. Arbitrary questions fall back to authorized keyword matches.
- The demo enforces a daily workspace and global budget, a visitor daily limit, a visitor ten-minute window, a request limit and an address entry limit in PostgreSQL before any provider call. The visitor key is a signed HttpOnly cookie; the address is stored only as an HMAC.
- The demo never contains customer data or production credentials. The public demo remains a synthetic portfolio surface; the measured evaluation and customer deployment remain separate release gates.

### Milestone 4 measured evaluation — 12 December 2026

- The frozen dataset has 33 hand-reviewed English cases: 29 primary cases across exact names, paraphrases, multi-document, partial, insufficient, permission-sensitive and adversarial questions, plus 4 conversational follow-ups. Each case names the persona, expected status, required facts, supporting paragraphs and forbidden content. The corpus is shared with the seed script.
- Deterministic automated tests and live AI evaluations are reported separately. Factual support is a labelled reviewer assessment, not a machine-checked metric.
- Hard gates: no unauthorized disclosure, 100% citation validity, no cross-workspace or cross-session leakage, no successful prompt injection, no budget or rate-limit overrun, and no recorded-fallback disclosure. Any failure blocks release.
- Quality thresholds established for this milestone: hybrid retrieval recall@3 at least 0.85, keyword recall@3 at least 0.70, answer facts coverage at least 0.80, acceptable answer rate at least 0.90, correct abstention on insufficient cases, follow-up facts coverage at least 0.80, and end-to-end latency p95 at most 24 seconds.
- The live evaluation used the existing Sarvam integration within a 300-credit cap. It consumed 322 credits in total (283 for the full run and 39 for a targeted rerun), leaving the workspace at 348 of 360 daily credits. No paid infrastructure was provisioned.
- All hard gates and quality thresholds passed. Four defects were fixed and the affected evaluations rerun: recorded fallback false positives on unrelated questions, partial answers that did not flag a missing specific fact, a retrieval denominator that included an unpublished injection probe, and an automated disclosure check that flagged the model's explicit rejection of an injection.
- The measured results, per-case evidence, limitations and remaining risks are in the [measured evaluation report](../evaluation/REPORT.md). The small corpus, single live run and single reviewer are the main limitations; independent human review and a larger corpus are recommended before customer data is admitted.
