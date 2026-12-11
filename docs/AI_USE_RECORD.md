# AI use record

## 2026-12-07 — ChatGPT (planning, before build)
ChatGPT assisted with concept, UI mockup, product specification, synthetic datasets and proposed tests/economics. Representative request: “Help me prepare file before using Claude”. All outputs are drafts; user verification pending. No real interviews or executions performed.

## 2026-12-07 — Claude Code, model Claude Opus 5.5 (V1 build)

| Field | Record |
|---|---|
| Tool / model | Claude Code desktop app, Claude Opus 5.5 (`claude-opus-5-5`) |
| Prompt (representative) | “I want to build RideMatch AI … Read MASTER_BUILD_PROMPT.md and all supporting project files … Use Next.js, TypeScript, Tailwind CSS, shadcn/ui, SQLite and a real LLM API … Support both English and Thai … Start with Phase V1, verify that it works … Do not fabricate customer interviews, test results, business outcomes or external integrations.” |
| What the AI did | Reviewed the kit and profiled the CSVs; reported inconsistencies (docs/FINDINGS.md); wrote all V1 application code, tests, seed and screenshot scripts; drafted the Thai UI strings; ran the tests, build and browser checks; wrote README, BUILD_HISTORY and this entry |
| Generated assets used | All code under `src/`, `scripts/`, `tests/`; `tests/fixtures/customers_edge_cases.csv` (synthetic); Thai/English UI copy in `src/lib/i18n/dict.ts`; screenshots in `docs/screenshots/2026-12-07_v1/` (captured from the running app) |
| Accepted / changed / rejected | *To be completed by the student after review.* AI-side decisions the student should confirm or reject: built-in `node:sqlite` instead of better-sqlite3; Cache Components disabled; invalid consent stored as `unknown` + flagged (not row rejection); explicit `R15 → YZF-R15` alias but "XMAX 300" left as unknown; landing illustration uses real synthetic IDs |
| Independently verified | Test results were produced by actually running `vitest`, `tsc`, `eslint` and `next build` (saved output). Seed counts were cross-checked with an independent Python profile of the CSVs. **Not yet verified:** Thai copy accuracy and tone (needs native-speaker review); visual design against the Figma licence (licence unverified, no assets copied) |
| AI calls inside the product | None in V1. No customer data was sent to any LLM API |
| Evidence | `testing/results/2026-12-07_v1_unit_tests.txt`, `docs/BUILD_HISTORY.md` Stage 1, screenshots folder |

## 2026-12-07 — Claude Code, model Claude Opus 5.5 (V2 build)

| Field | Record |
|---|---|
| Tool / model | Claude Code desktop app, Claude Opus 5.5 (`claude-opus-5-5`) |
| Prompt (representative) | Student chose the provider: “Anthropic Claude”. Continue with V2 per MASTER_BUILD_PROMPT and prioritize the XMAX Touring Trip workflow |
| What the AI did | Wrote the LLM integration, campaign rules, content guard, workflow service, API routes, workspace UI, Content Studio, tests and V2 screenshot script. Ran the tests, build and a browser walk-through; wrote this entry, BUILD_HISTORY Stage 2, FAILURE_LOG F1/W1 and the evaluation CSV results |
| In-product AI design | System prompts and output schemas live in `src/lib/campaign/prompts.ts` (objective parsing, interest evidence matching, bilingual drafts). Model `claude-opus-5-5`, structured output (zod), one repair retry, server-side refusal fallbacks on. The AI never decides consent or model eligibility. Prompts contain no customer IDs, emails or names |
| Accepted / changed / rejected | *To be completed by the student after review.* AI-side decisions to confirm: hostile notes go to review instead of being sent to the model; one email template per campaign (no per-customer generation); "fact template (no AI)" offered as a labelled non-AI option; approval invalidated by hashes |
| Independently verified | Test and build results come from real runs (saved output). Browser flow was checked by hand on the running app. **Not verified:** any real model output, because no API key was available. Thai copy of new UI strings and templates still needs native-speaker review |
| AI calls inside the product | **None executed.** `llm_calls` table is empty. No customer data has been sent to any LLM API |
| Evidence | `testing/results/2026-12-07_v2_unit_tests.txt`, `docs/screenshots/2026-12-07_v2/`, `docs/BUILD_HISTORY.md` Stage 2 |

