import { createHmac, timingSafeEqual } from "node:crypto";

// This account is seeded only for the explicitly enabled loopback demo.
export const localDemoWorkspace = "35a9b3b5-17d0-4e01-8da8-5f3b74855d6b";
export const localDemoEmail = "demo@juniper.clearance.test";
export const localDemoPassword = "juniper-sample-access";

// The public demo is a separate deployment with its own database, roles,
// origin and cookie prefix. These accounts exist only in that synthetic
// database and are never created in a customer workspace.
export const publicDemoVisitorEmail = "visitor@juniper.clearance.test";
export const publicDemoPersonas = [
  { id: "visitor", name: "Visitor", email: publicDemoVisitorEmail },
  {
    id: "employee",
    name: "Sam Rivera (Employee)",
    email: "employee@juniper.clearance.test",
  },
  {
    id: "finance",
    name: "Drew Patel (Finance)",
    email: "finance@juniper.clearance.test",
  },
  {
    id: "owner",
    name: "Morgan Lee (Owner)",
    email: "owner@juniper.clearance.test",
  },
] as const;
export type PublicDemoPersona = (typeof publicDemoPersonas)[number];
export const publicDemoEmails: readonly string[] = publicDemoPersonas.map(
  ({ email }) => email,
);

export function localDemoOrigin(
  env: Readonly<Record<string, string | undefined>> = process.env,
) {
  if (
    env.CLEARANCE_LOCAL_DEMO !== "1" ||
    env.CLEARANCE_FICTIONAL_WORKSPACE !== localDemoWorkspace
  )
    return;

  const origin = URL.parse(env.BETTER_AUTH_URL ?? "");
  const database = URL.parse(env.DATABASE_URL ?? "");
  const loopback = ["127.0.0.1", "localhost"];
  if (
    origin &&
    origin.origin === env.BETTER_AUTH_URL &&
    ["http:", "https:"].includes(origin.protocol) &&
    loopback.includes(origin.hostname) &&
    database &&
    ["postgres:", "postgresql:"].includes(database.protocol) &&
    loopback.includes(database.hostname)
  )
    return origin;
}

function postgresUrl(value: string | undefined) {
  if (!value || !URL.canParse(value)) return;
  const url = new URL(value);
  if (
    !["postgres:", "postgresql:"].includes(url.protocol) ||
    !url.hostname ||
    !url.username ||
    url.pathname.length <= 1
  )
    return;
  return url;
}

// The public demo is enabled only for an explicit synthetic deployment: a
// database whose name identifies it as the demo, three distinct database
// roles, the fictional workspace and a dedicated origin. It never reuses the
// loopback demo flag or a customer database.
export function publicDemoOrigin(
  env: Readonly<Record<string, string | undefined>> = process.env,
) {
  if (
    env.CLEARANCE_PUBLIC_DEMO !== "1" ||
    env.CLEARANCE_LOCAL_DEMO === "1" ||
    env.CLEARANCE_DEMO_DATABASE !== "1" ||
    env.CLEARANCE_DEMO_WORKSPACE !== localDemoWorkspace
  )
    return;
  if (
    !env.CLEARANCE_FIXTURE_PASSWORD ||
    env.CLEARANCE_FIXTURE_PASSWORD.length < 12
  )
    return;

  const origin = URL.parse(env.BETTER_AUTH_URL ?? "");
  if (
    !origin ||
    origin.origin !== env.BETTER_AUTH_URL ||
    !["http:", "https:"].includes(origin.protocol) ||
    (origin.protocol !== "https:" &&
      !["127.0.0.1", "localhost"].includes(origin.hostname))
  )
    return;

  const runtime = postgresUrl(env.DATABASE_URL);
  const migration = postgresUrl(env.MIGRATION_DATABASE_URL);
  const indexer = postgresUrl(env.INDEXER_DATABASE_URL);
  if (!runtime || !migration || !indexer) return;
  if (
    runtime.host !== migration.host ||
    runtime.pathname !== migration.pathname ||
    runtime.host !== indexer.host ||
    runtime.pathname !== indexer.pathname
  )
    return;
  if (!/demo/i.test(runtime.pathname)) return;
  if (
    runtime.username === migration.username ||
    runtime.username === indexer.username ||
    migration.username === indexer.username
  )
    return;
  return origin;
}

