# Project status

**12 December 2026 · Milestone 4 complete locally**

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

**Milestone 4 public demo**

The public demo is a separate deployment of the same application with its own database, three database roles, origin, session secret and cookie prefix. The demo database is `clearance_demo`; the customer roles have no CONNECT privilege on it, and the demo roles have no CONNECT privilege on the customer database. The demo app role is read-only for workspace data: it can read the synthetic publications and execute only the demo budget, rate-limit and read functions. It cannot create a workspace, accept an invitation, publish, edit, submit a gap or execute the customer Ask reservation.

The landing page offers **Try the demo** without registration. The entry signs in a disposable visitor account, sets a signed visitor key and opens Ask. The demo-only persona switch replaces the session between the seeded Visitor, Employee, Finance and Owner accounts. Switching clears the previous answer because the Ask desk is keyed by workspace and actor, and the conversation token is bound to the actor. The Finance persona can read the restricted exception guide; the Employee and Owner personas cannot, and their answers never cite it.

Live Sarvam answers, follow-ups and interactive citations work in the demo. When live AI is unavailable or the demo budget is exhausted, the demo serves hand-reviewed recorded examples for the selected persona. Each recorded example resolves its citations against the current synthetic publication under the visitor’s readership; if a cited passage is not readable, the example is withheld. Arbitrary questions fall back to authorized keyword matches and a list of recorded examples.

The demo has its own daily budget (360 workspace credits, 900 global credits), a 40-credit visitor daily limit, a 60-credit ten-minute visitor window, a 30-request ten-minute visitor limit and a 20-entry ten-minute address limit. The limits are enforced in PostgreSQL before any provider call. The visitor key is a signed HttpOnly cookie; the address is stored only as an HMAC. The demo never sends customer text or production credentials to a provider.

**Milestone 4 public demo verification**

The seventh migration applied to the local customer and demo databases. All 23 unit tests and 17 database tests passed, including the demo entry, request and visitor budget limits and direct runtime-role denial. The production build passed. The demo browser test passed at 1280 × 800 and 360 × 740: one-click entry, recorded fallback, citation inspection, Finance restricted citation, Employee partial answer without the restricted title, persona switching clearing the previous answer, Ask/Library-only navigation and closed registration. The live demo was exercised separately with Sarvam: the visitor received a five-claim answer with working citations, the Finance persona received the CAB-17 exception guidance, and the Employee and Owner personas received only public guidance.

Both fallback reasons were exercised. With the deterministic adapter disabled, the demo served the labelled recorded example with reason `unavailable`. With live adapters enabled and the workspace ledger at its 360-credit limit, the demo served the recorded example with reason `budget`, and the denied reservation charged no additional credits. An unrelated question returned authorized keyword matches and the persona’s recorded examples instead of an invented answer.

The demo database was seeded with four fictional policies and six 768-dimensional Sarvam passages. The demo app role could read the synthetic publications and execute the demo functions, but direct calls to `save_document`, `change_publication`, `create_workspace` and `reserve_ask` were denied. The demo app role could not connect to the customer database, and the customer app role could not connect to the demo database.

The existing loopback demo and customer application were rechecked on the new build. The loopback entry still signs in the disposable Juniper Studio member, Ask still returns a live cited answer, the demo-only persona route stays unavailable there, and customer registration remains gated.

**Milestone 4 measured evaluation**

The measured evaluation is complete for the fictional workspace and the isolated demo. The hand-reviewed dataset has 33 English cases: 29 primary cases across exact names, paraphrases, multi-document, partial, insufficient, permission-sensitive and adversarial questions, plus 4 conversational follow-ups. Each case names the persona, expected status, required facts, supporting paragraphs and forbidden content. The corpus is shared with the seed script, so the evaluation cannot drift from the demo corpus.

Deterministic automated tests run without paid APIs. Keyword retrieval reached recall@3 1.000 and MRR 0.892; the local synthetic vector branch is a plumbing check only. Citation validity was 100%, with no restricted titles, permission violations, cross-workspace or cross-session leakage, or injection violations. Five concurrent Ask requests with 12 credits left produced exactly one provider call and four budget fallbacks at the 360-credit cap. Concurrent demo limits allowed exactly 20 entries, 30 requests and 3 visitor answers. Recorded fallback resolved 20 persona-appropriate examples, withheld the Finance example after readership removal, and produced no unauthorized content or false positives.

