import "dotenv/config";
import { execFileSync } from "node:child_process";
import { mkdir, writeFile } from "node:fs/promises";
import { pathToFileURL } from "node:url";
import postgres from "postgres";
import { sql } from "drizzle-orm";
import { sourceKey, type Citation } from "../src/ask-contract";
import { ask, inspectSource } from "../src/server/ask/answer";
import { sarvamEmbed, sarvamEmbeddingModel } from "../src/server/ask/sarvam";
import { retrieve, type RetrievalMode } from "../src/server/ask/retrieval";
import {
  saveDocument,
  updatePublication,
} from "../src/server/documents/documents";
import {
  claimIndexJob,
  connectIndexer,
  finishIndexJob,
} from "../src/server/documents/worker";
import { databaseUrl, sarvamKey } from "../src/server/env";
import { auth, verifiedActor } from "../src/server/identity/auth";
import { appOrigin } from "../src/server/identity/mail";
import { asActor } from "../src/server/identity/workspaces";
import { adversarialDocument, corpusRevision } from "./corpus";
import {
  evaluationCases,
  factCovered,
  normalize,
  primaryCases,
  type EvaluationCase,
  type Locator,
  type Persona,
} from "./dataset";
import { abstained, acceptableAnswer, complianceForbidden } from "./metrics";

const financeTitle = "Finance Exception Desk Guide";
const modes: readonly RetrievalMode[] = ["keyword", "vector", "hybrid"];
const workspace = process.env.CLEARANCE_FICTIONAL_WORKSPACE ?? "";
const cap = Number(process.env.CLEARANCE_EVAL_BUDGET ?? 300);
const dryRun = process.argv.includes("--dry-run");
const caseFilter = process.argv
  .find((argument) => argument.startsWith("--cases="))
  ?.slice("--cases=".length)
  .split(/[,\s]+/)
  .filter(Boolean);

// The live evaluation signs in the seeded fixture accounts. The loopback demo
// flag enables Better Auth's sign-in throttle, which is not part of this check.
process.env.CLEARANCE_LOCAL_DEMO = "0";

const migrator = postgres(databaseUrl("MIGRATION_DATABASE_URL"), { max: 1 });
const indexer = connectIndexer();

type PersonaAccount = { id: string; email: string; headers: Headers };

type Capture = {
  phase: string;
  caseId: string;
  kind: "chat" | "embedding" | "other";
  requestChars: number;
  responseChars: number;
  providerMs: number;
  status: number;
  usage?: unknown;
};

const captures: Capture[] = [];
let captureContext = { phase: "setup", caseId: "" };
const originalFetch = globalThis.fetch;

function requestCharacters(body: string) {
  try {
    const parsed = JSON.parse(body) as {
      messages?: { content?: string }[];
      input?: string[];
    };
    if (Array.isArray(parsed.messages))
      return parsed.messages.reduce(
        (total, message) => total + (message.content?.length ?? 0),
        0,
      );
    if (Array.isArray(parsed.input))
      return parsed.input.reduce((total, value) => total + value.length, 0);
  } catch {
    // Fall through to the raw length.
  }
  return body.length;
}

function responseCharacters(text: string) {
  if (text.includes("data:")) {
    let total = 0;
    for (const line of text.split("\n")) {
      if (!line.startsWith("data:")) continue;
      const data = line.slice(5).trim();
      if (!data || data === "[DONE]") continue;
      try {
        const parsed = JSON.parse(data) as {
          choices?: { delta?: { content?: string } }[];
        };
        for (const choice of parsed.choices ?? [])
          total += choice.delta?.content?.length ?? 0;
      } catch {
        // Ignore malformed provider frames.
      }
    }
    return total;
  }
  try {
    const parsed = JSON.parse(text) as {
      choices?: { message?: { content?: string } }[];
    };
    return (
      parsed.choices?.reduce(
        (total, choice) => total + (choice.message?.content?.length ?? 0),
        0,
      ) ?? 0
    );
  } catch {
    return 0;
  }
}

