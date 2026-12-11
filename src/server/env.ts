type DatabaseVariable =
  "DATABASE_URL" | "MIGRATION_DATABASE_URL" | "INDEXER_DATABASE_URL";

export function databaseUrl(
  key: DatabaseVariable,
  env: Readonly<Record<string, string | undefined>> = process.env,
): string {
  const value = env[key];
  const url = value && URL.canParse(value) ? new URL(value) : undefined;
  if (
    !value ||
    !url ||
    !["postgres:", "postgresql:"].includes(url.protocol) ||
    !url.hostname ||
    !url.username ||
    url.pathname.length <= 1
  ) {
    throw new Error(
      `Set ${key} to a PostgreSQL URL with a user, host and database name.`,
    );
  }
  return value;
}
