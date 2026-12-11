import { expect, it } from "vitest";
import { databaseUrl } from "../../src/server/env";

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
