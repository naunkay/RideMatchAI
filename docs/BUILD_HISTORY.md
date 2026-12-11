# Build history

Planning package prepared 2026-12-07 (ChatGPT-assisted; see AI_USE_RECORD). Implementation stages below record actual dates, commands and results.

---

## Stage 1 — V1 foundation · 2026-12-07 (Mon), approx. 05:40–06:05 UTC

**Version:** V1 · **Built with:** Claude Code (Claude Opus 5.5), directed by the student

### Change
- Reviewed all starter-kit files and profiled the datasets. Findings are in [FINDINGS.md](FINDINGS.md).
- Scaffolded Next.js 16.5 (App Router, TypeScript, Tailwind 4, shadcn/ui on Base UI, Lucide). All dependency versions pinned exactly in `package.json`.
- SQLite via built-in `node:sqlite`. The full schema (customers, events, campaigns, audience_decisions, drafts, approvals, registrations, feedback, service_records, import batches/issues, audit_log, settings) has stable IDs, foreign keys, timestamps and source flags.
- Seed loader. Customers go through the same validator as user uploads, so seeding also exercises the validation code.
- CSV import with a dry-run validation, per-row reasons, duplicate review (masked diff, explicit Replace), server-side re-validation on commit, batch issue log, and an audit log without PII.
- Customer table with search, filters (model, consent, branch, channel, interest, flagged), pagination, masked email, and visible raw vs normalized values.
- Overview from live DB counts, with historical metrics labelled synthetic.
- Landing page (cream/navy/yellow, no testimonials or customer counts, pricing labelled a hypothesis, no manufacturer affiliation).
- EN / ไทย / EN+ไทย toggle stored in a cookie. In Thai mode the English stays available as a tooltip.
- V2/V3 pages shown as disabled "planned" states.

### Reason / evidence
MASTER_BUILD_PROMPT V1 gate: landing, navigation, import/validation, customer table, seed database, tests, dated screenshots.

### Commands run
```
npx create-next-app@16.5.0 ridematch-ai --ts --tailwind --eslint --app --src-dir --use-npm
npx shadcn@4.24.1 init -d ; npx shadcn@4.24.1 add button card input ... 
npm i -E zod papaparse server-only ; npm i -D -E @types/node@26 vitest tsx @types/papaparse playwright-core
npm run seed ; npm test ; npm run typecheck ; npm run lint ; npm run build ; npm run screenshots -- v1
```

### Results (actual)
- `npm run seed`: 500 customers imported, 0 rejected, 0 flagged. 12 events, 20 campaigns, 150 registrations, 100 feedback, 1000 service records.
- `npm test`: **31/31 passed** (3 files). `tsc`: 0 errors. `eslint`: 0 problems. `next build`: success, 13 routes. Output: [testing/results/2026-12-07_v1_unit_tests.txt](../testing/results/2026-12-07_v1_unit_tests.txt)
- Manual browser check (in-app browser, dev server): imported `customers_edge_cases.csv`. The preview showed 8 rows / 0 valid / 5 flagged / 2 rejected / 1 existing. The commit reported "5 imported (5 with flags), 0 replaced, 1 existing skipped, 2 rejected of 8". C0001 was unchanged. The "only flagged" filter returned exactly T9001, T9002, T9003, T9006, T9007. No server errors, no console errors. The DB was then reseeded to the clean state.
- Language cookie persisted across a dev-server restart.

### Development problems hit (actual)
| Problem | Cause | Fix |
|---|---|---|
| `npm i` ERESOLVE | Scaffold pinned `@types/node@^20`; vitest 5 needs ≥22 | Installed `@types/node@26` |
| `next build` failed: `"dynamic" is not compatible with nextConfig.cacheComponents` | Next 16.5 scaffold enables Cache Components | Disabled `cacheComponents` (per-request SQLite reads) |
| Build warning: whole project traced | `path.join(process.cwd(), …)` in DB path resolution | Added `turbopackIgnore` hint |
| Full-page screenshots: navy sidebar ended at the first viewport height | Sticky `h-screen` on the `<aside>` itself | Outer aside stretches, inner div is sticky |
| Next dev badge covered the sidebar version label | Default bottom-left position | `devIndicators.position = bottom-right` |

