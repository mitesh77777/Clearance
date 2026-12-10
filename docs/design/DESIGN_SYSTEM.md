# Clearance design direction

Design the employee experience around reading an answer and inspecting its evidence. The flagship screen should feel like an annotated company handbook. A colleague should be able to find the relevant policy paragraph, check its date and return to the sentence they were reading.

## Visual language

- Start with warm paper `#FAF9F6`, charcoal text `#202824`, muted text `#46534C`, and deep teal `#145E55` for primary actions, links and focus. Use a pale teal wash for the selected passage. Check final foreground/background combinations against WCAG AA.
- Use **Source Sans 3** for controls and navigation and **Spectral** for reading passages. Prefer locally available or self-hosted fonts with system fallbacks. Start at 16 px for controls and 18 px with generous line spacing for source text. Keep long reading lines around 65–75 characters.
- Give Ask the main workspace area. Keep Library and Gaps adjacent in navigation. Group People and Settings under administration. Show workspace identity at all times and demo persona only in the public demo.

## Core interactions

| Surface | Design contract |
|---|---|
| Ask | Lead with a plain-language answer. Place a numbered, keyboard-focusable citation directly after the supported claim. Give unresolved parts their own sentence and offer gap submission. Label service outages and budget exhaustion explicitly. |
| Source reader | Desktop opens a side panel and preserves scroll position. On narrow screens, use a full-width reader with Back. Show title, heading, paragraph, publication date and any supplied effective date. Highlight the target with a visible marker and text. Closing returns focus to the invoking citation. |
| Library and editor | Use a readable list with owner, permitted audience metadata and publication date. Preview the content and proposed audience before publish. During replacement, distinguish the searchable publication from the indexing candidate. Put Retry beside the failed version. |
| Onboarding and gaps | Give each step one primary action. Show sample-handbook and own-text choices. Before sending a gap, show editable question text and the named recipient. Make the person responsible for the next review clear. |
| Demo and evaluation | Label live answers and recorded examples at the answer itself. Keep persona switching visible and reset dependent state when switching. Put benchmark methodology and measured results on a separate public page. |

## States and accessibility

Use semantic headings, visible labels, keyboard focus and text alongside status colors. Announce asynchronous completion and errors without moving focus unexpectedly. Restore focus after dialogs, support Escape where appropriate, and respect reduced motion.

Design empty, loading, partial, insufficient, conflicting, unavailable, failed and retry states where relevant. An inaccessible source uses the same neutral unavailable state as a missing source. During degraded search, explain that AI is unavailable and show readable keyword matches. Test the complete ask → inspect → return and gap-review journeys at a narrow viewport, with keyboard-only navigation and with a screen reader.
