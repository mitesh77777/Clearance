import "dotenv/config";
import postgres from "postgres";
import {
  saveDocument,
  updatePublication,
} from "../src/server/documents/documents";
import { databaseUrl } from "../src/server/env";
import { auth, verifiedActor } from "../src/server/identity/auth";
import {
  localDemoEmail,
  localDemoOrigin,
  localDemoPassword,
  localDemoWorkspace,
  publicDemoOrigin,
  publicDemoVisitorEmail,
} from "../src/server/identity/local-demo";
import { appOrigin } from "../src/server/identity/mail";
import { fictionalDocuments, financeTeamId } from "../evaluation/corpus";

const workspace = localDemoWorkspace;
const finance = financeTeamId;
const name = "Juniper Studio";
const personas = [
  { name: "Morgan Lee", email: "owner@juniper.clearance.test", role: "owner" },
  {
    name: "Sam Rivera",
    email: "employee@juniper.clearance.test",
    role: "member",
  },
  {
    name: "Drew Patel",
    email: "finance@juniper.clearance.test",
    role: "member",
  },
] as const;

const documents = fictionalDocuments;

async function seed() {
  // Resolve the demo mode before the seed process switches to the migration
  // role and a loopback seed origin. The running demo process keeps its own
  // environment; this process only creates synthetic data.
  const publicDemo = publicDemoOrigin();
  const localDemo = localDemoOrigin();
  const demo = localDemo ?? publicDemo;
  const demoOrigin = demo?.origin ?? appOrigin();
  const runtimeUrl = databaseUrl("DATABASE_URL");
  const migrationUrl = databaseUrl("MIGRATION_DATABASE_URL");
  const runtime = new URL(runtimeUrl);
  const migration = new URL(migrationUrl);
  if (
    runtime.host !== migration.host ||
    runtime.pathname !== migration.pathname
  )
    throw new Error("Use the same database for demo seeding and runtime.");

  process.env.DATABASE_URL = migrationUrl;
  process.env.CLEARANCE_PUBLIC_DEMO = "0";
  process.env.CLEARANCE_DEMO_SEED = "1";
  // Better Auth needs a loopback origin and the in-memory mail sink to create
  // the synthetic accounts. The running demo uses its own origin and secret.
  process.env.BETTER_AUTH_URL = "http://127.0.0.1:3200";
  process.env.CLEARANCE_LOCAL_MAIL_KEY ??= "clearance-demo-seed";

  const origin = appOrigin();
  const password = process.env.CLEARANCE_FIXTURE_PASSWORD;
  if (!password || password.length < 12) {
    throw new Error("Set CLEARANCE_FIXTURE_PASSWORD (12 characters minimum).");
  }
  if (
    !publicDemo &&
    !["127.0.0.1", "localhost"].includes(new URL(origin).hostname)
  ) {
    throw new Error("Use the loopback origin for the local demo.");
  }
  const migrator = postgres(migrationUrl, { max: 1 });
  const people = [
    ...personas,
    ...(localDemo
      ? [
          {
            email: localDemoEmail,
            name: "Demo visitor",
            role: "member",
          } as const,
        ]
      : []),
    ...(publicDemo
      ? [
          {
            email: publicDemoVisitorEmail,
            name: "Visitor",
            role: "member",
          } as const,
        ]
      : []),
  ];
  try {
    const existing =
      await migrator`select name from clearance.workspace where id = ${workspace}`;
    if (existing.length && existing[0]?.name !== name)
      throw new Error("Fixture workspace ID is already used.");
    const authHeaders = new Headers({ Origin: origin });
    const users: ((typeof people)[number] & {
      id: string;
      headers: Headers;
    })[] = [];
    for (const person of people) {
      const { email } = person;
      const accountPassword =
        email === localDemoEmail || email === publicDemoVisitorEmail
          ? localDemoPassword
          : password;
      const found =
        await migrator`select id from clearance.auth_user where email = ${email}`;
      if (!found.length) {
        await migrator`insert into clearance.founder_admission (email, expires_at)
          values (${email}, now() + interval '1 day') on conflict (email) do nothing`;
        const signup = await auth().api.signUpEmail({
          headers: authHeaders,
          body: { email, name: person.name, password: accountPassword },
          asResponse: true,
        });
        if (!signup.ok) throw new Error("Could not create a fixture account.");
        await migrator`update clearance.auth_user set email_verified = true where email = ${email}`;
        await migrator`delete from clearance.founder_admission where email = ${email}`;
      }
      const signin = await auth().api.signInEmail({
        headers: authHeaders,
        body: { email, password: accountPassword },
        asResponse: true,
      });
      const headers = new Headers({
        cookie: signin.headers
          .getSetCookie()
          .map((value) => value.split(";")[0])
          .join("; "),
      });
      const actor = signin.ok
        ? (await auth().api.getSession({ headers }))?.user
        : null;
      if (!actor?.emailVerified)
        throw new Error(
          "Could not sign in to a fixture account. Use its original fixture password.",
        );
      users.push({ ...person, id: actor.id, headers });
    }
    const [owner, , financeUser] = users;
    if (!owner || !financeUser) throw new Error("Missing fixture participants");
    await migrator.begin(async (tx) => {
      await tx`insert into clearance.workspace (id, name) values (${workspace}, ${name}) on conflict do nothing`;
      for (const user of users) {
        await tx`insert into clearance.membership (workspace_id, user_id, role, publish_everyone)
          values (${workspace}, ${user.id}, ${user.role}, ${user.role === "owner"}) on conflict do nothing`;
      }
      await tx`insert into clearance.team (workspace_id, id, name) values (${workspace}, ${finance}, 'Finance') on conflict do nothing`;
      await tx`insert into clearance.team_member (workspace_id, team_id, user_id)
        values (${workspace}, ${finance}, ${financeUser.id}) on conflict do nothing`;
      await tx`insert into clearance.publisher_team (workspace_id, team_id, user_id)
        values (${workspace}, ${finance}, ${owner.id}) on conflict do nothing`;
    });
    if (demo) {
      const visitorEmail = publicDemo ? publicDemoVisitorEmail : localDemoEmail;
      const visitor = users.find((person) => person.email === visitorEmail);
      if (!visitor || !(await verifiedActor(visitor.headers)))
        throw new Error("The demo account is outside its sample workspace.");
    }
    for (const document of documents) {
      const [prior] = await migrator`select document_id, revision
        from clearance.document_draft where workspace_id = ${workspace} and title = ${document.title}`;
      const id =
        prior?.document_id ??
        (await saveDocument(owner.headers, workspace, null, null, {
          title: document.title,
          source: document.source,
          format: "markdown",
          effectiveOn: "2026-10-01",
          audience: document.restricted ? "teams" : "everyone",
          teams: document.restricted ? [finance] : [],
          owner: null,
          editors: null,
        }));
      const [job] = await migrator`select status from clearance.index_job j
        join clearance.document_version v on (v.workspace_id, v.document_id, v.id) =
          (j.workspace_id, j.document_id, j.version_id)
        where j.document_id = ${id} and v.revision = ${prior?.revision ?? 1}`;
      if (!job || job.status === "failed") {
        await updatePublication(
          owner.headers,
          workspace,
          id,
          prior?.revision ?? 1,
          job ? "retry" : "publish",
        );
      }
    }
    console.log(
      name + " — " + demoOrigin + "/workspaces/" + workspace + "/ask",
    );
    console.log("Accounts: " + people.map(({ email }) => email).join(", "));
  } finally {
    await migrator.end();
  }
}

seed()
  .then(() => {
    process.exit(0);
  })
  .catch(() => {
    console.error(
      "Fictional workspace setup failed. Check loopback settings, database migration and fixture password.",
    );
    process.exit(1);
  });