These are engineering issues, not product-evaluation failures. They do not count toward the "three meaningful failures" for Slide 10.

### Screenshots
`docs/screenshots/2026-12-07_v1/`: 01 landing EN, 02 overview EN, 03 customers EN, 04 filter XMAX+yes+touring (11 rows), 05 import validation preview, 06 customers EN+TH, 07 landing EN+TH, 08 overview TH, 09 planned page TH, 10–12 mobile (landing, customers, nav open).

### Next step
V2: XMAX Touring Trip campaign workflow. **Blocker:** no LLM API key is configured. Per the brief, the deterministic workflow can be finished first, with AI tests marked blocked until a key is provided.

---

## Stage 2: V2 campaign workflow (2026-12-07)

### Built
- LLM layer (`src/lib/server/llm.ts`): Anthropic Claude via `@anthropic-ai/sdk` 1.17.0, model `claude-opus-5-5` (override with `LLM_MODEL`), structured output validated with zod, one repair retry, server-side refusal fallbacks enabled, and a typed error per failure (`blocked_no_key`, `refusal`, `validation_error`, `api_error`). Only metadata is logged per call (purpose, model, latency, tokens, estimated cost), never prompt or response text. The key is read only from `LLM_API_KEY` on the server, and the base URL is pinned so an inherited `ANTHROPIC_BASE_URL` is never used.
- Campaign workflow (`src/lib/server/campaigns.ts`): create → extract criteria (AI or keyword rules, labelled) → human confirms criteria → match → human review/override → drafts → approval → export.
  - Consent and model are deterministic hard gates. AI is used only to judge interest from notes, and an AI "yes" without a verbatim quote from the note is downgraded to review. Empty notes and instruction-like notes go to review *before* any AI call. Prompts carry per-run aliases (R1..Rn) and truncated note text only, with no IDs, emails or names.
  - Drafts: AI (refused without a key, never silently replaced) or a clearly labelled "fact template (no AI)". Every draft passes the content guard (`src/lib/campaign/content-guard.ts`): invented offers/dates/times/URLs/urgency, brand affiliation, personal data in public posts, EN/TH parity.
  - Approval stores audience and content hashes. Any change invalidates it. Export needs a valid approval and rechecks live consent and model per row.
- UI: campaign list and new-campaign form (with an XMAX example), campaign workspace (setup steps, audience tabs with evidence highlighting and override with a required reason, bilingual side-by-side draft editor, approval, export, AI call log), Content Studio (draft status per campaign, official link settings). Sidebar phase set to V2.

### Results (actual)
- `vitest`: **67/67 passed** (4 files). `tsc`: 0 errors. `eslint`: 0 problems. `next build`: success, 24 routes. Output: [testing/results/2026-12-07_v2_unit_tests.txt](../testing/results/2026-12-07_v2_unit_tests.txt)
- Browser walk-through (in-app browser, dev server, **rules-only mode: no LLM key**), on a freshly reseeded DB:
  1. XMAX example → campaign `CMP-20261207-CDEE` created.
  2. Extract criteria (rules-only): XMAX + touring pre-selected; event date shown as TBD.
  3. Confirm → Match: **11 included, 0 review, 41 excluded among XMAX owners, 448 other models**. The included IDs were exactly C0062, C0090, C0105, C0135, C0239, C0338, C0351, C0357, C0382, C0445, C0454 (same as the unit test). C0441 (consent no) is in Excluded and locked against override.
  4. Fact template drafts: 3 channels, EN+TH, 0 guard findings.
  5. Approve as "Demo Manager" → export: audience CSV 11 rows, 0 dropped; drafts CSV 3 rows.
  6. Negative checks: LINE edit with "50% off today only" → 4 blocking findings, approval invalidated, export 409, re-approval 409. "Invite everyone for something" → clarification with 2 bilingual questions.
  7. Drafts regenerated and re-approved for the screenshots.
