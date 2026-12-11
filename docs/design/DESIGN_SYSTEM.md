# Clearance — Design System & UI Specification

> **Design direction:** Calm, editorial, modern enterprise software.  
> **Version:** 1.1 — mobile refinement (11 December 2026).  
> **Status:** Selected visual direction; implementation specification.  
> **Scope:** Public landing page, product workspace / Ask experience, and reusable foundations.  
> **Stack:** Next.js App Router, TypeScript, Tailwind CSS, Radix/shadcn UI.

## 1. Source of truth

This document translates the two selected desktop Clearance mockups and the subsequent mobile mockups into an implementable design system. It deliberately preserves the original visual direction: editorial serif headlines, a warm near-white canvas, dark teal actions, soft mint and lavender accents, and a three-column knowledge workspace.

### 1.1 Visual references

Copy the reference images to `docs/design/references/` in the repository. The optional reference bundle accompanying this document already uses that layout. The desktop selection remains unchanged from v1.0; the mobile references extend it, rather than replacing it.

| Reference | Repository file | What to reproduce |
| --- | --- | --- |
| Landing page | [landing-desktop.webp](references/landing-desktop.webp) (1055 × 1491) | Hero, product preview, trust strip, four feature cards, three-step workflow, CTA, footer |
| Ask workspace | [ask-desktop.png](references/ask-desktop.png) (1448 × 1086) | Workspace header, left navigation, answer panel, inline citations, source inspector, follow-ups, composer |
| Mobile overview | [mobile-overview.png](references/mobile-overview.png) (1536 × 1024) | Five frames: landing hero, features, workflow/CTA, Ask answer, source preview |
| Mobile landing detail | [landing-mobile.png](references/landing-mobile.png) (887 × 1774) | Stacked hero, full-width actions, trust strip, compact fictional product preview |
| Mobile Ask detail | [ask-mobile.png](references/ask-mobile.png) (941 × 1672) | Header, workspace selector, single-column question/answer, sources, suggestions, composer |

The images establish composition and visual character, not a pixel-perfect design file. The fonts, color values, dimensions, breakpoints and motion timings below are proposed implementation tokens selected to reproduce that character. They are not extracted exact font or CSS metadata. The product requirements and architecture remain authoritative for behavior and access control; mockup text is illustrative. In particular, the original Ask mockup exposes the existence of restricted content; **do not implement that disclosure**. See §7.4 and §10.10 for mobile-specific corrections. Where mobile images differ, use the composition of the detailed mobile references and the feature/workflow/source layouts of the five-frame overview, subject to the explicit rules in §10.3–10.11. These are implementation decisions, not additional approved product capabilities.

## 2. Design philosophy

Clearance is a knowledge desk, not a generic AI chatbot or analytics dashboard. The experience should feel as trustworthy as a well-edited handbook and as effortless as a modern search tool.

### 2.1 Principles

1. **Clarity before decoration.** Typography, hierarchy and whitespace do most of the work. Every decorative element supports rather than competes with the content.
2. **Editorial meets product.** Serif display headings convey care and authority; readable sans-serif text keeps the application fast to scan.
3. **Evidence is the hero.** Claim-level citations and an inspectable source are the signature interaction. Make the link from an answer to its supporting paragraph immediately obvious.
4. **Quiet confidence.** Use deep teal for primary actions, muted tints for context, and thin borders for structure. Avoid neon, glassmorphism, heavy shadows and animated backgrounds.
5. **Honest uncertainty.** A partial answer is a valid outcome. Explain what cannot be verified without exposing inaccessible information.
6. **Progressive disclosure.** Show what is necessary for the current task; reveal document metadata, sources and editorial controls on demand.

### 2.2 Visual character

- Warm white / off-white surfaces rather than stark blue-grey dashboards.
- Elegant, high-contrast serif display type with dark ink and occasional teal emphasis.
- Small, simple outline icons, softly rounded corners and lightly tinted selection states.
- Airy marketing layouts; moderately compact but comfortable product layouts.
- Subtle organic mint/lavender shapes on marketing surfaces only, with very faint equivalents at the edge of the Ask screen if desired.
- Functional UI illustrations built from real product primitives, not generic AI artwork.

**Do not:** add luminous glows, thick borders, excessive pills, emoji navigation, giant rounded cards, dark-mode hero sections, large decorative gradients over text, faux customer logos, invented usage statistics, or a generic admin template.

## 3. Brand and typography

### 3.1 Logo

Recreate the selected mark as a small abstract pair of offset, rounded teal ribbons, paired with the serif wordmark `Clearance`. Use a clean vector SVG, not a crop of the generated mockup. Suggested mark size: 28px on marketing, 24px in the workspace; wordmark 28–30px and 24–28px respectively. Maintain clear space of at least half the mark width. The compact mark alone may be used in mobile navigation and favicons. Use a monochrome dark-teal version where necessary. Exact vector geometry is not available in the supplied raster images.

### 3.2 Font pairing

Use **Newsreader** for display headings and **Inter** for UI/body text. These are proposed open-source substitutes for the typography in the selected mockups. Load through `next/font` where available, or self-host appropriately licensed font files. Use only necessary weights; keep serif out of buttons, navigation, form labels and dense answer text. Use the serif for the logo, landing headlines, section titles, Ask title and document/source headings.

| Role | Desktop size / line-height | Mobile size / line-height | Weight / tracking |
| --- | --- | --- | --- |
| Hero H1 | 60–68 / 1.04 | 40–46 / 1.08 | Serif 500–600, −0.035em |
| Marketing H2 | 40–44 / 1.12 | 30–34 / 1.15 | Serif 500–600, −0.025em |
| Feature H3 | 25–27 / 1.15 | 23–25 / 1.2 | Serif 600 |
| App page H1 | 36 / 1.15 | 29–32 / 1.2 | Serif 600 |
| Source document heading | 28 / 1.18 | 25 / 1.2 | Serif 600 |
| Marketing body | 17–18 / 1.65 | 16 / 1.6 | Sans 400 |
| App answer / document body | 16 / 1.65 | 16 / 1.65 | Sans 400 |
| UI label / navigation | 14 / 1.45 | 14 / 1.45 | Sans 500–600 |
| Metadata | 12–13 / 1.5 | 12–13 / 1.5 | Sans 400–500 |
| Eyebrow | 12 / 1.4 | 11–12 / 1.4 | Sans 600, +0.09em, uppercase |

Keep answer prose around 65–75 characters per line when space permits. Use sentence case for interface copy. Do not render every heading in uppercase or overuse bold.

## 4. Design tokens

### 4.1 Colors

| Token | Hex | Use |
| --- | --- | --- |
| Canvas | `#FAF9F7` | Warm page background |
| Surface | `#FFFFFF` | Cards, dialog, composer |
| Surface subtle | `#F5F5F3` | Sidebar, grouped content |
| Ink | `#111827` | Titles and main content |
| Body | `#374151` | Paragraphs, labels |
| Muted | `#626B77` | Metadata, secondary copy |
| Border | `#E4E5E7` | Structural dividers, cards |
| Border strong | `#A4ADB2` | Input and secondary button outlines where needed |
| Brand / primary | `#0C4F49` | CTA, send button, links, active icon |
| Brand dark | `#083B38` | Hover, dark accent |
| Mint | `#E5F1EB` | Selected navigation, gentle success tint |
| Mint strong | `#28775F` | Success icon, brand illustrations |
| Lavender | `#F1EDF9` | AI context, partial answer background |
| Violet ink | `#57409A` | Partial status text and icon |
| User bubble | `#F0F2F7` | Question container |
| Source highlight | `#FFF2B8` | Exact evidence selection |
| Warning ink | `#86510D` | Degraded or warning status |
| Warning surface | `#FFF5DE` | Warning background |
| Error ink | `#B42318` | Destructive text, errors |
| Error surface | `#FDECEA` | Error background |
| Focus ring | `#28775F` | Keyboard focus |

