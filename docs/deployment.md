# Public demo deployment

The public demo runs as a separate deployment of the same application against an
isolated synthetic database. It has no customer data, no customer credentials and
no administrative surface.

**Live URL:** <https://clearance.up.railway.app>

## Hosting

| Component   | Service                                                                            | Plan        | Cost                       |
| ----------- | ---------------------------------------------------------------------------------- | ----------- | -------------------------- |
| Application | Railway, project `clearance-demo`, service `clearance`, environment `production`   | Free        | $0/month                   |
| Database    | Neon, project `clearance-demo` (`wispy-dew-64166008`), region `aws-ap-southeast-1` | Free        | $0/month                   |
| AI          | Sarvam AI, existing integration                                                    | Pay per use | Bounded by the demo ledger |

Railway Free includes $5 of resource usage each month and sleeps a container
service after 5–10 minutes without outbound traffic. Neon Free includes 100
compute hours and 1 GB of storage per project and suspends its compute when idle.
Both plans reset monthly and neither requires a credit card. When a monthly
allowance is exhausted the service stops until the next cycle; it does not
convert into a charge.

The service domain is `clearance.up.railway.app`. Railway terminates TLS and
redirects HTTP to HTTPS with a 301.

## Isolation

The demo database is `clearance_demo` on its own Neon project. It has three
login roles and two inert role names:

| Role                                 | Purpose                                     | Privileges                                                                                          |
| ------------------------------------ | ------------------------------------------- | --------------------------------------------------------------------------------------------------- |
| `clearance_demo_migrator`            | Database owner; migrations and seeding only | Owns the schema; never used at runtime                                                              |
| `clearance_demo_app`                 | Application runtime                         | Read-only on synthetic workspace data; executes only the demo budget, rate-limit and read functions |
| `clearance_demo_indexer`             | One-shot pre-indexing                       | Executes the index queue functions only                                                             |
| `clearance_app`, `clearance_indexer` | Referenced by migration grants              | `NOLOGIN`, no `CONNECT` on `clearance_demo`, no credentials                                         |

`PUBLIC` has no privileges on the database. Only the two runtime roles may
connect. The demo app role cannot create a workspace, accept an invitation,
publish, edit, submit a gap or execute the customer Ask reservation; those calls
are denied by PostgreSQL, not only by the application.

The customer application and its database remain local. No customer row,
evaluation ledger, development credential or invitation link is copied to the
hosted deployment.

## Environment variables

Set these on the Railway service. Values live only in Railway's variable store;
they are never committed.

| Variable                        | Value                                  |
| ------------------------------- | -------------------------------------- |
| `DATABASE_URL`                  | Neon URL for `clearance_demo_app`      |
| `MIGRATION_DATABASE_URL`        | Neon URL for `clearance_demo_migrator` |
| `INDEXER_DATABASE_URL`          | Neon URL for `clearance_demo_indexer`  |
| `BETTER_AUTH_URL`               | `https://clearance.up.railway.app`     |
| `BETTER_AUTH_SECRET`            | Random 32+ character session secret    |
| `CLEARANCE_PUBLIC_DEMO`         | `1`                                    |
| `CLEARANCE_LOCAL_DEMO`          | `0`                                    |
| `CLEARANCE_DEMO_DATABASE`       | `1`                                    |
| `CLEARANCE_DEMO_WORKSPACE`      | `35a9b3b5-17d0-4e01-8da8-5f3b74855d6b` |
| `CLEARANCE_FICTIONAL_WORKSPACE` | `35a9b3b5-17d0-4e01-8da8-5f3b74855d6b` |
| `CLEARANCE_EMBEDDINGS`          | `sarvam`                               |
| `CLEARANCE_GENERATION`          | `sarvam`                               |
| `SARVAM_API_KEY`                | Existing Sarvam key                    |
| `CLEARANCE_FIXTURE_PASSWORD`    | Random 12+ character persona password  |
| `CLEARANCE_INDEX_WORKER`        | `0`                                    |

All three database URLs must share the same host and database name and use
distinct usernames. `publicDemoOrigin()` refuses to enable the demo otherwise.
`CLEARANCE_INDEX_WORKER=0` disables the continuous index worker so the service
can sleep; the demo is pre-indexed before it starts serving.

## Provisioning

### 1. Neon

