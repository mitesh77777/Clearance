import "dotenv/config";
import { randomUUID } from "node:crypto";
import postgres from "postgres";
import { afterAll, expect, it } from "vitest";
import { getEditorialList } from "../../src/server/documents/documents";
import { auth, verifiedActor } from "../../src/server/identity/auth";
import { localDemoEmail } from "../../src/server/identity/local-demo";
import { appOrigin, readLocalMailbox } from "../../src/server/identity/mail";
import {
  createWorkspace,
  getPeople,
  getSettings,
  manageWorkspace,
} from "../../src/server/identity/workspaces";
import { databaseUrl } from "../../src/server/env";
import {
  admitFounder,
  migrator,
  removeFixtures,
} from "../support/database-fixtures";

const runtime = postgres(databaseUrl("DATABASE_URL"), { max: 1 });
const password = "synthetic administration passphrase";
const suffix = randomUUID().slice(0, 8);
const email = (who: string) => `${who}-${suffix}@clearance.test`;
const emails = [
  "owner",
  "admin",
  "member",
  "outsider",
  "owner2",
  "first2",
  "second2",
].map(email);
const workspaceIds: string[] = [];

afterAll(async () => {
  try {
    await removeFixtures(emails, workspaceIds);
  } finally {
    await Promise.all([migrator.end(), runtime.end()]);
  }
});

function post(endpoint: string, body: object, token?: string) {
  return auth().handler(
    new Request(`${appOrigin()}/api/auth/${endpoint}`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Origin: appOrigin(),
        ...(token && { "x-clearance-invitation": token }),
      },
      body: JSON.stringify(body),
    }),
  );
}

function mailLink(address: string, subject: string) {
  const message = readLocalMailbox().findLast(
    (message) => message.to === address && message.subject === subject,
  );
  if (!message) throw new Error("Expected synthetic mail was unavailable.");
  return message.text;
}

async function register(who: string) {
  const response = await post("sign-up/email", {
    name: who,
    email: email(who),
    password,
    callbackURL: "/sign-in",
  });
  expect(response.status).toBe(200);
  const verification = await auth().handler(
    new Request(mailLink(email(who), "Verify your Clearance email")),
  );
  expect(verification.status).toBe(302);
  const signIn = await post("sign-in/email", { email: email(who), password });
  expect(signIn.status).toBe(200);
  const cookie = signIn.headers
    .getSetCookie()
    .map((item) => item.split(";")[0])
    .join("; ");
  if (!cookie) throw new Error("Expected a session cookie.");
  return new Headers({ cookie });
}

async function actor(headers: Headers) {
  const identity = await verifiedActor(headers);
  if (!identity) throw new Error("Expected a verified identity.");
  return identity.id;
}

async function context(
  tx: postgres.TransactionSql,
  workspace: string,
  actorId: string,
) {
  await tx`select set_config('clearance.actor', ${actorId}, true), set_config('clearance.workspace', ${workspace}, true)`;
}