Use `Ink` or `Body` over tinted surfaces. Do not use pastel tints for normal text on white. Teal links should remain identifiable by underline or another non-color cue. Test actual text and control combinations for WCAG 2.2 AA contrast; the token table is a starting palette, not a contrast certification.

### 4.2 CSS foundation

Define semantic variables once in `app/globals.css` (or the project's equivalent). Map these to Tailwind theme tokens and shadcn semantic variables rather than scattering arbitrary colors across components. The project's existing Tailwind version determines the mapping syntax.

```css
:root {
  color-scheme: light;
  --background: #faf9f7;
  --foreground: #111827;
  --card: #ffffff;
  --card-foreground: #111827;
  --popover: #ffffff;
  --popover-foreground: #111827;
  --primary: #0c4f49;
  --primary-foreground: #ffffff;
  --primary-hover: #083b38;
  --secondary: #f5f5f3;
  --secondary-foreground: #374151;
  --muted: #f5f5f3;
  --muted-foreground: #626b77;
  --accent: #e5f1eb;
  --accent-foreground: #0c4f49;
  --border: #e4e5e7;
  --input: #a4adb2;
  --ring: #28775f;
  --destructive: #b42318;
  --destructive-foreground: #ffffff;
  --brand-mint: #e5f1eb;
  --brand-lavender: #f1edf9;
  --partial-foreground: #57409a;
  --user-bubble: #f0f2f7;
  --source-highlight: #fff2b8;
  --warning: #86510d;
  --warning-surface: #fff5de;
  --error-surface: #fdecea;
  --success: #28775f;
  --radius: 10px;
  --shadow-card: 0 1px 2px rgb(17 24 39 / 0.04),
                 0 6px 18px rgb(17 24 39 / 0.035);
  --shadow-preview: 0 12px 36px rgb(17 24 39 / 0.09);
}

body {
  background: var(--background);
  color: var(--foreground);
  font-family: var(--font-inter, Arial), sans-serif;
}

.font-display {
  font-family: var(--font-newsreader, Georgia), serif;
}

:focus-visible {
  outline: 2px solid var(--ring);
  outline-offset: 3px;
}
```

### 4.3 Spacing, radii and elevation

- Base spacing unit: 4px. Preferred values: 4, 8, 12, 16, 20, 24, 32, 40, 48, 64, 80, 96, 120px.
- Marketing container: maximum 1280px, centered, with 48–64px desktop outer padding (24px tablet, 20px phone).
- Marketing section separation: 80–112px desktop, 48–64px phone.
- App content padding: 28–32px desktop, 16–20px phone.
- Button/input radius: 8–10px; cards: 12–16px; source inspector: 16px; small chips: 6–8px or pill only where semantically appropriate.
- Cards use a 1px neutral border and `--shadow-card` only when separation benefits. Product preview uses `--shadow-preview`. No deep shadows on repeated app panels.
- Outline icons: Lucide or equivalent, 18–20px in the app, 22–26px in landing features, roughly 1.75px stroke. Keep icons consistent and label icon-only actions accessibly.

### 4.4 Decorative gradients

The selected landing mockup uses broad, very soft organic mint and lavender shapes. Reproduce them with CSS radial gradients or simple SVG paths placed behind the hero preview and lower CTA; avoid a saturated full-screen gradient.

```css
.hero-atmosphere {
  background:
    radial-gradient(ellipse at 60% 38%, #b8e0d5 0%, transparent 58%),
    radial-gradient(ellipse at 88% 30%, #ded6f5 0%, transparent 54%);
  opacity: 0.48;
  pointer-events: none;
}
```

Use at most two low-opacity color fields per region. Clip within the section, keep them behind the UI, and make sure copy remains on a high-contrast neutral background. Static decoration only. In the workspace, use an almost invisible wash at the bottom/right edge if desired, never behind a document paragraph or input.

## 5. Public landing page

### 5.1 Page structure

```text
Header: Logo | Product · How it works · Demo · Evaluation | Sign in · Try demo · Request pilot access

Hero:      Headline + explanation + CTAs    |    Product preview with source inspector
Trust:     Private workspace · Claim-level citations · Permission-aware · Invite-only pilot
Features:  Centered editorial title + subtitle
           [ Permission-aware ] [ Source-linked ] [ Knowledge gaps ] [ Private publishing ]
Workflow:  HOW IT WORKS / Serif heading
           Publish documents  →  Ask questions  →  Improve guidance
CTA:       Try the demo and evaluate with your own questions | Demo / Evaluation
Footer:    Logo + positioning | Product | Resources | Company
```

### 5.2 Navigation

Header height: 76–80px. Align to the marketing container. Logo left, plain text navigation centered, actions right. The primary action is filled teal; `Try fictional demo` is outlined; `Sign in` is a text action. Keep navigation whitespace generous and avoid a permanent heavy header shadow. A sticky header is optional; if used, add a thin bottom border on scroll and ensure anchored headings remain visible. Collapse navigation into a labeled menu below 1024px when it no longer fits. Keep demo access easy to find.

Proposed destination mapping (adapt to existing routes):

| Item | Destination |
| --- | --- |
| Product | Feature section or accessible disclosure menu |
| How it works | Workflow anchor |
| Demo / Try fictional demo | Public synthetic demo when released |
| Evaluation | Public evaluation when released |
| Sign in | Existing authentication flow |
| Request pilot access | Admission request / contact flow; never unrestricted workspace creation |

Do not create dead links or imply a future capability is live. Before its release, clearly label a static product illustration or recorded fictional example and hide or label unavailable destinations.

### 5.3 Hero

Use a two-column grid with approximately 42% text / 58% preview, 40–56px gap, vertically aligned center. Target top padding 72–96px, bottom padding 48–64px. Desktop hero copy should occupy roughly 460–520px; the preview may use 640–740px depending on available space.

**Selected headline:**

> Answers to company policy, grounded in your docs.

Break naturally across two or three lines. Color `your docs.` dark teal while keeping the remainder dark ink. No oversized marketing badges, novelty text effects or forced line breaks on mobile.

**Supporting copy:**

> Clearance is a hosted, permission-aware AI knowledge desk for company policies and procedures, with claim-level citations and private workspaces.

**Actions:** `Request pilot access →` (primary), `Try fictional demo` (secondary). Stack on small screens if necessary. Keep both at least 44px tall.

**Preview:** Recreate the right-hand window with real component primitives in a non-interactive fictional preview. It contains a compact app header, miniature workspace navigation, one question and grounded answer, source rows, and a highlighted source excerpt. Give it a subtle border, radius of 14px, and restrained shadow. Place the pastel atmosphere behind the frame, not over it. Use accessible text or a concise alternative for static screenshots. Do not mount a live customer session or show actual company data in the landing preview. The preview may be simplified for small screens instead of shrinking unreadable text.

### 5.4 Trust strip

Four evenly distributed icon-and-label items below the hero, separated on desktop by thin vertical rules:

- Private workspace — lock
- Claim-level citations — layers or link
- Permission-aware — shield check
- Invite-only pilot — users

Use 14–15px text and teal outline icons. No pill containers or fabricated certification marks. On narrow screens use a 2 × 2 grid or wrap, dropping separators as needed.

### 5.5 Feature section

Centered serif headline: **A knowledge desk for your policies and procedures.** Emphasize the latter phrase in teal. Subtitle: `Turn your company docs into trustworthy, verifiable answers — for the right people, in the right context.`

Use four equal-width cards with 16–20px gaps, minimum desktop height approximately 215px, 24px padding, 14px radius. Each has a 44–48px tinted icon tile, a serif title and a concise sans-serif description. Maintain matching title and body alignment across cards.

| Title | Icon / tile | Description |
| --- | --- | --- |
| Permission-aware answers | Lock / mint | Answers respect workspace and audience access, so people see only authorized guidance. |
| Source-linked verification | Link / lavender | Inspect the exact passage that supports each substantive claim. |
| Knowledge gap workflow | Sparkles / pale green | Report unanswered questions and turn them into better guidance. |
| Private publishing | Book open / lavender | Publish and maintain internal guidance for the intended audience. |

Use 4 columns on wide desktop, 2 on tablet, 1 on phone. Cards are informational, not clickable unless they have an actual destination. Do not add more cards just to fill space.

### 5.6 How it works

Use a lightly tinted, organic background at the top of this section, with centered eyebrow `HOW IT WORKS` and serif heading `From your docs to trusted answers, in three steps.`

1. **Publish documents.** Illustration: small stacked text/Markdown sheets; assign an audience and owner, then publish. Avoid PDF/DOC upload badges because the approved initial input modes are pasted text and Markdown.
2. **Ask questions.** Illustration: a compact query field, e.g. `Can I work remotely?`, with a subtle AI accent; receive cited answers from readable guidance.
3. **Improve guidance.** Illustration: checklist with a resolved item; submit a gap, revise and publish guidance, then verify the result.

Each step has a small mint numbered circle, a bold sans-serif title and a short explanation. Desktop uses 3 columns with restrained arrows between illustrations; mobile stacks steps in reading order. Do not use stock photography or glossy 3D icon packs.

### 5.7 Final CTA and footer

Use one wide, subtly bordered CTA surface with faint mint/lavender organic shapes in the lower-right. Left: serif heading `Try the demo and evaluate with your own questions.` and short explanation of the fictional workspace and reproducible evaluation. Right: `Try the public demo →` and `See evaluation approach`. Make it a stacked layout on narrow screens. No signup pressure or unsupported metrics.

Footer: logo + one-line positioning; three compact link groups (Product, Resources, Company) with only working destinations. Use 12–14px text and ample bottom padding. Keep page background consistent.

## 6. Product workspace — application shell

### 6.1 Desktop layout

The selected Ask screenshot is a three-region workspace. Build this with a grid/flex layout, not absolute-positioned panels or a flattened image.

```text
┌──────────────────────────────────────────────────────────────────────┐
│ Clearance | Workspace ▾    Search workspace            Profile ▾    │
├───────────────┬───────────────────────────────┬──────────────────────┤
│ Ask           │ Ask Clearance                 │ Source preview   ×   │
│ Library       │ Subtitle                      │ Document title       │
│ Documents*    │                               │ Version / heading    │
│ Gaps*         │ User question                 │                      │
│ People/teams* │ Answer + inline citations     │ Highlighted passage  │
│ Settings*     │ Unresolved part / gap action  │                      │
│               │ Source list                  │ Published / effective│
│ Access note   │ Follow-up suggestions         │ Paragraph / link     │
│               │ Composer                      │                      │
└───────────────┴───────────────────────────────┴──────────────────────┘
* Show only where appropriate for role, capability and release state.
```

| Region | Desktop implementation target |
| --- | --- |
| App header | 64–68px high, full width, thin bottom divider |
| Left sidebar | 232–252px wide, 16–20px padding, thin right divider |
| Main content | Flexible column, min-width: 0; reading content max-width 820px |
| Right source inspector | 340–400px at wide desktop, 16–20px internal padding |
| Main gutters | 24–32px around the answer area |
| Composer | 52px min height, grows with text, sticky at bottom of main column |

Use `100dvh` for the desktop shell with min-height and overflow properly constrained. The center region scrolls vertically; the source inspector has its own scroll area; the header stays available. Maintain the answer's scroll position when selecting citations. Do not create horizontal page scroll or let the composer cover the final answer. Keep a sensible content width when the inspector is closed and offer a way to reopen the last authorized source.

Suggested desktop grid when the source inspector is open:

```css
.workspace-grid {
  display: grid;
  grid-template-columns: 248px minmax(0, 1fr) minmax(340px, 380px);
  min-height: 0;
}
```

Use this full layout only where the center remains comfortably readable. Collapse the inspector to an overlay at narrower widths (see §10). With no source selected, remove the right column instead of filling it with fake metadata.

### 6.2 App header

- Left: logo, vertical separator, workspace name + dropdown chevron. List only current memberships in the switcher.
- Center: search field with magnifying glass and optional keyboard hint `⌘ K` / `Ctrl K`; show only if authorized search is implemented. Results must obey the same read policy as Library.
- Right: account avatar or initials, name, menu. Notification icon from the reference is optional and should be omitted until a meaningful notifications surface exists.
- Use real accessible buttons, not decorative clickable divs. Clear temporary Ask state, selected sources and client caches as appropriate when workspace or identity changes.

### 6.3 Sidebar

`Ask` is the primary destination. Use muted mint for the selected row, dark-teal icon and medium-weight label. Rows 44–48px high, 8–10px radius, 12px horizontal gap. Inactive rows transparent, with a very subtle neutral hover.

| Item | Purpose |
| --- | --- |
| Ask | Ask a standalone question or continue the temporary session |
| Library | Browse currently readable publications |
| Documents | Separate editorial view for assigned documents and permitted publishing actions |
| Gaps | Own submissions and assigned owner inbox, as available |
| People & teams | Authorized membership/team management |
| Settings | Permitted workspace and personal settings |

Role-aware navigation must reflect capabilities. Do not show inaccessible document names, unauthorized counts or hidden team hints. Counts are optional and only represent data the user can legitimately see. A small lower-sidebar note may explain `Answers use guidance available to you.` without referencing any hidden records. Keep this informational card subtle, with one lock icon, serif title and 2–3 lines of copy. Hide it on constrained screens.

## 7. Ask — the flagship product experience

### 7.1 Empty state

Use the same shell. Center a restrained welcome block in the reading area, with the serif title `Ask Clearance`, supporting copy `Get clear, policy-aligned answers with linked sources.`, and two or three suggested questions derived from authorized guidance or clearly generic examples. Place the composer below or at the bottom of the reading region. Avoid a giant AI logo, marketing illustrations or a permanent chat-history panel. Offer `New question` to reset the temporary session; no persistent conversation history is implied.

### 7.2 Question and answer composition

The reference shows a user avatar beside a light blue-grey question bubble and a single lightly bordered answer panel. Preserve that structure. Use 12–16px internal bubble padding, 12px radius, natural wrapping, and a max-width of 92% of the reading column. The avatar is optional on mobile.

The answer panel has 24px desktop padding, 14px radius, a thin border, and a near-white surface. At the top, use a small violet AI mark and a short answer status, not a large branded chatbot persona. For a partial answer, use a muted lavender status chip. Small text/icons may explain source linking and permission-aware retrieval, but avoid repeating badges on every paragraph or turn.

Answer prose should use short paragraphs or a few labeled bullets when the question has several parts. Put the conclusion first. Use bold only for meaningful labels and key distinctions. Show citations immediately after the supported claim, not just at the end. On successive turns, retain temporary context visually without repeating the full page heading or making the answer stack excessively dense.

### 7.3 Example answer (fictional)

User:

> Can I claim the cab home after a weekend shift, what receipt do I need, and who approves an exception?

Answer status: **Partial answer**

Here’s what I can confirm from the available guidance:

- **Eligibility:** You can claim a cab home after a weekend shift if you finish at 10 p.m. or later and no reasonable public transport is available. [1]
- **Receipt:** Keep an itemized receipt showing the date, fare, and pickup and drop-off locations. [2]
- **Exception approval:** I couldn’t verify who approves an exception from the guidance available to you.

Unresolved part (light lavender panel, information icon):

> **Still need an answer?**  
> The available guidance does not establish who approves an exception. You can report this question for clarification.

Action: `Submit a gap →` (only when the gap workflow is available).

Sources:

- `[1] Employee Handbook · After-hours travel · §4.2`
- `[2] Travel & Expense Policy · Taxi and ground transport expenses · §3.1`

The content above is illustrative synthetic data, not real company guidance. For a real answer, all text, source labels, references and metadata must come from the authorized retrieval and citation-validation pipeline. Do not hard-code sample policy claims in the live product.

### 7.4 Critical privacy correction to the selected mockup

The supplied Ask image includes language indicating that additional guidance exists and naming a restricted audience. That conflicts with the access contract. Match the image’s visual design, **not** this text or behavior.

| Never show to an unauthorized reader | Use instead |
| --- | --- |
| “The Finance-only approval procedure exists.” | “I couldn’t verify the exception approval process from the available guidance.” |
| “Restricted content not revealed.” | “Still need an answer?” or “Unresolved part.” |
| “Who can access the full guidance?” | “What guidance is available about exception requests?” or another safe, grounded follow-up. |
| Locked cards, hidden source counts, restricted titles or team names | No indication that the inaccessible record exists. |

Insufficient evidence and provider failure are distinct conditions. A failed generation request must not be presented as proof of a policy gap. All authorization is enforced server-side; interface visibility is not an authorization boundary. Do not construct client-visible messages from inaccessible source metadata.

### 7.5 Citations and sources

Inline citation markers are small, numbered, interactive references (`1`, `2`, etc.), visually attached to the claim. Use a 22–24px visual height, a subtle border and rounded shape. Give them adequate interactive spacing, focus visibility and an accessible name such as `Open source 1, Employee Handbook, section 4.2`. Preserve correct source numbering within the answer. A claim can have multiple citations; citations must refer only to validated evidence.

Below the answer, add `Sources (2)` and compact source rows. Each row contains a neutral document icon, source title, heading/section locator, and a trailing chevron. The selected source receives a pale teal surface or border. Do not invent page numbers for Markdown/text documents; use headings and paragraph locators, and page numbers only when real and applicable.

Clicking or keyboard-activating an inline citation or source row opens the same source inspector. Optional hover previews can show authorized source title/locator, but never serve as the only interaction. Fetch/recheck authorization before displaying the passage; do not preload unauthorized source text in the DOM.

### 7.6 Source inspector

This is the product’s signature feature. It should feel like opening a page of a handbook beside the answer, not viewing a second chat response.

1. Top row: serif `Source preview` title, close button, optional open-full-document action.
2. Document identity: icon, title, exact version and section/paragraph locator.
3. Reading surface: serif section heading, normal sans-serif document text and a pale yellow highlight on the exact supporting passage. Use the highlight only for evidence, not every sentence. Preserve surrounding authorized context where available.
4. Metadata: publication date, effective date if explicitly supplied, version identifier and paragraph locator. Distinguish publication from effective date. Do not invent missing metadata.
5. Optional `Open in Library` action using an authorized deep link.

Use a lightly bordered white surface inside the inspector, with 18–20px padding and 16px text. Long excerpts scroll in the inspector; the original answer remains visible and does not jump. On close, restore focus to the triggering citation if appropriate. Selecting another source replaces the content and scrolls to the supporting passage.

Employee citations open only the active, currently authorized version. If a publication is replaced or withdrawn, or access changes, an old citation must not silently open replacement text. Show a neutral state such as `This source is no longer available.` Remove the old preview from the current inspector and provide an appropriate retry/new-question action without explaining restricted metadata. Authorized editorial history is a separate surface.

### 7.7 Composer and follow-ups

Place `Try a follow-up` above the composer after a response, with up to three small outline actions. Examples: `Show receipt requirements`, `Summarize the policy`, `Draft a reimbursement request`. These must be grounded in authorized context or be generic task suggestions, and must not hint at restricted guidance. Selecting a suggestion should populate or submit the question consistently; any drafting action returns text for review, never executes policy operations.

Composer: rounded white field with neutral border, comfortable padding, multiline input and a solid dark-teal send button with an arrow icon. Placeholder: `Ask another question…` or `Ask about your company policies…`. Use Enter to submit and Shift+Enter for newline where appropriate; respect IME composition. Provide a visible send action and accessible label. Do not add a plus/attachment button from the mockup unless it has a real, supported action. Do not imply arbitrary document ingestion through Ask.

Keep composer at the bottom of the center region with sufficient safe-area padding on mobile. Disable submit on empty input, communicate busy state, prevent accidental duplicate submissions and support recovery after errors. During streaming, keep any stop control separate and only expose it if cancellation works.

## 8. Reusable components and UI states

### 8.1 Component recipes

| Component | Visual treatment | Interaction / states |
| --- | --- | --- |
| Primary button | Teal fill, white label, 8–10px radius, 14px/600, 44px min height | Darker hover, visible focus, busy label/spinner, disabled styling |
| Secondary button | White/transparent, 1px strong neutral border, ink label | Subtle neutral hover; never compete with primary |
| Text button | Teal text, optional arrow or underline | Visible focus; underline or clear hover treatment |
| Icon button | 36–40px visual box, at least 44px touch target | Tooltip plus accessible name; focus ring |
| Input / textarea | White fill, strong neutral border, 10px radius | Focus ring, error text associated with field, persistent visible label where needed |
| Feature card | White/near-white, 14px radius, hairline border | No hover motion unless interactive |
| Sidebar item | Neutral text, outline icon, 44–48px height | Mint active; `aria-current` for navigation |
| Status chip | Tinted background, dark semantic text, compact | Text always communicates state; no clickable behavior unless explicitly a control |
| Citation | Small numbered reference, clear border | Hover/focus, selected, unavailable; open inspector |
| Source row | Document icon, title, locator, chevron | Hover, focus, selected, loading, unavailable |
| Notice | Tinted or neutral background, icon, short text | Optional single meaningful action; accessible status announcement |
| Modal / drawer | Neutral surface, 12–16px radius, restrained overlay | Focus management, Escape, accessible title, restore focus |
| Skeleton | Neutral placeholders with matching layout | No indefinite shimmer; reduced-motion fallback |
| Toast | Compact neutral surface with icon/text | Non-blocking action feedback; errors requiring decisions also appear inline |

Use shadcn/Radix primitives for accessibility and predictable state behavior. Customize their visuals to Clearance rather than leaving the default shadcn theme unchanged.

### 8.2 Ask state matrix

| State | Appearance and behavior | Suggested copy |
| --- | --- | --- |
| Empty | Calm welcome, prompt suggestions and composer | `Ask Clearance` |
| Retrieving | Compact progress line or answer skeleton; no fake source labels | `Finding relevant guidance…` |
| Generating | Append individual citation-validated claims as they arrive | `Preparing your answer…` |
| Supported | Normal answer card, inline citations, source list | `Based on the available guidance` (optional) |
| Partial | Muted lavender status, supported claims and explicit unresolved part | `Partial answer` |
| Insufficient evidence | Neutral explanation with optional gap action; do not invent citations | `I couldn’t find enough guidance to answer this.` |
| Degraded search | Amber/neutral notice, authorized keyword passages, clearly no AI answer | `AI answers are temporarily unavailable. Here are matching documents.` |
| Budget limit | Neutral notice, readable search results when available | `The daily AI answer limit has been reached.` |
| Provider/request failure | Inline retry, preserve question text when safe | `Something went wrong. Try again or browse the Library.` |
| Source unavailable | Clear stale preview, neutral message, close/retry | `This source is no longer available.` |
| Session/workspace change | Reset conversation and source selection; new empty state | `Ask Clearance` |

Never display a generated claim before it passes citation validation. Do not use generated answers as evidence for subsequent turns. A streaming progress indicator is not a claim. Distinguish answer availability from whether policy guidance exists.

### 8.3 Knowledge gap submission

When the workflow is released, the gap action opens a review dialog or drawer. Show the exact question or selected unresolved part that will be sent and the authorized recipient/routing information. Allow the user to review and edit appropriate submission fields, then explicitly confirm. Do not automatically share entire conversations or private history. Use an understated success notice and a link to the user's own submission if available.

For owners, use a separate editorial workflow with the submitted question, revision controls, publication state and verification result. If the owner cannot inspect contributing evidence, show a neutral submitter-review state, not the inaccessible content. No automatic resolution based solely on generating a new answer.

## 9. Supporting product pages — extension rules

The following surfaces are proposed extensions of the same visual system, not additional approved mockups. Build according to product milestones; do not create fictional working features to match an image.

| Surface | Recommended layout |
| --- | --- |
| Library | Serif page heading, short description, search/filter bar, readable document rows with title, owner, publication date and allowed audience label; generous row spacing, no dashboard KPIs |
| Document reader | Quiet reading column, document title and version metadata, heading navigation if useful, exact paragraph anchors; same evidence highlight as Ask |
| Editorial documents | Document list with draft/publication states, separate editor and preview, audience controls based on grants; explicit save/publish/withdraw actions |
| Publishing | Show indexing in progress, activation success, failure/retry and prior active version where applicable; never mark active before atomic activation |
| Knowledge gaps | Two views where authorized: My submissions and assigned inbox; list/detail layout, clear status, review and verification steps |
| People and teams | Plain tables or lists with search, memberships, invitations and publishing grants as distinct concepts; destructive actions confirm consequences |
| Settings | Narrow form sections, workspace details, available limits and administrative activity; no fabricated usage graphs |
| Authentication and onboarding | Shared brand header, centered 420–480px form or onboarding panel, visible progress for multi-step setup, warm canvas and quiet teal accents |
| Public demo | Same Ask layout with a clearly visible `Fictional demo` label, isolated synthetic identities and demo-only persona switching; clearly label recorded fallback examples |
| Evaluation | Editorial report layout, reproducible methods, benchmark cases and measured results; no invented performance numbers |

Use specific empty states, validation, error and recovery copy across these pages. Preserve distinction between reading access, editorial assignment and administrative authority. When revealing a reduced audience in the Library, use the product-approved `Selected teams` label; show specific team names only in authorized editorial views.

## 10. Responsive and accessible behavior

### 10.1 Breakpoints (proposed)

| Width | Landing | Workspace |
| --- | --- | --- |
| ≥ 1440px | Full split hero and 4 feature cards | Full sidebar + answer + source inspector |
| 1200–1439px | Split hero if text and preview remain readable | Compact sidebar; inline inspector only when answer retains sufficient width, otherwise drawer |
| 1024–1199px | Split or stacked hero, 2 feature columns | Sidebar / content; source inspector as overlay drawer |
| 768–1023px | Stacked hero, 2 feature columns, compact nav | Collapsible navigation; inspector drawer |
| < 768px | One-column page, full-width stacked CTAs, stacked workflow | Single reading column, menu drawer, source as full-height modal sheet |

Treat these as layout targets, not rigid device categories. Favor container fit over preserving desktop screenshots at the expense of reading comfort. Validate at 320, 360, 390, 430, 768, 1024, 1280 and 1440px plus 200% zoom and reflow at a 320 CSS-pixel viewport. Avoid fixed-height answer cards. Ensure long document names, long user questions and unbroken strings wrap or truncate with an accessible full name.

On mobile, use a compact header, accessible navigation drawer, single-column response and bottom composer respecting keyboard/safe areas. Opening a citation must preserve the question and answer position. The source inspector becomes a full-height sheet with close/back action; do not shrink all three columns onto the phone.

### 10.2 Accessibility checklist

- Target WCAG 2.2 AA. Verify 4.5:1 normal-text contrast and 3:1 large text / relevant non-text control boundaries; do not rely on subtle tint alone.
- Use semantic `header`, `nav`, `main`, `aside`, headings, lists and labeled inputs; provide a skip-to-content link.
- All actions keyboard-operable, with clear focus rings. Make touch targets approximately 44 × 44px where feasible; ensure compact inline citations meet applicable size/spacing rules.
- Use live regions for concise status updates; do not announce every streamed token. Announce completed meaningful claims or completion without interrupting reading.
- On desktop, source inspector can be a non-modal complementary region. On mobile modal sheets, trap focus appropriately, label the dialog and restore focus on dismissal.
- Never communicate partial, success or error state using only color. Use readable text and icons together.
- Respect `prefers-reduced-motion`. No motion required for understanding the UI.
- Give meaningful alt text to product preview images and hide decorative SVGs from assistive technology.
- Ensure long content, zoom and font enlargement do not obscure sources, controls or the composer.

### 10.3 Mobile foundations and layout targets

**Design intent:** the phone experience is a responsive web application, not a scaled-down desktop or an invented native app. Preserve the serif headlines, warm neutral canvas, deep teal actions, lightly bordered cards and restrained mint/lavender details in the selected references. Do not render a phone frame, simulated system status bar or home indicator from the overview image.

Use a mobile-first layout. The following values are CSS pixels, not the raster resolution of the generated images. They are proposed implementation targets; use flexible containers and the existing tokens in §§3–4.

| Property | 320–359px | 360–389px | 390–430px | 431–767px |
| --- | --- | --- | --- | --- |
| Marketing horizontal gutter | 16 | 16 | 20 | 24 |
| Workspace horizontal gutter | 12 | 16 | 16 | 20 |
| Marketing header height (excluding safe area) | 60 | 60 | 64 | 64 |
| Workspace header height (excluding safe area) | 56 | 56 | 60 | 60 |
| Hero H1 / line-height | 36 / 1.08 | 40 / 1.08 | 42–46 / 1.08 | 46 / 1.08 |
| Marketing H2 / line-height | 28 / 1.15 | 30 / 1.15 | 32 / 1.15 | 34 / 1.15 |
| Ask H1 / line-height | 28 / 1.2 | 29 / 1.2 | 30–32 / 1.2 | 32 / 1.2 |
| Body / answer text | 16 / 1.65 | 16 / 1.65 | 16 / 1.65 | 16 / 1.65 |
| Marketing section gap | 48 | 48–56 | 56–64 | 64 |
| Card internal padding | 16 | 16 | 16–20 | 20 |
| Main CTA height | ≥ 48 | ≥ 48 | ≥ 48 | ≥ 48 |
| Touch target | ≥ 44 × 44 preferred | ≥ 44 × 44 preferred | ≥ 44 × 44 preferred | ≥ 44 × 44 preferred |

At the 390px reference width, the marketing content is 350px wide and the Ask reading area is 358px wide before card padding. At 430px these become 390px and 398px. Use `width: 100%`, `min-width: 0`, wrapping and content-driven heights. Do not hard-code these computed widths. Preserve line lengths with a centered maximum width of 600px on wide phones where appropriate. At narrow widths or zoom, readability outranks the reference's exact line breaks. Keep inputs at 16px or larger to avoid unwanted mobile browser zoom. Body text must not be reduced to fit a desktop-sized card.

### 10.4 Mobile public landing — hero, navigation and preview

**Canonical reading order:** header → headline → supporting copy → primary and secondary CTAs → trust strip → compact fictional product preview → features → how it works → final CTA → footer. This resolves the differing preview placement in the two mobile landing references. The entire page scrolls normally; do not force the hero into a single viewport.

```text
┌──────────────────────────────┐
│ Clearance                ☰   │  60–64px + safe area
├──────────────────────────────┤
│                              │  32–40px hero top space
│ Answers to company           │
│ policy, grounded in          │  Newsreader, natural wraps
│ your docs.                   │  deep teal emphasis
│                              │  16–20px
│ Supporting explanation       │
│                              │  24px
│ [ Request pilot access  → ]  │  48px minimum
│ [ Try fictional demo      ]  │  12px gap
│                              │  24–32px
│ Trust items (2 × 2 grid)     │
│                              │  24–32px
│ [ Fictional product preview] │
│                              │
│ Features / workflow / CTA    │
└──────────────────────────────┘
```

- Header: serif wordmark 24–26px, ribbon mark 24px, menu icon 22–24px inside a 44px action. Keep a 1px lower divider; no permanent heavy shadow. At mobile widths omit desktop inline navigation and duplicate header CTAs.
- Menu: a labeled modal navigation drawer from the right, width `min(320px, 100%)`, warm white surface, 20px padding, 48px minimum rows, close button, scrim and focus management. Include Product, How it works, Demo, Evaluation, Sign in and Request pilot access only where destinations are available. Anchor links dismiss the drawer and navigate to the relevant section. Follow §5.2 release gating and return focus on dismissal. Avoid a second permanent bottom navigation bar.
- Hero: start 32–40px below the header. Use the exact headline and supporting copy in §5.3. Text is left-aligned; allow the teal phrase to wrap if necessary. Stack both buttons full width, 12px apart. Use a modest 8–10px radius and solid teal primary action; avoid glossy treatment.
- Trust strip: retain all four desktop trust items rather than dropping invite-only pilot. Use two columns at ordinary phone widths, 12px vertical and horizontal gaps, 18–20px teal outline icons and 13–14px labels. If labels cannot fit at large text sizes, use one column. No decorative dividers at phone sizes.
- Product preview: full available width, 14px radius, neutral border, restrained shadow, 12px internal padding. Show a compact fictional question, one or two supported claims, inline citations and one source row or excerpt; omit the permanent left navigation and source column rather than shrinking a desktop window. The miniature rail in the detailed reference is optional only if it does not compromise readability; omit it by default. Keep preview body text legible (14px minimum for illustrative prose). Preview is static and clearly labeled fictional; it must not expose real workspace data or appear to accept live input. The mint/lavender atmosphere stays behind the frame with clipped, low-opacity shapes.

### 10.5 Mobile public landing — remaining sections

- **Features:** left-align the editorial title and subtitle on phones, as in the overview. Use 16–20px between title and subtitle, then 24px before the cards. All four features remain in reading order, one card per row. Use 12px between cards, 16–20px padding, 40–44px tinted icon tiles, 23–25px serif headings, and 15–16px descriptions. Cards grow with text; no fixed heights, carousels or horizontal swipe required.
- **How it works:** eyebrow, serif heading, then three vertically arranged steps. Each step uses a 40–44px functional icon/illustration beside a 24px numbered circle and text. Keep 16–24px between steps; a restrained vertical connector or arrow is optional and decorative. Use the approved pasted-text/Markdown publishing illustration, not the PDF/DOC badges in the generated images. No unsupported automatic policy actions.
- **Final CTA:** a single 14–16px-radius surface, 20–24px padding, 28–30px serif heading and 16px body. Stack both `Try the public demo` and `See evaluation approach` at full width with 12px separation where released. Limit the mint/lavender wash to a lower corner; text remains on an opaque readable surface.
- **Footer:** wordmark and positioning, followed by link groups in one or two columns as fit allows. Keep links readable and generously spaced; no horizontal overflow. Preserve all working desktop destinations. Allow safe-area padding at the bottom of the page.

### 10.6 Mobile workspace shell and navigation

At widths below 768px remove the permanent desktop sidebar and right source inspector from the layout. Use a compact header, a workspace selector, one scrolling reading region and a dedicated composer row. This is the same route and same authorized application state as desktop; do not fork the data layer or create a second chat implementation.

```text
┌──────────────────────────────┐
│ ☰  Clearance       [avatar] │  fixed shell row; safe area above
│ [ Acme Workspace       ▾ ]  │  44px control
├──────────────────────────────┤
│ Ask Clearance                │
│ Short supporting description │
│                               │
│               Question bubble │
│ ┌───────────────────────────┐ │
│ │ Partial answer            │ │
│ │ Supported claims [1] [2]  │ │  independently scrolling main
│ │ Unresolved notice         │ │
│ │ Sources (2)               │ │
│ └───────────────────────────┘ │
│ Follow-up suggestions         │
├──────────────────────────────┤
│ [ Ask another question…  ↑ ] │  composer row; safe area below
└──────────────────────────────┘
```

| Element | Target |
| --- | --- |
| Menu, profile, close, send controls | 44px minimum interactive box |
| Compact logo | 24px mark, 22–24px serif wordmark; may shorten to mark at extreme zoom |
| Workspace selector | 44–48px high; mint surface, 10px radius; 12px internal gap |
| Header and selector gutters | 12–16px; 8–12px gap between header and selector |
| Ask main top padding | 20–24px |
| Page title/subtitle gap | 4–8px |
| Intro to first question | 20–24px |
| Conversation item gap | 16–20px |

Keep the workspace selector in the shell's top region with a thin divider before main content. Long workspace names truncate visually with an accessible full name. On very narrow screens ensure menu and account actions remain available; remove optional decorative elements before shrinking type. Only show search or notifications when implemented and authorized. If search is available, place it as a menu action or labeled icon rather than a cramped permanent global field.

Use a left modal navigation drawer with the same capability-aware menu as §6.3. Width `min(320px, 100%)`, 16px padding, 48px rows, mint selected item, profile/workspace context at top and permitted account actions below. Hide the desktop permission-awareness promotional card. The selector opens a separate accessible list/dialog of current workspace memberships; avoid stacking two modal surfaces. Changing workspace or identity closes overlays, clears temporary Ask state and sources, and invalidates old requests so late responses cannot repaint the previous workspace. Preserve normal keyboard focus and the ability to dismiss via Escape/back where integrated.

### 10.7 Mobile Ask reading experience

- **Empty state:** keep the serif Ask title and short explanation in the upper reading region, with two or three safe, authorized or generic prompts in stacked rows. Composer is immediately usable. No persistent history rail or fake chat history.
- **Question bubble:** align to the right, max-width 92% (100% at extreme narrow widths), 12–14px padding, 12px radius, user-bubble token. Optional 28–32px avatar can be omitted on phones. Let long words and pasted text wrap without horizontal scrolling.
- **Answer card:** full width, 14px radius, 1px border, 16px padding (20px only if space allows). Use 16px/1.65 prose, short paragraphs, bold labels where useful, and 8–12px spacing between claims. Avoid nested decorative cards or multiple badges on a single line. Show the semantic status first, then optional permission/source context as a wrapping secondary row. A partial answer must not be mislabeled as fully supported.
- **Citations:** retain 22–24px visual marker height from §7.5, with adequate touch spacing and a larger interactive target where it does not overlap surrounding text. Do not make hover the only way to inspect. Use actual validated claim numbering and accessible names. Source list rows provide an additional full-width 52–60px tap target, 12px padding, document icon, readable title and exact section/paragraph locator. Wrap titles rather than hiding the only distinguishing information; no invented page numbers.
- **Unresolved notice:** place after supported claims, before sources. Use lavender, a small information icon and neutral text explaining what cannot be verified. The gap action stacks below the copy, minimum 44px high, and only appears when the feature is available. On narrow phones make it full width if needed. Do not expose restricted guidance or imply an approval rule that is not supported.
- **Follow-ups:** use one-column outline buttons by default, or two columns above 390px only if labels fit comfortably. Each target is at least 44px tall, text wraps, and spacing is 8–12px. Keep suggestions in the reading flow, not in a fixed carousel above the keyboard. Use safe suggestions from §7.7.
- **Scrolling:** stay at the current reading position when a source opens/closes. During streaming, auto-scroll only if the reader was already near the bottom; otherwise preserve position and optionally expose `Jump to latest`. Never interrupt a user reading an earlier claim.

### 10.8 Mobile source inspector — full-height modal sheet

The fifth mobile overview frame is the visual reference. Implement it as a full-height bottom-origin modal sheet with a stable reading surface, not a tiny desktop sidebar or an independent permanent route. At phone widths use the full available width and height; on tablets retain the overlay drawer defined in §10.1. Reuse the same SourceInspector content and authorized fetch path across breakpoints.

```text
┌──────────────────────────────┐
│ ‹       Source preview    ×  │  sticky title/close, ≥ 56px
├──────────────────────────────┤
│ [Document icon] Title        │
│ Version · Section · ¶         │
│ ──────────────────────────── │
│ Section heading (serif)       │
│                              │
│ Supporting paragraph with    │
│ exact evidence highlighted.  │  pale yellow; dark ink
│                              │
│ Surrounding authorized text  │
│ ──────────────────────────── │
│ Published       [actual date]│
│ Effective       [if provided]│
│ Version         [actual ID]  │
│ Paragraph       [locator]    │
│ [Open in Library]            │  when available
└──────────────────────────────┘
```

Use one accessible close/back action (a second is optional only if it has a distinct, clear purpose); no fake mobile status bar. Header stays visible, body scrolls, 16px outer padding, 16–20px source-card padding, 25px serif heading and 16px/1.65 document prose. Use the evidence-highlight token only on the supporting span; avoid grey placeholder bars suggesting additional undisplayed text. Metadata uses 13–14px label/value rows, stacking on narrow screens when necessary. Do not require a swipe gesture to close. A small optional top handle is decorative; explicit close is always present.

**Interaction contract:**

1. Reader taps an inline citation or source row. Save the triggering element and main scroll position, open the modal, and show a neutral loading state without cached passage text.
2. Recheck the active version and current readership server-side. Display only the returned, authorized passage; then scroll the exact evidence into view without stealing focus from the title/close control.
3. While open, underlying content is inert and its scroll position is held. Keyboard focus stays in the sheet; background scrolling is prevented. Source text can be selected and scrolled normally. Provide accessible dialog title and description where helpful.
4. If access is revoked, the version replaced or the source unavailable, remove the passage and show `This source is no longer available.` with an appropriate close/retry/new-question action. Do not show restricted metadata or substitute a newer version. Network errors may use a generic retry state separate from unavailability. Discard stale in-flight responses when another source is selected or the modal closes.
5. Dismiss via close, Escape, or browser Back if the sheet is integrated into browser history. Restore the previous answer position and focus to its citation/source row; if that control disappeared, focus a meaningful nearby heading or the main region. No automatic navigation away from Ask. A deliberate `Open in Library` action can navigate to the authorized source separately.

Use 180–240ms entrance/exit motion consistent with §11 and respect reduced motion. On opening, allow the virtual keyboard to close; the sheet must remain usable if it does not. Never display content before the server authorization check completes.

### 10.9 Mobile composer, viewport and safe areas

Use a shell-level composer row, not a `position: fixed` element floating over the last answer. Keep the main reading region as the single normal scroll container; the composer remains below it as the keyboard opens and closes. The outer page should not simultaneously scroll in Ask. Landing retains ordinary document scroll.

- Composer outer padding: 8–12px top, 12–16px inline, 8–12px bottom plus device safe area. Surface is opaque warm canvas with a subtle top border; no frosted blur over answer text.
- Input: white surface, 12px radius, neutral border, 16px text, minimum 52px total height, auto-grow from one to approximately four visible lines (cap around 120px, then internal scroll). Keep the send target 44px, aligned to the bottom when multiline. Placeholder `Ask another question…` or `Ask about your company policies…`.
- No decorative plus button. Only expose real supported actions. Explicit tap on Send submits on phones; keep normal multiline keyboard behavior and respect IME composition. Desktop keyboard rules remain in §7.7. Do not discard drafts on a transient network failure; clear session content on workspace/identity change per product contract.
- Use safe-area insets with `viewport-fit=cover` if supported; do not disable browser zoom. On-screen keyboards may resize only the visual viewport in some browsers, so `100dvh` alone is not a guarantee. Test native behavior first, use a scoped VisualViewport adjustment if required, and avoid applying both native resize and a second full keyboard-height subtraction. No user-agent sniffing or global touch-scroll cancellation.

Illustrative CSS (adapt to the existing shell; the header includes workspace selector, and footer is the composer):

```css
@media (max-width: 767px) {
  .ask-shell {
    block-size: 100vh;
    block-size: var(--ask-viewport-height, 100dvh);
    display: grid;
    grid-template-rows: auto minmax(0, 1fr) auto;
    min-inline-size: 0;
    overflow: hidden;
  }
  .ask-shell-header {
    padding-block-start: env(safe-area-inset-top, 0px);
  }
  .ask-main {
    min-block-size: 0;
    min-inline-size: 0;
    overflow-y: auto;
    overscroll-behavior-y: contain;
    overflow-wrap: anywhere;
    padding: 20px 16px;
    scroll-padding-block-end: 16px;
  }
  .ask-composer-region {
    padding: 8px 16px calc(8px + env(safe-area-inset-bottom, 0px));
    background: var(--background);
    border-block-start: 1px solid var(--border);
    min-inline-size: 0;
  }
  .ask-composer-region textarea { font-size: 16px; }
}
```

Only set `--ask-viewport-height` if device testing shows a visual-viewport mismatch. Any listener must be scoped to the active shell, cleaned up on unmount, and tested during keyboard close, orientation change, browser toolbar changes and pinch zoom. Account for a shifted visual viewport if necessary. If a very short viewport cannot accommodate all fixed rows, allow the shell to reflow or make nonessential header context compact; never hide the focused input or essential action.

### 10.10 Mobile state and mockup corrections

The images are visual references, not product fixtures. Apply these corrections to both mobile and desktop as appropriate; use the existing §8 state matrix and product requirements as authoritative.

| Visual reference issue | Required implementation |
| --- | --- |
| Detailed mobile Ask image asserts that a manager approves an exception and calls a different detail unresolved | Use the §7.3 fictional partial answer: eligibility and receipt are supported; exception approval is unverified. Do not assert an approver without accessible evidence. |
| Mobile hero preview labels a fully answered two-part question as partial; montage has similar incomplete example | Keep the three-part flagship question with an explicit unresolved third part, or use a supported status for a genuinely fully supported example. |
| Citation `11` and mismatched example source labels in generated mobile image | Use valid numbering, actual source identity and matching locators from the same synthetic fixture as desktop. |
| PDF/DOC icons, fabricated page numbers and metadata | Use pasted-text/Markdown icons, exact section/paragraph references and only actual metadata. |
| Three feature cards or only one final CTA visible in montage | Keep all four features and both available final CTA destinations; cropped overview frames do not remove content. |
| Attachment plus, notifications and other decorative controls | Omit unless supported and available for the current role and milestone. |
| Gap or demo buttons depicted before feature release | Hide or clearly label unavailable actions according to release scope; never imply a working workflow when none exists. |
| Restricted-content wording or hidden-team suggestions | Use the neutral unresolved state from §7.4. No existence hints, counts, titles or restricted-team names. |

State-specific mobile treatment:

| State | Mobile treatment |
| --- | --- |
| Loading / retrieval | Compact status row or modest skeleton within main; no fabricated citations or giant blocking spinner |
| Streaming | Append validated claims; preserve reader position and leave input/controls consistent with actual capabilities |
| Partial / insufficient evidence | Lavender or neutral inline notice, readable text and gap review only if available; no sticky alert covering content |
| AI/embedding outage | Distinct degraded-search notice, authorized result rows, clear retry; no invented answer or policy-gap inference |
| Daily budget reached | Neutral inline limit notice and permitted search fallback; do not hide readable Library guidance |
| Source unavailable / revoked | Clear selected content, generic unavailability, safe close or new question; no cached inaccessible passage |
| Network or submission error | Inline retry, preserve safe draft, no double submit; avoid toast-only error feedback |
| Gap review (when released) | Accessible full-height sheet, explicit question/recipient review, confirm and cancel; no private conversation history shared automatically |

### 10.11 Responsive QA and visual acceptance

Capture actual rendered browser views with isolated synthetic data. The five-frame overview is a guide to page rhythm, not a pixel-exact mobile screenshot. Use viewport CSS pixels, not phone frame dimensions. Include both portrait and landscape behavior.

| Test viewport | Acceptance focus |
| --- | --- |
| 320 × 568 | Narrow reflow, header and buttons fit, no horizontal scroll; essential controls remain reachable |
| 360 × 800 | Natural headline wrapping, all four trust items, readable claims and source rows |
| 390 × 844 | Primary mobile reference; hero, all features, workflow, CTA, Ask, source sheet |
| 430 × 932 | Comfortable spacing, no unintended desktop columns, correct max-width behavior |
| 844 × 390 | Short landscape viewport, keyboard and source sheet remain usable |
| 768 × 1024 | Tablet breakpoint, collapsible navigation and inspector overlay |
| 1024 × 768 | Compact desktop workspace; no crushed answer column |
| 1280 × 800 / 1440 × 900 | Regression against selected desktop composition and source-panel behavior |

- [ ] Capture landing hero, feature stack (all four), three-step workflow and final CTA/footer as separate screenshots or full-page captures at 390px.
- [ ] Capture Ask empty, partial answer, open citation/source sheet and source-unavailable states at 390px; use the same fictional policy fixture for all.
- [ ] Test navigation drawer, workspace switch, modal close, focus return, browser Back where supported, and preservation of main scroll position.
- [ ] Test real iOS Safari and Android Chrome keyboard behavior if available; use Playwright browser/device emulation for layout regression but do not treat emulation as proof of real keyboard/safe-area behavior.
- [ ] Test virtual keyboard open/close, multiline composer, long answers, streaming while reading above the fold, orientation changes, long names and unbroken URLs.
- [ ] Test 200% zoom, 320 CSS-pixel reflow, increased text size, keyboard-only operation, reduced motion, screen reader announcements and contrast. Do not disable pinch zoom.
- [ ] Verify no source or question leaks across workspace switch, revocation, source-version replacement or overlapping requests. Include unauthorized fixtures and provider failure in existing authorization and E2E tests.
- [ ] Compare the desktop views before and after the mobile changes. Preserve the chosen desktop typography, grid, brand palette and component styling.

## 11. Motion and micro-interactions

Use quiet, purposeful motion; the selected mockups should remain recognizable in a still frame.

| Interaction | Timing | Behavior |
| --- | --- | --- |
| Button / row hover | 120–160ms | Color/border transition, no bouncing |
| Citation selection | 120–180ms | Tint and focus change; scroll relevant passage into view |
| Source inspector | 180–240ms | Fade/slide on overlays; stable layout for desktop inline panel |
| Dialog / menu | 140–200ms | Subtle fade and small translate |
| Landing section entry (optional) | 180–240ms | Single, subtle reveal; content remains available without animation |
| Streaming | Actual response timing | Add verified claims as available; no fake typing delay |

Use standard easing such as `cubic-bezier(0.2, 0.8, 0.2, 1)` for entrances and `ease-out` for state transitions. Prefer CSS transitions or the existing animation library if already in the project. Do not add a dependency just for decorative movement. Disable non-essential transforms and animations for reduced motion. No parallax, scroll hijacking, auto-rotating hero or animated gradients.

## 12. Implementation guidance

### 12.1 Suggested component organization

Adapt to the actual repository structure; these are component boundaries, not a mandate to replace existing routes or architecture.

```text
components/
  brand/
    clearance-logo.tsx
    brand-atmosphere.tsx
  marketing/
    marketing-header.tsx
    marketing-navigation-drawer.tsx   # mobile menu
    hero.tsx
    product-preview.tsx
    trust-strip.tsx
    feature-grid.tsx
    how-it-works.tsx
    final-cta.tsx
    marketing-footer.tsx
  workspace/
    workspace-shell.tsx
    workspace-header.tsx
    workspace-switcher.tsx
    workspace-sidebar.tsx
    workspace-navigation-drawer.tsx   # responsive wrapper around the same menu
  ask/
    ask-empty-state.tsx
    question-bubble.tsx
    answer-panel.tsx
    answer-claim.tsx
    answer-status.tsx
    citation-trigger.tsx
    source-list.tsx
    source-inspector.tsx              # shared source body + responsive wrapper
    source-inspector-sheet.tsx        # phone modal presentation, not a second data path
    follow-up-suggestions.tsx
    ask-composer.tsx
    unresolved-notice.tsx
    degraded-search-results.tsx
  shared/
    empty-state.tsx
    status-notice.tsx
    document-row.tsx
    gap-review-dialog.tsx
  ui/
    ... existing shadcn primitives
```

Keep sample preview data separate from real workspace data. A marketing preview can reuse presentation components with explicit synthetic props, without depending on an authenticated session. Keep components modular and server-render static marketing where practical. Use client components only where interaction requires state. Connect interactive UI to existing authorized server interfaces; avoid duplicate retrieval or authorization logic in presentation code.

### 12.2 Suggested build order

1. Define color, typography, spacing and radius tokens; implement logo and foundational UI primitives.
2. Build the landing page and static fictional product preview; validate responsive typography and visual spacing.
3. Build the workspace shell and responsive navigation; preserve current identity/workspace boundaries.
4. Build Ask empty, answered and partial states with citations and the source inspector, then connect to validated responses.
5. Add streaming, follow-ups, degraded search, stale-source behavior and accessible recovery states.
6. Add remaining feature pages and gap workflow as their release milestones permit.
7. Verify against the chosen references, keyboard/mobile interactions and existing product acceptance tests.

### 12.3 Definition of done

- [ ] Both primary screens retain the selected mockups' composition, serif/sans balance, warm neutral palette, teal actions and restrained pastel accents.
- [ ] The landing hero communicates the product in one headline, one paragraph, two actions and one meaningful product preview.
- [ ] The app looks like a readable knowledge desk, not a generic dashboard or marketing page.
- [ ] All claims shown as supported carry validated inline citations; selecting a citation opens the exact currently authorized source.
- [ ] Source inspector preserves the reader's position and is usable by keyboard and on phones.
- [ ] Partial answers, insufficient evidence, provider outages and stale citations are distinct states with appropriate copy.
- [ ] No restricted source titles, snippets, counts, team hints or existence disclosures appear in any UI state, suggestion or error.
- [ ] Gap submission requires explicit review/confirmation and does not share private conversation history automatically.
- [ ] No unimplemented navigation, attachment controls, demo interactions or misleading marketing claims.
- [ ] Layout tested at the widths in §10; focus, contrast, reduced motion, zoom, long content and touch targets checked.
- [ ] Mobile reference and interaction checks in §10.11 pass, including keyboard-safe composer, source-sheet dismissal and full feature/CTA coverage.
- [ ] Visual regression snapshots use isolated synthetic data; product authorization and release tests remain passing.

## 13. Instructions for coding agents and future contributors

When implementing or revising the Clearance UI, read this file alongside the current product requirements, architecture and roadmap. Preserve the selected design direction unless the user explicitly requests a redesign. Use semantic tokens, consistent component primitives, readable typography and the existing codebase's conventions. Do not introduce new colors, fonts, broad gradients, decorative illustrations or layout patterns without a concrete reason. Do not substitute placeholder dashboards for the specified product experience.

Prioritize the original reference compositions and functional journeys over superficial novelty. Where a visual mockup and a product contract conflict, the product contract wins. Treat exact colors/fonts/measurements in this document as implementation decisions to tune through browser testing; do not claim pixel-perfect reproduction without comparison. Do not change approved access rules, release scope, backend contracts or architecture simply to make a component easier to implement.

## 14. Revision history

| Version | Date | Changes |
| --- | --- | --- |
| 1.0 | 11 December 2026 | Selected desktop landing and Ask visual direction, design tokens, components, states, baseline responsive rules and coding guidance. |
| 1.1 | 11 December 2026 | Retains desktop direction and existing tokens; adds reference paths for the selected desktop and three mobile images, detailed mobile composition, navigation, source modal, keyboard/safe-area handling, mockup corrections and responsive QA. |

The mobile measurements, overlay presentation and preview order are proposed implementation choices made to reconcile the supplied mockups. This revision does not approve new backend capabilities, new upload formats, persistent conversation history or changes to access control. Browser/device validation and actual repository integration remain implementation work.