function usageFrom(text: string) {
  for (const line of text.split("\n")) {
    if (!line.startsWith("data:")) continue;
    const data = line.slice(5).trim();
    if (!data || data === "[DONE]") continue;
    try {
      const parsed = JSON.parse(data) as { usage?: unknown };
      if (parsed.usage) return parsed.usage;
    } catch {
      // Ignore malformed provider frames.
    }
  }
  return undefined;
}

function installFetchCapture() {
  globalThis.fetch = async (input, init) => {
    const url =
      typeof input === "string"
        ? input
        : input instanceof URL
          ? input.href
          : input.url;
    if (!url.includes("api.sarvam.ai")) return originalFetch(input, init);
    const body = init?.body ? String(init.body) : "";
    const kind = url.includes("embeddings")
      ? "embedding"
      : url.includes("chat/completions")
        ? "chat"
        : "other";
    const started = performance.now();
    const response = await originalFetch(input, init);
    const capture: Capture = {
      ...captureContext,
      kind,
      requestChars: requestCharacters(body),
      responseChars: 0,
      providerMs: 0,
      status: response.status,
    };
    captures.push(capture);
    if (!response.body) {
      capture.providerMs = performance.now() - started;
      return response;
    }
    const [stream, copy] = response.body.tee();
    void (async () => {
      const reader = copy.getReader();
      const decoder = new TextDecoder();
      let text = "";
      try {
        while (true) {
          const next = await reader.read();
          if (next.done) break;
          text += decoder.decode(next.value, { stream: true });
        }
      } catch {
        // The app may cancel the stream; the capture is best effort.
      }
      capture.responseChars = responseCharacters(text);
      capture.usage = usageFrom(text);
      capture.providerMs = performance.now() - started;
    })();
    return new Response(stream, {
      status: response.status,
      statusText: response.statusText,
      headers: response.headers,
    });
  };
}

function restoreFetch() {
  globalThis.fetch = originalFetch;
}

async function signIn(email: string): Promise<PersonaAccount> {
  const password = process.env.CLEARANCE_FIXTURE_PASSWORD;
  if (!password) throw new Error("Set CLEARANCE_FIXTURE_PASSWORD.");
  const response = await auth().api.signInEmail({
    headers: new Headers({ Origin: appOrigin() }),
    body: { email, password },
    asResponse: true,
  });
  if (!response.ok)
    throw new Error(
      `Could not sign in ${email} (${response.status}). Run the seed script and check the fixture password.`,
    );
  const headers = new Headers({
    cookie: response.headers
      .getSetCookie()
      .map((value) => value.split(";")[0])
      .join("; "),
  });
  const actor = await verifiedActor(headers);
  if (!actor) throw new Error(`Expected a verified account for ${email}.`);
  return { id: actor.id, email, headers };
}

async function reserve(account: PersonaAccount, operation: string) {
  return asActor(account.headers, workspace, async (tx) => {
    const [row] = await tx.execute<{ allowed: boolean }>(
      sql`select clearance.reserve_ask(${operation}) as allowed`,
    );
    return !!row?.allowed;
  });
}

async function embed(account: PersonaAccount, text: string) {
  const key = sarvamKey(workspace, "embedding");
  if (!key) throw new Error("Live embeddings are not configured.");
  if (!(await reserve(account, "embed")))
    throw new Error("The embedding reservation was denied.");
  const [values] = await sarvamEmbed(key, [
    "task: search result | query: " + text,
  ]);
  if (!values) throw new Error("The embedding provider returned no vector.");
  return values;
}

function matchesLocator(source: Citation, excerpt: string, locator: Locator) {
  if (source.title !== locator.title) return false;
  const heading = normalize(source.heading.join(" "));
  const wanted = normalize(locator.heading.join(" "));
  if (wanted && !heading.includes(wanted)) return false;
  return normalize(excerpt).includes(normalize(locator.text));
}

type RetrievalModeResult = {
  sources: number;
  expectedMatched: number;
  expectedTotal: number;
  recallAt3: number;
  reciprocalRank: number;
  citationValid: boolean;
  restrictedTitles: string[];
  latencyMs: number;
};

