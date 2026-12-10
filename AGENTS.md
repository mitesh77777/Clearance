# Working on Clearance

Start with [current status](docs/STATUS.md) and the active milestone in [PLANS.md](PLANS.md). Use the [PRD and dated approvals](docs/product/PRD.md) for customer behavior, [architecture](ARCHITECTURE.md) for system contracts, and [design system](docs/design/DESIGN_SYSTEM.md) for interface work.

## Invariants for every change

- Resolve the actor from the server session. Check current workspace membership and operation-specific authority at each entry point, including direct links and background work.
- Use the shared readable-publication query for both retrieval branches and every employee-facing read. Owners and admins follow the same readership rules. Treat titles, counts, previews, suggestions and activity as potentially sensitive.
- Keep draft, staged and historical content out of employee search. Publish through the atomic activation path. Recheck version and readership when opening a citation.
- Give the model only authorized evidence. Each substantive claim must reference a supporting passage. Distinguish unsupported guidance from provider failure, and keep authorized keyword search usable.
- Save a question only when the user explicitly submits a gap. Keep customer content, raw model traffic, credentials and invitation links out of logs, analytics and test artifacts. Isolate public demo credentials and data.

## How to deliver a change

- Build the smallest complete user journey in the current milestone. Keep domain logic in the modular monolith. Add infrastructure or abstraction only for a concrete requirement.
- Use strict TypeScript and validate inputs at trust boundaries. Review SQL migrations, tenant references and RLS with the runtime database role in mind.
- Run routine tests without paid APIs. Use real PostgreSQL for isolation, publication and concurrency behavior. Use deterministic AI/mail adapters for failure cases and Playwright for critical journeys. Exercise denied paths alongside successful ones.
- For interface changes, check narrow-screen layout, keyboard operation, focus return and the relevant empty or failure state.
- Report checks actually run. Update status when a milestone changes. Record material product decisions explicitly in the PRD decision record.
