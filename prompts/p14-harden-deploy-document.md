Read AGENTS.md and all docs. Task: hardening, deployment and documentation.
- Security pass: CORS, cookie flags, CSP and security headers, request size limits, upload safety (zip-bomb and path checks), pip-audit and npm audit, secret scanning, and a table-driven test that every admin route rejects non-admins.
- Observability: request_id propagation, slow-query logging, a JSON metrics endpoint feeding Analytics.
- Deployment: multi-stage Dockerfile for the API with the embedding model baked in or cached; config and steps for Hugging Face Spaces (or Render/Koyeb) plus Vercel; Neon and Upstash setup; migrations on deploy; DEMO_MODE=true for the public demo with synthetic data only; a warm-up script to run before demos (no 24/7 ping).
- README: one-paragraph pitch, screenshots and GIF placeholders, mermaid architecture diagram, security model, eval results table (filled by a script), leak-suite badge, 5-command local setup, design decisions linking to the ADRs, limitations and next steps.
- docs/INTERVIEW.md: 10 likely interview questions with answers grounded in this codebase (RLS vs application filter, HNSW with filters, RRF, cache invalidation, injection defence, scaling to 1M chunks, why not a separate vector DB).
- scripts/demo.md: a 3-minute demo script and a Loom outline.
Acceptance: fresh clone to running local app in under 10 minutes by following the README; CI green; the public demo works from a cold start.
