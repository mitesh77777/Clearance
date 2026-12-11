import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import { databaseUrl } from "../env";

export function connectDatabase() {
  return drizzle(postgres(databaseUrl("DATABASE_URL")));
}

let database: ReturnType<typeof connectDatabase> | undefined;

export function db() {
  return (database ??= connectDatabase());
}
