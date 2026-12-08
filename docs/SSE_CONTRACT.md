# SSE contract for POST /api/v1/chat/stream

Each event is `event: <name>` plus `data: <JSON>`. Order: status*, sources, token*, guard*, done. On a cache hit the same events are replayed fast with `cached: true` on `done`. Errors are sent as `event: error` with an RFC 7807 problem body, then the stream closes.

| event | data |
| --- | --- |
| status | { "stage": "access" \| "searching" \| "reading" \| "writing", "count"?: number } |
| sources | { "sources": [{ "n": number, "chunk_id": string, "document_title": string, "section": string, "snippet": string, "roles": string[], "found_by": "meaning" \| "exact" \| "both", "trace"?: { "dense_rank"?: number, "lexical_rank"?: number, "score": number } }] } |
| token | { "text": string } |
| guard | { "kind": "input_blocked" \| "pii_redacted" \| "injection_neutralised" \| "ungrounded" \| "refusal", "message": string } |
| done | { "message_id": string, "cached": boolean, "cache_tier"?: "l1" \| "l2", "usage": { "prompt_tokens": number, "completion_tokens": number }, "latency_ms": { "embed": number, "retrieve": number, "first_token": number, "total": number } } |

Rules: `trace` is included only for admins or DEMO_MODE. No event may contain the title, id or count of a document the caller cannot read. Treat this file as the contract; change it first, then change code and tests.
