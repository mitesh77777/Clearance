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

**Measured evaluation — remaining.** Freeze around **30 hand-reviewed English questions** spanning exact names, paraphrases, multi-document, partial, insufficient, permission-sensitive and adversarial cases. Label each with persona, expected answerable parts and supporting paragraphs. Run keyword, vector and hybrid retrieval on the same corpus at the same cutoff. Report retrieval recall, citation validity, claim support and answer coverage with denominators, failures and limitations. Include corpus revision, model/settings, run date and reproduction steps. Any observed unauthorized disclosure blocks release.

## 5. Open the invite-only customer pilot

An outside owner completes onboarding without developer help, invites a colleague and observes a supported answer with a working citation. Verify recovery via an external mailbox. Exercise indexing restart, real quota enforcement and a restore to an isolated database. Check content and access controls after replaying required deletions and revocations.

Before admitting customer data, approve the host and worker, email delivery, operational retention, recovery objectives, usage caps and external processor settings against the zero-budget constraint. Keep the public synthetic demo available independently if these gates remain open.
