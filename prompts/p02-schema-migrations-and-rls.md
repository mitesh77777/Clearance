Read AGENTS.md and docs/DATA_MODEL.md. Task: database layer.
- SQLAlchemy 2 async models and Alembic migrations (run as owner via DATABASE_URL_DIRECT) for every table in DATA_MODEL.md, with all listed indexes (HNSW, GIN tsv, GIN trigram, GIN allowed_role_ids, btree org_id).
- tsv as a generated column using the 'simple' text search config.
- RLS enabled and FORCED on chunks, documents and semantic_cache with the policy from DATA_MODEL.md; grants for app_user; app_user must not own the tables.
- session.py exposing principal_session(principal): an async context manager that opens a transaction and runs set_config('app.org_id', ..., true) and set_config('app.role_ids', ..., true) and SET LOCAL hnsw.iterative_scan = relaxed_order. Configure the app engine for a pooled (transaction-mode) connection: no prepared-statement cache.
- A service function that updates document_roles and chunks.allowed_role_ids (and documents.allowed_role_ids) in one transaction and bumps org_state.kb_version.
Tests against real Postgres from docker-compose: a raw SELECT on chunks as app_user returns zero rows without the settings; cross-org and cross-role reads are blocked even when the application WHERE clause is omitted; an ACL change propagates to chunks; migrations upgrade and downgrade cleanly.