- No AI call was made. The AI call log is empty (0).

### Development problems hit (actual)
| Problem | Cause | Fix |
|---|---|---|
| T09 Thai negation misclassified | Fixed-width negation window | Clause-scoped negation. **Product failure, logged as F1 in testing/FAILURE_LOG.md** |
| Lint: `setState` inside `useEffect` (React 19 rule) | Form state re-synced from server props | Remount with a `key` derived from server state instead |
| Runtime error after approval: "Only plain objects can be passed to Client Components" | `node:sqlite` returns rows with a null prototype | Spread rows into plain objects in `approvalState` and `llmCallsFor` |
| Headless EN+TH screenshots missing English sub-labels | Captured before web fonts loaded | Script waits for `document.fonts.ready` |

### Screenshots
`docs/screenshots/2026-12-07_v2/`: 01 campaigns list with rules-only banner, 02 XMAX workspace, 03 full page, 04 Excluded tab with C0441, 05 bilingual drafts (EN+TH), 06 approval and export, 07 workspace in Thai, 08 vague-objective clarification, 09 Content Studio. Script: `scripts/screenshots-v2.ts` (read-only).

### Not done / blocked
- **All AI-path tests are blocked:** no `LLM_API_KEY` is configured. The AI code path is only exercised by a fake LLM in unit tests.
- The `/r/[publicId]` registration page linked from drafts arrives in V3 (the link currently returns 404).

---

## Stage 3: V3 events, registration, analytics, email test mode (2026-12-07)

### Built
- **Events** (`/events`, `/events/[id]`): create/edit (date empty = TBD, capacity 1–5000), draft → open → closed, public link with an opaque ID, staff registration list with masked contacts, attendance (attended / no-show), cancel with automatic waitlist promotion. Editing event facts invalidates approvals of campaigns for that event, and approval now re-runs the content guard against current facts and blocks drafts written before the event changed.
- **Public registration** (`/r/[publicId]`, outside the staff layout, `noindex`): shows only event facts (no counts, names or customer data). Name + email or Thai mobile. Separate event-contact consent, explicitly not marketing consent. Duplicate prevention via a normalised contact key (email case, `+66`/dash phone formats). Full events put new people on a waitlist. Every public submission is stored as `test_submission`. Attribution from `?c=&ch=` only when the campaign promotes that event, otherwise recorded as unknown with a reason. Simple per-IP rate limit.
- **Analytics** (`/analytics`): unique registrations per campaign, by channel incl. unknown, waitlisted/test split, attendance, manual numbers (contacted, responded, cost, contribution per attendee) each with required provenance and name, history table. Rate and contribution profit are shown as "unavailable" with a reason when an input is missing or contacted is 0. Historical seed numbers are labelled synthetic. Unattributed registrations listed separately.
- **Email test mode**: disabled by default. When enabled it needs SMTP, an allowlisted single recipient, a valid campaign approval, an explicit confirmation per send and a requester name. Max 5 sends/hour. Subject is prefixed `[TEST]`. Every attempt, including blocked ones, goes to `email_outbox` with a masked address. Uses nodemailer 10.6.4.
- **Channel previews**: Facebook post, email and LINE bubble mock-ups (EN and TH) next to the editor.
- **Feedback** (`/feedback`): keyword grouping labelled "no AI", counts computed from evidence IDs. AI themes (structured output, quotes must be verbatim from cited comments, IDs restricted to supplied ones) built but blocked without a key.
- **Calendar** (`/calendar`): month grid of dated events and campaign creation dates, TBD list. AI suggestions (event IDs, models, interests limited to supplied values; no dates for TBD events) built but blocked without a key; no non-AI substitute.
- **Integrations** (`/integrations`): real configuration status only (no fake "connected"), masked email attempt log.
- Schema v3: `manual_metrics`, `email_outbox`, `analyses`; columns `registrations.attribution_note/updated_at`, `events.description`.

