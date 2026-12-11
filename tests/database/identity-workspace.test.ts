import "dotenv/config";
import { randomUUID } from "node:crypto";
import postgres from "postgres";
import { afterAll, expect, it } from "vitest";
import { auth, verifiedActor } from "../../src/server/identity/auth";
import { appOrigin, readLocalMailbox } from "../../src/server/identity/mail";
import {
  acceptInvitation,
  createWorkspace,
  getPeople,
  getWorkspace,
  manageWorkspace,
  workspaceChoices,
} from "../../src/server/identity/workspaces";
import { databaseUrl } from "../../src/server/env";
import {
  admitFounder,
  migrator,
  removeFixtures,
} from "../support/database-fixtures";

const runtime = postgres(databaseUrl("DATABASE_URL"), { max: 1 });
const password = "synthetic test passphrase";
const suffix = randomUUID().slice(0, 8);
const email = (who: string) => `${who}-${suffix}@clearance.test`;
const emails = ["north", "south", "colleague", "outsider", "recovery"].map(
  email,
);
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

async function register(who: string, invitation?: string) {
  const response = await post(
    "sign-up/email",
    {
      name: who,
      email: email(who),
      password,
      callbackURL: "/sign-in",
    },
    invitation,
  );
  expect(response.status).toBe(200);
  const unverified = await post("sign-in/email", {
    email: email(who),
    password,
  });
  expect(unverified.status).toBe(403);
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

async function invitationToken(who: string) {
  return new URL(
    mailLink(email(who), "Your Clearance workspace invitation"),
  ).hash.slice(1);
}

it("uses verified sessions and one membership authority across two isolated workspaces", async () => {
  const denied = await post("sign-up/email", {
    name: "outsider",
    email: email("outsider"),
    password,
  });
  expect(denied.status).toBe(403);

  await Promise.all([
    admitFounder(email("north")),
    admitFounder(email("south")),
  ]);
  const north = await register("north");
  const south = await register("south");

  const first = await createWorkspace(north, "North workspace");
  workspaceIds.push(first);
  const second = await createWorkspace(south, "South workspace");
  workspaceIds.push(second);
  await expect(
    createWorkspace(north, "Replay workspace"),
  ).rejects.toMatchObject({ reason: "forbidden" });
  await expect(getWorkspace(north, second)).rejects.toMatchObject({
    reason: "unavailable",
  });
  await expect(getPeople(south, first)).rejects.toMatchObject({
    reason: "unavailable",
  });
  await expect(getWorkspace(new Headers(), first)).rejects.toMatchObject({
    reason: "signed-out",
  });
  await expect(
    manageWorkspace(south, first, {
      operation: "team.create",
      name: "Cross tenant",
    }),
  ).rejects.toMatchObject({ reason: "unavailable" });

  await manageWorkspace(north, first, {
    operation: "team.create",
    name: "Finance",
  });
  await manageWorkspace(south, second, {
    operation: "team.create",
    name: "Finance",
  });
  const firstTeam = (await getPeople(north, first)).teams[0]!.id;
  const secondTeam = (await getPeople(south, second)).teams[0]!.id;
  const northId = await actor(north);

  await expect(
    manageWorkspace(north, first, {
      operation: "team.membership",
      userId: northId,
      teamId: secondTeam,
      enabled: true,
    }),
  ).rejects.toMatchObject({ reason: "unavailable" });
  await expect(
    manageWorkspace(north, first, {
      operation: "publisher.update",
      userId: northId,
      everyone: true,
      teams: [secondTeam],
    }),
  ).rejects.toMatchObject({ reason: "unavailable" });

  const invite = () =>
    manageWorkspace(north, first, {
      operation: "invitation.create",
      email: email("colleague"),
    });
  await invite();
  let token = await invitationToken("colleague");
  const wrongEmailSignup = await post(
    "sign-up/email",
    {
      name: "outsider",
      email: email("outsider"),
      password,
    },
    token,
  );
  expect(wrongEmailSignup.status).toBe(403);
  const colleague = await register("colleague", token);
  const colleagueId = await actor(colleague);
  await expect(
    createWorkspace(colleague, "Unexpected workspace"),
  ).rejects.toMatchObject({ reason: "forbidden" });
  await expect(acceptInvitation(south, token)).rejects.toMatchObject({
    reason: "invite",
  });
  expect(
    (await workspaceChoices(south)).workspaces.map(({ id }) => id),
  ).toEqual([second]);

  await migrator`update clearance.invitation set expires_at = now() - interval '1 minute'
    where workspace_id = ${first} and email = ${email("colleague")}`;
  await expect(acceptInvitation(colleague, token)).rejects.toMatchObject({
    reason: "invite",
  });
  expect((await workspaceChoices(colleague)).workspaces).toHaveLength(0);

  await invite();
  token = await invitationToken("colleague");
  const pending = (await getPeople(north, first)).invitations.find(
    (item) => !item.revokedAt,
  )!;
  await manageWorkspace(north, first, {
    operation: "invitation.revoke",
    id: pending.id,
  });
  await expect(acceptInvitation(colleague, token)).rejects.toMatchObject({
    reason: "invite",
  });

  await invite();
  token = await invitationToken("colleague");
  const attempts = await Promise.allSettled([
    acceptInvitation(colleague, token),
    acceptInvitation(colleague, token),
  ]);
  expect(attempts.filter(({ status }) => status === "fulfilled")).toHaveLength(
    1,
  );
  expect(attempts.filter(({ status }) => status === "rejected")).toHaveLength(
    1,
  );
  await expect(acceptInvitation(colleague, token)).rejects.toMatchObject({
    reason: "invite",
  });
  expect(
    (await getPeople(north, first)).people.filter(
      ({ id }) => id === colleagueId,
    ),
  ).toHaveLength(1);

  await expect(getPeople(colleague, first)).rejects.toMatchObject({
    reason: "unavailable",
  });
  await expect(
    manageWorkspace(colleague, first, {
      operation: "membership.role",
      userId: colleagueId,
      role: "admin",
    }),
  ).rejects.toMatchObject({ reason: "forbidden" });
  await manageWorkspace(north, first, {
    operation: "membership.role",
    userId: colleagueId,
    role: "admin",
  });
  await expect(
    manageWorkspace(colleague, first, {
      operation: "membership.role",
      userId: northId,
      role: "member",
    }),
  ).rejects.toMatchObject({ reason: "forbidden" });
  await expect(
    manageWorkspace(colleague, first, {
      operation: "membership.remove",
      userId: northId,
    }),
  ).rejects.toMatchObject({ reason: "forbidden" });
  await manageWorkspace(colleague, first, {
    operation: "team.membership",
    userId: colleagueId,
    teamId: firstTeam,
    enabled: true,
  });
  await manageWorkspace(north, first, {
    operation: "publisher.update",
    userId: colleagueId,
    everyone: true,
    teams: [firstTeam],
  });
  expect((await getPeople(north, first)).publishers).toEqual([
    { workspaceId: first, userId: colleagueId, teamId: firstTeam },
  ]);

  const context = async (
    tx: postgres.TransactionSql,
    workspace: string,
    actor: string,
  ) => {
    await tx`select set_config('clearance.actor', ${actor}, true), set_config('clearance.workspace', ${workspace}, true)`;
  };
  await runtime.begin(async (tx) => {
    await context(tx, first, northId);
    expect(await tx`select id from clearance.workspace`).toEqual([
      { id: first },
    ]);
    expect(await tx`select id from clearance.team`).toEqual([
      { id: firstTeam },
    ]);
    expect(
      await tx`select id from clearance.invitation where workspace_id = ${second}`,
    ).toEqual([]);
  });
  expect(await runtime`select id from clearance.workspace`).toEqual([]);
  expect(await runtime`select user_id from clearance.membership`).toEqual([]);
  expect(await runtime`select id from clearance.audit_event`).toEqual([]);
  await runtime.begin(async (tx) => {
    await context(tx, second, northId);
    expect(await tx`select id from clearance.workspace`).toEqual([]);
    expect(await tx`select user_id from clearance.membership`).toEqual([]);
    expect(await tx`select id from clearance.team`).toEqual([]);
  });
  await expect(
    runtime.begin(async (tx) => {
      await context(tx, first, northId);
      await tx`insert into clearance.team (workspace_id, name) values (${second}, 'Denied')`;
    }),
  ).rejects.toMatchObject({ code: "42501" });
  await expect(
    runtime.begin(async (tx) => {
      await context(tx, first, northId);
      await tx`insert into clearance.team_member values (${first}, ${secondTeam}, ${northId})`;
    }),
  ).rejects.toMatchObject({ code: "23503" });
  await expect(
    runtime.begin(async (tx) => {
      await context(tx, first, colleagueId);
      await tx`update clearance.membership set role = 'owner' where user_id = ${colleagueId}`;
    }),
  ).rejects.toMatchObject({ code: "42501" });
  await runtime.begin(async (tx) => {
    await context(tx, first, colleagueId);
    expect(
      await tx`select clearance.change_member_role(${colleagueId}, 'member') as changed`,
    ).toEqual([{ changed: false }]);
  });

  await manageWorkspace(south, second, {
    operation: "invitation.create",
    email: email("colleague"),
  });
  await acceptInvitation(colleague, await invitationToken("colleague"));
  expect(
    new Set((await workspaceChoices(colleague)).workspaces.map(({ id }) => id)),
  ).toEqual(new Set([first, second]));

  await manageWorkspace(north, first, {
    operation: "membership.remove",
    userId: colleagueId,
  });
  await expect(getWorkspace(colleague, first)).rejects.toMatchObject({
    reason: "unavailable",
  });
  await expect(getPeople(colleague, first)).rejects.toMatchObject({
    reason: "unavailable",
  });
  expect((await getWorkspace(colleague, second)).role).toBe("member");
  expect((await getPeople(north, first)).publishers).toEqual([]);
  expect((await getPeople(north, first)).members).toEqual([]);
  await runtime.begin(async (tx) => {
    await context(tx, first, colleagueId);
    expect(await tx`select id from clearance.workspace`).toEqual([]);
    expect(await tx`select team_id from clearance.team_member`).toEqual([]);
  });
}, 120_000);

it("recovers an account and invalidates its previous password and session", async () => {
  const address = email("recovery");
  await admitFounder(address);
  const existingSession = await register("recovery");
  expect(await verifiedActor(existingSession)).not.toBeNull();
  const request = await post("request-password-reset", {
    email: address,
    redirectTo: "/reset-password",
  });
  expect(request.status).toBe(200);
  const redirect = await auth().handler(
    new Request(mailLink(address, "Reset your Clearance password")),
  );
  const location = redirect.headers.get("location");
  if (!location) throw new Error("Expected a reset password redirect.");
  const token = new URL(location, appOrigin()).searchParams.get("token");
  if (!token) throw new Error("Expected a reset password token.");
  const replacement = "a different synthetic passphrase";
  expect(
    (await post("reset-password", { token, newPassword: replacement })).status,
  ).toBe(200);
  expect(await verifiedActor(existingSession)).toBeNull();
  expect(
    (await post("sign-in/email", { email: address, password })).status,
  ).toBe(401);
  expect(
    (await post("sign-in/email", { email: address, password: replacement }))
      .status,
  ).toBe(200);
  expect(
    (await post("reset-password", { token, newPassword: password })).ok,
  ).toBe(false);
});
