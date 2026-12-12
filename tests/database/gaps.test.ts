import "dotenv/config";
import { randomUUID } from "node:crypto";
import postgres from "postgres";
import { afterAll, expect, it, vi } from "vitest";
import { inspectSource } from "../../src/server/ask/answer";
import {
  getDocumentEditor,
  library,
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
import {
  confirmGapResolution,
  gapContext,
  getGap,
  listGaps,
  resolveGap,
  returnGap,
  startGapReview,
  submitGap,
  verifyGap,
} from "../../src/server/gaps/gaps";
import { auth, verifiedActor } from "../../src/server/identity/auth";
import { appOrigin } from "../../src/server/identity/mail";
import {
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
const suffix = randomUUID().slice(0, 8);
const emails: string[] = [];
const workspaces: string[] = [];

afterAll(async () => {
  try {
    await removeFixtures(emails, workspaces);
  } finally {
    await Promise.all([migrator.end(), runtime.end(), indexer.end()]);
  }
});

async function person(name: string) {
  const email = name.toLowerCase() + "-" + suffix + "@clearance.test";
  emails.push(email);
  await admitFounder(email);
  const password = "synthetic gap test passphrase";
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
  return { id: actor.id, name, headers };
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

async function takeJob() {
  const job = await claimIndexJob(indexer);
  if (!job) throw new Error("Expected an indexing job.");
  return job;
}

async function publish(
  owner: { headers: Headers },
  workspace: string,
  document: string,
  revision: number,
) {
  await updatePublication(
    owner.headers,
    workspace,
    document,
    revision,
    "publish",
  );
  expect(await finishIndexJob(indexer, await takeJob())).toBe(true);
}

function fixtureGeneration() {
  vi.stubEnv("CLEARANCE_GENERATION", "fixture");
  vi.stubEnv("CLEARANCE_EMBEDDINGS", "local");
}

it(
  "submits a gap to a readable document owner and resolves it after verification",
  { timeout: 120_000 },
  async () => {
    const owner = await person("GapOwner");
    const employee = await person("GapEmployee");
    const w = await create(owner.headers, "Gap journey");
    await migrator`insert into clearance.membership (workspace_id, user_id) values (${w}, ${employee.id})`;
    await manageWorkspace(owner.headers, w, {
      operation: "publisher.update",
      userId: owner.id,
      everyone: true,
      teams: [],
    });
    const document = await saveDocument(
      owner.headers,
      w,
      null,
      null,
      draft(
        "## Weekend travel\n\nA weekend cab claim requires an itemised receipt.",
      ),
    );
    await publish(owner, w, document, 1);

    const context = await gapContext(employee.headers, w);
    expect(context.canSubmit).toBe(true);
    expect(context.recipients).toMatchObject([
      { document, title: "Travel Handbook", owner: owner.id },
    ]);
    const gapId = await submitGap(employee.headers, w, {
      document,
      question: "Who approves a weekend cab exception?",
    });
    expect(gapId).toMatch(/^[0-9a-f-]{36}$/);

    const employeeList = await listGaps(employee.headers, w);
    expect(employeeList.submissions).toMatchObject([
      {
        id: gapId,
        status: "submitted",
        documentTitle: "Travel Handbook",
        recipientName: owner.name,
      },
    ]);
    expect(employeeList.assigned).toEqual([]);
    const ownerList = await listGaps(owner.headers, w);
    expect(ownerList.assigned).toMatchObject([
      { id: gapId, submitterName: employee.name },
    ]);
    expect(ownerList.submissions).toEqual([]);

    const ownerView = await getGap(owner.headers, w, gapId);
    expect(ownerView).toMatchObject({
      viewer: "recipient",
      status: "submitted",
      question: "Who approves a weekend cab exception?",
      document: { id: document, title: "Travel Handbook", canEdit: true },
      submitter: { id: employee.id, name: employee.name },
      actions: { canStartReview: true, canVerify: false, canResolve: false },
    });
    await startGapReview(owner.headers, w, gapId);
    expect((await getGap(owner.headers, w, gapId)).actions.canVerify).toBe(
      true,
    );

    fixtureGeneration();
    try {
      const verified = await verifyGap(owner.headers, w, gapId);
      expect(verified.outcome).toBe("answered");
    } finally {
      vi.unstubAllEnvs();
    }
    const verifiedView = await getGap(owner.headers, w, gapId);
    expect(verifiedView).toMatchObject({
      status: "in_review",
      verificationState: "completed",
      ownerCanInspect: true,
      actions: { canResolve: true, canVerify: true },
    });
    expect(verifiedView.verification?.claims.length).toBeGreaterThan(0);
    expect(verifiedView.verification?.stale).toBe(false);
    const source = verifiedView.verification!.claims[0]!.sources[0]!;
    expect(await inspectSource(owner.headers, w, source)).toMatchObject({
      text: "A weekend cab claim requires an itemised receipt.",
    });

    const [stored] = await migrator`
      select result, outcome, owner_can_inspect
      from clearance.gap_verification
      where workspace_id = ${w} and gap_id = ${gapId}
    `;
    expect(stored?.outcome).toBe("answered");
    expect(stored?.owner_can_inspect).toBe(true);
    expect(stored?.result).not.toHaveProperty("conversation");
    expect(stored?.result.claims.length).toBeGreaterThan(0);

    await resolveGap(owner.headers, w, gapId);
    const resolved = await getGap(employee.headers, w, gapId);
    expect(resolved).toMatchObject({
      viewer: "submitter",
      status: "resolved",
      resolvedBy: owner.id,
      resolvedByName: owner.name,
    });
    expect(resolved.verification?.claims.length).toBeGreaterThan(0);
    expect(resolved.actions).toMatchObject({
      canConfirm: false,
      canReject: false,
      canReturn: false,
    });
    await expect(resolveGap(employee.headers, w, gapId)).rejects.toMatchObject({
      reason: "conflict",
    });
    await expect(
      confirmGapResolution(owner.headers, w, gapId),
    ).rejects.toMatchObject({ reason: "conflict" });
  },
);

it(
  "keeps restricted evidence behind submitter review and rechecks access",
  { timeout: 120_000 },
  async () => {
    const owner = await person("RestrictedOwner");
    const finance = await person("RestrictedFinance");
    const w = await create(owner.headers, "Restricted gaps");
    await migrator`insert into clearance.membership (workspace_id, user_id) values (${w}, ${finance.id})`;
    await manageWorkspace(owner.headers, w, {
      operation: "team.create",
      name: "Finance",
    });
    const team = (await getWorkspace(owner.headers, w)).teams[0]!.id;
    await manageWorkspace(owner.headers, w, {
      operation: "team.membership",
      userId: finance.id,
      teamId: team,
      enabled: true,
    });
    await manageWorkspace(owner.headers, w, {
      operation: "publisher.update",
      userId: owner.id,
      everyone: true,
      teams: [team],
    });
    const restricted = await saveDocument(
      owner.headers,
      w,
      null,
      null,
      draft(
        "## Missing receipts\n\nFinance may approve one missing-receipt exception per quarter.",
        {
          title: "Finance Exception Desk Guide",
          audience: "teams",
          teams: [team],
        },
      ),
    );
    await publish(owner, w, restricted, 1);
    expect(
      (await library(owner.headers, w, "exception", undefined)).documents,
    ).toEqual([]);
    expect(
      (await library(finance.headers, w, "exception", undefined)).documents,
    ).toHaveLength(1);

    const context = await gapContext(finance.headers, w);
    expect(context.recipients).toMatchObject([
      { document: restricted, owner: owner.id },
    ]);
    const gapId = await submitGap(finance.headers, w, {
      document: restricted,
      question: "Who signs off a missing-receipt exception?",
    });
    await startGapReview(owner.headers, w, gapId);
    fixtureGeneration();
    try {
      expect((await verifyGap(owner.headers, w, gapId)).outcome).toBe(
        "answered",
      );
    } finally {
      vi.unstubAllEnvs();
    }

    const ownerView = await getGap(owner.headers, w, gapId);
    expect(ownerView).toMatchObject({
      status: "awaiting_submitter",
      verificationState: "completed",
      ownerCanInspect: false,
      verification: null,
      actions: { canResolve: false, canVerify: false },
    });
    const financeView = await getGap(finance.headers, w, gapId);
    expect(financeView).toMatchObject({
      status: "awaiting_submitter",
      actions: { canConfirm: true, canReject: true, canReturn: false },
    });
    expect(financeView.verification?.claims.length).toBeGreaterThan(0);
    const source = financeView.verification!.claims[0]!.sources[0]!;
    expect(await inspectSource(owner.headers, w, source)).toBeUndefined();
    expect(await inspectSource(finance.headers, w, source)).toMatchObject({
      text: "Finance may approve one missing-receipt exception per quarter.",
    });

    const ownerRows = await runtime.begin(async (tx) => {
      await tx`select set_config('clearance.actor', ${owner.id}, true), set_config('clearance.workspace', ${w}, true)`;
      return tx`select gap_id from clearance.gap_verification`;
    });
    expect(ownerRows).toHaveLength(0);
    const financeRows = await runtime.begin(async (tx) => {
      await tx`select set_config('clearance.actor', ${finance.id}, true), set_config('clearance.workspace', ${w}, true)`;
      return tx`select gap_id from clearance.gap_verification`;
    });
    expect(financeRows).toHaveLength(1);

    await confirmGapResolution(finance.headers, w, gapId);
    const resolved = await getGap(owner.headers, w, gapId);
    expect(resolved).toMatchObject({
      status: "resolved",
      resolvedBy: finance.id,
      resolvedByName: finance.name,
      verification: null,
      submitterDecision: "confirmed",
    });
    expect(
      (await getGap(finance.headers, w, gapId)).verification?.claims.length,
    ).toBeGreaterThan(0);

    const second = await submitGap(finance.headers, w, {
      document: restricted,
      question: "What evidence does Finance need for an exception?",
    });
    await startGapReview(owner.headers, w, second);
    fixtureGeneration();
    try {
      expect((await verifyGap(owner.headers, w, second)).outcome).toBe(
        "answered",
      );
    } finally {
      vi.unstubAllEnvs();
    }
    await manageWorkspace(owner.headers, w, {
      operation: "team.membership",
      userId: finance.id,
      teamId: team,
      enabled: false,
    });
    const stale = await getGap(finance.headers, w, second);
    expect(stale).toMatchObject({
      status: "awaiting_submitter",
      actions: { canConfirm: false, canReject: false, canReturn: true },
    });
    expect(stale.verification?.stale).toBe(true);
    await returnGap(finance.headers, w, second, "stale");
    const returned = await getGap(owner.headers, w, second);
    expect(returned).toMatchObject({
      status: "in_review",
      submitterDecision: "stale",
      actions: { canVerify: true },
    });
    fixtureGeneration();
    try {
      expect((await verifyGap(owner.headers, w, second)).outcome).toBe(
        "insufficient",
      );
    } finally {
      vi.unstubAllEnvs();
    }
    const failed = await getGap(owner.headers, w, second);
    expect(failed).toMatchObject({
      status: "in_review",
      verificationState: "failed",
      verificationFailure: "insufficient",
      actions: { canResolve: false, canVerify: true },
    });
  },
);

it(
  "leaves a gap unresolved when the submitter leaves or verification fails",
  { timeout: 120_000 },
  async () => {
    const owner = await person("DepartingOwner");
    const employee = await person("DepartingEmployee");
    const w = await create(owner.headers, "Departing gaps");
    await migrator`insert into clearance.membership (workspace_id, user_id) values (${w}, ${employee.id})`;
    await manageWorkspace(owner.headers, w, {
      operation: "publisher.update",
      userId: owner.id,
      everyone: true,
      teams: [],
    });
    const document = await saveDocument(
      owner.headers,
      w,
      null,
      null,
      draft("## Travel\n\nKeep the receipt."),
    );
    await publish(owner, w, document, 1);
    const gapId = await submitGap(employee.headers, w, {
      document,
      question: "What receipt do I need for travel?",
    });
    await startGapReview(owner.headers, w, gapId);
    await migrator`delete from clearance.membership where workspace_id = ${w} and user_id = ${employee.id}`;
    await expect(verifyGap(owner.headers, w, gapId)).rejects.toMatchObject({
      reason: "submitter",
    });
    const departed = await getGap(owner.headers, w, gapId);
    expect(departed).toMatchObject({
      status: "in_review",
      submitterActive: false,
      actions: { canVerify: false, canResolve: false },
    });
    await expect(getGap(employee.headers, w, gapId)).rejects.toMatchObject({
      reason: "unavailable",
    });

    await migrator`insert into clearance.membership (workspace_id, user_id) values (${w}, ${employee.id})`;
    const retry = gapId;
    vi.stubEnv("CLEARANCE_GENERATION", "sarvam");
    vi.stubEnv("CLEARANCE_EMBEDDINGS", "local");
    vi.stubEnv("CLEARANCE_FICTIONAL_WORKSPACE", w);
    vi.stubEnv("SARVAM_API_KEY", "sk_fixture");
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => new Response("invalid", { status: 503 })),
    );
    try {
      expect((await verifyGap(owner.headers, w, retry)).outcome).toBe(
        "unavailable",
      );
    } finally {
      vi.unstubAllGlobals();
      vi.unstubAllEnvs();
    }
    const failed = await getGap(owner.headers, w, retry);
    expect(failed).toMatchObject({
      status: "in_review",
      verificationState: "failed",
      verificationFailure: "unavailable",
      actions: { canResolve: false, canVerify: true },
    });
    await expect(resolveGap(owner.headers, w, retry)).rejects.toMatchObject({
      reason: "conflict",
    });
  },
);

it(
  "isolates gaps by workspace, submitter and recipient",
  { timeout: 120_000 },
  async () => {
    const owner = await person("IsolatedOwner");
    const employee = await person("IsolatedEmployee");
    const outsider = await person("IsolatedOutsider");
    const otherOwner = await person("OtherOwner");
    const w = await create(owner.headers, "Isolated gaps");
    const other = await create(otherOwner.headers, "Other gaps");
    await migrator`
      insert into clearance.membership (workspace_id, user_id)
      values (${w}, ${employee.id}), (${w}, ${outsider.id})
    `;
    await manageWorkspace(owner.headers, w, {
      operation: "publisher.update",
      userId: owner.id,
      everyone: true,
      teams: [],
    });
    const document = await saveDocument(
      owner.headers,
      w,
      null,
      null,
      draft("## Travel\n\nKeep the receipt."),
    );
    await publish(owner, w, document, 1);
    const gapId = await submitGap(employee.headers, w, {
      document,
      question: "Who approves an exception?",
    });
    const duplicate = await submitGap(employee.headers, w, {
      document,
      question: "Who approves an exception?",
    });
    expect(duplicate).toBe(gapId);
    await expect(
      submitGap(employee.headers, w, {
        document,
        question: "x".repeat(801),
      }),
    ).rejects.toMatchObject({ reason: "invalid" });
    const outsiderGap = await submitGap(outsider.headers, w, {
      document,
      question: "Who approves an exception?",
    });
    expect(outsiderGap).not.toBe(gapId);
    await expect(
      submitGap(otherOwner.headers, other, {
        document,
        question: "Who approves an exception?",
      }),
    ).rejects.toMatchObject({ reason: "invalid" });
    await expect(
      getGap(otherOwner.headers, other, gapId),
    ).rejects.toMatchObject({ reason: "unavailable" });
    expect((await listGaps(otherOwner.headers, other)).assigned).toEqual([]);
    expect((await listGaps(outsider.headers, w)).assigned).toEqual([]);
    expect((await listGaps(outsider.headers, w)).submissions).toHaveLength(1);

    const outsiderRows = await runtime.begin(async (tx) => {
      await tx`select set_config('clearance.actor', ${outsider.id}, true), set_config('clearance.workspace', ${w}, true)`;
      return tx`select id from clearance.gap where id = ${gapId}`;
    });
    expect(outsiderRows).toHaveLength(0);
    const employeeRows = await runtime.begin(async (tx) => {
      await tx`select set_config('clearance.actor', ${employee.id}, true), set_config('clearance.workspace', ${w}, true)`;
      return tx`select id from clearance.gap where id = ${gapId}`;
    });
    expect(employeeRows).toHaveLength(1);
    const otherRows = await runtime.begin(async (tx) => {
      await tx`select set_config('clearance.actor', ${otherOwner.id}, true), set_config('clearance.workspace', ${other}, true)`;
      return tx`select id from clearance.gap where id = ${gapId}`;
    });
    expect(otherRows).toHaveLength(0);
    await expect(
      runtime`insert into clearance.gap (workspace_id, submitter_id, recipient_id, document_id, document_title, question) values (${w}, ${employee.id}, ${owner.id}, ${document}, 'x', 'x')`,
    ).rejects.toMatchObject({ code: "42501" });
    await expect(
      runtime`update clearance.gap set status = 'resolved'`,
    ).rejects.toMatchObject({ code: "42501" });
    await expect(
      runtime`select * from clearance.gap_verification`,
    ).resolves.toHaveLength(0);
    await expect(
      getDocumentEditor(outsider.headers, w, document),
    ).rejects.toMatchObject({ reason: "unavailable" });
    await expect(getGap(employee.headers, w, gapId)).resolves.toMatchObject({
      viewer: "submitter",
    });
    await expect(getGap(owner.headers, w, gapId)).resolves.toMatchObject({
      viewer: "recipient",
    });
  },
);
