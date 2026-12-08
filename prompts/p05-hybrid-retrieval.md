Read AGENTS.md and docs/ARCHITECTURE.md. Task: retrieval service.
- retrieve(principal, query, mode='hybrid'|'dense'|'lexical', k=8) -> RetrievalResult(chunks, trace), always inside principal_session. It accepts no role ids except through the Principal.
- Dense lane: cosine distance on embedding with WHERE org_id = :org AND allowed_role_ids && :roles, top 40.
- Lexical lane: websearch_to_tsquery('simple', q) ranked with ts_rank_cd, plus an exact-token lane that extracts code-like tokens (regex such as [A-Z]{2,}[-_]?[0-9]+, ALLCAPS words, dotted identifiers) and matches them with pg_trgm/ILIKE on content with a boost for exact hits. Top 40.
- Fusion: Reciprocal Rank Fusion (k=60, configurable lane weights), drop near-duplicate chunks, at most 3 chunks per document, return the top k.
- trace per chunk: dense_rank, lexical_rank, exact_match, fused score; plus timings. Used by the audit logger and, for admins only, by the simulator.
- POST /api/v1/search for admin or DEMO_MODE returning chunks and trace.
- Admin-only explain_exclusions(target_principal, query) for the Access Simulator: eligible chunks plus the count of matching chunks excluded by ACL, run in a clearly separate admin session.
Tests (real Postgres, deterministic fake embedder): a persona never receives a chunk outside their roles in any mode; an exact error-code query is found by lexical and hybrid; RLS still blocks when the ACL predicate is deliberately removed; iterative scan still returns k rows when the ACL is very selective; RRF unit tests.
