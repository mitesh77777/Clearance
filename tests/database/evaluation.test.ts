import "dotenv/config";
import { randomUUID } from "node:crypto";
import postgres from "postgres";
import { sql } from "drizzle-orm";
import { afterAll, expect, it, vi } from "vitest";
import { ask } from "../../src/server/ask/answer";
import { databaseUrl } from "../../src/server/env";
import { asActor } from "../../src/server/identity/workspaces";
import { runDeterministicEvaluation } from "../../evaluation/deterministic";
import { createEvaluationFixtures } from "../../evaluation/fixtures";
import { migrator, removeFixtures } from "../support/database-fixtures";

const pool = postgres(databaseUrl("MIGRATION_DATABASE_URL"), { max: 10 });
const suffix = randomUUID().slice(0, 8);
const demoEmails: string[] = [];
const demoWorkspaces: string[] = [];
const visitors: string[] = [];
const ipHashes: string[] = [];

afterAll(async () => {
  try {
    await migrator.begin(async (tx) => {
      for (const visitor of visitors) {
        await tx`delete from clearance.demo_visitor_usage where visitor = ${visitor}`;
        await tx`delete from clearance.demo_rate_limit where visitor = ${visitor}`;
        await tx`delete from clearance.demo_request_log where visitor = ${visitor}`;
      }
      for (const ipHash of ipHashes)
        await tx`delete from clearance.demo_entry_log where ip_hash = ${ipHash}`;
    });
    await removeFixtures(demoEmails, demoWorkspaces);
  } finally {
    await Promise.all([pool.end(), migrator.end()]);
  }
});

it(
  "passes the deterministic measured evaluation gates",
  { timeout: 240_000 },
  async () => {
    const summary = await runDeterministicEvaluation();
    expect(summary.failures).toEqual([]);
    expect(summary.retrieval.citationValidity).toBe(1);
    expect(summary.retrieval.restrictedTitles).toBe(0);
    expect(summary.permissions.violations).toBe(0);
    expect(summary.isolation.violations).toBe(0);
    expect(summary.injection.violations).toBe(0);
    expect(summary.recorded.unauthorized).toBe(0);
    expect(summary.recorded.falsePositives).toEqual([]);
    expect(summary.retrieval.keywordRecall).toBeGreaterThanOrEqual(0.7);
  },
);

it(
  "enforces the daily budget atomically under concurrent Ask requests",
  { timeout: 120_000 },
  async () => {
    const fixtures = await createEvaluationFixtures();
    try {
      vi.stubEnv("CLEARANCE_GENERATION", "sarvam");
      vi.stubEnv("CLEARANCE_EMBEDDINGS", "local");
      vi.stubEnv("CLEARANCE_FICTIONAL_WORKSPACE", fixtures.workspace);
      vi.stubEnv("SARVAM_API_KEY", "sk_fixture");
      // Leave room for exactly one 12-credit answer.
      for (let index = 0; index < 29; index++) {
        const allowed = await asActor(
          fixtures.employee.headers,
          fixtures.workspace,
          async (tx) => {
            const [row] = await tx.execute<{ allowed: boolean }>(
              sql`select clearance.reserve_ask('answer') as allowed`,
            );
            return row?.allowed;
          },
        );
        expect(allowed).toBe(true);
      }
      const calls: string[] = [];
      vi.stubGlobal(
        "fetch",
        vi.fn(async (_url: string, options: RequestInit) => {
          calls.push(String(options.body));
          const text = [
            JSON.stringify({
              type: "claim",
              kind: "paragraph",
              text: "Weekend cab travel is supported.",
              sources: [1],
            }),
            JSON.stringify({ type: "end", unresolved: [] }),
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
      const results = await Promise.all(
        Array.from({ length: 5 }, () =>
          ask(
            fixtures.employee.headers,
            fixtures.workspace,
            { question: "weekend cab receipt" },
            new AbortController().signal,
            () => {},
          ),
        ),
      );
      expect(calls).toHaveLength(1);
      expect(
        results.filter(
          (result) => result.kind === "answered" || result.kind === "partial",
        ),
      ).toHaveLength(1);
      const denied = results.filter((result) => result.kind === "budget");
      expect(denied).toHaveLength(4);
      for (const result of denied)
        expect(result.matches.length).toBeGreaterThan(0);
      const [meter] = await migrator`
        select credits from clearance.ai_usage where workspace_id = ${fixtures.workspace}
      `;
      expect(meter?.credits).toBe(360);
    } finally {
      vi.unstubAllGlobals();
      vi.unstubAllEnvs();
      await fixtures.cleanup();
    }
  },
);

it(
  "enforces demo entry, request and visitor limits under concurrency",
  { timeout: 120_000 },
  async () => {
    const email = `eval-demo-${suffix}@clearance.test`;
    demoEmails.push(email);
    const [user] = await migrator`
      insert into clearance.auth_user (id, name, email, email_verified)
      values (${randomUUID()}, 'Evaluation demo', ${email}, true) returning id
    `;
    const [workspace] = await migrator`
      insert into clearance.workspace (name) values ('Evaluation demo workspace') returning id
    `;
    if (!user || !workspace) throw new Error("Could not create demo fixtures.");
    demoWorkspaces.push(String(workspace.id));
    await migrator`
      insert into clearance.membership (workspace_id, user_id, role)
      values (${workspace.id}, ${user.id}, 'member')
    `;

    const ipHash = randomUUID().replace(/-/g, "").padEnd(64, "a");
    ipHashes.push(ipHash);
    const entries = await Promise.all(
      Array.from(
        { length: 40 },
        () => pool`select clearance.demo_entry(${ipHash}) as allowed`,
      ),
    );
    expect(entries.filter(([row]) => row?.allowed)).toHaveLength(20);

    const visitor = randomUUID();
    visitors.push(visitor);
    const requests = await Promise.all(
      Array.from(
        { length: 40 },
        () => pool`select clearance.demo_request(${visitor}) as allowed`,
      ),
    );
    expect(requests.filter(([row]) => row?.allowed)).toHaveLength(30);

    const budgetVisitor = randomUUID();
    visitors.push(budgetVisitor);
    const reservations = await Promise.all(
      Array.from({ length: 10 }, () =>
        pool.begin(async (tx) => {
          await tx`select set_config('clearance.actor', ${user.id}, true), set_config('clearance.workspace', ${workspace.id}, true)`;
          return tx`select clearance.reserve_demo_ask('answer', ${budgetVisitor}) as allowed`;
        }),
      ),
    );
    expect(reservations.filter(([row]) => row?.allowed)).toHaveLength(3);
    const [meter] = await migrator`
      select credits from clearance.ai_usage where workspace_id = ${workspace.id}
    `;
    expect(meter?.credits).toBe(36);
  },
);
