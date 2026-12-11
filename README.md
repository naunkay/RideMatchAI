# RideMatch AI

AI-assisted, consent-aware campaign and event-registration tool for Thai motorcycle dealerships.
Graduate individual project, MKTG 6258 (Path A), George Washington University. **Prototype. All customer data is synthetic.**

## Links

- **Live demo:** https://ridematch-ai.onrender.com (Render free tier: the first visit after idle can take about a minute to wake; data resets to the synthetic seed on each restart)
- **Recorded demo and defense (6:55, narrated, with captions):** https://drive.google.com/file/d/1_WGvHv7TFZraqfXvx5BoqkTLuBeu3Yrj/view?usp=sharing
- **Source code:** this repository

> Famai Motor Group is a *potential* pilot, not a confirmed client. No affiliation with any motorcycle manufacturer.

## Status

| Phase | Scope | State |
|---|---|---|
| V1 | Landing, navigation, CSV import + validation, duplicate review, customer table, seed DB, EN/TH UI | **Done 2026-12-07**: 31 automated tests pass ([results](testing/results/2026-12-07_v1_unit_tests.txt)) |
| V2 | XMAX campaign workflow, real LLM structured output, deterministic eligibility, bilingual drafts, approval, export | **Done 2026-12-07** (rules-only); AI path run end to end with Claude Opus 5.5 on 2026-12-11 |
| V3 | Channel previews, events + public registration (capacity/waitlist, duplicates, event consent), attribution, analytics with provenance, email test mode (off by default), feedback, calendar, integrations | **Done 2026-12-07** (rules-only): 88 automated tests pass ([results](testing/results/2026-12-07_v3_unit_tests.txt)). AI feedback themes and calendar suggestions are built but blocked without `LLM_API_KEY` |
| V3.1 | Fixes after manual check: Overview channel split (F3), demo-fill buttons, labelled demo calendar schedule | **Done 2026-12-07**: 93 automated tests pass ([results](testing/results/2026-12-07_v3_fixes_unit_tests.txt)) |
| V3.2 | Tidy-up (labels, layout, archive) and guided full-loop demo at `/demo` | **Done 2026-12-07**: 97 automated tests pass ([results](testing/results/2026-12-07_v3_demo_loop_unit_tests.txt)); guided demo checked in rules-only mode |
| V3.3 | Minimal-UI pass: long tables and help text folded away, no feature removed | **Done 2026-12-09**: 99 automated tests pass ([results](testing/results/2026-12-09_v3_minimal_unit_tests.txt)); checked in the browser |
| V4 | Structured evaluation: 46 code-graded cases, rules vs generic chat vs RideMatch with Claude Opus / Sonnet / Haiku 5.5, 3 runs each | **Run 2026-12-11** ([summary](testing/results/2026-12-11_v4_eval_summary.md)). Expected answers were drafted with AI; independent label review and a holdout set are future work |
| V4.1–4.2 | Note masking before AI, Buddhist-year check, consent-count fix | **Done 2026-12-11**: 108 automated tests pass ([results](testing/results/2026-12-11_v4_2_unit_tests.txt)) |

## Requirements

- Node.js **≥ 22.13** (developed on Node 26.10). The app uses the built-in `node:sqlite` module, so no native SQLite build is needed.
- Google Chrome (only for `npm run screenshots`)

## Commands

```bash
npm install
cp .env.example .env.local      # add LLM_API_KEY to enable the AI path (V2)
npm run seed                    # reset + load synthetic starter-kit data (stop `npm run dev` first, restart it after)
npm run dev                     # http://localhost:3000
npm test                        # vitest unit/integration tests
npm run typecheck && npm run lint
npm run build && npm start      # production build
npm run screenshots -- v1       # dated screenshots into docs/screenshots/ (dev server must be running)
```

## Deploy (Render)

`render.yaml` is a Render Blueprint. Build: `npm ci && npm run seed && npm run build`; start: `npm start`.
Set `LLM_API_KEY` as a secret in the Render dashboard (never in the repo) and set a monthly spend limit in the Anthropic Console.
Without the key the app runs in rules-only mode. Registration links use `APP_BASE_URL`, or Render's `RENDER_EXTERNAL_URL` when that is unset.

## Structure

```
src/app/page.tsx                 landing page
src/app/(app)/overview           live DB counts; synthetic history labelled
src/app/(app)/customers          import panel, duplicate review, filterable table
src/app/(app)/{campaigns,...}    disabled "planned" pages for V3
src/app/api/customers/import/*   validate (dry run) and commit (server re-validates)
src/lib/normalize.ts             deterministic model/consent/date/channel/email rules
src/lib/import/customers.ts      CSV validation (pure function)
src/lib/server/db-core.ts        SQLite schema (all tables for V1–V4)
src/lib/server/repo.ts           queries, import commit, overview stats
src/lib/server/seed.ts           seed loader (customers go through the same validator)
src/lib/i18n/                    EN / TH / EN+TH dictionary; every Thai string has English
data/seed/                       starter-kit CSVs (synthetic)
tests/                           vitest suites + edge-case fixture
docs/                            starter-kit specs, BUILD_HISTORY, AI_USE_RECORD, FINDINGS, screenshots
testing/                         evaluation cases, failure log, results
```

## Safety defaults

- Consent: only an explicit `yes` is eligible. Blank or invalid values are stored as `unknown` and flagged.
- Imports never overwrite silently. Existing IDs are skipped unless the user ticks **Replace**.
- Emails are masked in the UI. Audit log entries hold counts only, never PII.
- Live messaging is off (`EMAIL_SEND_ENABLED=false`). The app never contacts customers; staff copy drafts into their own apps.
- Customer notes are rendered as text and treated as data, never as instructions.
- Structured customer names, contact details and identifiers are excluded from the AI payload; common contact details in free-text notes are masked. Names and addresses typed in notes may not be detected.
- Not production-ready: no authentication, no tenant isolation, and no Thai PDPA review. The public demo holds synthetic data only.
