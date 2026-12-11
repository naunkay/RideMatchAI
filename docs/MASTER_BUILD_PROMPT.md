# RideMatch AI — Claude Code build brief
Build a working local web app for an independent B2B venture (Path A, MKTG 6258). Famai Motor Group is a potential pilot, not a confirmed client. Read all files before coding. Use the supplied synthetic data and visual references. Do not fabricate research or test results.

## Execution
Use Next.js App Router, TypeScript, Tailwind, shadcn/ui, Lucide, Recharts, SQLite (local Node runtime), server-side LLM API. Prefer a simple single repository and minimal dependencies. Provide npm install, seed, dev, test and build commands; pin compatible versions. Keep secrets server-side; never commit .env. No live customer data or external account connections without authorization.
1. V1: landing, navigation, import/validation, customer table, seed database. Run tests and save dated screenshots.
2. V2: campaign workflow, real LLM structured output, deterministic eligibility, evidence-based explanations, bilingual drafts, approval and export. Prioritize this over cosmetic extras.
3. V3: channel previews, event registration, persisted analytics, optional calendar/feedback and safe email test mode.
4. V4: run evaluation cases, compare baselines, log actual failures, fix and retest. Record real outputs, latency, model and token costs. Do not claim tests passed unless executed.
At each stage update BUILD_HISTORY and AI_USE_RECORD with actual dates, commands and evidence. Stop and report blockers. Never silently substitute canned responses for AI; clearly label offline/rules-only mode. If API key unavailable, finish deterministic workflow and mark AI tests blocked.

## Definition of done
A user imports CSV, creates an XMAX trip campaign from natural language, reviews matching and excluded customers, generates Thai/English channel drafts, approves, exports, opens a working event link, submits a test registration and sees persisted results. Demonstrate missing consent and ambiguous objectives. No automatic real customer contact. Provide README, automated tests, screenshots and actual evaluation report. Core flow must work before optional features. Read original professor assignment in references; checklist is a guide, not a replacement.