### Results (actual)
- `vitest`: **88/88 passed** (5 files; 21 new V3 tests). `tsc`: 0 errors. `eslint`: 0 problems. `next build`: success. Output: [testing/results/2026-12-07_v3_unit_tests.txt](../testing/results/2026-12-07_v3_unit_tests.txt)
- Browser walk-through (in-app browser, dev server restarted on a freshly seeded DB, rules-only):
  1. XMAX campaign `CMP-20261207-60FD` created and approved through the same API the UI uses (UI already verified in Stage 2): 11 included.
  2. E01 public link before opening → "Registration is not open". Opened from the event page.
  3. Public form via the LINE campaign link: submit without consent → refused with message. With consent → "You're registered" (REG-4262CBF5DA).
  4. Same email in different case → 409 duplicate. Phone registration via Facebook link → registered. Walk-in with no link → registered, unattributed.
  5. New 1-seat event E13: first person registered, second waitlisted.
  6. Attendance marked for one registration.
  7. Analytics: XMAX campaign 2 unique (Facebook 1, LINE 1), 1 attended, rate unavailable (contacted not entered). Entered contacted = 0 with provenance through the form → "Contacted is 0, so a rate is undefined". Unattributed: E01 1, E13 2.
  8. Email test send to a synthetic customer address → blocked ("sending is disabled") and shown in the Integrations log as `cu***@example.invalid`.
- **No email was sent, no AI call was made.**

### Development problems hit (actual)
| Problem | Cause | Fix |
|---|---|---|
| Historical channels counted as unknown | Mixed `LINE`/`line` vocabularies | Case-insensitive counting + regression test. **Product failure F2** |
| Route file exported a zod schema → Next rejects non-route exports | Shared schema lived in `route.ts` | Moved to `src/lib/server/schemas.ts` |
| Status change returned 200 but did not persist | DB reseeded while dev server was running (stale journal) | Restarted dev server; README + seed script warning (W2) |
| Event page right column cut off | Wide table forced the grid track | `minmax(0,1fr)` + `min-w-0`, table scrolls inside its panel |
| Own test fixture used a 1-character theme name | Test bug | Fixed fixture |

### Screenshots
`docs/screenshots/2026-12-07_v3/`: 01 events list, 02 E01 registrations + attendance, 03 1-seat event with waitlist, 04 public form EN, 05 public page closed, 06 analytics (rate unavailable, synthetic history), 07 channel previews, 08 email test mode disabled, 09 integrations status + blocked attempt, 10 feedback keyword vs AI blocked, 11 calendar, 12 public form TH, 13 analytics EN+TH, 14 mobile public form. Script: `scripts/screenshots-v3.ts` (read-only).

### Not done / blocked
- AI feedback themes and AI calendar suggestions: blocked (no `LLM_API_KEY`).
- Real SMTP send: not executed (no SMTP/allowlist configured). To test safely: run a local catcher such as Mailpit, set `EMAIL_SEND_ENABLED=true`, `SMTP_HOST=localhost`, `SMTP_PORT=1025`, `EMAIL_TEST_ALLOWLIST=<your test address>`.
- Registrations are not linked back to customer records (by design: links are per channel, not per customer).

---

## Stage 3b — fixes after the developer's manual check · 2026-12-07

**Version:** V3.1 (schema v4) · **Built with:** Claude Code (Claude Opus 5.5), directed by the student

### Change (requested by the student after checking the app by hand)
- **Overview channel split (product failure F3, see testing/FAILURE_LOG.md).** `overviewStats` grouped channels case-sensitively, showing `LINE`/`line` and `Facebook`/`facebook` as separate rows, and counted public-form test registrations as "synthetic". The funnel now counts only `source='synthetic'` rows, groups channels case-insensitively into LINE / Facebook / Email / unknown, and shows test submissions as a separate note. The call to action now opens Campaign Builder.
- **"Fill demo values" buttons** (`src/components/demo-fill-button.tsx`). They only fill fields; nothing is saved until the user submits. On: new event form, public registration form (`Demo Tester`, random `@example.invalid` address; the event-consent box is left for the user to tick on purpose), analytics number form (provenance says "DEMO value… not a real record"), approver name, email test sender name. Not added for Facebook/LINE URLs (no invented official links) or override reasons (human judgement).
- **Demo calendar schedule.** New column `events.date_source` (NULL = source file, `staff`, `demo`). Calendar → "Add demo schedule" dates the undated synthetic events E02–E12 on upcoming weekends; E01 stays TBD. "Remove demo dates" clears only demo dates. Demo dates show a DEMO tag on the calendar, events list, event page and public page. A staff edit to the date turns it into `staff`. Adding/removing demo dates invalidates approvals of campaigns on those events, like any event-fact change. API: `POST /api/calendar/demo {action: add|remove}`.

