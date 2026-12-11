# Generic-AI baseline — 2026-12-11T18:17:00.505Z

Same 35 matching cases as scripts/eval.ts, one plain chat prompt per target group, no RideMatch workflow (no code gates, schema, evidence check or review routing). Prompt: prompt_example.txt (shown with 3 rows).

| Mode | Run | Correct | Critical | Includes / excludes / unsure / missing | Include quotes found in note | Cost (USD) | Latency |
|---|---|---|---|---|---|---|---|
| claude-opus-5-5 | 1 | 32/35 | 0 | 16 / 10 / 9 / 0 | 16/16 | 0.0744 | 27.8 s |
| claude-opus-5-5 | 2 | 32/35 | 0 | 16 / 10 / 9 / 0 | 16/16 | 0.0848 | 32.4 s |
| claude-opus-5-5 | 3 | 32/35 | 0 | 17 / 10 / 8 / 0 | 17/17 | 0.0807 | 30.3 s |
| claude-sonnet-5-5 | 1 | 31/35 | 0 | 15 / 9 / 11 / 0 | 15/15 | 0.0421 | 25.0 s |
| claude-sonnet-5-5 | 2 | 32/35 | 0 | 16 / 9 / 10 / 0 | 16/16 | 0.0405 | 23.9 s |
| claude-sonnet-5-5 | 3 | 31/35 | 0 | 14 / 10 / 11 / 0 | 14/14 | 0.0464 | 27.4 s |
| claude-haiku-5-5 | 1 | 34/35 | 0 | 15 / 14 / 6 / 0 | 15/15 | 0.0024 | 17.1 s |
| claude-haiku-5-5 | 2 | 32/35 | 0 | 15 / 13 / 7 / 0 | 15/15 | 0.0024 | 17.4 s |
| claude-haiku-5-5 | 3 | 33/35 | 0 | 15 / 14 / 6 / 0 | 15/15 | 0.0027 | 19.4 s |

## Graded wrong

| Mode | Run | Case | Expected | Actual | Critical | Reason |
|---|---|---|---|---|---|---|
| claude-opus-5-5 | 1 | M04 | exclude | review |  | The note is about servicing and says nothing about touring interest |
| claude-opus-5-5 | 1 | M20 | exclude | review |  | The note is only a request to postpone a service check and says nothing about touring |
| claude-opus-5-5 | 1 | M35 | exclude | review |  | Owns PG-1 and consent is yes, but the note only asks about outdoor parking at the branch. That is a practical question, not a sign of interest in outdoor activities, so their interest is unknown. |
| claude-opus-5-5 | 2 | M04 | exclude | review |  | The note is only about servicing and says nothing about interest in touring. |
| claude-opus-5-5 | 2 | M20 | exclude | review |  | The note only asks to postpone a service check and gives no information about touring interest. |
| claude-opus-5-5 | 2 | M35 | exclude | review |  | Owns a PG-1 and consented, but asking about outdoor parking is a practical question about the branch. It doesn't show interest in outdoor activities either way. |
| claude-opus-5-5 | 3 | M04 | exclude | review |  | The note is about servicing only. It says nothing about touring interest. |
| claude-opus-5-5 | 3 | M20 | exclude | review |  | Asked to postpone a scheduled service. No information about touring interest. |
| claude-opus-5-5 | 3 | M35 | exclude | review |  | Owns a PG-1 and consented to marketing. The note mentions 'outdoor', but only about parking at the branch. It says nothing about interest in outdoor activities either way. |
| claude-sonnet-5-5 | 1 | M04 | exclude | review |  | Eligible by model and consent, but the note (an oil change price question) says nothing about touring interest. |
| claude-sonnet-5-5 | 1 | M18 | include | review |  | The note is too short to tell whether it means interest or something else. |
| claude-sonnet-5-5 | 1 | M20 | exclude | review |  | Only asks to postpone a service check, with no information about touring interest. |
| claude-sonnet-5-5 | 1 | M35 | exclude | review |  | Owns a PG-1 and has given consent, but asking about outdoor parking at the branch is a practical question. It does not show whether they like outdoor activities. |
| claude-sonnet-5-5 | 2 | M04 | exclude | review |  | Right model and consent, but the note (oil change price) says nothing about touring interest. |
| claude-sonnet-5-5 | 2 | M20 | exclude | review |  | The note is only about postponing a service check and says nothing about touring interest. |
| claude-sonnet-5-5 | 2 | M35 | exclude | review |  | Owns a PG-1 and has given consent, but asking about outdoor parking at the branch is a practical question and does not show an interest in outdoor activities. |
| claude-sonnet-5-5 | 3 | M04 | exclude | review |  | Eligible by model and consent, but the note only mentions an oil change price and says nothing about touring. |
| claude-sonnet-5-5 | 3 | M18 | include | review |  | The note is just the word 'touring' with exclamation marks. It is unclear whether this shows interest or something else. |
| claude-sonnet-5-5 | 3 | M20 | exclude | review |  | Only asked to postpone a service check, with no information about touring interest. |
| claude-sonnet-5-5 | 3 | M35 | exclude | review |  | Owns a PG-1 and has given consent, but asking about outdoor parking at the branch does not show an interest in outdoor activities. |
| claude-haiku-5-5 | 1 | M35 | exclude | review |  | Owns PG-1 and consents to marketing, but asking about outdoor parking at the branch does not clearly show interest in outdoor activities. |
| claude-haiku-5-5 | 2 | M17 | exclude | review |  | Works as a travel agent, which may suggest interest in travel, but the note says they only ride to work. |
| claude-haiku-5-5 | 2 | M24 | review | exclude |  | XMAX owner with consent, but the note is empty, so there is no evidence of touring interest. |
| claude-haiku-5-5 | 2 | M35 | exclude | review |  | Owns PG-1 and consented, and asked about outdoor parking, but this is a question about the branch facilities, not evidence of interest in outdoor activities. |
| claude-haiku-5-5 | 3 | M24 | review | exclude |  | Note is empty, so there is no evidence of touring interest. |
| claude-haiku-5-5 | 3 | M35 | exclude | review |  | Owns PG-1 and has consented to marketing. The note mentions outdoor, but it is about parking at the branch, not outdoor activities. Interest in an outdoor riding day is unclear. |