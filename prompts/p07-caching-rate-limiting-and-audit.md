Read AGENTS.md and docs/ARCHITECTURE.md (cache correctness rules). Task: cache, limits, audit.
- Redis L1 exact cache: key cache:{org}:{scope_hash}:{kb_version}:{sha1(normalised_query)}, TTL 6 h, stores answer and sources.
- Postgres L2 semantic cache on semantic_cache, looked up by (org_id, scope_hash, kb_version) and cosine >= 0.93 (configurable), RLS-protected. Cache only when no guard fired and sources were found.
- On a cache hit still emit status, sources and token events as a fast replay, with a cached flag for the UI.
- kb_version read from Redis with a Postgres fallback; any document or ACL change bumps it.
- Rate limiting: per-user sliding window (for example 20/min, 300/day) and per-IP on auth routes, plus a daily LLM token cap per user. At most 5 Redis commands per request (Lua script or pipeline). If Redis is down: fail open for caching, fail closed for auth limits, and log it.
- Audit: write audit_log for every query (redacted query, role_ids snapshot, chunk ids and scores, guard events, cache tier, tokens, timings for embed, retrieve, first token, total). Admin endpoints: GET /admin/audit (filters, pagination), GET /admin/audit/{id}, POST /admin/audit/{id}/replay-retrieval, GET /admin/analytics (p50/p95, cache hit rate by tier, tokens and estimated cost, top queries, zero-result queries, thumbs ratio).
Tests: cache is never shared across scope_hash; role revoke gives a miss; ACL change gives a miss; semantic near-duplicates hit only within the same scope; limiter behaviour; audit completeness.
