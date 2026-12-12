import "dotenv/config";
import postgres from "postgres";

// Managed-PostgreSQL bootstrap for the isolated public demo database. It is the
// hosted counterpart of scripts/setup-demo-db.ts: the same three demo roles and
// the same least-privilege boundaries, adapted to a cluster where the operator
// cannot create databases or roles from a loopback superuser.
//
// The migrations grant privileges to the customer role names (clearance_app and
// clearance_indexer). A managed cluster does not have them, so this script
// creates them without LOGIN and without CONNECT on the demo database. They hold
// no credentials and cannot reach any data.
//
// Never run this against the local Docker instance or a customer database.

const bootstrapUrl = process.env.CLEARANCE_DEMO_BOOTSTRAP_URL;
const database = process.env.CLEARANCE_DEMO_DB ?? "clearance_demo";
const demoRoles = [
  {
    name: "clearance_demo_migrator",
    password: process.env.CLEARANCE_DEMO_MIGRATOR_PASSWORD,
  },
  {
    name: "clearance_demo_app",
    password: process.env.CLEARANCE_DEMO_APP_PASSWORD,
  },
  {
    name: "clearance_demo_indexer",
    password: process.env.CLEARANCE_DEMO_INDEXER_PASSWORD,
  },
] as const;
// The migrations reference these names in GRANT and CREATE POLICY statements.
const inertRoles = ["clearance_app", "clearance_indexer"] as const;

function managed(value: string | undefined) {
  if (!value || !URL.canParse(value)) return;
  const url = new URL(value);
  if (!["postgres:", "postgresql:"].includes(url.protocol)) return;
  if (["127.0.0.1", "localhost"].includes(url.hostname)) return;
  return url;
}

// Keep the admin URL's query string (sslmode and friends) when switching the
// database path. postgres.js reads sslmode from the connection string.
function withDatabase(base: URL, name: string) {
  const url = new URL(base.href);
  url.pathname = `/${name}`;
  return url.href;
}

function password(value: string | undefined, name: string) {
  if (!value || !/^[A-Za-z0-9]{32,}$/.test(value))
    throw new Error(
      `Set ${name} to a random alphanumeric value of at least 32 characters.`,
    );
  return value;
}

async function main() {
  const admin = managed(bootstrapUrl);
  if (!admin)
    throw new Error(
      "Set CLEARANCE_DEMO_BOOTSTRAP_URL to the managed PostgreSQL admin URL.",
    );
  if (!/demo/i.test(database))
    throw new Error("The demo database name must contain 'demo'.");
  const passwords = new Map(
    demoRoles.map((role) => [
      role.name,
      password(role.password, role.name.toUpperCase() + "_PASSWORD"),
    ]),
  );

  const sql = postgres(admin.href, { max: 1 });
  try {
    for (const role of demoRoles) {
      const secret = passwords.get(role.name);
      await sql.unsafe(`
        DO $$
        BEGIN
          IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = '${role.name}') THEN
            CREATE ROLE ${role.name} LOGIN PASSWORD '${secret}'
              NOSUPERUSER NOCREATEROLE NOCREATEDB NOBYPASSRLS;
          ELSE
            -- Only superusers may change SUPERUSER or BYPASSRLS, so an
            -- existing role keeps the attributes it was created with.
            ALTER ROLE ${role.name} WITH LOGIN PASSWORD '${secret}';
          END IF;
        END
        $$;
      `);
    }
    for (const name of inertRoles) {
      await sql.unsafe(`
        DO $$
        BEGIN
          IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = '${name}') THEN
            CREATE ROLE ${name} NOLOGIN NOSUPERUSER NOCREATEROLE NOCREATEDB NOBYPASSRLS;
          END IF;
        END
        $$;
      `);
    }

    const [existing] = await sql.unsafe<{ exists: boolean }[]>(
      `select exists(select 1 from pg_database where datname = '${database}') as exists`,
    );
    if (!existing?.exists)
      await sql.unsafe(
        `CREATE DATABASE ${database} OWNER clearance_demo_migrator`,
      );
    // PostgreSQL requires the current role to be able to SET ROLE to the new
    // owner before it can hand over a database. The creator of a role gets
    // ADMIN OPTION but not SET, so grant SET explicitly and keep it for
    // idempotent re-runs.
    const adminRole = decodeURIComponent(admin.username);
    await sql.unsafe(
      `GRANT clearance_demo_migrator TO "${adminRole.replaceAll('"', '""')}" WITH INHERIT FALSE, SET TRUE`,
    );
    await sql.unsafe(
      `ALTER DATABASE ${database} OWNER TO clearance_demo_migrator`,
    );
    // The database ACL belongs to the new owner, so switch to it before
    // revoking PUBLIC and granting the two runtime roles.
    await sql.unsafe("SET ROLE clearance_demo_migrator");
    try {
      await sql.unsafe(`REVOKE ALL ON DATABASE ${database} FROM PUBLIC`);
      await sql.unsafe(
        `GRANT CONNECT ON DATABASE ${database} TO clearance_demo_app, clearance_demo_indexer`,
      );
    } finally {
      await sql.unsafe("RESET ROLE");
    }
  } finally {
    await sql.end();
  }

  const demo = postgres(withDatabase(admin, database), { max: 1 });
  try {
    await demo.unsafe("CREATE EXTENSION IF NOT EXISTS vector");
  } finally {
    await demo.end();
  }

  const verify = postgres(withDatabase(admin, database), { max: 1 });
  try {
    const roles = await verify.unsafe<
      { rolname: string; rolcanlogin: boolean; rolsuper: boolean }[]
    >(
      `select rolname, rolcanlogin, rolsuper from pg_roles
       where rolname in ('clearance_demo_migrator', 'clearance_demo_app',
         'clearance_demo_indexer', 'clearance_app', 'clearance_indexer')
       order by rolname`,
    );
    const [owner] = await verify.unsafe<{ owner: string }[]>(
      `select pg_get_userbyid(datdba) as owner from pg_database where datname = '${database}'`,
    );
    const [extension] = await verify.unsafe<{ extversion: string }[]>(
      `select extversion from pg_extension where extname = 'vector'`,
    );
    const [acl] = await verify.unsafe<{ datacl: string[] | null }[]>(
      `select datacl from pg_database where datname = '${database}'`,
    );
    const grants = acl?.datacl ?? [];
    const canConnect = (role: string) =>
      grants.some(
        (entry) => entry.startsWith(`${role}=`) && entry.includes("c"),
      );
    const publicConnect = grants.some((entry) => entry.startsWith("="));
    if (
      !canConnect("clearance_demo_app") ||
      !canConnect("clearance_demo_indexer")
    )
      throw new Error("The demo runtime roles cannot connect to the database.");
    if (publicConnect)
      throw new Error("PUBLIC still has privileges on the demo database.");
    if (canConnect("clearance_app") || canConnect("clearance_indexer"))
      throw new Error("A customer role can connect to the demo database.");
    console.log(
      `Demo database ${database} is ready (owner ${owner?.owner}, pgvector ${extension?.extversion}).`,
    );
    for (const role of roles)
      console.log(
        `  ${role.rolname}: login=${role.rolcanlogin} superuser=${role.rolsuper}`,
      );
  } finally {
    await verify.end();
  }
  console.log(
    "Next: apply migrations as clearance_demo_migrator, then seed the fictional workspace.",
  );
}

main().catch((error: unknown) => {
  console.error(
    error instanceof Error
      ? error.message
      : "Managed demo database setup failed.",
  );
  process.exit(1);
});
