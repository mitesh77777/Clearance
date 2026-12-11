import { sql } from "drizzle-orm";
import { betterAuth } from "better-auth";
import { APIError, createAuthMiddleware } from "better-auth/api";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { z } from "zod";
import { db } from "../db/client";
import { account, session, user, verification } from "../db/schema";
import { appOrigin, sendMail } from "./mail";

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
        if (ctx.path !== "/sign-up/email") return;
        const input = registration.safeParse({
          name: ctx.body?.name,
          email: ctx.body?.email,
          token: ctx.headers?.get("x-clearance-invitation") ?? null,
        });
        if (input.success) {
          const { email, token } = input.data;
          const [row] = await db().execute<{ allowed: boolean }>(sql`
            select clearance.can_register(${email}, ${token}::uuid) as allowed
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
  return result?.user.emailVerified ? result.user : null;
}
