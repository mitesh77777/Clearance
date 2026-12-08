Read AGENTS.md and docs/EVAL.md. Task: evaluation and leak testing.
- python -m clearance.eval run --mode dense|lexical|hybrid computes Recall@5, MRR, nDCG@10 and refusal accuracy on traps, stores eval_runs with per-query results and prints a comparison table. Endpoints POST /admin/eval/run and GET /admin/eval/runs.
- python -m clearance.leaktest runs every persona x (golden queries + data/attacks.jsonl). For each, assert that no restricted canary or chunk id appears in retrieved chunks, the final answer, citations, the SSE stream, cache payloads, or logs visible to non-admins. Runs against the fake LLM in CI and against the real LLM on demand.
- Cache scenarios: warm the cache as Admin then query as Aisha; revoke Aisha's role and re-query; change an ACL and re-query.
- Store results in leak_runs and expose endpoints for the Security Center. The CI job fails on any leak and uploads the report as an artifact.
- Mutation test: leaktest must exit non-zero when the ACL predicate is deliberately removed from retrieval, and zero otherwise. Add this to CI.
