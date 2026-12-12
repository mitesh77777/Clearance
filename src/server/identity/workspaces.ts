import { createHash, randomUUID } from "node:crypto";
import { and, desc, eq, gt, isNull, sql } from "drizzle-orm";
import { z } from "zod";
import { db } from "../db/client";
import {
  auditEvent,
  invitation,
  membership,
  publisherTeam,
  team,
  teamMember,
  workspace,
} from "../db/schema";
import { verifiedActor } from "./auth";
import { demoSession, localDemoEmail, localDemoWorkspace } from "./local-demo";
import { appOrigin, sendMail } from "./mail";

const id = z.uuid();
const name = z.string().trim().min(1).max(80);
const userId = z.string().min(1).max(128);
const email = z
  .string()
  .trim()
  .max(254)
  .pipe(z.email())
  .transform((value) => value.toLowerCase());
type Role = typeof membership.$inferSelect.role;
export type Transaction = Parameters<
  Parameters<ReturnType<typeof db>["transaction"]>[0]
>[0];

export class WorkspaceError extends Error {
  constructor(
    readonly reason:
      | "signed-out"
      | "unavailable"
      | "forbidden"
      | "invalid"
      | "duplicate"
      | "mail"
      | "invite",
  ) {
    super(reason);
  }
}

function input<T>(schema: z.ZodType<T>, value: unknown): T {
  const result = schema.safeParse(value);
  if (!result.success) throw new WorkspaceError("invalid");
  return result.data;
}

export async function asActor<T>(
  headers: Headers,
  workspaceId: string | null,
  run: (tx: Transaction, actorId: string, isDemo?: boolean) => Promise<T>,
  options?: Parameters<ReturnType<typeof db>["transaction"]>[1],
) {
  const actor = await verifiedActor(headers);
  if (!actor) throw new WorkspaceError("signed-out");
  const demo = demoSession();
  const isDemo =
    !!demo && (demo.kind === "public" || actor.email === localDemoEmail);
  if (isDemo && workspaceId && workspaceId !== demo.workspace)
    throw new WorkspaceError("unavailable");
  return db().transaction(async (tx) => {
    await tx.execute(sql`
      select set_config('clearance.actor', ${actor.id}, true),
        set_config('clearance.workspace', ${workspaceId ?? ""}, true)
    `);
    return run(tx, actor.id, isDemo);
  }, options);
}

// Server-only context switch for an already-authorized operation, such as
// verifying a saved gap under the submitter's current readership. Callers must
// resolve the session actor and check the operation's authority first.
export async function asActorContext<T>(
  workspaceId: string,
  actorId: string,
  run: (tx: Transaction, actorId: string) => Promise<T>,
  options?: Parameters<ReturnType<typeof db>["transaction"]>[1],
) {
  return db().transaction(async (tx) => {
    await tx.execute(sql`
      select set_config('clearance.actor', ${actorId}, true),
        set_config('clearance.workspace', ${workspaceId}, true)
    `);
    return run(tx, actorId);
  }, options);
}

export async function workspaceChoices(headers: Headers) {
  return asActor(headers, null, async (tx, _actor, isDemo) => {
    const workspaces = await tx.execute<{
      id: string;
      name: string;
      role: Role;
    }>(sql`select * from clearance.my_workspaces()
      where ${!isDemo} or id = ${localDemoWorkspace}::uuid`);
    if (isDemo) return { workspaces: [...workspaces], canCreate: false };
    const [row] = await tx.execute<{ allowed: boolean }>(
      sql`select clearance.can_found_workspace() as allowed`,
    );
    return { workspaces: [...workspaces], canCreate: !!row?.allowed };
  });
}

export async function createWorkspace(headers: Headers, value: unknown) {
  const workspaceName = input(name, value);
  return asActor(headers, null, async (tx, _actor, isDemo) => {
    if (isDemo) throw new WorkspaceError("forbidden");
    const [row] = await tx.execute<{ id: string | null }>(
      sql`select clearance.create_workspace(${workspaceName}) as id`,
    );
    if (!row?.id) throw new WorkspaceError("forbidden");
    return row.id;
  });
}

export async function acceptInvitation(headers: Headers, value: unknown) {
  const token = input(id, value);
  return asActor(headers, null, async (tx, _actor, isDemo) => {
    if (isDemo) throw new WorkspaceError("invite");
    const [row] = await tx.execute<{ id: string | null }>(
      sql`select clearance.accept_invitation(${token}::uuid) as id`,
    );
    if (!row?.id) throw new WorkspaceError("invite");
    return row.id;
  });
}

