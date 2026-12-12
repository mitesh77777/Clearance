import { sql } from "drizzle-orm";
import { betterAuth } from "better-auth";
import { APIError, createAuthMiddleware } from "better-auth/api";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { z } from "zod";
import { db } from "../db/client";
import { account, session, user, verification } from "../db/schema";
import { appOrigin, sendMail } from "./mail";
import {
  demoSeed,
  localDemoEmail,
  localDemoOrigin,
  localDemoWorkspace,
  publicDemoEmails,
  publicDemoOrigin,
} from "./local-demo";

const registration = z.object({
  name: z.string().trim().min(1).max(80),
  email: z
    .email()
    .max(254)
    .transform((email) => email.toLowerCase()),
  token: z.uuid().nullable(),
});

function createAuth() {
  const origin = appOrigin();
  const secret = process.env.BETTER_AUTH_SECRET;
  if (!secret || secret.length < 32) {
    throw new Error("Set BETTER_AUTH_SECRET to at least 32 characters.");
  }
  const publicDemo = publicDemoOrigin();

  return betterAuth({
    appName: "Clearance",
    baseURL: origin,
    secret,
    database: drizzleAdapter(db(), {
      provider: "pg",
      schema: { user, session, account, verification },
      transaction: true,
    }),
    logger: { disabled: true },
    telemetry: { enabled: false },
    onAPIError: { onError: () => {} },
    // The public demo uses its own cookie namespace so a session from the
    // customer deployment can never be presented to the demo, or the reverse.
    advanced: publicDemo ? { cookiePrefix: "clearance-demo" } : undefined,
    rateLimit: {
      enabled:
        process.env.NODE_ENV === "production" ||
        Boolean(localDemoOrigin()) ||
        Boolean(publicDemo),
      // The demo entry throttle is the primary control. Allow enough sign-ins
      // for a visitor to switch between the seeded personas.
      ...(publicDemo && {
        customRules: {
          "/sign-in/email": { window: 60, max: 30 },
        },
      }),
    },
    session: { cookieCache: { enabled: false } },
    emailAndPassword: {
      enabled: true,
      requireEmailVerification: true,
      minPasswordLength: 12,
      revokeSessionsOnPasswordReset: true,
      async sendResetPassword({ user, url }) {
        await sendMail({
          to: user.email,
          subject: "Reset your Clearance password",
          text: url,
        });
      },
    },
    emailVerification: {
      sendOnSignUp: true,
      sendOnSignIn: true,
      autoSignInAfterVerification: false,
      async sendVerificationEmail({ user, url }) {
        await sendMail({
          to: user.email,
          subject: "Verify your Clearance email",
          text: url,
        });
      },
    },
    hooks: {
      before: createAuthMiddleware(async (ctx) => {
        const email =
          typeof ctx.body?.email === "string"
            ? ctx.body.email.trim().toLowerCase()
            : undefined;
        if (publicDemo && !demoSeed()) {
          // The public demo has no registration, recovery or account
          // management. Only the seeded synthetic personas can sign in.
          if (ctx.path === "/sign-up/email") throw new APIError("FORBIDDEN");
          if (
            ctx.path === "/sign-in/email" &&
            (!email || !publicDemoEmails.includes(email))
          )
            throw new APIError("FORBIDDEN");
          if (
            ctx.path.startsWith("/forget-password") ||
            ctx.path.startsWith("/reset-password") ||
            ctx.path.startsWith("/send-verification-email") ||
            ctx.path.startsWith("/verify-email")
          )
            throw new APIError("FORBIDDEN");
        }
        if (
          (ctx.path === "/sign-in/email" || ctx.path === "/sign-up/email") &&
          email === localDemoEmail &&
          !localDemoOrigin()
        )
          throw new APIError("FORBIDDEN");
        if (ctx.path !== "/sign-up/email") return;
        // The demo seed runs in its own process and creates only synthetic
        // accounts. It never enables registration in the running demo.
        if (publicDemo && demoSeed()) return;
        const input = registration.safeParse({
          name: ctx.body?.name,
          email: ctx.body?.email,
          token: ctx.headers?.get("x-clearance-invitation") ?? null,
        });
        if (input.success) {
          const { email: candidate, token } = input.data;
          const [row] = await db().execute<{ allowed: boolean }>(sql`
            select clearance.can_register(${candidate}, ${token}::uuid) as allowed
          `);
          if (row?.allowed) return;
        }
        throw new APIError("FORBIDDEN", {
          message: "An active invitation for this email address is required.",
        });
      }),
    },
  });
}

let instance: ReturnType<typeof createAuth> | undefined;

export function auth() {
  return (instance ??= createAuth());
}

export async function verifiedActor(requestHeaders: Headers) {
  const result = await auth().api.getSession({
    headers: requestHeaders,
    query: { disableRefresh: true },
  });
  const actor = result?.user.emailVerified ? result.user : null;
  if (actor?.email === localDemoEmail) {
    if (!localDemoOrigin()) return null;

    // Recheck this account's isolation for every application entry point.
    return db().transaction(async (tx) => {
      await tx.execute(
        sql`select set_config('clearance.actor', ${actor.id}, true)`,
      );
      const memberships = await tx.execute<{ id: string; role: string }>(
        sql`select id, role from clearance.my_workspaces()`,
      );
      const [admission] = await tx.execute<{ allowed: boolean }>(
        sql`select clearance.can_found_workspace() as allowed`,
      );
      return memberships.length === 1 &&
        memberships[0]?.id === localDemoWorkspace &&
        memberships[0].role === "member" &&
        !admission?.allowed
        ? actor
        : null;
    });
  }
  if (publicDemoOrigin() && actor) {
    // The public demo session is bound to the synthetic workspace and to the
    // seeded persona accounts, even if a session cookie is replayed elsewhere.
    if (!publicDemoEmails.includes(actor.email)) return null;
    return db().transaction(async (tx) => {
      await tx.execute(
        sql`select set_config('clearance.actor', ${actor.id}, true)`,
      );
      const memberships = await tx.execute<{ id: string; role: string }>(
        sql`select id, role from clearance.my_workspaces()`,
      );
      return memberships.length === 1 &&
        memberships[0]?.id === localDemoWorkspace
        ? actor
        : null;
    });
  }
  return actor;
}