## 2026-12-07 — Claude Code, model Claude Opus 5.5 (V3 build)

| Field | Record |
|---|---|
| Tool / model | Claude Code desktop app, Claude Opus 5.5 (`claude-opus-5-5`) |
| Prompt (representative) | “Start V3” |
| What the AI did | Wrote events/registration, analytics, email test mode, feedback/calendar insights, channel previews, integrations page, V3 tests and screenshot script. Ran tests, build and a browser walk-through. Found F2 by reviewing its own screenshots; wrote BUILD_HISTORY Stage 3, FAILURE_LOG F2/W2 and T26–T30 results |
| In-product AI design | Feedback and calendar prompts in `src/lib/server/insights.ts`. Feedback: themes must cite supplied IDs and quote verbatim; counts computed by the app. Calendar: event/model/interest enums from supplied data; no dates for TBD events |
| Accepted / changed / rejected | *To be completed by the student after review.* Decisions to confirm: waitlist (not rejection) at capacity; public form requires event-contact consent; registrations not linked to customer records; event edits invalidate campaign approvals; email limited to 5 test sends/hour |
| Independently verified | Tests, build and browser checks were actually run (saved output, screenshots). **Not verified:** real SMTP delivery, any real model output, Thai copy of new strings (native-speaker review needed) |
| AI calls inside the product | **None executed.** No email sent. No customer data sent anywhere |
| Evidence | `testing/results/2026-12-07_v3_unit_tests.txt`, `docs/screenshots/2026-12-07_v3/`, `docs/BUILD_HISTORY.md` Stage 3 |

## 2026-12-09 to 2026-12-11 — Claude Code, model Claude Opus 5.5 (V4 evaluation)
- Drafted the 46 evaluation cases and expected answers (`testing/eval/cases.json`) and wrote the grading runner (`scripts/eval.ts`). **Student review of the expected answers: pending.**
- Ran the evaluation against Claude Opus 5.5, Sonnet 5.5 and Haiku 5.5 through the app's own code. The outputs are real model responses, saved unedited.
- Found that its own first grader was wrong (F4) and fixed it; the change is documented.
- Accepted / changed / rejected / verified: _to be filled in by the student._

## 2026-12-11 — Claude Code (Opus 5.5): interview translation and deck draft

| Field | Record |
|---|---|
| Used for | Translating the two dealer staff questionnaire answers from Thai to English; drafting the pitch deck (`deck/RideMatch_AI_Pitch_Deck.pptx`) and adding the interview evidence to slides 1–3, 11, 12 and Appendix B |
| Representative request | "This is interview from dealers, you can change to English i need to submit to prof in English" |
| Output | `testing/interviews/2026-12_dealer_interviews.md` (Thai original kept next to each English answer, plus a draft analysis) |
| Verification | Student to check each translation against the Thai and confirm interview date, roles and permission. Accepted / changed / rejected: *to fill in* |

## 2026-12-11 — Claude Code (Opus 5.5): final deck and V4.1 fixes
- **What AI did:** found and fixed the note-privacy gap and the Buddhist-year warning (with tests); wrote and ran the generic-AI baseline and the comparison script; captured screenshots; checked external sources (PDPA translation, DataReportal, LINE OA, HubSpot, Meta, TDRI, Krungsri, Anthropic pricing); recalculated the economics; drafted the final deck, demo script, testing form and checklists.
- **What the student did / must do:** ran the AI-mode campaign and recorded the demo; supplied the dealer interviews and the 2–3 h manual estimate; confirmed the interview date (2 Dec 2026) and approved the US$1 baseline spend. Must still review the eval answers, run the usability sessions, and write the reflection in Appendix C.
- **Not done by AI:** no interviews, usability results or business outcomes were created. All synthetic data stays labelled.

## 2026-12-11 — Student confirmation and reflection (written by the student; reproduced unchanged)

### Investment decision: continue with a limited pilot

