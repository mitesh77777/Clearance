import "dotenv/config";
import postgres from "postgres";

// Local-only bootstrap for the isolated public demo database. It creates the
// demo database and three distinct roles in the disposable Docker instance.
// Never run this against a hosted or customer database.
const bootstrapUrl =
  process.env.CLEARANCE_DEMO_BOOTSTRAP_URL ??
  "postgresql://postgres:local-bootstrap@127.0.0.1:5433/clearance";
const database = "clearance_demo";
const roles = [
  { name: "clearance_demo_migrator", password: "local-demo-migrate" },
  { name: "clearance_demo_app", password: "local-demo-app" },
  { name: "clearance_demo_indexer", password: "local-demo-indexer" },
] as const;

function loopback(value: string) {
  const url = URL.parse(value);
  return (
    url &&
    ["postgres:", "postgresql:"].includes(url.protocol) &&
    ["127.0.0.1", "localhost"].includes(url.hostname)
  );
}

async function main() {
  if (!loopback(bootstrapUrl))
    throw new Error(
      "Set CLEARANCE_DEMO_BOOTSTRAP_URL to the disposable loopback PostgreSQL instance.",
    );
  const sql = postgres(bootstrapUrl, { max: 1 });
  try {
    for (const role of roles) {
      await sql.unsafe(`
        DO $$
        BEGIN
          IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = '${role.name}') THEN
            CREATE ROLE ${role.name} LOGIN PASSWORD '${role.password}'
              NOSUPERUSER NOCREATEROLE NOCREATEDB NOBYPASSRLS;
          END IF;
        END
        $$;
      `);
    }
    const [existing] = await sql.unsafe<{ exists: boolean }[]>(
      `select exists(select 1 from pg_database where datname = '${database}') as exists`,
    );
    if (!existing?.exists) {
      await sql.unsafe(
        `CREATE DATABASE ${database} OWNER clearance_demo_migrator`,
      );
    }
    await sql.unsafe(`REVOKE ALL ON DATABASE ${database} FROM PUBLIC`);
    await sql.unsafe(
      `GRANT CONNECT ON DATABASE ${database} TO clearance_demo_app, clearance_demo_indexer`,
    );
  } finally {
    await sql.end();
  }

  const demo = postgres(new URL(`/${database}`, bootstrapUrl).href, { max: 1 });
  try {
    await demo.unsafe("CREATE EXTENSION IF NOT EXISTS vector");
  } finally {
    await demo.end();
  }
  console.log(
    `Demo database ${database} is ready with separate migrator, app and indexer roles.`,
  );
  console.log(
    "Next: copy .env.demo.example to .env.demo, then apply migrations and seed the demo.",
  );
}

main().catch((error: unknown) => {
  console.error(
    error instanceof Error
      ? error.message
      : "Demo database setup failed. Check the loopback bootstrap URL.",
  );
  process.exit(1);
});
