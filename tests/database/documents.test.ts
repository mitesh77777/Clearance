import "dotenv/config";
import { randomUUID } from "node:crypto";
import postgres from "postgres";
import { sql } from "drizzle-orm";
import { afterAll, expect, it, vi } from "vitest";
import { ask, inspectSource } from "../../src/server/ask/answer";
import { retrieve } from "../../src/server/ask/retrieval";
import { localEmbedding } from "../../src/server/ask/local-ai";
import {
  getDocumentEditor,
  getEditorialVersion,
  library,
  readDocument,
  saveDocument,
  updatePublication,
  type DocumentInput,
} from "../../src/server/documents/documents";
import {
  claimIndexJob,
  connectIndexer,
  finishIndexJob,
} from "../../src/server/documents/worker";
import { databaseUrl } from "../../src/server/env";
import { auth, verifiedActor } from "../../src/server/identity/auth";
import { appOrigin } from "../../src/server/identity/mail";
import {
  asActor,
  createWorkspace,
  getWorkspace,
  manageWorkspace,
} from "../../src/server/identity/workspaces";
import {
  admitFounder,
  migrator,
  removeFixtures,
} from "../support/database-fixtures";

const runtime = postgres(databaseUrl("DATABASE_URL"), { max: 1 });
const indexer = connectIndexer();
const secondIndexer = connectIndexer();
const suffix = randomUUID().slice(0, 8);
const emails: string[] = [];
const workspaces: string[] = [];

afterAll(async () => {
  try {
    await removeFixtures(emails, workspaces);
  } finally {
    await Promise.all([
      migrator.end(),
      runtime.end(),
      indexer.end(),
      secondIndexer.end(),
    ]);
  }
});

async function person(name: string) {
  const email = name.toLowerCase() + "-" + suffix + "@clearance.test";
  emails.push(email);
  await admitFounder(email);
  const password = "synthetic policy test passphrase";
  const post = (operation: string, body: object) =>
    auth().handler(
      new Request(appOrigin() + "/api/auth/" + operation, {
        method: "POST",
        headers: { Origin: appOrigin(), "Content-Type": "application/json" },
        body: JSON.stringify(body),
      }),
    );
  const signup = await post("sign-up/email", { name, email, password });
  expect(signup.status).toBe(200);
  await migrator`update clearance.auth_user set email_verified = true where email = ${email}`;
  const response = await post("sign-in/email", { email, password });
  expect(response.status).toBe(200);
  const headers = new Headers({
    cookie: response.headers
      .getSetCookie()
      .map((value) => value.split(";")[0])
      .join("; "),
  });
  const actor = await verifiedActor(headers);
  if (!actor) throw new Error("Expected a verified fixture account.");
  return { id: actor.id, headers };
}

async function create(owner: Headers, name: string) {
  const id = await createWorkspace(owner, name);
  workspaces.push(id);
  return id;
}

function draft(
  body: string,
  fields: Partial<DocumentInput> = {},
): DocumentInput {
  return {
    title: "Travel Handbook",
    source: body,
    format: "markdown",
    audience: "everyone",
    owner: null,
    teams: [],
    editors: null,
    effectiveOn: "2026-10-05",
    ...fields,
  };
}

it("makes atomic worst-case reservations at the workspace limit", async () => {
  const owner = await person("Budget");
  const workspace = await create(owner.headers, "Budget fixture");
  const calls = await Promise.all(
    Array.from({ length: 32 }, () =>
      asActor(owner.headers, workspace, async (tx) => {
        const [row] = await tx.execute<{ allowed: boolean }>(
          sql`select clearance.reserve_ask('answer') as allowed`,
        );
        return row?.allowed;
      }),
    ),
  );
  expect(calls.filter(Boolean)).toHaveLength(30);
  const meter =
    await migrator`select credits from clearance.ai_usage where workspace_id = ${workspace}`;
  expect(meter[0]?.credits).toBe(360);
  await expect(
    runtime`select clearance.charge_ai(${workspace}, 1)`,
  ).rejects.toMatchObject({ code: "42501" });
  expect(
    (await runtime`select clearance.reserve_ask('answer') as allowed`)[0]
      ?.allowed,
  ).toBe(false);
});

