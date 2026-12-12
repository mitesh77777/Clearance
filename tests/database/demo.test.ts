import "dotenv/config";
import { randomUUID } from "node:crypto";
import postgres from "postgres";
import { afterAll, expect, it } from "vitest";
import { databaseUrl } from "../../src/server/env";
import { migrator, removeFixtures } from "../support/database-fixtures";

const runtime = postgres(databaseUrl("DATABASE_URL"), { max: 1 });
const suffix = randomUUID().slice(0, 8);
const email = `demo-budget-${suffix}@clearance.test`;
const workspaceIds: string[] = [];
const visitor = randomUUID();
const ipHash = "a".repeat(64);

afterAll(async () => {
  try {
    await migrator.begin(async (tx) => {
      await tx`delete from clearance.demo_visitor_usage where visitor = ${visitor}`;
      await tx`delete from clearance.demo_rate_limit where visitor = ${visitor}`;
      await tx`delete from clearance.demo_request_log where visitor = ${visitor}`;
      await tx`delete from clearance.demo_entry_log where ip_hash = ${ipHash}`;
    });
    await removeFixtures([email], workspaceIds);
  } finally {
    await Promise.all([migrator.end(), runtime.end()]);
  }
});

async function context(
  tx: postgres.TransactionSql,
  workspace: string,
  actorId: string,
) {
  await tx`select set_config('clearance.actor', ${actorId}, true), set_config('clearance.workspace', ${workspace}, true)`;
}

it("enforces demo entry, request and visitor budgets", async () => {
  const [user] = await migrator`
    insert into clearance.auth_user (id, name, email, email_verified)
    values (${randomUUID()}, 'Demo budget', ${email}, true) returning id
  `;
  const [workspace] = await migrator`
    insert into clearance.workspace (name) values ('Demo budget workspace') returning id
  `;
  if (!user || !workspace) throw new Error("Could not create demo fixtures.");
  workspaceIds.push(String(workspace.id));
  await migrator`
    insert into clearance.membership (workspace_id, user_id, role)
    values (${workspace.id}, ${user.id}, 'member')
  `;

  // Entry throttle: 20 attempts per ten-minute window.
  const entries: boolean[] = [];
  for (let index = 0; index < 21; index++) {
    const [row] = await migrator`
      select clearance.demo_entry(${ipHash}) as allowed
    `;
    entries.push(row?.allowed ?? false);
  }
  expect(entries.slice(0, 20).every(Boolean)).toBe(true);
  expect(entries[20]).toBe(false);

  // Request throttle: 30 requests per ten-minute window.
  const requests: boolean[] = [];
  for (let index = 0; index < 31; index++) {
    const [row] = await migrator`
      select clearance.demo_request(${visitor}) as allowed
    `;
    requests.push(row?.allowed ?? false);
  }
  expect(requests.slice(0, 30).every(Boolean)).toBe(true);
  expect(requests[30]).toBe(false);

  // Visitor budget: 40 credits. An answer costs 12, so the fourth is denied.
  const reservations: boolean[] = [];
  for (let index = 0; index < 4; index++) {
    const [row] = await migrator.begin(async (tx) => {
      await context(tx, String(workspace.id), String(user.id));
      return tx`select clearance.reserve_demo_ask('answer', ${visitor}) as allowed`;
    });
    reservations.push(row?.allowed ?? false);
  }
  expect(reservations.slice(0, 3).every(Boolean)).toBe(true);
  expect(reservations[3]).toBe(false);

  // The customer runtime role cannot execute the demo functions.
  await expect(
    runtime`select clearance.reserve_demo_ask('answer', ${visitor})`,
  ).rejects.toMatchObject({ code: "42501" });
  await expect(
    runtime`select clearance.demo_entry(${ipHash})`,
  ).rejects.toMatchObject({ code: "42501" });
});
