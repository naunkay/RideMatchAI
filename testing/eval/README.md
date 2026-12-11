# Structured evaluation (V4)

- `cases.json`: 46 cases. 35 audience-matching (normal, difficult, edge, gate, adversarial; English, Thai and mixed notes), 8 objective-parsing and 3 drafting. Each case lists every accepted answer and why.
- Cases were drafted by Claude Code (Opus 5.5) on 2026-12-09 at the student's request. **The student still has to review the expected answers** before the results are cited. Held-out cases written by the student can go in a second file, run with `--cases <file>`.
- `scripts/eval.ts` runs every case through the app's real workflow functions (the same code as the UI) on a fresh in-memory database, grades it by code, and writes `testing/results/eval/<UTC timestamp>/summary.md` and `cases.csv`.
- Scoring rules are in `cases.json` → `scoring`. A **critical error** is an include that breaks consent or model rules, an include where include is not accepted, or a blocking content-guard finding in a draft.

```bash
npx tsx scripts/eval.ts                       # rules-only, free
npx tsx scripts/eval.ts --modes claude-opus-5-5,claude-sonnet-5-5,claude-haiku-5-5 --repeat 3
```

AI runs use LLM_API_KEY from `.env.local` and cost real money. Each run logs model, tokens, latency and estimated cost. Only synthetic case notes and objectives are sent.
