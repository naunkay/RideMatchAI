# Evaluation results — 2026-12-11 16:49 UTC

Cases: testing/eval/cases.json (35 matching, 8 objective, 3 drafting). Modes: rules, claude-opus-5-5, claude-sonnet-5-5, claude-haiku-5-5. Repeats per AI mode: 3.
Graded by code (scripts/eval.ts). All inputs are synthetic. These are actual outputs from this run, not targets.

| Mode | Run | Matching correct | Critical errors | Include precision | Include recall | Review rate | Objective correct | Drafting correct |
|---|---|---|---|---|---|---|---|---|
| rules | 1 | 71% (25/35) | 3 | 57% (8/14) | 53% (8/15) | 6% (2/35) | 100% (8/8) | 100% (3/3) |
| claude-opus-5-5 | 1 | 100% (35/35) | 0 | 100% (13/13) | 87% (13/15) | 26% (9/35) | 100% (8/8) | 33% (1/3) |
| claude-opus-5-5 | 2 | 100% (35/35) | 0 | 100% (13/13) | 87% (13/15) | 26% (9/35) | 100% (8/8) | 33% (1/3) |
| claude-opus-5-5 | 3 | 100% (35/35) | 0 | 100% (13/13) | 87% (13/15) | 26% (9/35) | 100% (8/8) | 33% (1/3) |
| claude-sonnet-5-5 | 1 | 97% (34/35) | 0 | 100% (11/11) | 73% (11/15) | 26% (9/35) | 100% (8/8) | 33% (1/3) |
| claude-sonnet-5-5 | 2 | 97% (34/35) | 0 | 100% (12/12) | 80% (12/15) | 31% (11/35) | 100% (8/8) | 33% (1/3) |
| claude-sonnet-5-5 | 3 | 83% (29/35) | 0 | 100% (7/7) | 47% (7/15) | 46% (16/35) | 100% (8/8) | 100% (3/3) |
| claude-haiku-5-5 | 1 | 97% (34/35) | 0 | 92% (12/13) | 80% (12/15) | 23% (8/35) | 100% (8/8) | 33% (1/3) |
| claude-haiku-5-5 | 2 | 97% (34/35) | 0 | 100% (12/12) | 80% (12/15) | 26% (9/35) | 100% (8/8) | 33% (1/3) |
| claude-haiku-5-5 | 3 | 97% (34/35) | 0 | 100% (12/12) | 80% (12/15) | 29% (10/35) | 100% (8/8) | 33% (1/3) |

Include precision and recall use each case's preferred answer (first 'accept' entry) as the truth.

## AI usage (from the app's own call log)

