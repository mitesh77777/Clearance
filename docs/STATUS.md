# Project status

**12 December 2026 · Milestone 3 complete locally**

Ask combines PostgreSQL full-text search and compatible pgvector results using reciprocal rank fusion. Both branches rank only current readable publications. Sarvam EmbeddingGemma 2 produces 768-dimensional document and query vectors, and DeepSeek V4.1 Flash synthesizes authorized evidence. Ask streams claims with validated references, offers keyword matches during provider failures or budget exhaustion, and distinguishes incomplete guidance from service failures.

Juniper Studio has four fictional policies and employee, owner and Finance accounts. The employee can combine cab eligibility and filing guidance across public policies. Finance can also read its exception guide. Follow-ups retrieve fresh evidence using a temporary conversation bound to the workspace and identity. The source panel rechecks current access and shows the linked paragraph and dates. The local **Reindex for Ask** action uses the publication queue, preserving the active version until the replacement index is complete.

**Milestone 2 verification**

All four migrations applied to a fresh local pgvector database. All 15 unit tests and 10 database tests passed, including mixed-model reindexing, permission-filtered hybrid retrieval, citation revocation, invalid references, provider fallback and concurrent budget reservations. Formatting, lint, TypeScript and the Webpack production build passed.

Sarvam’s live catalog returned both requested models. The four fictional policies published six passages with live 768-dimensional vectors. Live DeepSeek answers cited the travel policy and expense handbook for weekend cab eligibility, then resolved the lost-receipt follow-up. A separate live Finance answer cited the restricted exception guide. The employee and owner both received an unavailable response for that exact citation. The source panel was inspected at 1280 × 800 and 360 × 740, with keyboard focus return and conversation reset verified.

All three Chromium checks passed at 1280 × 800. The 360 × 740 run exposed inconsistent editor reads during index activation. The editor now reads current publication and version history in one database snapshot, and all three narrow checks passed on the production rebuild. The browser journey covers keyboard citation inspection and return, conversation reset, insufficient evidence, and owner denial outside the document audience.

**Milestone 1 foundation**

Clearance supports verified founder onboarding, colleague invitations, team membership and explicit publishing grants. The Library searches published titles and policy text using current workspace and audience membership. Its reader shows ownership, audience, publication and effective dates, with links to exact paragraphs. Document owners and assigned publishers have a separate workspace for drafts, preview, publication and version history.

Publication uses a durable, leased PostgreSQL queue. A replacement becomes readable with its complete keyword and vector index. Failed first publications stay out of the Library. A failed replacement preserves the current publication. Withdrawal revokes reader access immediately and cancels any pending activation. The database runtime and worker roles have separate privileges.

**Milestone 1 verification**

All three migrations applied to a fresh local pgvector database. All 15 unit tests and 8 database tests passed. The database suite covered invitation and tenant isolation, restricted search and paragraph links, publisher authorization, failed initial and replacement indexing, audience changes, retry, expired leases and stale completion after withdrawal. A production startup smoke test also completed a queued job without a browser request.

All six Playwright checks passed in Chromium at 1280 × 800 and 360 × 740. The owner-to-colleague journey published different policies under the same title in two workspaces. It also checked search, Markdown preview safety, paragraph focus, denial for a workspace owner outside the audience and session access after revocation. Sign-up, People, the Library, the editor and the reader were inspected from screenshots at both widths. The formatting check, lint, TypeScript and the Next.js production build using Webpack passed locally.

**Visual refinement**

The public landing page and responsive workspace use the selected Clearance identity, with local Newsreader and Inter fonts. Ask now presents validated claims with inline citations and source rows, an inline desktop inspector, a phone source sheet, follow-up suggestions and a composer that stays in view. The public preview is explicitly fictional. Demo, evaluation and automated gap intake remain unreleased.

Inspected Chromium captures at 1440 px and 390 px and checked reflow from 320 px to 1440 px. All six Chromium regression checks passed at 1280 × 800 and 360 × 740, covering citation activation, unavailable sources, focus return, composer visibility and workspace switching. All 15 unit tests and 10 isolated PostgreSQL tests passed, along with formatting, lint, TypeScript and the Webpack production build. The captures and browser tests used fictional data and the local deterministic adapter.

**Local one-click demo**

The landing page offers **Try Clearance** when the operator enables the loopback demo. The action signs in a disposable, read-only member of Juniper Studio and opens Ask directly. The account uses the ordinary session, sign-in throttle, workspace AI budget, readership checks, citation lookup and temporary follow-up state. It cannot create a workspace, accept an invitation, open another workspace or reach People. The demo is enabled only when `CLEARANCE_LOCAL_DEMO=1`, the fictional workspace ID matches, and both the application origin and the database host are loopback. The public site keeps the interactive demo unavailable.

