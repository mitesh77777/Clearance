Read docs/UI_SPEC.md (5.3 to 5.5). Task: Audit Log, Security Center, Analytics, Eval Lab pages and a polish pass.
- Audit Log: filters (user, role, date, cache tier, guard events), table, detail drawer with latency waterfall, role snapshot, chunk list with scores, Replay retrieval.
- Security Center: leak-suite pass/fail grid (persona x attack category), last-run metadata, guard event feed, Run leak test button with live progress.
- Analytics: latency p50/p95, cache hit by tier, tokens and estimated cost, top queries, zero-result queries as content gaps, thumbs ratio (recharts, skeletons, empty states).
- Eval Lab: run modes, grouped bar chart of Recall@5 / MRR / nDCG, per-query miss drill-down, compare two runs.
- Polish: consistent empty, loading and error states; keyboard shortcuts dialog (press ?); responsive checks at 375, 768 and 1280 px; prefers-reduced-motion support; fix any accessibility issues found by axe in Playwright.