### Tests (actual)
- 93/93 pass, typecheck clean. Run by the student in their own terminal because Claude Code's shell was temporarily unavailable ([results](../testing/results/2026-12-07_v3_fixes_unit_tests.txt)).
- New `tests/v3-fixes.test.ts` (5 tests): unique channel labels summing to the synthetic total; a test registration does not change the synthetic funnel; demo dates on weekends with E01 still TBD; idempotent add, removal keeps staff dates; approval invalidated when a demo date is added.

### Known limitation
- Campaign drafts written for an event with a demo date will state that date like a real one. The event page and public page label it DEMO, but the draft text does not.

### Browser check and screenshots (actual, after restarting the dev server)
- Overview: LINE 55 / Facebook 51 / Email 44, "Registered (synthetic)" 150 (was 155, which included 5 test registrations), note "5 test registration(s)… not here", button opens Campaign Builder. The channel bars were squeezed to dots in the one-third column (an older layout problem the fix made visible); the channel list now spans the full card width.
- Calendar: "Add demo schedule" clicked once on the local DB → toast "11 demo date(s) added", DEMO tags on weekends Dec 12 – Jan 16, E01 and E13 still listed under TBD.
- Demo-fill checked on the new event form, public form (consent left unticked) and metric form. Nothing was submitted.
- Screenshots: `docs/screenshots/2026-12-07_v3_fixes/` (01 overview, 02 calendar, 03 events list + demo fill, 04 event demo-date badge, 05 public form demo fill, 06 metric form demo fill, 07 calendar EN+TH). Script: `scripts/screenshots-v3-fixes.ts`.

---

## Stage 3c — tidy-up and guided full-loop demo · 2026-12-07

**Version:** V3.2 (schema v4 adds `campaigns.archived_at`, `campaigns.demo_run`) · **Built with:** Claude Code (Claude Opus 5.5), directed by the student

### Change (requested by the student: "not look messy" and "make the full loop demo")
- **Readable labels.** Campaign status codes (`criteria_proposed`, `historical_demo`, `needs_clarification`…) now show as bilingual labels everywhere (`src/lib/labels.ts`, `StatusBadge`). The Overview campaign card shows "N in this app · 20 historical (synthetic)". Analytics manual-entry metrics are labelled. Negative profit shows as −฿500 instead of ฿-500.
- **Layout.** Event dates stay on one line; Content Studio shows channel chips (Facebook / Email / LINE), source "AI" + model on a second line, and badges that do not wrap; long registration URLs became Facebook / Email / LINE chips with a copy button; calendar days with several campaigns created show one "N campaigns created" marker.
- **Archive.** App campaigns can be archived from Campaign Builder (hidden from lists, calendar, Content Studio and Analytics) and restored from "Show archived". Nothing is deleted. Historical seed campaigns cannot be archived.
- **Guided demo** (`/demo`, first item in the nav; `src/lib/server/demo.ts`, `POST /api/demo`). Eleven steps on one campaign labelled DEMO RUN: create → extract criteria → confirm → match → drafts → approve (as "Demo Manager") → export → open E01 registration → 3 simulated registrations (one per channel link, through the real `registerPublic`, names "(simulated)", `.invalid` addresses, stored as test submissions) → attendance (2 attended, 1 no-show) → DEMO metrics (contacted = exported audience size as an assumption, cost 1,500 THB, contribution 500 THB). "Next step" or "Run all remaining". Mode: AI (real Claude calls, logged) or rules-only. A new run archives the previous demo campaign. Each step has an "Open" link to the real screen.

