# Clearance

Clearance is a knowledge desk for company policies. Ask searches published policies and answers with citations you can inspect. See [project status](docs/STATUS.md) and [the roadmap](PLANS.md).

## Public demo

The isolated synthetic demo is live at <https://clearance.up.railway.app>. It runs on Railway Free and Neon Free at $0/month against a dedicated demo database with no customer data. See the [deployment guide](docs/deployment.md) for provisioning, environment, restart, rollback and cost controls.

## Run locally

Install Node.js 22.23.3 (also pinned in `.node-version`) and Docker with Compose v2 or newer. Start Docker's Linux engine. From the repository root, enable Corepack and install the locked dependencies. Corepack selects the pnpm version in `package.json`.

```sh
corepack enable
pnpm install --frozen-lockfile
```

Copy `.env.example` to `.env` with `cp .env.example .env` on macOS/Linux or `Copy-Item .env.example .env` in PowerShell. The example contains all settings needed for local development.

```sh
docker compose up -d --wait db
pnpm db:migrate
pnpm dev --hostname 127.0.0.1
```

Open [the local application](http://127.0.0.1:3000). Press Ctrl+C to stop Next.js. Run `docker compose stop db` to stop PostgreSQL while retaining the named data volume.

## Onboard a local workspace

Create an expiring founder approval for a synthetic email from the migration role. For example, open the database shell and enter the local migrator password from the example environment when prompted.

```sh
docker compose exec db psql -h 127.0.0.1 -U clearance_migrator -d clearance
```

```sql
insert into clearance.founder_admission (email, expires_at)
values ('founder@clearance.test', now() + interval '1 day');
```

Share the sign-up URL privately with the approved founder. They create an account using the approved address, verify it and create one workspace. The approval is consumed when the workspace and owner membership commit. Any existing verified account also needs its own active founder approval to create a workspace.

On loopback, read messages from the [local mailbox](http://127.0.0.1:3000/api/local-mail). Sign in to the mailbox as **local** with the value of `CLEARANCE_LOCAL_MAIL_KEY` from your environment. Keep this development server bound to loopback. The mailbox is process-local, clears on restart, and exposes synthetic mail for local development and tests. It is unavailable for a non-loopback application origin.

From **People**, a workspace manager can send a colleague invitation. Open the latest invitation in the recipient’s browser session, then create or sign in to the matching verified account and join. Invitation links expire after seven days. Keep the original invitation handy if account verification opens in a separate browser.

The founder who creates a workspace can publish to Everyone immediately, so the first document needs no separate self-grant. Open **Library → New document** to use the sample handbook, paste text or upload a UTF-8 Markdown file. Save the draft, review the saved preview and audience, then publish. To delegate publishing, grant a colleague the intended audience in **People**; a team grant allows publishing to that team, and reading that team’s publications also requires team membership.

## Try the complete customer journey locally

This is the approved onboarding path from registration to the first answer, followed by workspace administration. Apply the latest migration first.

1. Create a founder approval for a synthetic address, as described above, then open [sign-up](http://127.0.0.1:3000/sign-up). Create the account with that address and a password of at least 12 characters.
2. Open the [local mailbox](http://127.0.0.1:3000/api/local-mail) as **local** with `CLEARANCE_LOCAL_MAIL_KEY`, follow the verification link, then sign in.
3. Choose **Create workspace**, name it, and create a team on the **Teams** page.
4. Open **People**, invite a second synthetic address, and accept the invitation in a private window: open the invitation link from the mailbox, create the invited account, verify it, sign in and choose **Join workspace**.
5. Back as the founder, open **Library → New document**, write a short policy, choose **Everyone in this workspace**, save the draft and publish. Wait for **Live in the Library.**
6. As the invited colleague, open **Library** to read the publication, then **Ask** a question it answers. Open the citation to inspect the exact paragraph.
7. As the founder, open **Settings**. Rename the workspace, confirm the daily AI usage figures, then transfer ownership to the colleague. The founder becomes an admin and the colleague becomes the owner.
8. Open **Activity** to confirm the rename, ownership transfer and any invitation revocation are recorded. Revoke a pending invitation from **People** and reload to confirm it takes effect on the next request.

The settings page reports the workspace and shared daily ledger against the same limits used for reservations. Only the owner can transfer ownership, and the loopback demo account can never become an owner.

## Try the interactive demo locally

Use the disposable loopback database from the local setup above. In your ignored `.env`, enable `CLEARANCE_LOCAL_DEMO=1` and set the Juniper Studio workspace ID and Sarvam settings from `.env.example`. Set your own `CLEARANCE_FIXTURE_PASSWORD` of at least 12 characters for the editor and other test personas. Run the seed script to create the sample accounts and queue their policies.

```sh
pnpm exec tsx scripts/seed-fictional.ts
```

Start or restart the app bound to the loopback address in `BETTER_AUTH_URL` and wait for its indexing worker to publish the sample policies. Open [http://127.0.0.1:3000](http://127.0.0.1:3000) and select **Try Clearance** to go straight to **Juniper Studio → Ask**. Ask “Can I claim a cab after weekend on-call, and what receipt do I need?” Open a citation, then ask “What if I lost the receipt?”

The demo is enabled only for the exact loopback origin in `BETTER_AUTH_URL`, so open `127.0.0.1` rather than `localhost` when that is the configured host. The landing page hides the demo entry when the flag, workspace ID, origin or database host do not match the loopback sample configuration.

To test the sign-in form manually, use the local sample account `demo@juniper.clearance.test` with password `juniper-sample-access`. These are disposable test credentials for the loopback demo. The demo account is a read-only member of Juniper Studio and uses the standard sign-in throttle and workspace AI budget. Keep the demo disabled on deployments and customer databases. The public interactive demo remains unavailable.

For permission testing, the existing `employee@juniper.clearance.test`, `owner@juniper.clearance.test` and `finance@juniper.clearance.test` accounts use the fixture password you set. Finance can inspect the Finance-only exception guide.

The two Sarvam operations are independently enabled for the configured fictional workspace. Ask uses DeepSeek V4.1 Flash through Chat Completions V2 and EmbeddingGemma 2’s 768-dimensional retrieval vectors. Outside the live fixture, Ask offers authorized keyword matches by default. Browser tests opt into a labelled deterministic adapter. [Generation model](https://docs.sarvam.ai/api/token-factory/models/deepseek-v4.1-flash-1017) · [Embedding model](https://docs.sarvam.ai/api/token-factory/models/embeddinggemma-2)

For an existing publication with the legacy local index in the fictional workspace, open its editor and choose **Reindex for Ask**. This queues the saved publication through the same atomic path as a replacement. The old version stays readable while the job runs, and old citations become stale when the new version activates. If a newer draft exists, review and publish the draft through the ordinary flow.

## Try the isolated public demo locally

The public demo is a separate deployment of the same application. It uses its own database (`clearance_demo`), three database roles, origin, session secret and cookie prefix. The customer roles cannot connect to the demo database, and the demo roles cannot connect to the customer database. The demo app role is read-only for workspace data.

1. Create the demo database and roles from the disposable Docker instance. The script refuses a non-loopback bootstrap URL.

   ```sh
   pnpm exec tsx scripts/setup-demo-db.ts
   ```

2. Copy `.env.demo.example` to `.env.demo` and set a random `BETTER_AUTH_SECRET`, a `CLEARANCE_FIXTURE_PASSWORD` of at least 12 characters and, optionally, `SARVAM_API_KEY` for live answers. Keep the demo database URLs and `BETTER_AUTH_URL=http://127.0.0.1:3200`.

3. Apply the migrations to the demo database and seed the fictional workspace. The seed process uses the migration role only to create synthetic data; the running demo keeps the read-only app role.

   ```sh
   pnpm db:migrate:demo
   ```

   Load `.env.demo` into the shell before seeding and starting the demo. On PowerShell:

   ```powershell
   Get-Content .env.demo | ForEach-Object {
     if ($_ -match '^\s*([A-Za-z0-9_]+)\s*=\s*(.*)$') {
       [Environment]::SetEnvironmentVariable($matches[1], $matches[2], 'Process')
     }
   }
   pnpm exec tsx scripts/seed-fictional.ts
   ```

   On macOS or Linux:

   ```sh
   set -a; . ./.env.demo; set +a
   pnpm exec tsx scripts/seed-fictional.ts
   ```

4. Build once and start the demo on its own origin. The customer application can keep running on its own port.

   ```sh
   pnpm build
   pnpm start --hostname 127.0.0.1 --port 3200
   ```

5. Open [http://127.0.0.1:3200](http://127.0.0.1:3200) and select **Try the demo**. No registration is required. Ask “Can I claim a cab after weekend on-call, and what receipt do I need?”, open a citation, then ask a follow-up.

6. Use the **Demo persona** switch in the workspace navigation. **Finance** can read the restricted exception guide and receives the CAB-17 approval guidance. **Employee** and **Owner** cannot read it; their answers cite only the public policies. Switching persona replaces the session and clears the previous answer.

When live AI is unavailable or the demo budget is exhausted, the demo serves clearly labelled recorded examples for the selected persona. Each recorded example resolves its citations against the current synthetic publication under the visitor’s readership; if a cited passage is not readable, the example is withheld. Arbitrary questions fall back to authorized keyword matches and a list of recorded examples.

The demo enforces its own daily workspace and global budget, a visitor daily limit, a ten-minute visitor window, a request limit and an address entry limit in PostgreSQL before any provider call. The visitor key is a signed HttpOnly cookie; the address is stored only as an HMAC. The demo contains no customer data and no production credentials.

Run the demo browser test against the seeded demo database and the production build. It uses the deterministic adapters so the recorded fallback is exercised without paid provider calls.

```sh
pnpm test:demo
```

The test resets the demo-only ledgers, then checks one-click entry, the recorded fallback, citation inspection, the Finance restricted citation, the Employee partial answer without the restricted title, persona switching clearing the previous answer, Ask/Library-only navigation and closed registration at 1280 × 800 and 360 × 740.

## Try the knowledge gap workflow locally

Apply the latest migration and use the seeded Juniper Studio workspace. The read-only demo account cannot submit gaps; sign in with the employee, owner or finance fixture account and the `CLEARANCE_FIXTURE_PASSWORD` you set.

1. Sign in as `employee@juniper.clearance.test` and open **Ask**. Ask a question the published policies do not answer, such as “Who approves a sabbatical?”. When the answer reports insufficient evidence, choose **Submit a gap**, review the question and the visible document owner, and confirm.
2. Open **Gaps** to see the submission. Sign out and sign in as `owner@juniper.clearance.test`. Open **Gaps → Assigned to me**, start review, open the document editor, add guidance, save and publish.
3. Return to the gap and choose **Verify resolution**. The owner sees the result only when every cited passage is readable to them. Resolve the gap after reviewing it.
4. Sign back in as the employee and open **Gaps**. The resolved item shows the verification result under the employee’s access.

For the submitter-review path, sign in as `finance@juniper.clearance.test`, ask about the restricted exception guide, and submit a gap to the owner. The owner can revise and publish the restricted guide but cannot read its published evidence. Verification therefore moves the gap to the Finance submitter, who reviews the result and confirms resolution.

Set `CLEARANCE_GENERATION=fixture` for the deterministic local adapter, or keep `sarvam` for live generation in the loopback fictional workspace. The gap workflow uses the existing workspace AI budget and citation validation.

## Run the measured evaluation

The measured evaluation uses the seeded Juniper Studio corpus and the existing Sarvam integration. The dataset, harness and recorded results are in [`evaluation/`](evaluation/README.md); the measured results and limitations are in the [evaluation report](docs/evaluation/REPORT.md).

The deterministic evaluation uses no paid API. It seeds a temporary workspace with the same corpus using the local embedding adapter, then checks retrieval, citation validity, permissions, isolation, injection, concurrent budget enforcement, demo rate limits and recorded fallback.

```sh
pnpm exec tsx evaluation/deterministic.ts
pnpm exec vitest run --project database tests/database/evaluation.test.ts
```

The live evaluation requires the seeded fictional workspace with live Sarvam embeddings and the fixture password. It enforces a hard credit cap and reports the ledger before and after.

```sh
pnpm exec tsx evaluation/live.ts --dry-run
CLEARANCE_EVAL_BUDGET=300 pnpm exec tsx evaluation/live.ts
```

The live run writes `evaluation/results/live-<date>.json`. A targeted rerun of specific cases is available with `--cases=<id>,<id>`. The recorded results for the 12 December 2026 run are committed under `evaluation/results/`.

## Database and migrations

Compose binds PostgreSQL 17 to `127.0.0.1:5433`. On a fresh volume, `docker/init.sql` installs pgvector, creates the customer and demo databases, and creates separate migrator, app and indexer roles for each. `MIGRATION_DATABASE_URL` connects as the database owner for Drizzle migrations. `DATABASE_URL` connects as the application role, which can use the application schema and vector functions. Each database entry point validates its own connection URL. The customer roles cannot connect to `clearance_demo`, and the demo roles cannot connect to `clearance`.

The Next.js Node process runs the local indexing worker using `INDEXER_DATABASE_URL`. The worker polls the durable PostgreSQL queue and resumes expired jobs on restart. Its database role can claim and finish jobs, and the web role handles tenant requests. Index rows record a versioned embedding model and enforce its dimension. Exact vector search uses only compatible embeddings.

If your local volume predates document publishing, add the indexing role once from a local superuser psql session before running migrations. Keep the role password in sync with the loopback-only environment file.

```sql
CREATE ROLE clearance_indexer LOGIN PASSWORD 'local-indexer' NOSUPERUSER NOCREATEROLE NOCREATEDB NOBYPASSRLS;
GRANT CONNECT ON DATABASE clearance TO clearance_indexer;
```

Define schema changes in `src/server/db/schema.ts`, run `pnpm db:generate --name <change>`, review the SQL and snapshot under `drizzle/`, then run `pnpm db:migrate`. Commit the migration and its metadata together. The initial migration creates the application schema and grants runtime usage. Table permissions and row-level policies belong with the corresponding tables.

## Verification

Run the following from the repository root with the local database started and migrated. Stop the local application before running the database suite: its indexing worker shares the global index queue with the tests and can claim a test job first.

```sh
pnpm format:check
pnpm lint
pnpm typecheck
pnpm test
pnpm test:db
pnpm build
pnpm exec playwright install --only-shell chromium
pnpm test:e2e
```

The unit suite runs independently of Docker. Database tests exercise pgvector and role privileges through the runtime connection. The database suite also runs the deterministic measured evaluation, including concurrent budget enforcement and demo rate limits. Playwright starts the production build on loopback port 3100 and checks onboarding, invitation acceptance, revocation, recovery, document publishing, Library search, paragraph links, knowledge-gap submission, owner revision, verification and resolution, plus workspace settings, rename and ownership transfer at desktop and narrow widths. On a fresh Linux runner, use `pnpm exec playwright install --with-deps --only-shell chromium` to install system libraries as well. GitHub Actions runs these checks on pushes and pull requests.

## Code layout

| Path                                | Responsibility                                                                |
| ----------------------------------- | ----------------------------------------------------------------------------- |
| `src/app/`                          | App Router routes, root layout and Tailwind semantic design tokens            |
| `src/components/ui/`                | Shared UI primitives, starting with a Radix-composed button/link              |
| `src/components/gaps/`              | Gap submission dialog, verification result and status presentation            |
| `src/server/db/`                    | Runtime database connection and Drizzle schema                                |
| `src/server/gaps/`                  | Reviewed gap submission, owner inbox, verification and resolution             |
| `src/server/identity/workspaces.ts` | Membership, invitations, teams, publishing grants, settings and ownership     |
| `src/server/ask/local-ai.ts`        | Repeatable synthetic embeddings and generation from supplied fixture passages |
| `src/server/identity/local-mail.ts` | Process-local mail sink with explicit draining                                |
| `tests/{unit,database,browser}/`    | Vitest and Playwright suites                                                  |

The local adapters support explicit failure injection for tests. The mail sink holds messages in memory until drained or the process exits. The shell serves Source Sans 3 and Spectral locally with system fallbacks. Development and CI require no external API credentials.

Framework setup references are the official [Next.js installation guide](https://nextjs.org/docs/app/getting-started/installation), [Tailwind Next.js guide](https://tailwindcss.com/docs/installation/framework-guides/nextjs), [Drizzle migration guide](https://orm.drizzle.team/docs/migrations) and [Playwright CI guide](https://playwright.dev/docs/ci-intro).
