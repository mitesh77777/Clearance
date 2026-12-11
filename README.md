# Clearance

Clearance is a knowledge desk for company policies. Milestone 1 starts with a single Next.js application, local PostgreSQL and deterministic development adapters. See [project status](docs/STATUS.md) for implemented scope and [the roadmap](PLANS.md) for the first customer journey.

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
pnpm dev
```

Open [the local application](http://localhost:3000). Press Ctrl+C to stop Next.js. Run `docker compose stop db` to stop PostgreSQL while retaining the named data volume.

## Database and migrations

Compose binds PostgreSQL 17 to `127.0.0.1:5433`. On a fresh volume, `docker/init.sql` installs pgvector and creates two local roles. `MIGRATION_DATABASE_URL` connects as the database owner for Drizzle migrations. `DATABASE_URL` connects as the application role, which can use the application schema and vector functions. Each database entry point validates its own connection URL.

Define schema changes in `src/server/db/schema.ts`, run `pnpm db:generate --name <change>`, review the SQL and snapshot under `drizzle/`, then run `pnpm db:migrate`. Commit the migration and its metadata together. The initial migration creates the application schema and grants runtime usage. Table permissions and row-level policies belong with the corresponding tables.

## Verification

Run the following from the repository root with the local database started and migrated.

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

The unit suite runs independently of Docker. Database tests exercise pgvector and role privileges through the runtime connection. Playwright starts the production build on loopback port 3100 and checks the public shell and keyboard navigation at desktop and narrow widths. On a fresh Linux runner, use `pnpm exec playwright install --with-deps --only-shell chromium` to install system libraries as well. GitHub Actions runs these checks on pushes and pull requests.

## Code layout

| Path                                | Responsibility                                                                |
| ----------------------------------- | ----------------------------------------------------------------------------- |
| `src/app/`                          | App Router routes, root layout and Tailwind semantic design tokens            |
| `src/components/ui/`                | Shared UI primitives, starting with a Radix-composed button/link              |
| `src/server/db/`                    | Runtime database connection and Drizzle schema                                |
| `src/server/ask/local-ai.ts`        | Repeatable synthetic embeddings and generation from supplied fixture passages |
| `src/server/identity/local-mail.ts` | Process-local mail sink with explicit draining                                |
| `tests/{unit,database,browser}/`    | Vitest and Playwright suites                                                  |

The local adapters support explicit failure injection for tests. The mail sink holds messages in memory until drained or the process exits. The shell uses locally available Source Sans 3 and Spectral with system fallbacks. Development and CI require no external API credentials.

Framework setup references are the official [Next.js installation guide](https://nextjs.org/docs/app/getting-started/installation), [Tailwind Next.js guide](https://tailwindcss.com/docs/installation/framework-guides/nextjs), [Drizzle migration guide](https://orm.drizzle.team/docs/migrations) and [Playwright CI guide](https://playwright.dev/docs/ci-intro).
