Read AGENTS.md. Task: scaffold the monorepo.
1. apps/api: FastAPI app factory; GET /api/v1/healthz returning ok|down|skipped for db, redis and llm; settings via pydantic-settings; structlog JSON logging with a request_id middleware; problem+json error handler.
2. apps/web: Next.js App Router, TypeScript strict, Tailwind, shadcn/ui initialised, placeholder home page.
3. infra/docker-compose.yml with pgvector/pgvector:pg16 and redis:7, plus infra/init.sql that enables extensions vector and pg_trgm and creates a non-owner login role app_user (no BYPASSRLS).
4. Makefile targets: up, down, api, web, test, lint, migrate, seed.
5. .env.example, .gitignore, pre-commit (ruff, eslint, prettier), pyproject using uv or pip-tools, and a GitHub Actions workflow that runs ruff + pytest with service containers and web lint/typecheck/build.
6. docs/DECISIONS.md with the first entries: why pgvector instead of a separate vector DB, why local embeddings.
Acceptance: make up && make api serves /api/v1/healthz; make test passes with at least one test; the web app builds; CI file is valid.