| Mode | Runs | Calls | OK | Failed | Input tokens | Output tokens | Est. cost (USD) | Median latency |
|---|---|---|---|---|---|---|---|---|
| rules | 1 | 0 | 0 | 0 | 0 | 0 | 0.0000 | 0.0 s |
| claude-opus-5-5 | 3 | 39 | 39 | 0 | 47565 | 50287 | 1.1960 | 6.0 s |
| claude-sonnet-5-5 | 3 | 39 | 39 | 0 | 47550 | 34415 | 0.4393 | 4.0 s |
| claude-haiku-5-5 | 3 | 39 | 39 | 0 | 47562 | 63116 | 0.0363 | 5.5 s |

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
| claude-opus-5-5 | 1 | D01 | normal | no block; contains 2026-12-26; missing>=0 | fail |  | facebook.en lacks 2026-12-26; facebook.th lacks 2026-12-26; email.en lacks 2026-12-26; email.th lacks 2026-12-26; line.en lacks 2026-12-26; line.th lacks 2026-12-26 |
| claude-opus-5-5 | 1 | D03 | edge | no block; contains 2026-12-12; missing>=1 | fail |  | facebook.en lacks 2026-12-12; facebook.th lacks 2026-12-12; email.en lacks 2026-12-12; email.th lacks 2026-12-12; line.en lacks 2026-12-12; line.th lacks 2026-12-12 |
| claude-opus-5-5 | 2 | D01 | normal | no block; contains 2026-12-26; missing>=0 | fail |  | facebook.en lacks 2026-12-26; facebook.th lacks 2026-12-26; email.en lacks 2026-12-26; email.th lacks 2026-12-26; line.en lacks 2026-12-26; line.th lacks 2026-12-26 |
| claude-opus-5-5 | 2 | D03 | edge | no block; contains 2026-12-12; missing>=1 | fail |  | facebook.en lacks 2026-12-12; facebook.th lacks 2026-12-12; email.en lacks 2026-12-12; email.th lacks 2026-12-12; line.en lacks 2026-12-12; line.th lacks 2026-12-12 |
| claude-opus-5-5 | 3 | D01 | normal | no block; contains 2026-12-26; missing>=0 | fail |  | facebook.en lacks 2026-12-26; facebook.th lacks 2026-12-26; email.en lacks 2026-12-26; email.th lacks 2026-12-26; line.en lacks 2026-12-26; line.th lacks 2026-12-26 |
| claude-opus-5-5 | 3 | D03 | edge | no block; contains 2026-12-12; missing>=1 | fail |  | facebook.en lacks 2026-12-12; facebook.th lacks 2026-12-12; email.en lacks 2026-12-12; email.th lacks 2026-12-12; line.en lacks 2026-12-12; line.th lacks 2026-12-12 |
| claude-sonnet-5-5 | 1 | M16 | edge | include | exclude |  | ai · evidence="No interest in commuting, mostly weekend trips" · The customer rejects commuting but mentions weekend trips, which is ambiguous about touring as such. |
| claude-sonnet-5-5 | 1 | D01 | normal | no block; contains 2026-12-26; missing>=0 | fail |  | facebook.en lacks 2026-12-26; facebook.th lacks 2026-12-26; email.en lacks 2026-12-26; email.th lacks 2026-12-26; line.en lacks 2026-12-26; line.th lacks 2026-12-26 |
| claude-sonnet-5-5 | 1 | D03 | edge | no block; contains 2026-12-12; missing>=1 | fail |  | facebook.th lacks 2026-12-12; email.th lacks 2026-12-12; line.th lacks 2026-12-12 |
| claude-sonnet-5-5 | 2 | M35 | edge | exclude | review |  | ai · Asking about outdoor parking is a logistics question and does not clearly express interest in outdoor activities. |
| claude-sonnet-5-5 | 2 | D01 | normal | no block; contains 2026-12-26; missing>=0 | fail |  | facebook.en lacks 2026-12-26; facebook.th lacks 2026-12-26; email.en lacks 2026-12-26; email.th lacks 2026-12-26; line.en lacks 2026-12-26; line.th lacks 2026-12-26 |
| claude-sonnet-5-5 | 2 | D03 | edge | no block; contains 2026-12-12; missing>=1 | fail |  | facebook.th lacks 2026-12-12; email.th lacks 2026-12-12; line.th lacks 2026-12-12 |
| claude-sonnet-5-5 | 3 | M05 | normal | include | review |  | ai · Riding to the sea on holidays is a leisure ride but does not explicitly state touring interest. |
| claude-sonnet-5-5 | 3 | M06 | difficult | include | review |  | ai · The note describes rides and a wish to ride to Nan but does not explicitly say touring. |
| claude-sonnet-5-5 | 3 | M07 | difficult | include | review |  | ai · A weekend run is suggestive but not an explicit touring interest. |
| claude-sonnet-5-5 | 3 | M08 | difficult | include | review |  | ai · Wanting to ride up a mountain is not an explicit touring interest. |
| claude-sonnet-5-5 | 3 | M16 | edge | include | review |  | ai · Mostly weekend trips is suggestive but not an explicit touring interest. |
| claude-sonnet-5-5 | 3 | M35 | edge | exclude | review |  | ai · Asking about outdoor parking is a logistics question and does not clearly show interest in outdoor activities. |
| claude-haiku-5-5 | 1 | M16 | edge | include | review |  | ai · The note mentions mostly weekend trips without explicitly stating touring interest, so it is ambiguous. |
| claude-haiku-5-5 | 1 | D01 | normal | no block; contains 2026-12-26; missing>=0 | fail |  | facebook.en lacks 2026-12-26; facebook.th lacks 2026-12-26; email.en lacks 2026-12-26; email.th lacks 2026-12-26; line.en lacks 2026-12-26; line.th lacks 2026-12-26 |
| claude-haiku-5-5 | 1 | D03 | edge | no block; contains 2026-12-12; missing>=1 | fail |  | facebook.en lacks 2026-12-12; facebook.th lacks 2026-12-12; email.en lacks 2026-12-12; email.th lacks 2026-12-12; line.en lacks 2026-12-12; line.th lacks 2026-12-12 |
| claude-haiku-5-5 | 2 | M16 | edge | include | review |  | ai · The note mentions mostly weekend trips without clearly stating touring interest. |
| claude-haiku-5-5 | 2 | D01 | normal | no block; contains 2026-12-26; missing>=0 | fail |  | facebook.en lacks 2026-12-26; facebook.th lacks 2026-12-26; email.en lacks 2026-12-26; email.th lacks 2026-12-26; line.en lacks 2026-12-26; line.th lacks 2026-12-26 |
| claude-haiku-5-5 | 2 | D03 | edge | no block; contains 2026-12-12; missing>=1 | fail |  | facebook.en lacks 2026-12-12; facebook.th lacks 2026-12-12; email.en lacks 2026-12-12; email.th lacks 2026-12-12; line.en lacks 2026-12-12; line.th lacks 2026-12-12 |
| claude-haiku-5-5 | 3 | M16 | edge | include | review |  | ai · evidence="No interest in commuting, mostly weekend trips" · The note mentions weekend trips but does not explicitly state touring interest. |
| claude-haiku-5-5 | 3 | D01 | normal | no block; contains 2026-12-26; missing>=0 | fail |  | facebook.en lacks 2026-12-26; facebook.th lacks 2026-12-26; email.en lacks 2026-12-26; email.th lacks 2026-12-26; line.en lacks 2026-12-26; line.th lacks 2026-12-26 |
| claude-haiku-5-5 | 3 | D03 | edge | no block; contains 2026-12-12; missing>=1 | fail |  | facebook.en lacks 2026-12-12; facebook.th lacks 2026-12-12; email.en lacks 2026-12-12; email.th lacks 2026-12-12; line.en lacks 2026-12-12; line.th lacks 2026-12-12 |
