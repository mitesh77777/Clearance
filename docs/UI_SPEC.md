## 5. UI/UX spec (save as docs/UI\_SPEC.md)

**Principle: trust is visible.** The user always sees who they are acting as, which sources an answer used, and when nothing was found. Admins see everything that happened.

### 5.1 Sign in

Two-column page. Left: a one-sentence pitch and a short looping demo. Right: the form. In demo mode, under the form: ‘Try as…’ persona cards (Aisha, Engineering; Raj, HR; Meera, Finance and Legal; Admin). One click signs in.

### 5.2 Chat workspace (main screen)

- **Left sidebar:** new chat, thread list with search and date groups, user menu. Collapsible.
- **Center, conversation:** the empty state shows 3 to 4 suggested questions chosen per role. The composer sends on Cmd/Ctrl+Enter, has a length counter, and turns into a Stop button while streaming. While answering, a stage stepper shows: Checking your access, Searching, Reading 8 passages, Writing. The answer streams with inline citation chips \[1\] \[2\]; hover shows a popover (document title, section, snippet); click focuses that source in the right panel. Under the answer: copy, thumbs up/down with reason chips, and a ‘Why these sources?’ link.
- **Right panel, sources:** one card per retrieved chunk with document title, section path, role badge, and a ‘found by’ label (meaning, exact match, or both). A toggle reveals rank and score details. On mobile this becomes a bottom sheet.
- **Header:** an access chip such as ‘Aisha Verma · Engineering + Everyone’ with a popover explaining what her roles can read. In demo mode a persona switcher keeps the thread, and a ‘Compare as…’ button re-runs the same question as a second persona side by side. That is your hero demo moment: same question, different answers, zero leakage.

**States to design explicitly:**

- No accessible answer: ‘I couldn’t find this in the documents you have access to,’ plus a Request access button that notifies admins without naming any restricted document.
- Blocked input: calm wording that says what was blocked and how to rephrase.
- Rate limit: message with a countdown.
- Database waking up: ‘Waking up the database (first request only)’.
- Error: friendly message with Retry. Cached answers carry a small ‘cached’ badge.

### 5.3 Admin console

Left nav: Documents, People and Roles, Access Simulator, Audit Log, Security Center, Analytics, Eval Lab.

- **Documents:** table with search, role and status filters; drag-and-drop upload with per-file stages (Uploading, Extracting, Chunking, Embedding, Ready); a side sheet with a role-chip ACL editor, chunk preview, re-index and delete-with-confirm; bulk role reassignment; a PII flags badge.
- **People and Roles:** users table with multi-select role chips; create roles with a color; ‘can read N documents’ per role.
- **Access Simulator:** pick a user, type a query, and see two columns: the sources that user could retrieve (with rank trace) and an admin-only summary of how many matching chunks were excluded by policy. Great for explaining RBAC in an interview.
- **Audit Log:** filterable table (user, role, time, cache tier, guard events). A row opens a drawer with the redacted query, role snapshot, retrieved chunk IDs and scores, answer, a latency waterfall (embed, retrieve, first token, total) and a Replay retrieval button.
- **Security Center:** latest leakage-suite result as a pass/fail grid (persona × attack category), a feed of guard events (injection blocked, PII redacted), and a Run leak test button.
- **Analytics:** p50/p95 latency, cache hit rate by tier, tokens and estimated cost, top queries, zero-result queries (content gaps), thumbs-up rate.
- **Eval Lab:** run the golden set in dense, keyword and hybrid modes; chart Recall@5, MRR and nDCG; drill into misses per query.

### 5.4 Visual design

Calm, dense, enterprise. Inter for text, JetBrains Mono for error codes and IDs. Neutral slate base with one indigo accent. Role colors used consistently everywhere (Engineering blue, HR rose, Finance emerald, Legal amber, Everyone slate) and never as the only signal: always pair with text or an icon. Light and dark themes. 10 px radius, subtle borders, almost no shadows. Motion: 150 ms fades, streaming text with no layout jump, skeletons instead of spinners.

### 5.5 Accessibility and polish

Full keyboard navigation, a Cmd+K command palette (switch thread, jump to admin pages), aria-live on the streaming answer, visible focus rings, WCAG AA contrast, responsive down to 375 px, designed 404 and error pages, favicon and OG image for the demo link.

### 5.6 Leak-free UX rule

Never show titles, counts or hints of documents a user cannot read, in answers, errors, suggestions or messages. Only the admin simulator shows exclusion counts.