it("reindexes an existing publication atomically and excludes incompatible vectors", async () => {
  const owner = await person("Reindex");
  const workspace = await create(owner.headers, "Embedding fixture");
  await manageWorkspace(owner.headers, workspace, {
    operation: "publisher.update",
    userId: owner.id,
    everyone: true,
    teams: [],
  });
  const body = "A weekend cab claim requires an itemised receipt.";
  const reference = await saveDocument(
    owner.headers,
    workspace,
    null,
    null,
    draft(body),
  );
  await updatePublication(owner.headers, workspace, reference, 1, "publish");
  const initial = await takeJob();
  expect(await finishIndexJob(indexer, initial)).toBe(true);
  const old = {
    document: reference,
    version: initial.version_id,
    paragraph: "p-1",
  };
  const values = [1, ...new Array<number>(767).fill(0)];
  const currentModel = { model: "embeddinggemma-2-search-v1", values };

  vi.stubEnv("CLEARANCE_EMBEDDINGS", "sarvam");
  vi.stubEnv("CLEARANCE_FICTIONAL_WORKSPACE", workspace);
  vi.stubEnv("SARVAM_API_KEY", "sk_fixture");
  try {
    expect(
      (await getDocumentEditor(owner.headers, workspace, reference)).canReindex,
    ).toBe(true);
    await updatePublication(owner.headers, workspace, reference, 1, "reindex");
    const queued = await takeJob();
    expect(await inspectSource(owner.headers, workspace, old)).toMatchObject({
      text: body,
    });
    expect(
      await asActor(owner.headers, workspace, (tx) =>
        retrieve(tx, workspace, "xyz", currentModel),
      ),
    ).toEqual([]);
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => new Response(null, { status: 503 })),
    );
    expect(await finishIndexJob(indexer, queued)).toBe(false);
    expect(await inspectSource(owner.headers, workspace, old)).toMatchObject({
      text: body,
    });
    await updatePublication(owner.headers, workspace, reference, 2, "retry");
    vi.stubGlobal(
      "fetch",
      vi.fn(async () =>
        Response.json({
          model: "embeddinggemma-2",
          data: [{ index: 0, embedding: values }],
        }),
      ),
    );
    expect(await finishIndexJob(indexer, await takeJob())).toBe(true);
    expect(await inspectSource(owner.headers, workspace, old)).toBeUndefined();
    expect(
      await asActor(owner.headers, workspace, (tx) =>
        retrieve(tx, workspace, "xyz", currentModel),
      ),
    ).toMatchObject([{ source: { document: reference }, excerpt: body }]);
  } finally {
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
  }
});

async function takeJob() {
  const job = await claimIndexJob(indexer);
  if (!job) throw new Error("Expected an indexing job.");
  return job;
}

