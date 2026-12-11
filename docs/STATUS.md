# Project status

**11 December 2026 · Milestone 1 engineering foundation implemented**

The repository now has a strict Next.js App Router application, pinned Node and pnpm tooling, Tailwind design tokens, a Radix UI primitive and separate Vitest and Playwright suites. Docker runs PostgreSQL 17 with pgvector, with separate migration and runtime roles. Drizzle manages the application schema, and local AI and mail adapters support deterministic success and failure. The [README](../README.md) documents the local setup, and GitHub Actions is configured to run the checks.

**Local verification**

Frozen-lockfile installation, formatting, lint, type checking, Drizzle migration and the production build passed on Windows. All 12 unit tests, 3 PostgreSQL integration tests and 4 Chromium checks passed. The browser checks cover desktop and narrow layouts and keyboard navigation from an unavailable route. The hosted GitHub Actions run is pending.

**Remaining in Milestone 1**

Build verified identity and invitations, workspace and team membership, delegated publishing, atomic publication and the readable Library. Verify the two-workspace journey and the corresponding denied paths against PostgreSQL and in Playwright. [Milestone 1 acceptance criteria](../PLANS.md#1-onboard-two-isolated-workspaces-and-publish-a-handbook)

**Blockers**

Local implementation can continue. Customer hosting, external AI processing, mail delivery, operational limits and restore targets remain open for the pilot. [Pilot release gates](../PLANS.md#5-open-the-invite-only-customer-pilot)
