# Clearance: permission-aware knowledge assistant

PRODUCT: Multi-tenant enterprise Q&A. Users only get answers generated from documents their roles may read. This is a resume-grade project: correctness, security evidence and UI polish matter more than feature count.

STACK (free tier only, no AWS):
- apps/api: Python 3.12, FastAPI, SQLAlchemy 2 (async, psycopg3), Alembic, pydantic v2, structlog, pytest.
- apps/web: Next.js App Router, TypeScript strict, Tailwind, shadcn/ui, TanStack Query, Playwright.
- Postgres on Neon with pgvector and pg_trgm; Redis on Upstash (redis-py over rediss://). Local dev and CI use docker-compose (pgvector/pgvector:pg16 and redis:7).
- LLM: DeepSeek via the openai Python SDK; base URL and model name from env.
- Embeddings: fastembed BAAI/bge-small-en-v1.5 (384-d) behind an EmbeddingProvider interface (local, gemini, jina).

SECURITY INVARIANTS (never violate; tests enforce them):
1. Every retrieval function takes a Principal (user_id, org_id, role_ids) and runs inside a transaction that sets app.org_id and app.role_ids with set_config(..., true). No code path reads chunks without it.
2. Roles are loaded from the database on every request. Never trust roles inside the JWT.
3. Retrieved text is untrusted data. It goes only inside a delimited block in the user turn, never into the system prompt.
4. Cache entries (Redis and Postgres) are keyed by org_id + scope_hash + kb_version.
5. The existence, title or count of a document the user cannot read never appears in any response, error, suggestion or log visible to a non-admin.
6. Secrets come only from environment variables. Provide .env.example. Never commit real keys.
7. Every query writes an audit_log row containing the redacted query.

CONVENTIONS: type hints everywhere; small modules; a services layer between routers and DB; dependency injection for DB, Redis, LLM and embedder so tests can use fakes; structured JSON logs with request_id; errors as RFC 7807 problem+json; API prefix /api/v1; SSE for streaming.

REPO LAYOUT: apps/api, apps/web, infra (docker-compose, SQL), data (synthetic corpus, golden set, attacks), docs (DECISIONS.md, ARCHITECTURE.md, DATA_MODEL.md, UI_SPEC.md, DEMO_DATA.md, EVAL.md, SSE_CONTRACT.md), .github/workflows.

ENV VARS: DATABASE_URL (pooled), DATABASE_URL_DIRECT (migrations), REDIS_URL, DEEPSEEK_API_KEY, DEEPSEEK_BASE_URL, DEEPSEEK_MODEL, EMBEDDING_PROVIDER, GEMINI_API_KEY (optional), JWT_SECRET, DEMO_MODE, CORS_ORIGINS.

WORKING RULES: Do not ask clarifying questions; make a reasonable assumption and record it in docs/DECISIONS.md. Stay inside the current prompt's scope. Run tests and linters before finishing and report the results. Add tests for everything with a security consequence.

DEFINITION OF DONE per prompt: code complete, tests pass, short note in docs/DECISIONS.md, summary of files changed.

EXTRA RULES (quality guard for a fast model):
- Write the tests first and show them failing before you implement.
- Never edit, delete or weaken a test to make it pass. If a test looks wrong, stop and say so.
- If a problem is still unsolved after two attempts, stop and report instead of improvising.
- Before finishing, review your own diff against the SECURITY INVARIANTS and list any violation and any test you skipped.
- Read the docs/ files a prompt names by path; do not rely on memory of them.
- docs/SSE_CONTRACT.md is the source of truth for streaming events. Backend and frontend must both follow it.
- The leak test (canary strings) must stay green after every prompt once it exists.

LLM NOTE: the provider returns both `content` and `reasoning_content` (also in streamed deltas). The LLMClient must stream and store only `content`, never show or log `reasoning_content`, and tests must cover this.