it(
  "isolates matching titles and shares one employee policy across search, counts, links and direct SQL",
  { timeout: 120_000 },
  async () => {
    const north = await person("North");
    const south = await person("South");
    const reader = await person("Reader");
    const admin = await person("Admin");
    const first = await create(north.headers, "North");
    const second = await create(south.headers, "South");
    await migrator`
    insert into clearance.membership (workspace_id, user_id, role)
    values (${first}, ${reader.id}, 'member'), (${first}, ${admin.id}, 'admin')
  `;
    for (const [headers, w, id] of [
      [north.headers, first, north.id],
      [south.headers, second, south.id],
    ] as const) {
      await manageWorkspace(headers, w, {
        operation: "publisher.update",
        userId: id,
        everyone: true,
        teams: [],
      });
    }
    await manageWorkspace(north.headers, first, {
      operation: "team.create",
      name: "Finance",
    });
    const finance = (await getWorkspace(north.headers, first)).teams[0]!.id;
    await manageWorkspace(north.headers, first, {
      operation: "publisher.update",
      userId: north.id,
      everyone: true,
      teams: [finance],
    });
    const protectedDraft = draft(
      "## Receipts\n\nNorthwind reimbursement requires a paper receipt.",
      {
        audience: "teams",
        teams: [finance],
        editors: [reader.id],
      },
    );
    const a = await saveDocument(
      north.headers,
      first,
      null,
      null,
      protectedDraft,
    );
    const b = await saveDocument(
      south.headers,
      second,
      null,
      null,
      draft("Evergreen staff keep a digital receipt."),
    );
    await expect(
      updatePublication(reader.headers, first, a, 1, "publish"),
    ).rejects.toMatchObject({ reason: "denied" });
    await expect(
      getDocumentEditor(admin.headers, first, a),
    ).rejects.toMatchObject({ reason: "unavailable" });
    await updatePublication(north.headers, first, a, 1, "publish");
    await updatePublication(south.headers, second, b, 1, "publish");
    expect(await finishIndexJob(indexer, await takeJob())).toBe(true);
    expect(await finishIndexJob(indexer, await takeJob())).toBe(true);

    const vector = {
      model: "local-sha256-v1",
      values: localEmbedding(
        "Receipts\nNorthwind reimbursement requires a paper receipt.",
      ),
    };
    for (const actor of [north, admin, reader]) {
      const denied = await asActor(actor.headers, first, (tx) =>
        retrieve(tx, first, "paper receipt", vector),
      );
      expect(denied).toEqual([]);
      for (const search of ["", "Travel Handbook", "paper receipt"]) {
        const result = await library(actor.headers, first, search, undefined);
        expect(result.documents).toEqual([]);
        expect(result.total).toBeNull();
      }
      await expect(
        readDocument(actor.headers, first, a, undefined),
      ).rejects.toMatchObject({ reason: "unavailable" });
    }
    const southLibrary = await library(
      south.headers,
      second,
      "Travel Handbook",
      undefined,
    );
    expect(
      southLibrary.documents.map(({ document_id, owner_name }) => [
        document_id,
        owner_name,
      ]),
    ).toEqual([[b, "South"]]);
    await expect(
      readDocument(south.headers, second, a, undefined),
    ).rejects.toMatchObject({ reason: "unavailable" });
    await expect(
      library(reader.headers, second, "", undefined),
    ).rejects.toMatchObject({ reason: "unavailable" });
    await expect(
      readDocument(reader.headers, second, b, undefined),
    ).rejects.toMatchObject({ reason: "unavailable" });

    await manageWorkspace(north.headers, first, {
      operation: "team.membership",
      userId: reader.id,
      teamId: finance,
      enabled: true,
    });
    const result = await library(
      reader.headers,
      first,
      "paper receipt",
      undefined,
    );
    expect(result.total).toBe(1);
    expect(result.documents[0]).toMatchObject({
      document_id: a,
      everyone: false,
      owner_name: "North",
    });
    const v = result.documents[0]!.version_id;
    const evidence = await asActor(reader.headers, first, (tx) =>
      retrieve(tx, first, "misspelling", vector),
    );
    expect(evidence).toEqual([
      {
        source: {
          document: a,
          version: v,
          paragraph: "p-1",
          title: "Travel Handbook",
          heading: ["Receipts"],
        },
        excerpt: "Northwind reimbursement requires a paper receipt.",
      },
    ]);
    const reference = evidence[0]!.source;
    await expect(
      inspectSource(reader.headers, second, reference),
    ).rejects.toMatchObject({ reason: "unavailable" });
    const doc = await readDocument(reader.headers, first, a, v);
    expect(doc).toMatchObject({
      stale: false,
      blocks: [{ id: "h-1", text: "Receipts" }, { id: "p-1" }],
    });

    const requests: string[] = [];
    vi.stubEnv("CLEARANCE_GENERATION", "sarvam");
    vi.stubEnv("CLEARANCE_EMBEDDINGS", "local");
    vi.stubEnv("CLEARANCE_FICTIONAL_WORKSPACE", first);
    vi.stubEnv("SARVAM_API_KEY", "sk_fixture");
    vi.stubGlobal(
      "fetch",
      vi.fn(async (_url: string, options: RequestInit) => {
        const input = String(options.body);
        requests.push(input);
        if (!JSON.parse(input).stream) {
          return Response.json({
            choices: [
              {
                finish_reason: "stop",
                message: { content: "paper receipt reimbursement" },
              },
            ],
          });
        }
        const text = [
          JSON.stringify({
            type: "claim",
            kind: "paragraph",
            text: "Keep the paper receipt.",
            sources: [1],
          }),
          JSON.stringify({
            type: "end",
            unresolved: ["What if the receipt is missing?"],
          }),
        ].join("\n");
        return new Response(
          "data: " +
            JSON.stringify({
              choices: [{ delta: { content: text }, finish_reason: "stop" }],
            }) +
            "\n\ndata: [DONE]\n\n",
          { headers: { "content-type": "text/event-stream" } },
        );
      }),
    );
    const controller = new AbortController();
    const run = (question: string, conversation?: string) =>
      ask(
        reader.headers,
        first,
        { question, conversation },
        controller.signal,
        () => {},
      );
    let context: string | undefined;
    try {
      const firstAnswer = await run("Which receipt do I need?");
      expect(firstAnswer.kind).toBe("partial");
      expect(firstAnswer.claims[0]?.sources).toEqual([reference]);
      context = firstAnswer.conversation;
      expect((await run("What about a copy?", context)).kind).toBe("partial");
      expect(requests).toHaveLength(3);
      expect(requests.join(" ")).toContain("Northwind reimbursement");
      expect(requests.join(" ")).not.toContain("Evergreen");
      expect(requests.slice(1).join(" ")).not.toContain(
        "Keep the paper receipt.",
      );

      vi.stubGlobal(
        "fetch",
        vi.fn(async () => {
          const content =
            JSON.stringify({
              type: "claim",
              kind: "paragraph",
              text: "Invented receipt procedure.",
              sources: [999],
            }) + "\n";
          return new Response(
            "data: " +
              JSON.stringify({
                choices: [{ delta: { content }, finish_reason: "stop" }],
              }) +
              "\n\ndata: [DONE]\n\n",
            { headers: { "content-type": "text/event-stream" } },
          );
        }),
      );
      const invalid = await run("paper receipt");
      expect(invalid.kind).toBe("unavailable");
      expect(invalid.claims).toHaveLength(0);
      expect(invalid.matches[0]?.source).toEqual(reference);

      vi.stubGlobal(
        "fetch",
        vi.fn(async () => new Response("invalid", { status: 503 })),
      );
      const fallback = await run("paper receipt");
      expect(fallback.kind).toBe("unavailable");
      expect(fallback.matches[0]?.source).toEqual(reference);
    } finally {
      vi.unstubAllGlobals();
      vi.unstubAllEnvs();
    }

    await runtime.begin(async (tx) => {
      await tx`select set_config('clearance.actor', ${reader.id}, true), set_config('clearance.workspace', ${first}, true)`;
      const passages = await tx`
      select workspace_id, heading_path, paragraph_ids, vector_dims(embedding) as dimensions, embedding_model
      from clearance.document_passage
    `;
      expect([...passages]).toEqual([
        {
          workspace_id: first,
          heading_path: ["Receipts"],
          paragraph_ids: ["p-1"],
          dimensions: 32,
          embedding_model: "local-sha256-v1",
        },
      ]);
    });
    await runtime.begin(async (tx) => {
      await tx`select set_config('clearance.actor', ${admin.id}, true), set_config('clearance.workspace', ${first}, true)`;
      expect(await tx`select id from clearance.document`).toHaveLength(0);
      expect(await tx`select id from clearance.document_version`).toHaveLength(
        0,
      );
      expect(
        await tx`select version_id from clearance.document_publication`,
      ).toHaveLength(0);
      expect(
        await tx`select version_id from clearance.document_passage`,
      ).toHaveLength(0);
      expect(
        await tx`select id from clearance.audit_event where operation like 'document.%'`,
      ).toHaveLength(0);
    });
    expect(
      await runtime`select version_id from clearance.readable_publication`,
    ).toHaveLength(0);
    await expect(
      runtime`select * from clearance.claim_index_job()`,
    ).rejects.toMatchObject({ code: "42501" });
    await expect(
      indexer`select id from clearance.document_version`,
    ).rejects.toMatchObject({ code: "42501" });
    await expect(
      runtime`update clearance.document_version set title = 'overwrite'`,
    ).rejects.toMatchObject({ code: "42501" });
    await manageWorkspace(north.headers, first, {
      operation: "team.membership",
      userId: reader.id,
      teamId: finance,
      enabled: false,
    });
    expect(
      await inspectSource(reader.headers, first, reference),
    ).toBeUndefined();
    // Denied sources and another tenant cannot be reopened when replaying a turn.
    expect(
      (
        await ask(
          reader.headers,
          first,
          { question: "What about a copy?", conversation: context },
          controller.signal,
          () => {},
        )
      ).matches,
    ).toEqual([]);
    await expect(
      readDocument(reader.headers, first, a, v),
    ).rejects.toMatchObject({ reason: "unavailable" });
  },
);

