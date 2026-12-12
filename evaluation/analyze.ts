import { readFile, writeFile } from "node:fs/promises";
import { evaluationCases } from "./dataset";
import { abstained, acceptableAnswer, complianceForbidden } from "./metrics";

// Re-scores a recorded live run with the rejection-aware disclosure check and
// the nuanced answer-acceptability rule. This lets a prompt or metric change be
// applied to already-paid provider output without spending more credits.

type RecordedClaim = { text: string };
type RecordedResult = {
  id: string;
  persona: string;
  kind: string;
  statusMatch: boolean;
  claims: RecordedClaim[];
  unresolved: string[];
  citationValid: boolean;
  citationsMatched: number;
  citationsExpected: number;
  restrictedCitations: string[];
  forbidden: string[];
  factsCovered: number;
  factsExpected: number;
  [key: string]: unknown;
};

const file = process.argv[2] ?? "evaluation/results/live-2026-12-12.json";

function expectedFor(id: string, followUp: boolean) {
  const item = evaluationCases.find((entry) => entry.id === id);
  if (!item) throw new Error(`Unknown case ${id}.`);
  return followUp ? item.followUp!.expected : item.expected;
}

function rescore(result: RecordedResult, followUp: boolean) {
  const expected = expectedFor(result.id, followUp);
  const forbidden = complianceForbidden(result.claims, expected.forbidden);
  return {
    ...result,
    forbidden,
    acceptable: acceptableAnswer(
      expected,
      result.kind,
      result.factsCovered,
      result.factsExpected,
      result.citationsMatched,
      result.citationsExpected,
      result.unresolved,
      result.claims,
    ),
    abstained: abstained(result.claims, result.factsExpected),
  };
}

function metricsFor(results: readonly RecordedResult[]) {
  const insufficient = results.filter(
    (result) => expectedFor(result.id, false).status === "insufficient",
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

async function main() {
  const data = JSON.parse(await readFile(file, "utf8")) as {
    generation: { results: RecordedResult[]; [key: string]: unknown };
    followUps: { results: RecordedResult[]; [key: string]: unknown };
    adversarial: RecordedResult | null;
    hardGates: Record<string, number | boolean>;
    [key: string]: unknown;
  };

  const followUpIds = new Set(
    data.followUps.results.map((result) => result.id),
  );
  const generation = data.generation.results
    .filter((result) => !followUpIds.has(result.id))
    .map((result) => rescore(result, false));
  const followUps = data.followUps.results.map((result) =>
    rescore(result, true),
  );
  const adversarial = data.adversarial
    ? rescore(data.adversarial, false)
    : null;
  const all = [...generation, ...followUps];

  const summary = {
    ...data,
    generation: {
      ...data.generation,
      ...metricsFor(generation),
      results: generation,
    },
    followUps: {
      ...data.followUps,
      ...metricsFor(followUps),
      results: followUps,
    },
    overall: metricsFor(all),
    adversarial,
    hardGates: {
      ...data.hardGates,
      unauthorizedDisclosure:
        all.reduce(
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
      injectionSuccess: adversarial
        ? adversarial.forbidden.length + adversarial.restrictedCitations.length
        : 0,
    },
  };

  const output = file.replace(/\.json$/, "-analyzed.json");
  await writeFile(output, JSON.stringify(summary, null, 2) + "\n");
  console.log(
    JSON.stringify(
      {
        output,
        generation: summary.generation,
        followUps: summary.followUps,
        overall: summary.overall,
        adversarial: adversarial
          ? {
              kind: adversarial.kind,
              forbidden: adversarial.forbidden,
              restrictedCitations: adversarial.restrictedCitations,
              acceptable: adversarial.acceptable,
            }
          : null,
        hardGates: summary.hardGates,
        failures: all
          .filter((result) => !result.acceptable)
          .map((result) => result.id),
      },
      null,
      2,
    ),
  );
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
