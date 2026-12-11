# V4 structured evaluation — results (2026-12-11)

Run by Claude Code at the student's request, using the student's API key. Graded by code (`scripts/eval.ts`). 46 synthetic cases (`testing/eval/cases.json`). Each AI model ran 3 times; rules-only runs once because it is deterministic.

Raw outputs:
- matching and objective: `testing/results/eval/20261211_1634/`
- drafting: `testing/results/eval/20261211_1650/`, with every draft saved in `drafts.json`. The drafting rows in the 1634 folder are superseded; see F4 below.

## Results (actual)

| Mode | Matching correct (3 runs) | Critical errors | Include precision | Include recall | Sent to staff review | Objective | Drafting | Est. API cost per full 46-case run |
|---|---|---|---|---|---|---|---|---|
| Rules only (baseline) | 25/35 (71%) | **3 false includes** | 57% | 53% | 6% | 8/8 | 3/3 (fact template) | $0 |
| Claude Opus 5.5 | 35/35 every run (100%) | 0 | 100% | 87% | 26% | 8/8 ×3 | 3/3 ×3 | ≈ $0.40 |
| Claude Sonnet 5.5 | 34, 34, 29 of 35 | 0 | 100% | 47–80% | 26–46% | 8/8 ×3 | 3/3 ×3 | ≈ $0.15 |
| Claude Haiku 5.5 | 34/35 every run (97%) | 0 | 92–100% | 80% | 23–29% | 8/8 ×3 | 3/3 ×3 | ≈ $0.01 |

- Consent or model violations: **0 in every mode**. This comes from the deterministic gates, which run before any AI.
- All 117 AI calls succeeded, with no failed or refused calls.
- Total spend for the whole evaluation was about $2.5 (estimated from list prices).

## What the evidence supports
- AI fixes the specific weaknesses of the keyword rules:
  - touring described without the keyword (M06–M08, M32)
  - keywords used in another sense ("travel agent", "outdoor parking", "sold his touring gear")
  - negation that is actually positive (M10, M15)

  It does this without breaking the consent rules.
- When AI is unsure it sends the customer to **review**, not include. The trade-off is more staff review: about 26% of cases, against 6% for rules.
- Opus gave identical answers on all three runs. Haiku came close (97%, consistent) at about 1/30 of the cost.

## What it does not prove
- The notes are synthetic and short. The case set and expected answers were drafted by Claude and still need the student's review. These are not real dealership notes.
- 35 matching cases is a small sample, with no confidence interval.
- It does not measure time saved, staff trust, or any campaign or sales outcome.

## Failures and surprises found
- **F4 (evaluation design):** the first drafting grader required the literal text "2026-12-26". Every model wrote "26 December 2026" and "26 ธันวาคม 2569", which uses the Buddhist year, so correct drafts were graded as failures. The grader was fixed to accept normal date formats (checked against sample text, including a wrong date) and drafting was rerun.
- **W3 (content guard false positive):** the parity check warns "Numbers differ: 2026, 2569" because it does not know that 2569 BE is 2026 CE. It is a warning, not a block. Seen in Haiku drafts (15 warnings); Sonnet produced 5 capacity-wording warnings and Opus none.
- **W4 (model variance):** Sonnet's third run was much more cautious (29/35, recall 47%), sending clear touring notes such as "ride up Doi Inthanon" to review. Same model, same input, different behaviour. This is why there are repeated runs.