it("renames a workspace, reports usage and transfers ownership with an audit trail", async () => {
  await Promise.all(
    ["owner", "admin", "member", "outsider"].map((who) =>
      admitFounder(email(who)),
    ),
  );
  const owner = await register("owner");
  const admin = await register("admin");
  const member = await register("member");
  const outsider = await register("outsider");
  const workspace = await createWorkspace(owner, "Settings workspace");
  workspaceIds.push(workspace);
  const ownerId = await actor(owner);
  const adminId = await actor(admin);
  const memberId = await actor(member);
  await migrator`insert into clearance.membership (workspace_id, user_id, role)
    values (${workspace}, ${adminId}, 'member'), (${workspace}, ${memberId}, 'member')`;

  // The founder who creates the workspace can publish the first document.
  expect((await getEditorialList(owner, workspace)).canCreate).toBe(true);
  expect((await getEditorialList(member, workspace)).canCreate).toBe(false);

  const initial = await getSettings(owner, workspace);
  expect(initial.role).toBe("owner");
  expect(initial.name).toBe("Settings workspace");
  expect(initial.usage).toMatchObject({
    workspaceCredits: 0,
    workspaceLimit: 360,
    globalLimit: 1200,
  });
  expect(initial.people.map(({ id }) => id).sort()).toEqual(
    [ownerId, adminId, memberId].sort(),
  );
  expect(initial.activity.map(({ operation }) => operation)).toContain(
    "workspace.created",
  );

  await manageWorkspace(owner, workspace, {
    operation: "workspace.rename",
    name: "Renamed workspace",
  });
  expect((await getSettings(owner, workspace)).name).toBe("Renamed workspace");
  expect(
    (await getSettings(owner, workspace)).activity.map(
      ({ operation }) => operation,
    ),
  ).toContain("workspace.renamed");
  await expect(
    manageWorkspace(owner, workspace, {
      operation: "workspace.rename",
      name: "   ",
    }),
  ).rejects.toMatchObject({ reason: "invalid" });
  await expect(
    manageWorkspace(owner, workspace, {
      operation: "workspace.rename",
      name: "x".repeat(81),
    }),
  ).rejects.toMatchObject({ reason: "invalid" });

  await manageWorkspace(owner, workspace, {
    operation: "membership.role",
    userId: adminId,
    role: "admin",
  });
  await manageWorkspace(admin, workspace, {
    operation: "workspace.rename",
    name: "Admin renamed workspace",
  });
  expect((await getSettings(owner, workspace)).name).toBe(
    "Admin renamed workspace",
  );
  await expect(
    manageWorkspace(member, workspace, {
      operation: "workspace.rename",
      name: "Member renamed workspace",
    }),
  ).rejects.toMatchObject({ reason: "forbidden" });
  await expect(getSettings(member, workspace)).rejects.toMatchObject({
    reason: "unavailable",
  });
  await expect(getSettings(outsider, workspace)).rejects.toMatchObject({
    reason: "unavailable",
  });

  await expect(
    manageWorkspace(admin, workspace, {
      operation: "workspace.transfer",
      userId: memberId,
    }),
  ).rejects.toMatchObject({ reason: "forbidden" });
  await expect(
    manageWorkspace(owner, workspace, {
      operation: "workspace.transfer",
      userId: ownerId,
    }),
  ).rejects.toMatchObject({ reason: "forbidden" });
  await expect(
    manageWorkspace(owner, workspace, {
      operation: "workspace.transfer",
      userId: "not-a-member",
    }),
  ).rejects.toMatchObject({ reason: "unavailable" });

  // The loopback demo account must never become an owner.
  const [existingDemo] = await migrator`
    select id from clearance.auth_user where email = ${localDemoEmail}
  `;
  const demoId = existingDemo?.id ?? `demo-${suffix}`;
  if (!existingDemo) {
    await migrator`insert into clearance.auth_user (id, name, email, email_verified)
      values (${demoId}, 'Demo visitor', ${localDemoEmail}, true)`;
  }
  await migrator`insert into clearance.membership (workspace_id, user_id, role)
    values (${workspace}, ${demoId}, 'member')`;
  await expect(
    manageWorkspace(owner, workspace, {
      operation: "workspace.transfer",
      userId: demoId,
    }),
  ).rejects.toMatchObject({ reason: "forbidden" });
  await migrator`delete from clearance.membership
    where workspace_id = ${workspace} and user_id = ${demoId}`;
  if (!existingDemo) {
    await migrator`delete from clearance.auth_user where id = ${demoId}`;
  }

  await manageWorkspace(owner, workspace, {
    operation: "workspace.transfer",
    userId: memberId,
  });
  expect((await getSettings(owner, workspace)).role).toBe("admin");
  expect((await getSettings(member, workspace)).role).toBe("owner");
  expect((await getPeople(owner, workspace)).people).toEqual(
    expect.arrayContaining([
      expect.objectContaining({ id: ownerId, role: "admin" }),
      expect.objectContaining({ id: memberId, role: "owner" }),
    ]),
  );
  expect(
    (await getSettings(member, workspace)).activity.map(
      ({ operation }) => operation,
    ),
  ).toContain("workspace.ownership_transferred");

  // The new owner can hand ownership back; the previous owner becomes an admin.
  await manageWorkspace(member, workspace, {
    operation: "workspace.transfer",
    userId: ownerId,
  });
  expect((await getSettings(owner, workspace)).role).toBe("owner");
  expect((await getSettings(member, workspace)).role).toBe("admin");

  // Usage reflects the shared ledger and remains manager-only.
  await runtime.begin(async (tx) => {
    await context(tx, workspace, ownerId);
    expect(await tx`select clearance.reserve_ask('answer') as allowed`).toEqual(
      [{ allowed: true }],
    );
  });
  expect((await getSettings(owner, workspace)).usage?.workspaceCredits).toBe(
    12,
  );
  await expect(
    runtime.begin(async (tx) => {
      await context(tx, workspace, ownerId);
      await tx`select * from clearance.ai_usage`;
    }),
  ).rejects.toMatchObject({ code: "42501" });
  await expect(
    runtime.begin(async (tx) => {
      await context(tx, workspace, ownerId);
      await tx`update clearance.workspace set name = 'Direct update'`;
    }),
  ).rejects.toMatchObject({ code: "42501" });
  await runtime.begin(async (tx) => {
    await context(tx, workspace, memberId);
    expect(
      await tx`select clearance.transfer_ownership(${ownerId}) as changed`,
    ).toEqual([{ changed: false }]);
  });
}, 120_000);

it("serializes concurrent ownership transfers and keeps one owner", async () => {
  await Promise.all(
    ["owner2", "first2", "second2"].map((who) => admitFounder(email(who))),
  );
  const owner = await register("owner2");
  const first = await register("first2");
  const second = await register("second2");
  const workspace = await createWorkspace(owner, "Concurrent workspace");
  workspaceIds.push(workspace);
  const firstId = await actor(first);
  const secondId = await actor(second);
  await migrator`insert into clearance.membership (workspace_id, user_id, role)
    values (${workspace}, ${firstId}, 'member'), (${workspace}, ${secondId}, 'member')`;

  const attempts = await Promise.allSettled([
    manageWorkspace(owner, workspace, {
      operation: "workspace.transfer",
      userId: firstId,
    }),
    manageWorkspace(owner, workspace, {
      operation: "workspace.transfer",
      userId: secondId,
    }),
  ]);
  expect(attempts.filter(({ status }) => status === "fulfilled")).toHaveLength(
    1,
  );
  expect(attempts.filter(({ status }) => status === "rejected")).toHaveLength(
    1,
  );
  const owners = await migrator`
    select user_id from clearance.membership
    where workspace_id = ${workspace} and role = 'owner'
  `;
  expect(owners).toHaveLength(1);
  expect([firstId, secondId]).toContain(owners[0]?.user_id);
}, 120_000);