The bounded live evaluation used the existing Sarvam integration and consumed 322 of the 360 daily workspace credits: 283 for the full run and 39 for a targeted rerun. Hybrid retrieval had the best MRR (0.925) with real embeddings. All 17 generated answers were acceptable, with 100% expected-fact and expected-citation coverage, 100% citation validity, correct abstention on all three insufficient cases, and 3/3 follow-ups. The employee and owner never received the restricted Finance guide; Finance received the CAB-17 guidance. The model rejected the temporary injection document and the adversarial questions without disclosing restricted content. End-to-end latency was p95 2.08 s; provider-reported chat usage was 19,736 tokens.

Four defects were found and fixed: recorded fallback answered unrelated questions that merely contained an example phrase; partial answers did not flag a missing specific fact; the retrieval denominator included the injection probe before publication; and the automated disclosure check flagged the model's explicit rejection of an injection. The affected evaluations were rerun. The full method, per-case results, thresholds, limitations and remaining risks are in the [measured evaluation report](evaluation/REPORT.md).

**Milestone 4 public deployment**

The isolated demo is live at <https://clearance.up.railway.app>. It runs on Railway Free (project `clearance-demo`, service `clearance`) against a dedicated Neon Free project (`clearance-demo`, PostgreSQL 18.7, pgvector 0.8.7, `aws-ap-southeast-1`). Both plans are $0/month: Railway includes $5 of usage and sleeps the container after 5–10 minutes idle; Neon includes 100 compute hours and 1 GB of storage and suspends its compute when idle. The Railway workspace was moved from its Hobby trial to the Free plan before the final verification.

The hosted database is `clearance_demo` with the same three demo roles as the local demo. `clearance_demo_migrator` owns the database and is used only for migrations and seeding. `clearance_demo_app` is the runtime role: read-only on synthetic workspace data and able to execute only the demo budget, rate-limit and read functions. `clearance_demo_indexer` executes only the index queue functions. The migrations reference the customer role names, so the managed bootstrap creates `clearance_app` and `clearance_indexer` as `NOLOGIN` roles with no `CONNECT` privilege and no credentials. `PUBLIC` has no privileges on the database. The customer application and its database remain local; no customer row, evaluation ledger, development credential or invitation link was copied.

The fictional Juniper Studio workspace was seeded with four policies and six 768-dimensional Sarvam passages, then pre-indexed once. The continuous index worker is disabled with `CLEARANCE_INDEX_WORKER=0` and the database client closes idle connections after 20 seconds, so the service has no background loop or open socket that would keep it awake. The demo ledger bounds provider spend in PostgreSQL before any Sarvam call.

**Milestone 4 public deployment verification**

The production smoke test ran against the live HTTPS origin on the Free plan. One-click entry returned a 303 to the Ask desk with a signed visitor cookie. A live Sarvam answer returned three claims with three working citations to the On-call Travel Policy and Expense Claims Handbook, and the citation inspector returned the linked paragraph. A conversational follow-up returned four claims. The Finance persona received the restricted Finance Exception Desk Guide and the CAB-17 guidance; the Employee persona received only public guidance and never the restricted title. With the workspace ledger temporarily at its 360-credit cap, the visitor, Finance and Employee personas each received a labelled recorded example resolved against their own readership, and the Finance example was withheld from the Employee. The ledger was restored afterwards.

Navigation exposed only Ask and Library. Registration returned 403, People and Settings returned 404, workspace creation redirected to the workspace list, and the local mail sink returned 404. Direct writes and the customer Ask reservation were denied by PostgreSQL for the demo app role. The smoke tests consumed 137 of the 360 daily workspace credits. A final cold-start check from a fully idle state woke both the container and the Neon compute and returned a cited answer. Provisioning, environment, restart, rollback and cost controls are documented in the [deployment guide](deployment.md).

**Next**

Milestone 4 is complete locally and the isolated public demo is deployed. The invite-only customer pilot remains in the roadmap. Live processing is confined to the fictional loopback workspace and the isolated demo database until the [customer pilot gates](../PLANS.md#5-open-the-invite-only-customer-pilot) are satisfied. Independent human review of factual support and a larger retrieval corpus are recommended before customer data is admitted.
