# Project status

**11 December 2026 · Milestone 1 complete**

Clearance supports verified founder onboarding, colleague invitations, team membership and explicit publishing grants. The Library searches published titles and policy text using current workspace and audience membership. Its reader shows ownership, audience, publication and effective dates, with links to exact paragraphs. Document owners and assigned publishers have a separate workspace for drafts, preview, publication and version history.

Publication uses a durable, leased PostgreSQL queue and deterministic embeddings. A replacement becomes readable with its complete keyword and vector index. Failed first publications stay out of the Library. A failed replacement preserves the current publication. Withdrawal revokes reader access immediately and cancels any pending activation. The database runtime and worker roles have separate privileges.

**Local verification**

All three migrations applied to a fresh local pgvector database. All 15 unit tests and 8 database tests passed. The database suite covered invitation and tenant isolation, restricted search and paragraph links, publisher authorization, failed initial and replacement indexing, audience changes, retry, expired leases and stale completion after withdrawal. A production startup smoke test also completed a queued job without a browser request.

All six Playwright checks passed in Chromium at 1280 × 800 and 360 × 740. The owner-to-colleague journey published different policies under the same title in two workspaces. It also checked search, Markdown preview safety, paragraph focus, denial for a workspace owner outside the audience and session access after revocation. Sign-up, People, the Library, the editor and the reader were inspected from screenshots at both widths. The formatting check, lint, TypeScript and the Next.js production build using Webpack passed locally.

**Next**

Milestone 2 adds hybrid retrieval, supported answers and citation inspection. Markdown currently supports headings, lists, quotes, fenced code and basic inline formatting. Previews render link and image labels as text and load no external resources. Local embeddings are deterministic fixtures for exercising indexing. Hosted CI, live email and the remaining [customer pilot gates](../PLANS.md#5-open-the-invite-only-customer-pilot) still need verification.
