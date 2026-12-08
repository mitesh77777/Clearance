## 3. Architecture (save as docs/ARCHITECTURE.md)

**Query path, on every question:**

1. Authenticate. Load the user’s roles from the database on every request (never trust roles inside the JWT, so revocation is instant). Compute scope\_hash = hash(org\_id + sorted role ids).
2. Input guard: length limits, prompt-injection heuristics, optional DeepSeek classifier, PII flagged.
3. Cache L1: Redis exact match on org : scope\_hash : kb\_version : normalised query.
4. Embed the query. Cache L2: pgvector similarity over cached queries, filtered by the same org, scope\_hash and kb\_version, threshold about 0.93.
5. Retrieval in one transaction that sets app.org\_id and app.role\_ids with set\_config(..., true): dense top 40 and keyword top 40, both with the ACL predicate in the WHERE clause and RLS active; fuse with Reciprocal Rank Fusion (k = 60); keep the top 8.
6. Prompt: fixed system rules; retrieved chunks wrapped as untrusted data in the user turn; the model must cite \[n\] and must say so when the sources do not answer.
7. Stream from DeepSeek over SSE with events: status, sources, token, guard, done.
8. Output guard: redact PII, validate that every \[n\] maps to a retrieved chunk, scan for canary tokens and system-prompt leakage, refuse ungrounded answers.
9. Write an audit row (redacted query, role snapshot, chunk IDs and scores, guard events, latency, tokens, cache tier). Store in the cache only if no guard fired and sources were found.

**Ingestion path:** upload, validate (type, at most 5 MB), extract, PII scan, heading-aware chunking (400 to 600 tokens, about 80 overlap), batch embed, insert chunks with denormalized org\_id and allowed\_role\_ids, stream progress to the UI over SSE, bump kb\_version.

**Cache correctness rules:** kb\_version bumps on any document or ACL change; scope\_hash changes when a user’s roles change. So a revoked user can never be served a cached answer that was produced for a broader scope.