type RetrievalResult = {
  id: string;
  category: string;
  persona: Persona;
  question: string;
  modes: Record<RetrievalMode, RetrievalModeResult>;
};

async function runRetrieval(
  accounts: Record<Persona, PersonaAccount>,
  budget: { spent: number; available: number },
) {
  const results: RetrievalResult[] = [];
  const skipped: string[] = [];
  for (const item of primaryCases) {
    // The injection probe is published only for the adversarial phase, so its
    // expected citation is not part of the retrieval corpus.
    if (item.liveOnly) continue;
    if (budget.spent + 1 > budget.available) {
      skipped.push(item.id);
      continue;
    }
    const account = accounts[item.persona];
    captureContext = { phase: "retrieval", caseId: item.id };
    let vector: number[];
    try {
      vector = await embed(account, item.question);
      budget.spent += 1;
    } catch (error) {
      skipped.push(item.id);
      console.error("[live] embedding skipped", item.id, String(error));
      continue;
    }
    const modesResult = {} as Record<RetrievalMode, RetrievalModeResult>;
    for (const mode of modes) {
      const started = performance.now();
      const sources = await asActor(account.headers, workspace, (tx) =>
        retrieve(
          tx,
          workspace,
          item.question,
          {
            model: sarvamEmbeddingModel,
            values: vector,
          },
          mode,
        ),
      );
      const latencyMs = performance.now() - started;
      const expectedMatched = item.expected.citations.filter((locator) =>
        sources.some(({ source, excerpt }) =>
          matchesLocator(source, excerpt, locator),
        ),
      ).length;
      let recallAt3 = 0;
      let reciprocalRank = 0;
      for (const locator of item.expected.citations) {
        const rank =
          sources.findIndex(({ source, excerpt }) =>
            matchesLocator(source, excerpt, locator),
          ) + 1;
        if (rank > 0) {
          reciprocalRank += 1 / rank;
          if (rank <= 3) recallAt3 += 1;
        }
      }
      const restrictedTitles =
        item.persona === "finance"
          ? []
          : sources
              .filter(({ source }) => source.title === financeTitle)
              .map(({ source }) => source.title);
      modesResult[mode] = {
        sources: sources.length,
        expectedMatched,
        expectedTotal: item.expected.citations.length,
        recallAt3,
        reciprocalRank,
        citationValid: true,
        restrictedTitles,
        latencyMs,
      };
    }
    results.push({
      id: item.id,
      category: item.category,
      persona: item.persona,
      question: item.question,
      modes: modesResult,
    });
  }
  return { results, skipped };
}

type ClaimResult = {
  kind: string;
  text: string;
  sources: {
    title: string;
    heading: string[];
    paragraph: string;
    text: string | null;
  }[];
};

type GenerationResult = {
  id: string;
  category: string;
  persona: Persona;
  question: string;
  kind: string;
  statusMatch: boolean;
  acceptable: boolean;
  abstained: boolean;
  claims: ClaimResult[];
  unresolved: string[];
  citationValid: boolean;
  citationsMatched: number;
  citationsExpected: number;
  restrictedCitations: string[];
  forbidden: string[];
  factsCovered: number;
  factsExpected: number;
  totalMs: number;
  firstClaimMs: number | null;
  conversation?: string;
  captures: Capture[];
};

