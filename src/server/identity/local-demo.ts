// This account is seeded only for the explicitly enabled loopback demo.
export const localDemoWorkspace = "35a9b3b5-17d0-4e01-8da8-5f3b74855d6b";
export const localDemoEmail = "demo@juniper.clearance.test";
export const localDemoPassword = "juniper-sample-access";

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

// The site sends `Referrer-Policy: no-referrer`, so Chromium serialises the
// Origin of a same-origin form submission as "null". Trust the browser's Fetch
// Metadata instead, and keep the Origin check for non-browser clients.
export function demoRequestAllowed(request: Request, origin: URL) {
  if (request.headers.get("sec-fetch-site") === "same-origin") return true;
  return request.headers.get("origin") === origin.origin;
}
