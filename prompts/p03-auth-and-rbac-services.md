Read AGENTS.md, docs/DATA_MODEL.md, docs/ARCHITECTURE.md. Task: auth and RBAC in apps/api.
- Endpoints /api/v1/auth/login, /refresh, /logout, /me. Passwords hashed with argon2. Access token 15 min; refresh token 7 days in an httpOnly cookie with rotation, stored hashed and revocable. The JWT carries only sub and org_id.
- Dependency get_principal: validates the token, then loads the user, active flag and role_ids from the DB on every request and returns Principal(user_id, org_id, role_ids, is_admin, scope_hash). scope_hash = first 16 hex of sha256(org_id + sorted role_ids).
- require_admin dependency. Admin CRUD: /admin/users, /admin/roles, /admin/users/{id}/roles. Changing a user's roles revokes their refresh tokens.
- DEMO_MODE only: GET /api/v1/demo/personas and POST /api/v1/demo/login {persona}. Both must return 404 when DEMO_MODE is false.
- Define a RateLimiter interface now with an in-memory fake; the Redis version arrives in prompt 7.
Tests: wrong password; a revoked role takes effect on the next request with the same token; non-admin gets 403 on admin routes; demo endpoints 404 when disabled; scope_hash changes when roles change.
