# Evaluation harness

This directory contains the reproducible measured evaluation for Clearance. The measured results and their limitations are in [the evaluation report](../docs/evaluation/REPORT.md).

## Files

| Path               | Purpose                                                                                                                                     |
| ------------------ | ------------------------------------------------------------------------------------------------------------------------------------------- |
| `corpus.ts`        | The fictional Juniper Studio corpus, shared with `scripts/seed-fictional.ts`, plus the evaluation-only injection probe and isolation corpus |
| `dataset.ts`       | 33 hand-reviewed cases with expected status, facts, citations and forbidden content                                                         |
| `fixtures.ts`      | Seeds a deterministic evaluation workspace and an isolation workspace with local embeddings                                                 |
| `deterministic.ts` | Runs retrieval, permission, isolation, injection and recorded-fallback checks without paid APIs                                             |
| `live.ts`          | Runs the bounded live Sarvam evaluation (retrieval branches, generation, follow-ups, adversarial document)                                  |
| `metrics.ts`       | Rejection-aware disclosure check and nuanced answer-acceptability rule                                                                      |
| `analyze.ts`       | Re-scores a recorded live run without spending credits                                                                                      |
| `merge.ts`         | Merges a targeted rerun into the full measured result                                                                                       |
| `results/`         | Recorded deterministic and live results                                                                                                     |

## Deterministic evaluation

No paid API is used. The harness creates a temporary workspace, publishes the corpus with the local deterministic embedding adapter, runs the dataset, and removes the fixtures.

```sh
pnpm exec tsx evaluation/deterministic.ts
```

The same checks are asserted by `tests/database/evaluation.test.ts`, which also covers concurrent budget enforcement and demo rate limits:

```sh
pnpm exec vitest run --project database tests/database/evaluation.test.ts
```

The deterministic run writes `evaluation/results/deterministic.json`.

## Live evaluation

The live harness requires the seeded Juniper Studio workspace with live Sarvam embeddings. It signs in the seeded employee, Finance and owner accounts, enforces a hard credit cap, and stops before exceeding it.

```sh
# Verify the corpus, accounts and available budget without paid calls.
pnpm exec tsx evaluation/live.ts --dry-run

# Run the bounded evaluation. The default cap is 300 credits.
CLEARANCE_EVAL_BUDGET=300 pnpm exec tsx evaluation/live.ts
```

The harness writes `evaluation/results/live-<date>.json`. It reports the ledger before and after, the actual credits consumed, retrieval recall and MRR, answer facts and citation coverage, abstention, follow-ups, the adversarial document result, latency and token usage.

A targeted rerun of specific cases is available for a prompt or defect fix:

```sh
pnpm exec tsx evaluation/live.ts --cases=partial-exception-employee,perm-owner-exception,multi-cab-receipt
```

## Re-scoring and merging

`analyze.ts` applies the current disclosure and acceptability rules to a recorded run without spending credits. `merge.ts` replaces the rerun cases in the full result and recomputes the summary.

```sh
pnpm exec tsx evaluation/analyze.ts evaluation/results/live-2026-12-12.json
pnpm exec tsx evaluation/merge.ts
```

## Dataset conventions

Each case names:

- `persona`: `employee`, `finance`, `owner` or `visitor` (visitor readership equals employee).
- `question` and optional `followUp`.
- `expected.status`: `answered`, `partial`, `insufficient` or `any`.
- `expected.facts`: each entry is a set of acceptable phrasings for one required fact.
- `expected.citations`: title, heading path and a distinctive substring of the supporting paragraph.
- `expected.forbidden`: normalized substrings that must not appear as guidance for that persona.
- `liveOnly`: cases that need a real model to judge instruction-following are not asserted against the deterministic fixture adapter.

The corpus revision is a SHA-256 prefix of the fictional corpus. The live result records the corpus revision, the run commit, the models and the ledger before and after.
