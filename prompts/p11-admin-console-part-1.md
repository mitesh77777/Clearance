Read docs/UI_SPEC.md (5.3). Task: Documents, People and Roles, Access Simulator pages.
- Documents: data table (search, role and status filters, sorting); drag-and-drop upload with per-file stage progress over SSE; side sheet with role-chip ACL editor, chunk preview with headings, re-index, delete with confirm, bulk role reassign, PII flags badge.
- People and Roles: users table, multi-select role chips, create and edit role with color and description, 'can read N documents' count.
- Access Simulator: choose a user, enter a query, show two columns (eligible sources with rank trace; admin-only exclusion summary) and a clear admin-only banner.
- Empty states, optimistic updates with rollback, confirm dialogs for destructive actions, toasts.
- Playwright tests: upload a document with the HR role, verify Aisha cannot retrieve it and Raj can; revoke a role and verify the effect is immediate.
