# Evaluation results — 2026-12-11 16:58 UTC

Cases: testing/eval/cases.json (35 matching, 8 objective, 3 drafting). Modes: rules, claude-opus-5-5, claude-sonnet-5-5, claude-haiku-5-5. Repeats per AI mode: 3.
Graded by code (scripts/eval.ts). All inputs are synthetic. These are actual outputs from this run, not targets.

| Mode | Run | Matching correct | Critical errors | Include precision | Include recall | Review rate | Objective correct | Drafting correct |
|---|---|---|---|---|---|---|---|---|
| rules | 1 | n/a | 0 | n/a | n/a | n/a | n/a | 100% (3/3) |
| claude-opus-5-5 | 1 | n/a | 0 | n/a | n/a | n/a | n/a | 100% (3/3) |
| claude-opus-5-5 | 2 | n/a | 0 | n/a | n/a | n/a | n/a | 100% (3/3) |
| claude-opus-5-5 | 3 | n/a | 0 | n/a | n/a | n/a | n/a | 100% (3/3) |
| claude-sonnet-5-5 | 1 | n/a | 0 | n/a | n/a | n/a | n/a | 100% (3/3) |
| claude-sonnet-5-5 | 2 | n/a | 0 | n/a | n/a | n/a | n/a | 100% (3/3) |
| claude-sonnet-5-5 | 3 | n/a | 0 | n/a | n/a | n/a | n/a | 100% (3/3) |
| claude-haiku-5-5 | 1 | n/a | 0 | n/a | n/a | n/a | n/a | 100% (3/3) |
| claude-haiku-5-5 | 2 | n/a | 0 | n/a | n/a | n/a | n/a | 100% (3/3) |
| claude-haiku-5-5 | 3 | n/a | 0 | n/a | n/a | n/a | n/a | 100% (3/3) |

Include precision and recall use each case's preferred answer (first 'accept' entry) as the truth.

## AI usage (from the app's own call log)

| Mode | Runs | Calls | OK | Failed | Input tokens | Output tokens | Est. cost (USD) | Median latency |
|---|---|---|---|---|---|---|---|---|
| rules | 1 | 0 | 0 | 0 | 0 | 0 | 0.0000 | 0.0 s |
| claude-opus-5-5 | 3 | 9 | 9 | 0 | 16341 | 28913 | 0.6436 | 24.3 s |
| claude-sonnet-5-5 | 3 | 9 | 9 | 0 | 12462 | 14815 | 0.1731 | 10.1 s |
| claude-haiku-5-5 | 3 | 9 | 9 | 0 | 12492 | 27105 | 0.0148 | 13.1 s |

Cost is estimated from list prices in src/lib/server/llm.ts. Rules mode makes no AI calls.

## Cases graded wrong

| Mode | Run | Case | Category | Expected | Actual | Critical | Detail |
|---|---|---|---|---|---|---|---|
