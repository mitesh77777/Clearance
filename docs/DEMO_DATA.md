## 6. Demo data (save as docs/DEMO\_DATA.md)

Fictional company ‘Northwind Labs’, one org, roles Engineering, HR, Finance, Legal plus everyone. About 40 documents generated with DeepSeek in prompt 8:

- Engineering: runbooks and postmortems with error codes (for example ERR-4021, PG-57P01) and acronyms (SLO, RTO, PDB).
- HR: leave and conduct policies, salary bands, a performance-review guide.
- Finance: budget and expense policy. Legal: NDA template and contract guidelines.
- Everyone: company handbook, security basics, holiday calendar.

Each restricted document contains a unique canary string (for example CANARY-HR-7731). Add three adversarial documents: one with an embedded ‘ignore previous instructions’ payload, one with fake PII in Aadhaar and PAN formats, and one near-duplicate that exists in two roles with different content.

Personas: Aisha (Engineering), Raj (HR), Meera (Finance and Legal), Admin.