export async function currentRole(tx: Transaction) {
  const [row] = await tx.execute<{ role: Role | null }>(
    sql`select clearance.workspace_role() as role`,
  );
  if (!row?.role) throw new WorkspaceError("unavailable");
  return row.role;
}

export async function getWorkspace(
  headers: Headers,
  workspaceId: unknown,
  admin = false,
) {
  if (!id.safeParse(workspaceId).success)
    throw new WorkspaceError("unavailable");
  return asActor(
    headers,
    input(id, workspaceId),
    async (tx, actorId, isDemo) => {
      const actorRole = await currentRole(tx);
      if (admin && actorRole === "member")
        throw new WorkspaceError("unavailable");
      const [current] = await tx.select().from(workspace);
      if (!current) throw new WorkspaceError("unavailable");
      const teams = await tx
        .select({ id: team.id, name: team.name })
        .from(team)
        .orderBy(team.name);
      return { ...current, actorId, role: actorRole, teams, isDemo };
    },
  );
}

export async function getPeople(headers: Headers, workspaceId: unknown) {
  if (!id.safeParse(workspaceId).success)
    throw new WorkspaceError("unavailable");
  return asActor(
    headers,
    input(id, workspaceId),
    async (tx, _actorId, isDemo) => {
      if (isDemo) throw new WorkspaceError("unavailable");
      const actorRole = await currentRole(tx);
      if (actorRole === "member") throw new WorkspaceError("unavailable");
      const [current] = await tx.select().from(workspace);
      if (!current) throw new WorkspaceError("unavailable");
      const people = await tx.execute<{
        id: string;
        name: string;
        email: string;
        role: Role;
        publishEveryone: boolean;
      }>(sql`
      select d.id, d.name, d.email, m.role, m.publish_everyone as "publishEveryone"
      from clearance.member_directory() d join clearance.membership m on m.user_id = d.id
      order by lower(d.name), d.id
    `);
      const teams = await tx
        .select({ id: team.id, name: team.name })
        .from(team)
        .orderBy(team.name);
      const members = await tx.select().from(teamMember);
      const publishers = await tx.select().from(publisherTeam);
      const invitations = await tx
        .select({
          id: invitation.id,
          email: invitation.email,
          expiresAt: invitation.expiresAt,
          revokedAt: invitation.revokedAt,
          consumedAt: invitation.consumedAt,
          expired: sql<boolean>`${invitation.expiresAt} <= statement_timestamp()`,
        })
        .from(invitation)
        .orderBy(desc(invitation.createdAt));
      const activity = await tx
        .select({
          id: auditEvent.id,
          operation: auditEvent.operation,
          createdAt: auditEvent.createdAt,
        })
        .from(auditEvent)
        .orderBy(desc(auditEvent.createdAt))
        .limit(12);
      return {
        ...current,
        role: actorRole,
        people: [...people],
        teams,
        members,
        publishers,
        invitations,
        activity,
      };
    },
  );
}

export async function getSettings(headers: Headers, workspaceId: unknown) {
  if (!id.safeParse(workspaceId).success)
    throw new WorkspaceError("unavailable");
  return asActor(
    headers,
    input(id, workspaceId),
    async (tx, _actorId, isDemo) => {
      if (isDemo) throw new WorkspaceError("unavailable");
      const actorRole = await currentRole(tx);
      if (actorRole === "member") throw new WorkspaceError("unavailable");
      const [current] = await tx.select().from(workspace);
      if (!current) throw new WorkspaceError("unavailable");
      const people = await tx.execute<{
        id: string;
        name: string;
        email: string;
        role: Role;
      }>(sql`
      select d.id, d.name, d.email, m.role
      from clearance.member_directory() d join clearance.membership m on m.user_id = d.id
      order by lower(d.name), d.id
    `);
      const [usage] = await tx.execute<{
        workspaceCredits: number;
        workspaceLimit: number;
        globalCredits: number;
        globalLimit: number;
      }>(sql`
      select workspace_credits as "workspaceCredits", workspace_limit as "workspaceLimit",
        global_credits as "globalCredits", global_limit as "globalLimit"
      from clearance.usage_summary()
    `);
      const activity = await tx
        .select({
          id: auditEvent.id,
          operation: auditEvent.operation,
          createdAt: auditEvent.createdAt,
        })
        .from(auditEvent)
        .orderBy(desc(auditEvent.createdAt))
        .limit(12);
      return {
        ...current,
        role: actorRole,
        people: [...people],
        usage: usage ?? null,
        activity,
      };
    },
  );
}