it(
  "keeps a successful version through failures and rejects stale, expired and revoked workers",
  { timeout: 120_000 },
  async () => {
    const owner = await person("Publisher");
    const reader = await person("Audience");
    const w = await create(owner.headers, "Publication tests");
    await migrator`insert into clearance.membership (workspace_id, user_id) values (${w}, ${reader.id})`;
    await manageWorkspace(owner.headers, w, {
      operation: "publisher.update",
      userId: owner.id,
      everyone: true,
      teams: [],
    });
    const a = await saveDocument(
      owner.headers,
      w,
      null,
      null,
      draft("## Eligibility\n\nFirst published policy."),
    );
    const publish = (rev: number, action = "publish") =>
      updatePublication(owner.headers, w, a, rev, action);
    const failEmbedding = (text: string) => localEmbedding(text, true);

    await publish(1);
    const job = await takeJob();
    expect(await claimIndexJob(secondIndexer)).toBeUndefined();
    expect(await finishIndexJob(indexer, job, failEmbedding)).toBe(false);
    expect(
      (await getDocumentEditor(owner.headers, w, a)).history[0],
    ).toMatchObject({ status: "failed", failure: "embedding" });
    expect(
      (await library(reader.headers, w, "", undefined)).documents,
    ).toHaveLength(0);
    expect(
      await migrator`select ordinal from clearance.document_passage where workspace_id = ${w}`,
    ).toHaveLength(0);
    await expect(
      readDocument(reader.headers, w, a, job.version_id),
    ).rejects.toMatchObject({ reason: "unavailable" });
    await publish(1, "retry");
    const retried = await takeJob();
    expect(retried.version_id).toBe(job.version_id);
    expect(await finishIndexJob(indexer, retried)).toBe(true);

    await saveDocument(
      owner.headers,
      w,
      a,
      1,
      draft("## Eligibility\n\nRevised published policy."),
    );
    await expect(publish(1)).rejects.toMatchObject({ reason: "conflict" });
    await publish(2);
    const next = await takeJob();
    expect(await finishIndexJob(indexer, next, () => [1])).toBe(false);
    expect(
      (await getDocumentEditor(owner.headers, w, a)).history[0],
    ).toMatchObject({ status: "failed", failure: "index" });
    expect(
      (await library(reader.headers, w, "first published", undefined))
        .documents,
    ).toHaveLength(1);
    expect(
      (await library(reader.headers, w, "revised", undefined)).documents,
    ).toHaveLength(0);
    await publish(2, "retry");
    const expired = await takeJob();
    await migrator`update clearance.index_job set lease_until = now() - interval '1 second' where workspace_id = ${w} and version_id = ${expired.version_id}`;
    const recovered = await claimIndexJob(secondIndexer);
    expect(recovered?.version_id).toBe(expired.version_id);
    expect(recovered?.lease_token).not.toBe(expired.lease_token);
    expect(await finishIndexJob(indexer, expired)).toBe(false);
    expect(await finishIndexJob(secondIndexer, recovered!)).toBe(true);
    expect(await readDocument(reader.headers, w, a, job.version_id)).toEqual({
      stale: true,
    });
    expect(
      (await getEditorialVersion(owner.headers, w, a, job.version_id)).blocks[1]
        ?.text,
    ).toBe("First published policy.");
    await expect(
      getEditorialVersion(reader.headers, w, a, job.version_id),
    ).rejects.toMatchObject({ reason: "unavailable" });

    await saveDocument(owner.headers, w, a, 2, draft("A third candidate."));
    await publish(3);
    const stale = await takeJob();
    await publish(3, "withdraw");
    expect(await finishIndexJob(indexer, stale)).toBe(false);
    await expect(
      readDocument(reader.headers, w, a, recovered!.version_id),
    ).rejects.toMatchObject({ reason: "unavailable" });
    expect(
      (await library(reader.headers, w, "", undefined)).documents,
    ).toHaveLength(0);

    await publish(4);
    const revoked = await takeJob();
    await manageWorkspace(owner.headers, w, {
      operation: "publisher.update",
      userId: owner.id,
      everyone: false,
      teams: [],
    });
    expect(await finishIndexJob(indexer, revoked)).toBe(false);
    expect(
      (await getDocumentEditor(owner.headers, w, a)).history[0],
    ).toMatchObject({ status: "failed", failure: "authority" });
    await expect(publish(4, "retry")).rejects.toMatchObject({
      reason: "denied",
    });
    await manageWorkspace(owner.headers, w, {
      operation: "publisher.update",
      userId: owner.id,
      everyone: true,
      teams: [],
    });
    await publish(4, "retry");
    await manageWorkspace(owner.headers, w, {
      operation: "publisher.update",
      userId: owner.id,
      everyone: false,
      teams: [],
    });
    const blocked = await takeJob();
    expect(blocked.blocks).toBeNull();
    expect(await finishIndexJob(indexer, blocked)).toBe(false);
  },
);

