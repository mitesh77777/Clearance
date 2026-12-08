Read AGENTS.md and docs/UI_SPEC.md. Task: frontend foundation in apps/web.
- Design tokens as CSS variables for light and dark; Inter and JetBrains Mono via next/font; role color tokens; radius and spacing scale. Add shadcn components: button, input, textarea, dialog, sheet, popover, tooltip, tabs, table, badge, skeleton, dropdown-menu, command, sonner, scroll-area.
- App shell: auth-aware layout, sidebar, header with the access chip, theme toggle, Cmd+K command palette (stub actions).
- Typed API client generated from the FastAPI OpenAPI schema (openapi-typescript) with TanStack Query; refresh-cookie auth flow; 401 handling; error boundary; designed 404 and 500 pages.
- useChatStream hook that parses status, sources, token, guard and done SSE events, with abort support.
- Login page exactly per UI_SPEC 5.1 including the 'Try as...' persona cards when DEMO_MODE is on.
- A dev-only /dev/components page showing role badge, source card, citation chip and stage stepper in every state.
Acceptance: persona login works against the local API; theme persists; lint, typecheck and build pass; Lighthouse accessibility >= 95 on the login page.
