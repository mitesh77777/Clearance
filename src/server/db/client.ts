import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import { databaseUrl } from "../env";

export function connectDatabase() {
  // Close idle connections so a serverless host can sleep the service when
  // nobody is using it. Neon also suspends its compute when the last
  // connection goes away.
  return drizzle(
    postgres(databaseUrl("DATABASE_URL"), {
      max: 3,
      idle_timeout: 20,
      connect_timeout: 10,
    }),
  );
}

let database: ReturnType<typeof connectDatabase> | undefined;

export function db() {
  return (database ??= connectDatabase());
}
