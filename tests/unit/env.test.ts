import { expect, it } from "vitest";
import { databaseUrl } from "../../src/server/env";
import {
  demoPersonaForEmail,
  demoRequestAllowed,
  demoSession,
  localDemoOrigin,
  localDemoWorkspace,
  openVisitorId,
  publicDemoOrigin,
  publicDemoVisitorEmail,
  sealVisitorId,
} from "../../src/server/identity/local-demo";

it.each(["DATABASE_URL", "MIGRATION_DATABASE_URL"] as const)(
  "reads only %s",
  (key) => {
    const url = "postgresql://example@localhost/clearance";
    expect(databaseUrl(key, { [key]: url })).toBe(url);
  },
);

it.each([
  undefined,
  "garbage",
  "https://example@localhost/db",
  "postgres://example@localhost/",
  "postgres://localhost/db",
])(
  "rejects invalid database settings without echoing their values",
  (value) => {
    expect(() => databaseUrl("DATABASE_URL", { DATABASE_URL: value })).toThrow(
      /^Set DATABASE_URL to a PostgreSQL URL with a user, host and database name\.$/,
    );
  },
);

it("enables the demo only for the opted-in loopback sample configuration", () => {
  const env = {
    CLEARANCE_LOCAL_DEMO: "1",
    CLEARANCE_FICTIONAL_WORKSPACE: localDemoWorkspace,
    BETTER_AUTH_URL: "http://127.0.0.1:3001",
    DATABASE_URL: "postgresql://example@127.0.0.1/clearance",
  };
  expect(localDemoOrigin(env)?.origin).toBe(env.BETTER_AUTH_URL);
  expect(
    localDemoOrigin({ ...env, CLEARANCE_LOCAL_DEMO: "0" }),
  ).toBeUndefined();
  expect(
    localDemoOrigin({ ...env, CLEARANCE_FICTIONAL_WORKSPACE: "other" }),
  ).toBeUndefined();
  expect(
    localDemoOrigin({ ...env, BETTER_AUTH_URL: "https://clearance.example" }),
  ).toBeUndefined();
  expect(
    localDemoOrigin({
      ...env,
      DATABASE_URL: "postgresql://example@db.example/clearance",
    }),
  ).toBeUndefined();
});

it("accepts the demo form only from the same origin", () => {
  const origin = new URL("http://127.0.0.1:3000");
  const request = (headers: Record<string, string>) =>
    new Request(origin, { method: "POST", headers });
  // Chromium sends Origin: null for same-origin forms under no-referrer.
  expect(
    demoRequestAllowed(
      request({ origin: "null", "sec-fetch-site": "same-origin" }),
      origin,
    ),
  ).toBe(true);
  expect(demoRequestAllowed(request({ origin: origin.origin }), origin)).toBe(
    true,
  );
  expect(
    demoRequestAllowed(
      request({
        origin: "https://attacker.example",
        "sec-fetch-site": "cross-site",
      }),
      origin,
    ),
  ).toBe(false);
  expect(demoRequestAllowed(request({ origin: "null" }), origin)).toBe(false);
});

const publicDemoEnv = {
  CLEARANCE_PUBLIC_DEMO: "1",
  CLEARANCE_DEMO_DATABASE: "1",
  CLEARANCE_DEMO_WORKSPACE: localDemoWorkspace,
  CLEARANCE_FIXTURE_PASSWORD: "demo-fixture-password",
  BETTER_AUTH_URL: "https://demo.clearance.example",
  DATABASE_URL: "postgresql://demo_app:secret@db.example/clearance_demo",
  MIGRATION_DATABASE_URL:
    "postgresql://demo_migrator:secret@db.example/clearance_demo",
  INDEXER_DATABASE_URL:
    "postgresql://demo_indexer:secret@db.example/clearance_demo",
};

it("enables the public demo only for the isolated synthetic deployment", () => {
  expect(publicDemoOrigin(publicDemoEnv)?.origin).toBe(
    publicDemoEnv.BETTER_AUTH_URL,
  );
  expect(demoSession(publicDemoEnv)?.kind).toBe("public");
  expect(
    publicDemoOrigin({ ...publicDemoEnv, CLEARANCE_PUBLIC_DEMO: "0" }),
  ).toBeUndefined();
  expect(
    publicDemoOrigin({ ...publicDemoEnv, CLEARANCE_LOCAL_DEMO: "1" }),
  ).toBeUndefined();
  expect(
    publicDemoOrigin({ ...publicDemoEnv, CLEARANCE_DEMO_DATABASE: "0" }),
  ).toBeUndefined();
  expect(
    publicDemoOrigin({ ...publicDemoEnv, CLEARANCE_DEMO_WORKSPACE: "other" }),
  ).toBeUndefined();
  expect(
    publicDemoOrigin({ ...publicDemoEnv, CLEARANCE_FIXTURE_PASSWORD: "short" }),
  ).toBeUndefined();
  expect(
    publicDemoOrigin({
      ...publicDemoEnv,
      BETTER_AUTH_URL: "http://demo.clearance.example",
    }),
  ).toBeUndefined();
  expect(
    publicDemoOrigin({
      ...publicDemoEnv,
      DATABASE_URL: "postgresql://demo_app:secret@db.example/clearance",
    }),
  ).toBeUndefined();
  expect(
    publicDemoOrigin({
      ...publicDemoEnv,
      MIGRATION_DATABASE_URL:
        "postgresql://demo_migrator:secret@other.example/clearance_demo",
    }),
  ).toBeUndefined();
  expect(
    publicDemoOrigin({
      ...publicDemoEnv,
      DATABASE_URL:
        "postgresql://demo_migrator:secret@db.example/clearance_demo",
    }),
  ).toBeUndefined();
});

it("maps only seeded demo accounts to personas", () => {
  expect(demoPersonaForEmail(publicDemoVisitorEmail)).toBe("visitor");
  expect(demoPersonaForEmail("finance@juniper.clearance.test")).toBe("finance");
  expect(demoPersonaForEmail("someone@example.com")).toBeUndefined();
});

it("signs and verifies the demo visitor key", () => {
  const env = { BETTER_AUTH_SECRET: "a".repeat(32) };
  const visitor = "123e4567-e89b-12d3-a456-426614174000";
  const sealed = sealVisitorId(visitor, env);
  expect(openVisitorId(sealed, env)).toBe(visitor);
  expect(
    openVisitorId(sealed, { BETTER_AUTH_SECRET: "b".repeat(32) }),
  ).toBeUndefined();
  expect(openVisitorId("not-a-visitor", env)).toBeUndefined();
});
