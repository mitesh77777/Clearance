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
export function sarvamKey(
  workspace: string,
  operation: "embedding" | "generation",
  env: Readonly<Record<string, string | undefined>> = process.env,
) {
  const flag =
    operation === "embedding"
      ? env.CLEARANCE_EMBEDDINGS
      : env.CLEARANCE_GENERATION;
  if (flag !== "sarvam" || workspace !== env.CLEARANCE_FICTIONAL_WORKSPACE)
    return undefined;
  const url = env.BETTER_AUTH_URL;
  if (
    !url ||
    !URL.canParse(url) ||
    !["127.0.0.1", "localhost"].includes(new URL(url).hostname)
  )
    throw new Error(
      "Live AI is currently available only in the loopback fictional workspace.",
    );
  const key = env.SARVAM_API_KEY;
  if (!key || !/^sk_[\w-]+$/.test(key))
    throw new Error("Set SARVAM_API_KEY to enable Sarvam.");
  return key;
}