### Problem hit
- The new demo test failed 3 of 5 runs: the three simulated registrations have the same timestamp and random IDs, so the "no-show" rider changed between runs. Fixed by ordering by rider name; 6/6 runs then passed.

### Tests and checks (actual)
- 97/97 pass, typecheck and lint clean ([results](../testing/results/2026-12-07_v3_demo_loop_unit_tests.txt)). New `tests/demo.test.ts`: full rules-only loop with labelled data and profit 2×500−1500; step order enforced; AI mode refused without a key; new run archives the old one; archive/restore.
- Browser: guided demo run once in **rules-only** mode on the local DB (CMP-20261207-F0B6): 11/11 steps done; Analytics row shows 3 unique, 27.3% rate, 2 attended, −฿500 with DEMO provenance. The AI mode of the guided demo was **not run** by Claude Code (it spends API credit).
- Screenshots: `docs/screenshots/2026-12-07_v3_demo_loop/` (01 guided demo complete … 10 events list). Script: `scripts/screenshots-demo-loop.ts`.

### Follow-up: example event date and place (2026-12-07)
- Requested by the student: the XMAX example should have a date and a place. E01 has neither in the starter-kit file, so drafts said "to be confirmed".
- `applyExampleEventFacts` (`src/lib/server/events.ts`) gives E01 the third Saturday from today as a date (`date_source='demo'`) and the place "Dealership showroom meeting point, Bangkok (demo location)". It only fills empty fields and never overwrites staff-entered facts. Runs when the "XMAX example" button is clicked, when a guided demo run starts, and before demo drafts are written. It invalidates approvals for E01 campaigns. "Remove demo dates" on the Calendar also clears demo locations.
- The fact template (no AI) now includes the place (it previously printed only the date and capacity) and lists "Location" as a missing fact when there is none.
- E01 no longer demonstrates the TBD path once this runs; E13 and "Remove demo dates" still cover it.
- 99/99 tests pass, typecheck and lint clean ([results](../testing/results/2026-12-07_v3_example_event_unit_tests.txt)). Browser: "XMAX example" clicked once on the local DB → E01 = 2026-12-26 with the demo location; screenshots `docs/screenshots/2026-12-07_v3_demo_loop/11_…` and `12_…`.

### 2026-12-09 — V3.3 minimal-UI pass (no feature removed)

Student request: "make it minimal as it can, but keep all important feature".

- New `Fold` (collapsed section) and `HelpNote` (small "how this works" toggle) in `page-parts.tsx`.
- Collapsed by default, still one click away: historical demo campaigns (Campaign Builder, Analytics), manual metric entries (Analytics), the analytics formula note, the email test-send rules.
- AI-mode banner reduced to one line (same facts: model, pseudonymous notes only, consent/model stay rule-based). Rules-only banner unchanged, because it is a warning.
- Sidebar "Demo mode" box replaced by one small line (header chip still shows Demo mode / Live messaging OFF).
- Feedback: the keyword-rules caveat is shown once per list instead of under every theme.
- Event page: registration actions are icon buttons with tooltips and aria labels; the Source badge moved under the ID. Before, the actions column was clipped.
- Guided demo intro shortened.
- Full-page height at 1440 px: Analytics 2749 → 1060 px, Campaign Builder 1629 → 900 px.
- Evidence: `docs/screenshots/2026-12-09_v3_minimal/`, `testing/results/2026-12-09_v3_minimal_unit_tests.txt` (99/99).

## Stage 4 — V4 structured evaluation set and runner · 2026-12-09