it(
  "applies audience narrowing immediately and ties widening to the indexed replacement",
  { timeout: 120_000 },
  async () => {
    const owner = await person("ScopeOwner");
    const teamReader = await person("TeamReader");
    const employee = await person("Employee");
    const w = await create(owner.headers, "Audience workspace");
    await migrator`
    insert into clearance.membership (workspace_id, user_id) values (${w}, ${teamReader.id}), (${w}, ${employee.id})
  `;
    await manageWorkspace(owner.headers, w, {
      operation: "team.create",
      name: "Operations",
    });
    const team = (await getWorkspace(owner.headers, w)).teams[0]!.id;
    await manageWorkspace(owner.headers, w, {
      operation: "team.membership",
      userId: teamReader.id,
      teamId: team,
      enabled: true,
    });
    await manageWorkspace(owner.headers, w, {
      operation: "publisher.update",
      userId: owner.id,
      everyone: true,
      teams: [team],
    });
    const a = await saveDocument(
      owner.headers,
      w,
      null,
      null,
      draft("Original travel terms."),
    );
    await updatePublication(owner.headers, w, a, 1, "publish");
    expect(await finishIndexJob(indexer, await takeJob())).toBe(true);
    await saveDocument(
      owner.headers,
      w,
      a,
      1,
      draft("Team travel terms.", { audience: "teams", teams: [team] }),
    );
    expect(
      (await library(employee.headers, w, "original", undefined)).documents,
    ).toHaveLength(0);
    expect(
      (await library(teamReader.headers, w, "original", undefined)).documents,
    ).toHaveLength(1);
    await saveDocument(owner.headers, w, a, 2, draft("New company terms."));
    expect(
      (await library(employee.headers, w, "", undefined)).documents,
    ).toHaveLength(0);
    await updatePublication(owner.headers, w, a, 3, "publish");
    const replacement = await takeJob();
    expect(
      (await library(employee.headers, w, "", undefined)).documents,
    ).toHaveLength(0);
    expect(await finishIndexJob(indexer, replacement)).toBe(true);
    expect(
      (await library(employee.headers, w, "company", undefined)).documents,
    ).toHaveLength(1);
    expect(
      (await library(employee.headers, w, "original", undefined)).documents,
    ).toHaveLength(0);
  },
);
