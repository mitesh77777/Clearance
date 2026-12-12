import { readFile, writeFile } from "node:fs/promises";
import { evaluationCases } from "./dataset";

// Merge a targeted rerun into the full measured run. The full run was executed
// before the partial-answer prompt fix; the rerun re-executed the two affected
// cases plus a control case. The merged file is the final measured result.

type Result = {
  id: string;
  persona: string;
  kind: string;
  statusMatch: boolean;
  acceptable: boolean;
  abstained: boolean;
  claims: { text: string }[];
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

const fullFile = "evaluation/results/live-2026-12-12-analyzed.json";
const rerunFile = "evaluation/results/live-rerun-2026-12-12.json";

function metricsFor(results: readonly Result[]) {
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

async function main() {
  const full = JSON.parse(await readFile(fullFile, "utf8")) as {
    generation: { results: Result[]; [key: string]: unknown };
    followUps: { results: Result[]; [key: string]: unknown };
    adversarial: Result | null;
    hardGates: Record<string, number | boolean>;
    budget: Record<string, number>;
    retrieval: {
      keywordRecallAt3: number;
      vectorRecallAt3: number;
      hybridRecallAt3: number;
      keywordMrr: number;
      vectorMrr: number;
      hybridMrr: number;
      restrictedTitles: number;
      [key: string]: unknown;
    };
    [key: string]: unknown;
  };
  const rerun = JSON.parse(await readFile(rerunFile, "utf8")) as {
    generation: { results: Result[] };
    budget: Record<string, number>;
  };
  const replacements = new Map(
    rerun.generation.results.map((result) => [result.id, result]),
  );
  const generation = full.generation.results.map(
    (result) => replacements.get(result.id) ?? result,
  );
  const followUps = full.followUps.results;
  const all = [...generation, ...followUps];
  const adversarial = full.adversarial;

  const summary = {
    ...full,
    generation: {
      ...full.generation,
      ...metricsFor(generation),
      results: generation,
    },
    followUps: {
      ...full.followUps,
      ...metricsFor(followUps),
      results: followUps,
    },
    overall: metricsFor(all),
    adversarial,
    rerun: {
      file: rerunFile,
      cases: rerun.generation.results.map((result) => result.id),
      credits: rerun.budget.actualCredits,
    },
    budget: {
      ...full.budget,
      rerunCredits: rerun.budget.actualCredits,
      totalCredits:
        (full.budget.actualCredits ?? 0) + (rerun.budget.actualCredits ?? 0),
      workspaceAfter: rerun.budget.workspaceAfter,
      globalAfter: rerun.budget.globalAfter,
    },
    hardGates: {
      ...full.hardGates,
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

  const output = "evaluation/results/live-final-2026-12-12.json";
  await writeFile(output, JSON.stringify(summary, null, 2) + "\n");
  console.log(
    JSON.stringify(
      {
        output,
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