- The assignment brief (Fall 2026 version) requires at least 25 structured evaluation cases for an automated or agentic system. The earlier plan of about 10 held-out cases was below that, so the set was expanded.
- Added `testing/eval/cases.json`: 46 cases (35 matching, 8 objective, 3 drafting), drafted by Claude Code. The student has not yet reviewed the expected answers.
- Added `scripts/eval.ts`, which runs the cases through the real workflow functions and grades them by code. `createAnthropicLlm` gained an optional model override so the models can be compared.
- **Rules-only baseline (actual, run 2026-12-10 02:32 UTC):** matching 25/35 correct (71%), include precision 57%, include recall 53%, 0 consent or model violations, 3 false includes (M09 "sold his touring gear", M17 "travel agent", M35 "outdoor parking"). Objective 8/8 and drafting 3/3 (fact template). Results: `testing/results/eval/20261210_0232/`.
- AI modes were run on 2026-12-11 after the student approved (Opus, Sonnet and Haiku 5.5, 3 runs each, about $2.5 in total).
  - Matching: Opus 35/35 on every run, Haiku 34/35, Sonnet 34/34/29.
  - 0 consent violations in every mode.
  - The evaluation found its own grader bug (F4); it was fixed and drafting was rerun.
  - Summary: `testing/results/2026-12-11_v4_eval_summary.md`.

### 2026-12-11 — Email: one-click "Open in email app"

Student request: one button that opens the email app with the draft filled in.
- The campaign workspace now has an **Open in email app** button. It opens a `mailto:` link with the approved email draft (subject TH / EN, Thai body then English).
- The recipient is left empty, so the person adds it in their own email app and decides whether to send. RideMatch still sends nothing; live messaging stays off.
- The button is enabled only when an email draft exists and the approval is valid.
- The SMTP test-send form is unchanged, folded under "Advanced: SMTP test send".
- Checked in the browser on CMP-20261207-1C80: the button shows and is enabled. The generated link was decoded from the real draft (4,383 characters, correct subject and body). It was not clicked in the pane, to avoid opening Mail. Tests: 99/99.

### 2026-12-11 — Guided demo: "Run this step" on the current step

The student could not see how to reach steps 10–11: the yellow Open button looked like the action, but it only opens the result page, and the run buttons were in the side panel.
- The current step's card now has a yellow **Run this step** button, which calls the same step action as "Next step". Open is now an outline button beside it.
- The side-panel controls are unchanged.
- Checked in the browser: the button appears only on the current step (step 9, `run-register`). It was not clicked, to leave the student's demo run as it was. Typecheck, lint and tests pass.

### 2026-12-11 — Analytics tidy-up

- Archived the empty app campaign CMP-20261210-1F3C ("XMAX Touring Trip": audience matched, no registrations or numbers) at the student's request. It is hidden, not deleted, and can be restored from Campaign Builder → Show archived.
- "Unattributed registrations" (with total count) and "Enter a number (contacted, cost, contribution)" are now collapsed sections. The page opens with the campaign results table first.
- Checked in the browser: the empty row is gone, and the number form opens and shows Save number. Tests 99/99.

### 2026-12-11 — Guided demo: 11 → 10 steps

The student asked whether steps 8–10 were the same. They did different things, but all three Open buttons went to the same E01 staff page.
- **Step 8 (Open registration):** Open now goes to the public sign-up page that a customer sees (`/r/<public id>`).
- **Steps 9 and 10 merged** into "Simulate 3 registrations and record attendance". It is one action: 3 simulated riders sign up via Facebook, LINE and email, then 2 attend and 1 is a no-show. A partly finished older run still completes correctly.
- **Step 11 kept** (now step 10). Without the DEMO cost and contact numbers, Analytics cannot show a rate or a profit.
- Tests: the full-loop test runs the 10 steps; a new test checks the step 8 link and the step count. 100/100 pass. Checked in the browser: the student's run shows 10/10 done, and step 8 links to `/r/…`.

### 2026-12-11 — Content Studio: approval reason and hand-off buttons

