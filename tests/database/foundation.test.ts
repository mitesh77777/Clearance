import "dotenv/config";
import { sql } from "drizzle-orm";
import { afterAll, beforeAll, expect, it } from "vitest";
import { connectDatabase } from "../../src/server/db/client";

const db = connectDatabase();

beforeAll(async () => {
  await db.execute(sql`select 1`);
}, 60_000);

afterAll(() => db.$client.end({ timeout: 5 }));

it("executes pgvector operators through the runtime connection", async () => {
  const [row] = await db.execute(
    sql`select '[1,2]'::vector <-> '[4,6]'::vector as distance`,
  );
  expect(row?.distance).toBe(5);
});

it("uses a non-owner role with schema usage and no DDL or RLS bypass", async () => {
  const [row] = await db.execute(sql`
    select r.rolsuper, r.rolbypassrls, r.rolcreaterole,
      pg_has_role(current_user, d.datdba, 'MEMBER') as owns_database,
      has_schema_privilege(current_user, 'clearance', 'USAGE') as can_use,
      has_schema_privilege(current_user, 'clearance', 'CREATE') as can_create,
      has_schema_privilege(current_user, 'public', 'CREATE') as can_create_public
    from pg_roles r cross join pg_database d
    where r.rolname = current_user and d.datname = current_database()
  `);
  expect(row).toEqual({
    rolsuper: false,
    rolbypassrls: false,
    rolcreaterole: false,
    owns_database: false,
    can_use: true,
    can_create: false,
    can_create_public: false,
  });
});

it("denies access to migration history", async () => {
  await expect(
    db.$client`select 1 from drizzle.__drizzle_migrations limit 1`,
  ).rejects.toMatchObject({ code: "42501" });
});