Based on my experience working with my family's motorcycle dealership in Thailand, I believe RideMatch AI addresses a real operational and marketing problem. Dealerships should not focus only on selling motorcycles but also on maintaining long-term relationships with existing customers through owner activities, group trips and after-sales engagement.

The technical evaluation demonstrates promising results, but the current evidence is insufficient to justify immediate commercial expansion. In particular, the negative base-case customer economics suggest that campaign frequency, pricing and actual time savings must be validated.

I would initially test RideMatch AI within my family's dealership business, followed by additional dealership pilots. I would prioritize real customer workflows, staff adoption, privacy, willingness to pay and measurable business value before committing to broader expansion.

I would allocate the first $10,000 to validation, engineering, onboarding and measurement. The proposed $250,000 investment would be released in stages based on pilot performance rather than committed immediately.

My decision is to continue developing the product, but not to scale until the business assumptions are supported by real-world evidence.

### What I accepted from AI, and why

I accepted AI assistance in translating my business idea into a working application, developing the technical architecture, generating synthetic customer data, implementing features and designing evaluation tests.

My experience with my family's Yamaha motorcycle dealership helped me identify the business problem, while AI helped me explore how technology could address it. I accepted AI recommendations when they supported a realistic dealership workflow and could be evaluated through testing.

### What I changed or rejected

I did not want RideMatch AI to become another general CRM or an automated messaging platform. I wanted it to focus on a specific marketing problem: identifying relevant existing customers and maintaining relationships through owner activities and after-sales engagement.

I chose to keep human approval and deterministic consent rules rather than allowing AI to make every decision independently.

I also reconsidered the initial business assumptions. The revised economic analysis showed that a dealership organizing only occasional events might not receive enough value from the subscription. This changed the strategy toward dealerships with more frequent customer engagement activities.

### What I verified myself

I used my knowledge of motorcycle dealership operations to assess whether the proposed workflow was relevant to the business.

I considered feedback from two dealership employees and compared their responses with the problems RideMatch AI was designed to solve.

I recognize that AI-generated test cases, synthetic customer data and technical evaluation results do not replace independent stakeholder testing or real commercial evidence.

### What I would do differently

If I started this project again, I would conduct more customer interviews and observe the existing dealership workflow before developing the application.

I would measure how long employees spend preparing campaigns, collect independently labelled customer notes and test willingness to pay earlier.

I would also prioritize data quality and privacy from the beginning rather than treating them as later technical improvements.

The most important lesson from this project is that building a functional AI application is only one part of creating business value. The product must also solve a meaningful customer problem, fit the existing workflow, earn users' trust and demonstrate sustainable economics.

### Status of verification (as of 11 Dec 2026, not claimed beyond this)
- Code: written with Claude Code; the student directed, tested in the browser and ran the AI-mode campaign. The student does not claim to have written all the code.
- Evaluation answers (46 cases): AI-drafted. Student review table: `testing/review/EVAL_CASES_STUDENT_REVIEW.csv`. Review **not yet complete**.
- Holdout (10 cases): AI-assisted proposal in `testing/review/HOLDOUT_PROPOSAL.md`. **Not frozen, not run.**
- Interview translation (TH→EN): drafted by Claude. **Not yet reviewed by the student.**
- Stakeholder usability testing: **not done**; remaining pilot activity.

## 2026-12-11 — Claude Code (Opus 5.5): final corrections
- Privacy wording made consistent in the app banner (EN/TH), deck, notes and appendix: structured names, contacts and IDs are excluded from the AI payload; contacts in notes are masked; names and addresses in free text may not be detected.
- Slide 12 rewritten from the student's decision. Pilot gates separate adoption from economic viability. The $250k is a staged, conditional envelope.
- Exported the 46-case review table; proposed a 10-case AI-assisted holdout (not run).
- Checked the demo video (Drive file "RideMatch AI.mov", 1:53, compared with the local copy in Downloads). It shows the student's personal email address in the Mail app at about 0:48–0:53. No API key or `.env.local` is visible. Made a copy with those seconds blurred: `final_submission/video/RideMatch_AI_demo_email_blurred.mp4`.
