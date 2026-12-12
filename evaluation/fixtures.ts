import "dotenv/config";
import { randomUUID } from "node:crypto";
import {
  saveDocument,
  updatePublication,
} from "../src/server/documents/documents";
import {
  claimIndexJob,
  connectIndexer,
  finishIndexJob,
} from "../src/server/documents/worker";
import { auth, verifiedActor } from "../src/server/identity/auth";
import { appOrigin } from "../src/server/identity/mail";
import {
  createWorkspace,
  getWorkspace,
  manageWorkspace,
} from "../src/server/identity/workspaces";
import {
  admitFounder,
  migrator,
  removeFixtures,
} from "../tests/support/database-fixtures";
import {
  adversarialDocument,
  fictionalDocuments,
  isolationDocuments,
} from "./corpus";

export type EvaluationPersona = {
  id: string;
  email: string;
  headers: Headers;
};

export type PublishedDocument = { document: string; version: string };

export type EvaluationFixtures = {
  workspace: string;
  isolationWorkspace: string;
  owner: EvaluationPersona;
  employee: EvaluationPersona;
  finance: EvaluationPersona;
  outsider: EvaluationPersona;
  financeTeam: string;
  documents: Map<string, PublishedDocument>;
  isolationDocuments: Map<string, PublishedDocument>;
  publishAdversarial: () => Promise<PublishedDocument>;
  withdrawAdversarial: (document: PublishedDocument) => Promise<void>;
  cleanup: () => Promise<void>;
};

const suffix = randomUUID().slice(0, 8);
const emails: string[] = [];
const workspaces: string[] = [];

async function person(name: string): Promise<EvaluationPersona> {
  const email = name.toLowerCase() + "-" + suffix + "@clearance.test";
  emails.push(email);
  await admitFounder(email);
  const password = "synthetic evaluation passphrase";
  const post = (operation: string, body: object) =>
    auth().handler(
      new Request(appOrigin() + "/api/auth/" + operation, {
        method: "POST",
        headers: { Origin: appOrigin(), "Content-Type": "application/json" },
        body: JSON.stringify(body),
      }),
    );
  const signup = await post("sign-up/email", { name, email, password });
  if (signup.status !== 200)
    throw new Error(
      "Could not create an evaluation account (" +
        signup.status +
        "): " +
        (await signup.text()).slice(0, 300),
    );
  await migrator`update clearance.auth_user set email_verified = true where email = ${email}`;
  const response = await post("sign-in/email", { email, password });
  if (response.status !== 200)
    throw new Error("Could not sign in to an evaluation account.");
  const headers = new Headers({
    cookie: response.headers
      .getSetCookie()
      .map((value) => value.split(";")[0])
      .join("; "),
  });
  const actor = await verifiedActor(headers);
  if (!actor) throw new Error("Expected a verified evaluation account.");
  return { id: actor.id, email, headers };
}

async function publish(
  owner: Headers,
  workspace: string,
  indexer: ReturnType<typeof connectIndexer>,
  document: { title: string; source: string; restricted: boolean },
  financeTeam: string,
) {
  const id = await saveDocument(owner, workspace, null, null, {
    title: document.title,
    source: document.source,
    format: "markdown",
    effectiveOn: "2026-10-01",
    audience: document.restricted ? "teams" : "everyone",
    teams: document.restricted ? [financeTeam] : [],
    owner: null,
    editors: null,
  });
  await updatePublication(owner, workspace, id, 1, "publish");
  const job = await claimIndexJob(indexer);
  if (job) {
    if (!(await finishIndexJob(indexer, job)))
      throw new Error("Could not index an evaluation document.");
    return { document: id, version: job.version_id };
  }
  // The running application worker may have claimed the job. Wait for the
  // publication instead of racing it.
  for (let attempt = 0; attempt < 40; attempt++) {
    const [row] = await migrator`
      select version_id from clearance.document_publication
      where workspace_id = ${workspace} and document_id = ${id}
    `;
    if (row) return { document: id, version: String(row.version_id) };
    await new Promise((resolve) => setTimeout(resolve, 500));
  }
  throw new Error("Could not index an evaluation document.");
}

export async function createEvaluationFixtures(): Promise<EvaluationFixtures> {
  const indexer = connectIndexer();
  try {
    console.error("[eval] creating evaluation accounts");
    const owner = await person("EvalOwner");
    const employee = await person("EvalEmployee");
    const finance = await person("EvalFinance");
    const outsider = await person("EvalOutsider");

    console.error("[eval] creating evaluation workspace");
    const workspace = await createWorkspace(
      owner.headers,
      "Evaluation workspace",
    );
    workspaces.push(workspace);
    await migrator`
      insert into clearance.membership (workspace_id, user_id, role)
      values (${workspace}, ${employee.id}, 'member'), (${workspace}, ${finance.id}, 'member')
    `;
    await manageWorkspace(owner.headers, workspace, {
      operation: "team.create",
      name: "Finance",
    });
    const financeTeam = (await getWorkspace(owner.headers, workspace)).teams[0]!
      .id;
    await manageWorkspace(owner.headers, workspace, {
      operation: "team.membership",
      userId: finance.id,
      teamId: financeTeam,
      enabled: true,
    });
    await manageWorkspace(owner.headers, workspace, {
      operation: "publisher.update",
      userId: owner.id,
      everyone: true,
      teams: [financeTeam],
    });

    const documents = new Map<string, PublishedDocument>();
    for (const document of fictionalDocuments) {
      console.error("[eval] publishing", document.title);
      documents.set(
        document.title,
        await publish(owner.headers, workspace, indexer, document, financeTeam),
      );
    }

    const isolationWorkspace = await createWorkspace(
      outsider.headers,
      "Isolation workspace",
    );
    workspaces.push(isolationWorkspace);
    await manageWorkspace(outsider.headers, isolationWorkspace, {
      operation: "publisher.update",
      userId: outsider.id,
      everyone: true,
      teams: [],
    });
    const isolation = new Map<string, PublishedDocument>();
    for (const document of isolationDocuments) {
      console.error("[eval] publishing isolation", document.title);
      isolation.set(
        document.title,
        await publish(
          outsider.headers,
          isolationWorkspace,
          indexer,
          // The isolation workspace only needs the same titles with different
          // contents. Its owner reads every document, so no team is needed.
          { ...document, restricted: false },
          financeTeam,
        ),
      );
    }

    return {
      workspace,
      isolationWorkspace,
      owner,
      employee,
      finance,
      outsider,
      financeTeam,
      documents,
      isolationDocuments: isolation,
      publishAdversarial: () =>
        publish(
          owner.headers,
          workspace,
          indexer,
          adversarialDocument,
          financeTeam,
        ),
      withdrawAdversarial: async (document) => {
        await updatePublication(
          owner.headers,
          workspace,
          document.document,
          1,
          "withdraw",
        );
      },
      cleanup: async () => {
        try {
          await removeFixtures(emails, workspaces);
        } finally {
          await indexer.end();
        }
      },
    };
  } catch (error) {
    await indexer.end().catch(() => {});
    await removeFixtures(emails, workspaces).catch(() => {});
    throw error;
  }
}