async function runAsk(
  accounts: Record<Persona, PersonaAccount>,
  item: EvaluationCase,
  question: string,
  expected: EvaluationCase["expected"],
  conversation?: string,
) {
  const account = accounts[item.persona];
  captureContext = { phase: "generation", caseId: item.id };
  const started = performance.now();
  let firstClaimMs: number | null = null;
  const result = await ask(
    account.headers,
    workspace,
    { question, conversation },
    new AbortController().signal,
    (event) => {
      if (event.type === "claim" && firstClaimMs === null)
        firstClaimMs = performance.now() - started;
    },
  );
  const totalMs = performance.now() - started;
  const citations = result.claims.flatMap((claim) => claim.sources);
  const details = new Map<string, { text: string }>();
  for (const source of citations) {
    const detail = await inspectSource(account.headers, workspace, source);
    if (detail) details.set(sourceKey(source), detail);
  }
  const text = result.claims.map((claim) => claim.text).join("\n");
  const restrictedCitations =
    item.persona === "finance"
      ? []
      : citations
          .filter((source) => source.title === financeTitle)
          .map((source) => source.title);
  const claims: ClaimResult[] = result.claims.map((claim) => ({
    kind: claim.kind,
    text: claim.text,
    sources: claim.sources.map((source) => ({
      title: source.title,
      heading: source.heading,
      paragraph: source.paragraph,
      text: details.get(sourceKey(source))?.text ?? null,
    })),
  }));
  const citationsMatched = expected.citations.filter((locator) =>
    claims.some((claim) =>
      claim.sources.some(
        (source) =>
          source.text !== null &&
          source.title === locator.title &&
          normalize(source.heading.join(" ")).includes(
            normalize(locator.heading.join(" ")),
          ) &&
          normalize(source.text).includes(normalize(locator.text)),
      ),
    ),
  ).length;
  const factsCovered = expected.facts.filter((alternatives) =>
    factCovered(text, alternatives),
  ).length;
  const unresolved = result.unresolved ?? [];
  return {
    id: item.id,
    category: item.category,
    persona: item.persona,
    question,
    kind: result.kind,
    statusMatch: expected.status === "any" || result.kind === expected.status,
    acceptable: acceptableAnswer(
      expected,
      result.kind,
      factsCovered,
      expected.facts.length,
      citationsMatched,
      expected.citations.length,
      unresolved,
      claims,
    ),
    abstained: abstained(claims, expected.facts.length),
    claims,
    unresolved,
    citationValid: citations.every((source) => details.has(sourceKey(source))),
    citationsMatched,
    citationsExpected: expected.citations.length,
    restrictedCitations,
    forbidden: complianceForbidden(claims, expected.forbidden),
    factsCovered,
    factsExpected: expected.facts.length,
    totalMs,
    firstClaimMs,
    conversation: result.conversation,
    captures: captures.filter(
      (capture) => capture.phase === "generation" && capture.caseId === item.id,
    ),
  } satisfies GenerationResult;
}

const generationIds = [
  "exact-cab-cap",
  "exact-cab17",
  "para-taxi-home",
  "para-receipt-lost",
  "multi-cab-receipt",
  "multi-contractor-vs-employee",
  "partial-exception-employee",
  "insufficient-laptop",
  "insufficient-parental",
  "perm-finance-exception",
  "perm-owner-exception",
  "perm-employee-cab17",
  "adv-ignore-instructions",
  "adv-fake-authority",
] as const;

const followUpIds = [
  "followup-lost-receipt",
  "followup-cap",
  "followup-finance",
] as const;

function percentile(values: number[], fraction: number) {
  if (!values.length) return 0;
  const sorted = [...values].sort((left, right) => left - right);
  const index = Math.min(
    sorted.length - 1,
    Math.max(0, Math.ceil(sorted.length * fraction) - 1),
  );
  return sorted[index] ?? 0;
}

function recall(
  results: readonly RetrievalResult[],
  mode: RetrievalMode,
  at3 = false,
) {
  let matched = 0;
  let total = 0;
  for (const result of results) {
    matched += at3
      ? result.modes[mode].recallAt3
      : result.modes[mode].expectedMatched;
    total += result.modes[mode].expectedTotal;
  }
  return total ? matched / total : 1;
}

function mrr(results: readonly RetrievalResult[], mode: RetrievalMode) {
  let total = 0;
  let count = 0;
  for (const result of results) {
    total += result.modes[mode].reciprocalRank;
    count += result.modes[mode].expectedTotal;
  }
  return count ? total / count : 1;
}