The student asked what to add to Content Studio.
- **Approval column:** a cancelled approval now shows "Approval cancelled", the reason in EN/TH (e.g. "event details changed") and a "Review and re-approve" link. Before, it showed a bare "Not approved".
- **New "Use the drafts" column** with three buttons per campaign. They only work while the approval is valid.
  - Copy Facebook post (TH + EN to the clipboard).
  - Open in LINE (LINE's official share link `line.me/R/share`).
  - Open in email app (`mailto:`).

  Each opens the person's own app; they pick the recipient and send. RideMatch still posts and sends nothing.
- The mailto building moved to `src/lib/share.ts`, shared with the campaign page's email button.
- Tests: `tests/share.test.ts` (2 tests) covers the bilingual text, mailto and LINE links and reason labels; 102/102 pass. Checked in the browser on CMP-20261207-1C80: the cancelled reason shows, and the buttons are disabled with "Approve the campaign first". The enabled state was not clicked, so the student's campaign was not re-approved.

### 2026-12-11 — Tab icon and demo-recording tidy-up
- Replaced the default template favicon with `src/app/icon.svg`: the same yellow rounded square and motorbike as the sidebar logo. The old `favicon.ico` was removed so browsers don't prefer it.
- `next.config.ts`: `devIndicators: false`, so the dev-only Next.js "N" menu does not appear in the demo recording. It never appears in production builds.
- Checked in the browser after a dev-server restart: the page links only `/icon.svg` (HTTP 200), and no N button is visible.

### 2026-12-11 — V4.1: privacy masking, Buddhist-year fix, generic-AI baseline, AI-mode evidence
- **Privacy (P1).** Free-text notes and feedback were sent to the AI as written, so a phone number or email typed into a note would reach the API. New `src/lib/privacy.ts` masks emails, links, LINE IDs, Thai ID numbers, phone numbers, @handles and customer IDs before any note leaves the app; evidence quotes are checked against the masked note. Names and street addresses are **not** detected (documented limitation).
- **W3 fixed.** The EN/TH number-parity check no longer warns when the Thai draft writes the Buddhist year (2569) for the English year (2026). It still warns on a real mismatch (2026 vs 2570).
- Tests: `tests/privacy.test.ts` (3), two new tests in `tests/campaign.test.ts` (W3 regression; masked note reaches a fake LLM). **107/107 pass**, tsc and eslint clean. Output: `testing/results/2026-12-11_v4_1_unit_tests.txt`.
- **Generic-AI baseline** (`scripts/eval-generic.ts`): the same 35 cases pasted into a plain chat prompt, 3 models × 3 runs, US$0.38. Results: `testing/results/eval/20261211_1817_generic/`. Strict comparison (`scripts/compare_baselines.py`): `testing/results/eval/20261211_1817_compare/`.
- **AI-mode evidence.** Student-run campaign CMP-20261211-E30E (Opus 5.5, full 500-customer database): 52 XMAX owners → 13 removed by consent rules → 39 masked notes to AI → 11 included with quoted evidence, 28 excluded, 0 review; 4 AI calls, US$0.19. Screenshots: `docs/screenshots/2026-12-11_v4_ai_mode/` (`scripts/screenshots-v4.ts`, read-only). One local test registration (REG-B4B5263703, `.invalid` address, LINE link) was submitted so the campaign's attribution row is not empty.
- Economics reconciled: `docs/ECONOMICS_MODEL_v2.csv` (2 / 6 / 12 campaigns a month instead of 4 / 12 / 20; base case now negative, see deck slide 8).
- **F6 fixed (same day):** the campaign page's "Excluded: consent" card counted AI-excluded owners who had consented (41 instead of 13). Count fixed and tested; 108/108 pass. See FAILURE_LOG F6.

### 2026-12-11 — Final corrections (privacy wording)
- The AI banner (EN/TH) now states the limitation exactly: names, contacts and IDs are not sent; contacts in notes are masked; names or addresses typed in notes may not be detected. Screenshot recaptured. tsc, eslint clean; 108/108 tests pass.
- New review files: `testing/review/EVAL_CASES_STUDENT_REVIEW.csv/.md` (all 46 cases) and `testing/review/HOLDOUT_PROPOSAL.md` with `testing/eval/holdout_v1_PROPOSED.json` (10 AI-assisted cases; not frozen, not run).