```sh
neonctl projects create --name clearance-demo --region-id aws-ap-southeast-1 \
  --database clearance_demo --no-secrets
```

Create the roles, hand the database to the migrator, revoke `PUBLIC`, grant
`CONNECT` to the two runtime roles and install pgvector:

```sh
CLEARANCE_DEMO_BOOTSTRAP_URL=... \
CLEARANCE_DEMO_MIGRATOR_PASSWORD=... \
CLEARANCE_DEMO_APP_PASSWORD=... \
CLEARANCE_DEMO_INDEXER_PASSWORD=... \
pnpm db:setup:demo:managed
```

The script refuses a loopback bootstrap URL, requires 32+ character alphanumeric
passwords, and verifies the final ACL before it exits. It is idempotent.

### 2. Migrations

```sh
MIGRATION_DATABASE_URL=... pnpm db:migrate
```

### 3. Seed and index

Run both with the full public-demo environment (the same values as the Railway
service). The seed creates the synthetic workspace, personas and publications;
the indexer drains the queue once with live Sarvam embeddings.

```sh
pnpm exec tsx scripts/seed-fictional.ts
pnpm demo:index
```

The seed is idempotent. Re-running it against an existing workspace republishes
only documents whose index job failed or is missing.

### 4. Railway

```sh
railway init --name clearance-demo
railway add --service clearance
railway domain --service clearance
railway domain update <generated-domain> --domain clearance.up.railway.app --service clearance
railway variables set --service clearance --skip-deploys KEY=VALUE ...
railway up --service clearance --ci
```

## Operations

| Task                       | Command                                                |
| -------------------------- | ------------------------------------------------------ |
| Deploy the current tree    | `railway up --service clearance --ci`                  |
| Restart without rebuilding | `railway redeploy --service clearance`                 |
| List deployments           | `railway deployment list --service clearance`          |
| Roll back                  | `railway redeploy <deployment-id> --service clearance` |
| Runtime logs               | `railway logs --service clearance`                     |
| Build logs                 | `railway logs --service clearance --build`             |
| Service status             | `railway status --json`                                |
| Database shell             | `neonctl psql --project-id wispy-dew-64166008`         |

Railway keeps the previous image for 24 hours on the Free plan, so a rollback
within that window restores the prior deployment without a rebuild. After that,
redeploy the previous commit from `v2`.

## Idle and cost controls

- `CLEARANCE_INDEX_WORKER=0` removes the only continuous background loop. A
  polling worker would keep the container awake around the clock.
- The database client closes idle connections after 20 seconds, so the service
  has no open socket that would keep it awake.
- Railway sleeps the container after 5–10 minutes without outbound traffic and
  wakes it on the next request. Neon suspends its compute on the same idle
  pattern. A cold start from a fully idle state took about 11 seconds for the
  demo entry and about 37 seconds for the first live answer; later requests are
  fast.
- The demo ledger bounds provider spend in PostgreSQL before any Sarvam call:
  360 workspace credits and 900 global credits per day, a 40-credit visitor
  daily limit, a 60-credit ten-minute visitor window, 30 requests per ten
  minutes and 20 entries per ten minutes per hashed address.
- When the ledger is exhausted or Sarvam is unavailable, the demo serves
  labelled recorded examples resolved against the visitor's current readership.

## Verification

The production smoke test covers one-click entry, a live cited answer, citation
inspection, a conversational follow-up, Finance and Employee persona isolation,
recorded fallback under budget exhaustion, Ask/Library-only navigation, closed
registration and denial of People, Settings, workspace creation and the local
mail sink. See [status](STATUS.md#milestone-4-public-deployment).

## Troubleshooting

- **Landing page has no demo entry.** `publicDemoOrigin()` returned nothing.
  Check that all three database URLs share a host and database name, that the
  database name contains `demo`, that the usernames differ, that
  `BETTER_AUTH_URL` is the exact HTTPS origin, and that
  `CLEARANCE_FIXTURE_PASSWORD` is at least 12 characters.
- **`/demo` redirects to `/?demo=unavailable`.** The seeded visitor account or
  its publications are missing. Re-run the seed and the indexer.
- **Answers fall back to recorded examples.** The daily ledger is exhausted or
  Sarvam rejected the request. Check `clearance.ai_usage` and the runtime logs.
- **First request after idle is slow.** The container and the Neon compute both
  cold-start. This is expected on the Free plan.
