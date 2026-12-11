import "dotenv/config";
import postgres from "postgres";
import { databaseUrl } from "../../src/server/env";

export const migrator = postgres(databaseUrl("MIGRATION_DATABASE_URL"), {
  max: 1,
});

export async function admitFounder(email: string) {
  await migrator`
    insert into clearance.founder_admission (email, expires_at)
    values (${email}, now() + interval '1 day')
  `;
}

export async function removeFixtures(emails: string[], workspaces: string[]) {
  await migrator.begin(async (tx) => {
    await tx`select pg_advisory_xact_lock(hashtextextended('clearance.ai_usage', 0))`;
    await tx`
      update clearance.ai_usage total set credits = total.credits - fixture.credits
      from (select day, sum(credits)::int as credits from clearance.ai_usage
        where workspace_id = any(${workspaces}::uuid[]) group by day) fixture
      where total.workspace_id is null and total.day = fixture.day
    `;
    await tx`delete from clearance.document where workspace_id = any(${workspaces}::uuid[])`;
    await tx`delete from clearance.invitation where workspace_id = any(${workspaces}::uuid[])`;
    await tx`delete from clearance.audit_event where workspace_id = any(${workspaces}::uuid[])`;
    await tx`delete from clearance.team where workspace_id = any(${workspaces}::uuid[])`;
    await tx`delete from clearance.membership where workspace_id = any(${workspaces}::uuid[])`;
    await tx`delete from clearance.workspace where id = any(${workspaces}::uuid[])`;
    await tx`delete from clearance.founder_admission where email = any(${emails})`;
    await tx`delete from clearance.auth_user where email = any(${emails})`;
  });
}