export function demoSession(
  env: Readonly<Record<string, string | undefined>> = process.env,
) {
  const publicDemo = publicDemoOrigin(env);
  if (publicDemo)
    return {
      kind: "public" as const,
      workspace: localDemoWorkspace,
      origin: publicDemo,
    };
  const local = localDemoOrigin(env);
  if (local)
    return {
      kind: "local" as const,
      workspace: localDemoWorkspace,
      origin: local,
    };
  return undefined;
}

// The seed script runs in its own process with this flag. The application
// process never sets it, so demo writes stay denied at runtime.
export function demoSeed(
  env: Readonly<Record<string, string | undefined>> = process.env,
) {
  return env.CLEARANCE_DEMO_SEED === "1";
}

export function demoPersonaForEmail(email: string | null | undefined) {
  return publicDemoPersonas.find((persona) => persona.email === email)?.id;
}

export function demoPersonaPassword(persona: string) {
  return persona === "visitor"
    ? localDemoPassword
    : process.env.CLEARANCE_FIXTURE_PASSWORD;
}

export const demoVisitorCookie = "clearance_demo_visitor";

function visitorSecret(
  env: Readonly<Record<string, string | undefined>> = process.env,
) {
  const secret = env.BETTER_AUTH_SECRET;
  if (!secret || secret.length < 32) throw new Error("Missing session secret");
  return secret;
}

function signVisitorId(
  visitorId: string,
  env: Readonly<Record<string, string | undefined>> = process.env,
) {
  return createHmac("sha256", visitorSecret(env))
    .update("clearance-demo-visitor-v1:" + visitorId)
    .digest("base64url");
}

export function sealVisitorId(
  visitorId: string,
  env: Readonly<Record<string, string | undefined>> = process.env,
) {
  return visitorId + "." + signVisitorId(visitorId, env);
}

export function openVisitorId(
  value: string | undefined,
  env: Readonly<Record<string, string | undefined>> = process.env,
) {
  if (!value) return;
  const [visitorId, signature, ...rest] = value.split(".");
  if (!visitorId || !signature || rest.length) return;
  if (!/^[0-9a-f-]{36}$/i.test(visitorId)) return;
  const actual = Buffer.from(signature);
  const expected = Buffer.from(signVisitorId(visitorId, env));
  if (actual.length !== expected.length || !timingSafeEqual(actual, expected))
    return;
  return visitorId;
}

function cookieValue(header: string | null, name: string) {
  if (!header) return;
  for (const part of header.split(";")) {
    const [key, ...rest] = part.trim().split("=");
    if (key === name) return decodeURIComponent(rest.join("="));
  }
}

export function demoVisitor(
  request: Request,
  env: Readonly<Record<string, string | undefined>> = process.env,
) {
  return openVisitorId(
    cookieValue(request.headers.get("cookie"), demoVisitorCookie),
    env,
  );
}

export function demoVisitorCookieHeader(
  visitorId: string,
  origin: URL,
  env: Readonly<Record<string, string | undefined>> = process.env,
) {
  const secure = origin.protocol === "https:" ? "; Secure" : "";
  return `${demoVisitorCookie}=${encodeURIComponent(sealVisitorId(visitorId, env))}; Path=/; HttpOnly; SameSite=Lax; Max-Age=86400${secure}`;
}

// The raw address is never stored. The hash only bounds demo entry attempts.
export function demoIpHash(
  request: Request,
  env: Readonly<Record<string, string | undefined>> = process.env,
) {
  const forwarded = request.headers
    .get("x-forwarded-for")
    ?.split(",")[0]
    ?.trim();
  const address = forwarded || request.headers.get("x-real-ip") || "loopback";
  return createHmac("sha256", visitorSecret(env))
    .update("clearance-demo-ip-v1:" + address)
    .digest("hex");
}

// The site sends `Referrer-Policy: no-referrer`, so Chromium serialises the
// Origin of a same-origin form submission as "null". Trust the browser's Fetch
// Metadata instead, and keep the Origin check for non-browser clients.
export function demoRequestAllowed(request: Request, origin: URL) {
  if (request.headers.get("sec-fetch-site") === "same-origin") return true;
  return request.headers.get("origin") === origin.origin;
}
