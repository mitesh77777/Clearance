import { expect, it } from "vitest";
import { databaseUrl } from "../../src/server/env";
import {
  demoRequestAllowed,
  localDemoOrigin,
  localDemoWorkspace,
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