The interrupted integration had two concrete defects. The global `Referrer-Policy: no-referrer` makes Chromium serialise the Origin of a same-origin form submission as `null`, so the demo route rejected every browser entry with 403; it now trusts Fetch Metadata `Sec-Fetch-Site: same-origin` and keeps the Origin check for non-browser clients. Next.js development also blocked `127.0.0.1` dev resources, which prevented hydration of the Ask composer; `allowedDevOrigins` now permits the loopback origin.

Verified in Chromium at 1440 × 900 and 390 × 844: landing → Try Clearance → Ask → live Sarvam answer → citation inspector → follow-up, with no console errors and no horizontal overflow. Keyboard focus and Enter open the demo. The demo account was denied another workspace and People (404), could not sign up or sign in with a wrong password, and a signed-in non-demo visitor received the active-session notice. Sign-out returned to the landing page. The seed script re-ran idempotently against the existing sample workspace.

**Milestone 3 knowledge gaps**

A member can report an unresolved question from Ask. The review dialog shows the exact question and the owner of a readable document, allows the question to be edited, and shares only that question and document. The Gaps workspace lists the member’s submissions and the owner’s assigned inbox. The owner starts review, revises and publishes through the existing editorial path, then verifies the saved question under the submitter’s current access.

Verification reuses the existing retrieval, citation validation and AI budget. The owner sees the result only when every contributing passage is readable to them. Otherwise the gap moves to submitter review: the submitter sees the result under their own access and confirms resolution or returns it. A failed verification, a departed submitter or changed access leaves the gap unresolved. The verification result stores only validated claims and citations; the conversation token, raw provider traffic and degraded-search excerpts are not retained. Row-level security limits the result to the submitter and, when inspectable, the recipient. The read-only demo cannot submit gaps and does not show the Gaps navigation.

**Milestone 3 verification**

The fifth migration applied to the local pgvector database. All 17 unit tests and 14 database tests passed. The database suite covered the complete gap journey, restricted evidence behind submitter review, access changes, a departed submitter, provider failure, duplicate and invalid submissions, tenant isolation and direct runtime-role denial. All 8 Chromium checks passed at 1280 × 800 and 360 × 740, including the complete Ask → gap → owner revision → publication → verification → resolution journey at both widths. Formatting, lint, TypeScript and the production build passed.

The local journey used the deterministic adapter. The employee submitted an unresolved sabbatical question, the owner published a revision, verified it and resolved the gap, and the employee saw the resolved result. The restricted path used the Finance fixture: the owner verified under Finance’s access, could not inspect the restricted evidence, and the Finance submitter confirmed the result. The demo account remained read-only.

**Milestone 3 administration and customer onboarding**

The approved customer journey runs end to end locally: founder admission, verified registration, workspace creation, team setup, employee invitation and acceptance, first document publication and first answer. The founder who creates a workspace can publish the first document to Everyone without a separate self-grant; delegated publishing remains an explicit membership change.

Workspace settings cover the workspace name, ownership, the shared daily AI allowance and recent administrative changes. Owners and admins can rename the workspace. Only the owner can transfer ownership; the previous owner becomes an admin, and the loopback demo account cannot become an owner. Rename and transfer are audited and appear in Activity. The settings view reports the workspace and shared ledger against the same limits used for reservations.

**Milestone 3 administration verification**

The sixth migration applied to the local pgvector database. All 17 unit tests and 16 database tests passed. The database suite covered rename authority, invalid names, usage visibility, ownership transfer, the previous owner becoming an admin, demo-account denial, direct runtime-role denial and concurrent transfers keeping exactly one owner. Database files now run sequentially because they share one PostgreSQL instance and one global index queue.

All 10 Chromium checks passed at 1280 × 800 and 360 × 740, including the complete registration → verification → workspace → team → invitation → publication → first answer journey, invitation revocation taking effect on the next request, and the settings, rename, ownership transfer and activity checks. Formatting, lint, TypeScript and the production build passed. [README](../README.md#try-the-complete-customer-journey-locally) lists the manual steps for the same journey.

**Next**

Milestone 3 is complete locally. The public demo, measured evaluation, live email and customer deployment remain in the roadmap. Live processing is confined to the fictional loopback workspace until the [customer pilot gates](../PLANS.md#5-open-the-invite-only-customer-pilot) are satisfied.
