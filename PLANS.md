# Implementation roadmap

Each milestone ends with an observable user journey. The IDs below refer to the [product requirements](docs/product/PRD.md). Record completed evidence in [status](docs/STATUS.md).

## 1. Onboard two isolated workspaces and publish a handbook

**A1, A2, P1, P2, M1 foundation.** Build verified sign-in, founder admission, workspace/team setup, colleague invitations, publisher delegation, a text/Markdown editor, atomic indexing and a readable Library. Use a mail sink and deterministic embeddings locally.

- Two workspaces publish different text under the same title. An invited colleague opens only their workspace’s eligible paragraphs. Direct links, search and counts respect team access. Owners without audience membership also receive the unavailable state.
- A verified matching email can consume an invitation once. Wrong-email, expired, revoked and concurrent attempts grant no extra membership.
- A failed first publish exposes zero passages. A failed replacement keeps the old text available. Retry succeeds, and a stale worker cannot undo a later withdrawal.
- Run policy and publication checks against PostgreSQL as the runtime role. Cover the owner-to-colleague journey in Playwright.

## 2. Answer the weekend-cab question with inspectable evidence

**Q1, Q2, O1.** Add hybrid retrieval, structured answers, source inspection and budget controls.

- The employee receives the supported eligibility and receipt guidance. Finance can also receive the exception guidance. Check the provider-bound passages and rendered response for restricted content. Every substantive displayed claim opens its supporting version and paragraph.
- After replacement, revocation or withdrawal, reopening an old citation respects current access and version state. On desktop and mobile, inspecting a source preserves the reader’s place.
- Simulate insufficient evidence, malformed output, embedding/generation outages and concurrent requests at the daily cap. Confirm the correct status, bounded spend and usable authorized keyword results.

## 3. Close a knowledge gap and finish pilot administration

**G1, G2, M1.** Complete submission review, owner inbox, revision, verification, people/teams and workspace settings.

- A member reviews and sends the unresolved cab question. The recipient publishes an employee-visible revision, then verifies the saved question under the member’s current readership.
- Exercise both the owner-review and submitter-confirmation paths, permission changes during verification and a removed submitter. No owner view exposes evidence outside the owner’s readership. A failed verification leaves the item unresolved.
- Exercise invite revocation, membership removal and publishing delegation through the UI. Confirm changes take effect on the next request and appear in authorized administrative activity.

## 4. Release the public demo and measured evaluation

**D1.** Use an isolated synthetic deployment. Demonstrate a live answer within its budget and a clearly labelled, persona-appropriate recorded example after exhaustion. Verify the demo has no customer credentials and switching personas clears the previous answer.

**Public demo — complete locally.** The demo runs as a separate process against `clearance_demo` with its own migrator, app and indexer roles, origin, session secret and cookie prefix. The app role is read-only for workspace data and cannot execute customer write or Ask-reservation functions. One-click entry, live answers, follow-ups, citations, persona switching, recorded fallback, budgets, rate limits and abuse controls are implemented and verified. See [status](docs/STATUS.md#milestone-4-public-demo).

**Measured evaluation — complete locally.** The frozen dataset has 33 hand-reviewed English cases: 29 primary cases across exact names, paraphrases, multi-document, partial, insufficient, permission-sensitive and adversarial questions, plus 4 follow-ups. Each case names the persona, expected status, required facts, supporting paragraphs and forbidden content. Keyword, vector and hybrid retrieval were compared on the same corpus and cutoff. Deterministic tests cover citation validity, permissions, cross-workspace and cross-session isolation, injection, concurrent budget enforcement, demo rate limits and recorded fallback. The bounded live run consumed 322 of the 360 daily workspace credits and measured answer coverage, abstention, follow-ups, persona permissions, injection resistance, latency and token usage. All hard gates and quality thresholds passed; four defects were fixed and the affected evaluations rerun. See the [measured evaluation report](docs/evaluation/REPORT.md) for the corpus revision, models, run date, per-case results, limitations, remaining risks and reproduction steps.

**Public deployment — complete.** The isolated demo is live at <https://clearance.up.railway.app> on Railway Free and Neon Free, at $0/month. The application runs as a separate Railway service against a dedicated Neon project with the same three demo roles and read-only runtime boundary as the local demo. The fictional workspace is seeded and pre-indexed with live Sarvam embeddings; the continuous index worker is disabled so the service sleeps when idle. The production smoke test covered one-click entry, a live cited answer, citation inspection, a follow-up, Finance and Employee persona isolation, recorded fallback under budget exhaustion, Ask/Library-only navigation, closed registration and denial of People, Settings, workspace creation and the local mail sink. Provisioning, environment, restart, rollback and cost controls are in the [deployment guide](docs/deployment.md).

## 5. Open the invite-only customer pilot

An outside owner completes onboarding without developer help, invites a colleague and observes a supported answer with a working citation. Verify recovery via an external mailbox. Exercise indexing restart, real quota enforcement and a restore to an isolated database. Check content and access controls after replaying required deletions and revocations.

Before admitting customer data, approve the host and worker, email delivery, operational retention, recovery objectives, usage caps and external processor settings against the zero-budget constraint. Keep the public synthetic demo available independently if these gates remain open.
