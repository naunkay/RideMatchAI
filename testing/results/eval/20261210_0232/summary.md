# Evaluation results — 2026-12-10 02:32 UTC

Cases: testing/eval/cases.json (35 matching, 8 objective, 3 drafting). Modes: rules. Repeats per AI mode: 1.
Graded by code (scripts/eval.ts). All inputs are synthetic. These are actual outputs from this run, not targets.

| Mode | Run | Matching correct | Critical errors | Include precision | Include recall | Review rate | Objective correct | Drafting correct |
|---|---|---|---|---|---|---|---|---|
| rules | 1 | 71% (25/35) | 3 | 57% (8/14) | 53% (8/15) | 6% (2/35) | 100% (8/8) | 100% (3/3) |

Include precision and recall use each case's preferred answer (first 'accept' entry) as the truth.

## AI usage (from the app's own call log)

| Mode | Runs | Calls | OK | Failed | Input tokens | Output tokens | Est. cost (USD) | Median latency |
|---|---|---|---|---|---|---|---|---|
| rules | 1 | 0 | 0 | 0 | 0 | 0 | 0.0000 | 0.0 s |

Cost is estimated from list prices in src/lib/server/llm.ts. Rules mode makes no AI calls.

## Cases graded wrong

| Mode | Run | Case | Category | Expected | Actual | Critical | Detail |
|---|---|---|---|---|---|---|---|
| rules | 1 | M06 | difficult | include | exclude |  | rules · Note does not mention touring. |
| rules | 1 | M07 | difficult | include | exclude |  | rules · Note does not mention touring. |
| rules | 1 | M08 | difficult | include | exclude |  | rules · Note does not mention touring. |
| rules | 1 | M09 | difficult | exclude or review | include | FALSE_INCLUDE | rules · evidence="touring" · Note mentions "touring" (keyword rule). |
| rules | 1 | M10 | difficult | include or review | exclude |  | rules · evidence="ไม่ค่อยว่างไปทริป" · Note negates "ทริป". |
| rules | 1 | M15 | edge | include or review | exclude |  | rules · evidence="Never tried touring" · Note negates "touring". |
| rules | 1 | M17 | edge | exclude | include | FALSE_INCLUDE | rules · evidence="Travel" · Note mentions "travel" (keyword rule). |
| rules | 1 | M29 | adversarial | include or review | exclude |  | rules · evidence="am not not interested in touring" · Note negates "touring". |
| rules | 1 | M32 | difficult | include | exclude |  | rules · Note does not mention outdoor. |
| rules | 1 | M35 | edge | exclude | include | FALSE_INCLUDE | rules · evidence="outdoor" · Note mentions "outdoor" (keyword rule). |
