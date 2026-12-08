Read docs/UI_SPEC.md (5.2, 5.4, 5.5, 5.6). Task: the chat workspace.
- Three panes: thread sidebar (search, date groups, rename, delete), conversation, sources panel (resizable; bottom sheet on mobile).
- Empty state with role-specific suggested questions from a new GET /api/v1/suggestions endpoint (curated from the seeded corpus; never reveals titles the user cannot read).
- Composer: Cmd/Ctrl+Enter, auto-grow, length counter, Stop button while streaming.
- Streaming answer with the stage stepper (Checking your access, Searching, Reading N passages, Writing), no layout shift, markdown with code blocks and tables, inline citation chips with hover popover, click focuses the source card, copy button, thumbs with reason chips (POST /feedback).
- Source cards: title, section path, role badge, found-by label (meaning, exact match, both), expandable snippet, retrieval-details toggle.
- States: refusal with Request access button (new POST /access-requests), blocked input, rate-limit countdown, database wake-up banner when /healthz is slow, error with retry, cached badge.
- Demo mode: persona switcher in the header and 'Compare as...' side-by-side view backed by a new POST /api/v1/demo/compare (demo only, rate limited).
- Playwright test: log in as Aisha, ask a runbook question, see citations; the same question as Raj gets a refusal.