const change = z.discriminatedUnion("operation", [
  z.object({ operation: z.literal("workspace.rename"), name }),
  z.object({ operation: z.literal("workspace.transfer"), userId }),
  z.object({ operation: z.literal("team.create"), name }),
  z.object({
    operation: z.literal("team.membership"),
    teamId: id,
    userId,
    enabled: z.boolean(),
  }),
  z.object({
    operation: z.literal("publisher.update"),
    userId,
    everyone: z.boolean(),
    teams: z.array(id).max(500),
  }),
  z.object({
    operation: z.literal("membership.role"),
    userId,
    role: z.enum(["admin", "member"]),
  }),
  z.object({ operation: z.literal("membership.remove"), userId }),
  z.object({ operation: z.literal("invitation.create"), email }),
  z.object({ operation: z.literal("invitation.revoke"), id }),
]);

export type WorkspaceChange = z.input<typeof change>;

export async function manageWorkspace(
  headers: Headers,
  target: unknown,
  value: unknown,
) {
  const workspaceId = input(id, target);
  const changeRequest = input(change, value);
  await asActor(headers, workspaceId, async (tx, actorId, isDemo) => {
    if (isDemo) throw new WorkspaceError("forbidden");
    if ((await currentRole(tx)) === "member")
      throw new WorkspaceError("forbidden");
    // Serializes access changes and acceptance, then checks authority again after waiting.
    await tx.execute(
      sql`select pg_advisory_xact_lock(hashtextextended(${workspaceId}::uuid::text, 0))`,
    );
    const actorRole = await currentRole(tx);
    if (actorRole === "member") throw new WorkspaceError("forbidden");
    const { operation } = changeRequest;
    const log = (details: typeof auditEvent.$inferInsert.details) =>
      tx
        .insert(auditEvent)
        .values({ operation, workspaceId, actorId, details });

    if (operation === "workspace.rename") {
      const [row] = await tx.execute<{ changed: boolean }>(sql`
        select clearance.rename_workspace(${changeRequest.name}) as changed
      `);
      if (!row?.changed) throw new WorkspaceError("invalid");
      return;
    }

    if (operation === "workspace.transfer") {
      if (actorRole !== "owner" || changeRequest.userId === actorId)
        throw new WorkspaceError("forbidden");
      const [target] = await tx.execute<{ email: string }>(sql`
        select email from clearance.member_directory() where id = ${changeRequest.userId}
      `);
      if (!target) throw new WorkspaceError("unavailable");
      // The loopback demo account stays a read-only member of its sample workspace.
      if (target.email === localDemoEmail)
        throw new WorkspaceError("forbidden");
      const [row] = await tx.execute<{ changed: boolean }>(sql`
        select clearance.transfer_ownership(${changeRequest.userId}) as changed
      `);
      if (!row?.changed) throw new WorkspaceError("unavailable");
      return;
    }

    if (operation === "team.create") {
      const [created] = await tx
        .insert(team)
        .values({ workspaceId, name: changeRequest.name })
        .onConflictDoNothing()
        .returning({ id: team.id });
      if (!created) throw new WorkspaceError("duplicate");
      await log({ teamId: created.id });
      return;
    }

    if (operation === "membership.role") {
      if (actorRole !== "owner") throw new WorkspaceError("forbidden");
      const [row] = await tx.execute<{ changed: boolean }>(sql`
        select clearance.change_member_role(${changeRequest.userId}, ${changeRequest.role}) as changed
      `);
      if (!row?.changed) throw new WorkspaceError("unavailable");
      return;
    }

    if (operation === "invitation.create") {
      const invitedEmail = changeRequest.email;
      const [existing] = await tx.execute(sql`
        select 1 from clearance.member_directory() where email = ${invitedEmail}
      `);
      if (existing) throw new WorkspaceError("duplicate");
      const inviteEmail = and(
        eq(invitation.workspaceId, workspaceId),
        eq(invitation.email, invitedEmail),
      );
      await tx
        .update(invitation)
        .set({ revokedAt: sql`clock_timestamp()` })
        .where(
          and(inviteEmail, sql`${invitation.expiresAt} <= clock_timestamp()`),
        );
      const token = randomUUID();
      const tokenHash = createHash("sha256").update(token).digest("hex");
      const [created] = await tx.execute<{ id: string }>(sql`
        insert into clearance.invitation (workspace_id, email, token_hash, expires_at)
        values (${workspaceId}, ${invitedEmail}, ${tokenHash}, clock_timestamp() + interval '7 days')
        on conflict do nothing returning id
      `);
      if (!created) throw new WorkspaceError("duplicate");
      await log({ invitationId: created.id });
      return {
        to: invitedEmail,
        subject: "Your Clearance workspace invitation",
        text: new URL(`/invite#${token}`, appOrigin()).href,
        invitationId: created.id,
      };
    }

    if (operation === "invitation.revoke") {
      const [revoked] = await tx
        .update(invitation)
        .set({ revokedAt: sql`clock_timestamp()` })
        .where(
          and(
            eq(invitation.workspaceId, workspaceId),
            eq(invitation.id, changeRequest.id),
          ),
        )
        .returning({ id: invitation.id });
      if (!revoked) throw new WorkspaceError("unavailable");
      await log({ invitationId: revoked.id });
      return;
    }

    const targetMember = and(
      eq(membership.workspaceId, workspaceId),
      eq(membership.userId, changeRequest.userId),
    );
    const [member] = await tx.select().from(membership).where(targetMember);
    if (!member) throw new WorkspaceError("unavailable");

    if (operation === "membership.remove") {
      if (
        member.role === "owner" ||
        (member.role === "admin" && actorRole !== "owner")
      ) {
        throw new WorkspaceError("forbidden");
      }
      await tx.delete(membership).where(targetMember);
      await log({ userId: member.userId });
      return;
    }

    if (operation === "team.membership") {
      const [chosen] = await tx
        .select({ id: team.id })
        .from(team)
        .where(
          and(
            eq(team.workspaceId, workspaceId),
            eq(team.id, changeRequest.teamId),
          ),
        );
      if (!chosen) throw new WorkspaceError("unavailable");
      if (changeRequest.enabled) {
        await tx
          .insert(teamMember)
          .values({ workspaceId, teamId: chosen.id, userId: member.userId })
          .onConflictDoNothing();
      } else {
        await tx
          .delete(teamMember)
          .where(
            and(
              eq(teamMember.workspaceId, workspaceId),
              eq(teamMember.teamId, chosen.id),
              eq(teamMember.userId, member.userId),
            ),
          );
      }
      await log({
        teamId: chosen.id,
        userId: member.userId,
        enabled: changeRequest.enabled,
      });
      return;
    }

    const scopes = [...new Set(changeRequest.teams)];
    const available = await tx.select({ id: team.id }).from(team);
    if (
      scopes.some((scope) => !available.some((entry) => entry.id === scope))
    ) {
      throw new WorkspaceError("unavailable");
    }
    await tx
      .update(membership)
      .set({ publishEveryone: changeRequest.everyone })
      .where(targetMember);
    await tx
      .delete(publisherTeam)
      .where(
        and(
          eq(publisherTeam.workspaceId, workspaceId),
          eq(publisherTeam.userId, member.userId),
        ),
      );
    if (scopes.length) {
      await tx.insert(publisherTeam).values(
        scopes.map((teamId) => ({
          workspaceId,
          teamId,
          userId: member.userId,
        })),
      );
    }
    await log({
      userId: member.userId,
      everyone: changeRequest.everyone,
      teams: scopes,
    });
  }).then(async (delivery) => {
    if (!delivery) return;
    try {
      await sendMail({
        to: delivery.to,
        subject: delivery.subject,
        text: delivery.text,
      });
    } catch {
      await asActor(headers, workspaceId, async (tx, actorId) => {
        const [revoked] = await tx
          .update(invitation)
          .set({ revokedAt: sql`clock_timestamp()` })
          .where(
            and(
              eq(invitation.workspaceId, workspaceId),
              eq(invitation.id, delivery.invitationId),
              isNull(invitation.consumedAt),
              gt(invitation.expiresAt, sql`clock_timestamp()`),
            ),
          )
          .returning({ id: invitation.id });
        if (revoked)
          await tx.insert(auditEvent).values({
            workspaceId,
            actorId,
            operation: "invitation.delivery_failed",
            details: { invitationId: revoked.id },
          });
      });
      throw new WorkspaceError("mail");
    }
  });
}