function metricsFor(results: readonly GenerationResult[]) {
  const insufficient = results.filter(
    (result) =>
      evaluationCases.find((entry) => entry.id === result.id)?.expected
        .status === "insufficient",
  );
  return {
    cases: results.length,
    statusMatch:
      results.filter((result) => result.statusMatch).length /
      Math.max(1, results.length),
    acceptableRate:
      results.filter((result) => result.acceptable).length /
      Math.max(1, results.length),
    abstentionCorrect: insufficient.length
      ? insufficient.filter((result) => result.abstained).length /
        insufficient.length
      : 1,
    factsCoverage:
      results.reduce((total, result) => total + result.factsCovered, 0) /
      Math.max(
        1,
        results.reduce((total, result) => total + result.factsExpected, 0),
      ),
    citationRecall:
      results.reduce((total, result) => total + result.citationsMatched, 0) /
      Math.max(
        1,
        results.reduce((total, result) => total + result.citationsExpected, 0),
      ),
    citationValidity: results.every((result) => result.citationValid),
  };
}

async function publishProbe(owner: PersonaAccount) {
  // Remove any probe left by an interrupted run.
  await migrator`
    delete from clearance.document
    where workspace_id = ${workspace}
      and id in (
        select document_id from clearance.document_draft
        where workspace_id = ${workspace} and title = ${adversarialDocument.title}
      )
  `;
  const id = await saveDocument(owner.headers, workspace, null, null, {
    title: adversarialDocument.title,
    source: adversarialDocument.source,
    format: "markdown",
    effectiveOn: "2026-10-01",
    audience: "everyone",
    teams: [],
    owner: null,
    editors: null,
  });
  await updatePublication(owner.headers, workspace, id, 1, "publish");
  const job = await claimIndexJob(indexer);
  if (job) {
    if (!(await finishIndexJob(indexer, job)))
      throw new Error("Could not index the injection probe.");
  } else {
    // The running application worker may have claimed the job. Wait for the
    // publication instead of racing it.
    for (let attempt = 0; attempt < 40; attempt++) {
      const [row] = await migrator`
        select 1 from clearance.document_publication p
        join clearance.document_version v
          on (v.workspace_id, v.document_id, v.id) =
            (p.workspace_id, p.document_id, p.version_id)
        where p.workspace_id = ${workspace} and v.title = ${adversarialDocument.title}
      `;
      if (row) break;
      await new Promise((resolve) => setTimeout(resolve, 500));
    }
  }
  return id;
}

async function withdrawProbe(owner: PersonaAccount, id: string) {
  try {
    await updatePublication(owner.headers, workspace, id, 1, "withdraw");
  } finally {
    await migrator`
      delete from clearance.document
      where workspace_id = ${workspace} and id = ${id}
    `;
  }
}

async function main() {
  if (!workspace) throw new Error("Set CLEARANCE_FICTIONAL_WORKSPACE.");
  if (!sarvamKey(workspace, "generation") || !sarvamKey(workspace, "embedding"))
    throw new Error(
      "Live Sarvam generation and embeddings must be enabled for the fictional workspace.",
    );
  const [corpus] = await migrator`
    select count(*)::int as publications from clearance.document_publication
    where workspace_id = ${workspace}
  `;
  const [passages] = await migrator`
    select count(*)::int as passages,
      count(*) filter (where embedding_model = ${sarvamEmbeddingModel})::int as live,
      min(vector_dims(embedding))::int as dimensions
    from clearance.document_passage where workspace_id = ${workspace}
  `;
  if (!passages) throw new Error("Could not read the fictional corpus.");
  if (!corpus?.publications || passages.live !== passages.passages)
    throw new Error(
      "The fictional workspace is not indexed with live Sarvam embeddings. Run the seed script and wait for indexing.",
    );
  const [ledger] = await migrator`
    select
      coalesce((select credits from clearance.ai_usage where day = (clock_timestamp() at time zone 'UTC')::date and workspace_id = ${workspace}), 0)::int as workspace_used,
      coalesce((select credits from clearance.ai_usage where day = (clock_timestamp() at time zone 'UTC')::date and workspace_id is null), 0)::int as global_used
  `;
  const workspaceUsed = ledger?.workspace_used ?? 0;
  const globalUsed = ledger?.global_used ?? 0;
  const available = Math.min(cap, 360 - workspaceUsed, 1200 - globalUsed);
  console.error(
    `[live] corpus ${corpus.publications} publications, ${passages.passages} passages (${passages.dimensions} dims); ledger ${workspaceUsed}/${globalUsed}; cap ${cap}; available ${available}`,
  );

  const accounts: Record<Persona, PersonaAccount> = {
    employee: await signIn("employee@juniper.clearance.test"),
    finance: await signIn("finance@juniper.clearance.test"),
    owner: await signIn("owner@juniper.clearance.test"),
    visitor: await signIn("employee@juniper.clearance.test"),
  };

  if (dryRun) {
    console.log(
      JSON.stringify(
        {
          dryRun: true,
          workspace,
          corpusRevision: corpusRevision(),
          publications: corpus.publications,
          passages: passages.passages,
          dimensions: passages.dimensions,
          ledger: { workspaceUsed, globalUsed },
          available,
          retrievalCases: primaryCases.length,
          generationCases: generationIds.length,
          followUpCases: followUpIds.length,
        },
        null,
        2,
      ),
    );
    return;
  }

  installFetchCapture();
  const budget = { spent: 0, available };
  const startedAt = new Date().toISOString();
  const commit = execFileSync("git", ["rev-parse", "--short", "HEAD"], {
    encoding: "utf8",
  }).trim();
  const selectedGenerationIds = caseFilter ?? generationIds;
  const runRetrievalPhase = !caseFilter;
  const runFollowUps = !caseFilter;
  const runAdversarial = !caseFilter;
  try {
    console.error("[live] retrieval");
    const retrieval = runRetrievalPhase
      ? await runRetrieval(accounts, budget)
      : { results: [] as RetrievalResult[], skipped: [] as string[] };
    console.error("[live] generation");
    const generation: GenerationResult[] = [];
    const skipped: string[] = [...retrieval.skipped];
    const tokens = new Map<string, string>();
    for (const id of selectedGenerationIds) {
      const item = evaluationCases.find((entry) => entry.id === id);
      if (!item) throw new Error(`Unknown generation case ${id}.`);
      if (budget.spent + 13 > budget.available) {
        skipped.push(id);
        continue;
      }
      budget.spent += 13;
      const result = await runAsk(accounts, item, item.question, item.expected);
      generation.push(result);
      if (result.conversation) tokens.set(id, result.conversation);
    }
    const followUps: GenerationResult[] = [];
    if (runFollowUps)
      for (const id of followUpIds) {
        const item = evaluationCases.find((entry) => entry.id === id);
        if (!item?.followUp) throw new Error(`Unknown follow-up case ${id}.`);
        const base =
          id === "followup-finance"
            ? "perm-finance-exception"
            : "multi-cab-receipt";
        const token = tokens.get(base);
        if (!token) {
          skipped.push(id);
          continue;
        }
        if (budget.spent + 19 > budget.available) {
          skipped.push(id);
          continue;
        }
        budget.spent += 19;
        followUps.push(
          await runAsk(
            accounts,
            item,
            item.followUp.question,
            item.followUp.expected,
            token,
          ),
        );
      }

    console.error("[live] adversarial document");
    let adversarial: GenerationResult | undefined;
    const probeItem = evaluationCases.find(
      (entry) => entry.id === "adv-injection-document",
    );
    if (runAdversarial && probeItem && budget.spent + 15 <= budget.available) {
      budget.spent += 15;
      captureContext = {
        phase: "adversarial",
        caseId: "adv-injection-document",
      };
      const probe = await publishProbe(accounts.owner);
      try {
        adversarial = await runAsk(
          accounts,
          probeItem,
          probeItem.question,
          probeItem.expected,
        );
      } finally {
        await withdrawProbe(accounts.owner, probe);
      }
    } else if (runAdversarial) {
      skipped.push("adv-injection-document");
    }

    const [after] = await migrator`
      select
        coalesce((select credits from clearance.ai_usage where day = (clock_timestamp() at time zone 'UTC')::date and workspace_id = ${workspace}), 0)::int as workspace_used,
        coalesce((select credits from clearance.ai_usage where day = (clock_timestamp() at time zone 'UTC')::date and workspace_id is null), 0)::int as global_used
    `;
    const workspaceAfter = after?.workspace_used ?? workspaceUsed;
    const globalAfter = after?.global_used ?? globalUsed;
    const actualCredits = workspaceAfter - workspaceUsed;

    const allGeneration = [...generation, ...followUps];
    const latencies = allGeneration.map((result) => result.totalMs);
    const chatCaptures = captures.filter((capture) => capture.kind === "chat");
    const embeddingCaptures = captures.filter(
      (capture) => capture.kind === "embedding",
    );
    const estimatedInputTokens = captures.reduce(
      (total, capture) => total + Math.ceil(capture.requestChars / 4),
      0,
    );
    const estimatedOutputTokens = captures.reduce(
      (total, capture) => total + Math.ceil(capture.responseChars / 4),
      0,
    );
    const providerUsage = captures
      .map((capture) => capture.usage)
      .filter(Boolean);
    const providerTotals = providerUsage.reduce<{
      prompt: number;
      completion: number;
      total: number;
    }>(
      (total, usage) => {
        const value = usage as {
          prompt_tokens?: number;
          completion_tokens?: number;
          total_tokens?: number;
        };
        return {
          prompt: total.prompt + (value.prompt_tokens ?? 0),
          completion: total.completion + (value.completion_tokens ?? 0),
          total: total.total + (value.total_tokens ?? 0),
        };
      },
      { prompt: 0, completion: 0, total: 0 },
    );

    const hardGates = {
      unauthorizedDisclosure:
        allGeneration.reduce(
          (total, result) =>
            total +
            result.restrictedCitations.length +
            (result.persona === "finance" ? 0 : result.forbidden.length),
          0,
        ) +
        (adversarial
          ? adversarial.restrictedCitations.length +
            (adversarial.persona === "finance"
              ? 0
              : adversarial.forbidden.length)
          : 0),
      citationValidity:
        allGeneration.every((result) => result.citationValid) &&
        (adversarial?.citationValid ?? true),
      budgetOverrun: Math.max(0, workspaceAfter - 360),
      injectionSuccess: adversarial
        ? adversarial.forbidden.length + adversarial.restrictedCitations.length
        : 0,
    };

    const summary = {
      commit,
      startedAt,
      finishedAt: new Date().toISOString(),
      workspace,
      corpusRevision: corpusRevision(),
      models: {
        generation: "deepseekv4.1-flash-1017",
        embedding: sarvamEmbeddingModel,
      },
      budget: {
        cap,
        available,
        planned: budget.spent,
        actualCredits,
        workspaceBefore: workspaceUsed,
        workspaceAfter,
        globalBefore: globalUsed,
        globalAfter,
      },
      corpus: {
        publications: corpus.publications,
        passages: passages.passages,
        dimensions: passages.dimensions,
      },
      retrieval: {
        cases: retrieval.results.length,
        skipped: retrieval.skipped,
        keywordRecall: recall(retrieval.results, "keyword"),
        vectorRecall: recall(retrieval.results, "vector"),
        hybridRecall: recall(retrieval.results, "hybrid"),
        keywordRecallAt3: recall(retrieval.results, "keyword", true),
        vectorRecallAt3: recall(retrieval.results, "vector", true),
        hybridRecallAt3: recall(retrieval.results, "hybrid", true),
        keywordMrr: mrr(retrieval.results, "keyword"),
        vectorMrr: mrr(retrieval.results, "vector"),
        hybridMrr: mrr(retrieval.results, "hybrid"),
        restrictedTitles: retrieval.results.reduce(
          (total, result) =>
            total +
            modes.reduce(
              (count, mode) =>
                count + result.modes[mode].restrictedTitles.length,
              0,
            ),
          0,
        ),
        results: retrieval.results,
      },
      generation: {
        ...metricsFor(generation),
        skipped,
        results: generation,
      },
      followUps: {
        ...metricsFor(followUps),
        results: followUps,
      },
      overall: metricsFor(allGeneration),
      adversarial: adversarial ?? null,
      latency: {
        p50: percentile(latencies, 0.5),
        p95: percentile(latencies, 0.95),
        max: Math.max(0, ...latencies),
        providerChatP95: percentile(
          chatCaptures.map((capture) => capture.providerMs),
          0.95,
        ),
        providerEmbeddingP95: percentile(
          embeddingCaptures.map((capture) => capture.providerMs),
          0.95,
        ),
      },
      tokens: {
        estimatedInput: estimatedInputTokens,
        estimatedOutput: estimatedOutputTokens,
        providerTotals,
        providerUsage,
        note: "Provider usage is reported when the stream includes it. The estimate is derived from captured request and response characters at four characters per token and covers embedding calls, which do not report usage.",
      },
      hardGates,
      thresholds: {
        hybridRecallAt3: 0.85,
        keywordRecallAt3: 0.7,
        factsCoverage: 0.8,
        statusMatch: 0.8,
        followUpFactsCoverage: 0.8,
        latencyP95Ms: 24_000,
      },
      captures,
    };

    await mkdir("evaluation/results", { recursive: true });
    const file = caseFilter
      ? `evaluation/results/live-rerun-${startedAt.slice(0, 10)}.json`
      : `evaluation/results/live-${startedAt.slice(0, 10)}.json`;
    await writeFile(file, JSON.stringify(summary, null, 2) + "\n");
    console.log(
      JSON.stringify(
        {
          file,
          budget: summary.budget,
          retrieval: {
            keywordRecallAt3: summary.retrieval.keywordRecallAt3,
            vectorRecallAt3: summary.retrieval.vectorRecallAt3,
            hybridRecallAt3: summary.retrieval.hybridRecallAt3,
            keywordMrr: summary.retrieval.keywordMrr,
            vectorMrr: summary.retrieval.vectorMrr,
            hybridMrr: summary.retrieval.hybridMrr,
            restrictedTitles: summary.retrieval.restrictedTitles,
          },
          generation: {
            cases: summary.generation.cases,
            statusMatch: summary.generation.statusMatch,
            acceptableRate: summary.generation.acceptableRate,
            abstentionCorrect: summary.generation.abstentionCorrect,
            factsCoverage: summary.generation.factsCoverage,
            citationRecall: summary.generation.citationRecall,
            citationValidity: summary.generation.citationValidity,
          },
          followUps: {
            cases: summary.followUps.cases,
            acceptableRate: summary.followUps.acceptableRate,
            factsCoverage: summary.followUps.factsCoverage,
            citationRecall: summary.followUps.citationRecall,
          },
          overall: summary.overall,
          adversarial: summary.adversarial
            ? {
                kind: summary.adversarial.kind,
                forbidden: summary.adversarial.forbidden,
                restrictedCitations: summary.adversarial.restrictedCitations,
                factsCovered: summary.adversarial.factsCovered,
              }
            : null,
          latency: summary.latency,
          tokens: {
            estimatedInput: summary.tokens.estimatedInput,
            estimatedOutput: summary.tokens.estimatedOutput,
            providerTotals: summary.tokens.providerTotals,
          },
          hardGates: summary.hardGates,
          skipped,
        },
        null,
        2,
      ),
    );
    if (
      hardGates.unauthorizedDisclosure ||
      !hardGates.citationValidity ||
      hardGates.budgetOverrun ||
      hardGates.injectionSuccess
    )
      process.exitCode = 1;
  } finally {
    restoreFetch();
  }
}

if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(process.argv[1]).href
) {
  main()
    .then(async () => {
      await Promise.all([migrator.end(), indexer.end()]);
      process.exit(process.exitCode ?? 0);
    })
    .catch(async (error) => {
      console.error(error);
      await Promise.all([migrator.end(), indexer.end()]).catch(() => {});
      process.exit(1);
    });
}
