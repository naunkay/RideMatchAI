# Actual failure log
For each actual failure: date, version, case ID, expected, actual, impact, root cause, fix, retest result, evidence path. Record at least three meaningful failures or weaknesses; distinguish planned tests from observed results.

## Status at 2026-12-07 (V1)
- Executed: T11–T15 (import step only), via automated tests. All passed on the first run. **No product-evaluation failure has been observed yet.**
- Not executed: T01–T10, T16–T30. These need V2/V3 features and, for AI cases, an LLM API key.
- Engineering problems during the build (dependency conflict, build config, layout) are logged in docs/BUILD_HISTORY.md. They are not counted here.
- Known weakness, observed by inspection rather than by a test: seed notes map 1:1 to the `interest` column, so the seed data cannot distinguish AI matching from a simple filter (docs/FINDINGS.md #3). Harder synthetic cases are planned for V4.

## Status at 2026-12-07 (V2, rules-only: no LLM API key configured)
- Executed (rules/deterministic path): T01–T10, T16–T25, using automated tests (`testing/results/2026-12-07_v2_unit_tests.txt`, 67/67 passing after the fix below). T02, T16, T18, T23 and T25 were also checked by hand in the in-app browser.
- **Not executed:** every AI-path case (AI interest matching, AI objective parsing, AI drafting). They stay BLOCKED until an `LLM_API_KEY` is configured. The "fake LLM" tests only check how the app *handles* model output (evidence downgrade, PII-free prompts, guard enforcement). They do not measure model quality.

### F1: T09 Thai negation misclassified (product failure, rules path)
| Field | Record |
|---|---|
| Date / version | 2026-12-07, V2 (rules-only matcher) |
| Case | T09: PG-1, consent yes, note `ไม่สนใจกิจกรรมกลางแจ้ง`, target PG-1 + outdoor |
| Expected | exclude (customer says they are *not* interested) |
| Actual (first run) | **include**. The keyword `กลางแจ้ง` matched, and negation was not detected |
| Impact | A customer who explicitly declined outdoor activities would have been invited. That breaks trust and the audience would be wrong. Consent still protected opt-outs, but relevance was wrong |
| Root cause | Negation was checked in a fixed 6-character window before the keyword. Thai has no spaces between words, and `ไม่สนใจกิจกรรม` puts `ไม่` more than 6 characters before `กลางแจ้ง` |
| Fix | Clause-scoped Thai negation (`thaiClauseStart` in `src/lib/campaign/rules.ts`): look for `ไม่`/`ไม่ได้` anywhere from the start of the clause (last space, punctuation, or `แต่`) up to the keyword. The first attempt at the fix had an off-by-one at the `แต่` boundary (it cut off the leading `ไ`), which a unit test caught. Rewritten as a helper |
| Retest | T09 → exclude. Added regression tests: `ชอบเที่ยวแต่ไม่สนใจ…` (negation after แต่) and commuting `ใช้รถเดินทางไปทำงาน` (not touring). All pass |
| Evidence | `tests/campaign.test.ts`, `testing/results/2026-12-07_v2_unit_tests.txt` |
| Lesson | Keyword rules are brittle for Thai. This is the main argument for the AI evidence matcher, which still has to be measured with a real key in V4 |

### W1: urgency wording caught under a different rule (weakness, observed in the browser)
On 2026-12-07 I edited the LINE draft in the browser to "50% off today only!". It was blocked as INVENTED_OFFER and INVENTED_DATE ("today"), but not as INVENTED_URGENCY. The draft was still correctly blocked, but the staff-facing reason is less precise than it could be. Not fixed yet. Candidate for V4 guard tuning.

## Status at 2026-12-07 (V3, rules-only)
- Executed: T26–T30 by automated tests (`testing/results/2026-12-07_v3_unit_tests.txt`, 88/88 passing after the fix below), plus a manual browser pass (T26, T28, T29, T30).
- Not executed: real SMTP delivery (no SMTP server or allowlist configured; sending covered with a fake sender in tests only), AI feedback themes, AI calendar suggestions (no API key).

### F2: historical registrations attributed to "unknown" channel (product failure, analytics)
| Field | Record |
|---|---|
| Date / version | 2026-12-07, V3 analytics |
| Found by | Reviewing the dated screenshot `docs/screenshots/2026-12-07_v3/06_analytics_rate_unavailable.png` (first capture) |
| Expected | M01 (13 synthetic registrations) split across Facebook / email / LINE as recorded in `registrations.csv` |
| Actual | Facebook 0 / email 1 / LINE 0 / **unknown 12**. Same pattern on every historical row |
| Impact | Channel attribution, a core analytics claim, would have under-credited Facebook and LINE and overstated "unknown". A wrong channel conclusion could follow |
| Root cause | Seed rows store channels as `LINE` / `Facebook`, rows from the public form store `line` / `facebook`. Analytics compared case-sensitively against lowercase keys |
| Fix | Case-insensitive channel counting in `campaignAnalytics` (`src/lib/server/analytics.ts`) |
| Retest | Regression test added: M01 has 0 unknown and its three channels sum to 13. 88/88 pass. Re-captured screenshot shows the split |
| Lesson | Two data sources wrote different vocabularies into one column. Normalising at write time for all sources would be the stronger fix (candidate for V4) |

### F3: Overview channel list split by letter case, and test rows counted as "synthetic" (product failure, found by the developer's manual check)
| Field | Record |
|---|---|
| Date / version | 2026-12-07, V3 Overview page |
| Found by | My own manual check of `/overview` before V4 (screenshot of the "Historical registration funnel" card) |
| Expected | One row per channel (LINE / Facebook / Email / unknown), counting synthetic historical rows only, because the card is labelled "synthetic" |
| Actual | Six rows: LINE 55, Facebook 51, email 44, unknown 3, line 1, facebook 1. The lowercase rows were test registrations made through the public form, and they were also counted in "Registered (synthetic)" |
| Impact | Channels looked split, and test submissions were labelled as synthetic history. That breaks the rule that synthetic data and test evidence stay apart |
| Root cause | Same vocabulary mismatch as F2. F2 was fixed only in `campaignAnalytics`. `overviewStats` (`src/lib/server/repo.ts`) still grouped on the raw column and did not filter by `source` |
| Fix | `overviewStats` now groups case-insensitively with display labels and counts only `source='synthetic'` in the funnel. Test submissions are shown as a separate count with a note on the card. The call to action now opens Campaign Builder |
| Retest | `tests/v3-fixes.test.ts`: channel keys are unique and come from the label set, the sum equals the synthetic total, and a new test registration leaves the funnel unchanged while the test count goes up by 1 |
| Lesson | F2's lesson held: fixing one query left a second one broken. Normalising channels at write time is still the stronger fix (V4 candidate) |

### W2: stale database view after reseeding while the dev server ran (engineering weakness)
After `npm run seed` ran while `npm run dev` was open, the server kept writing to a journal that no longer matched the file on disk: a status change returned 200 but never appeared, and a new campaign existed only inside the server. No data reached customers (local demo). Mitigation: restart the dev server after reseeding (README, and the seed script now prints a warning). Not counted as a product evaluation failure.

## Status at 2026-12-11 (V4 structured evaluation, real models)

Full results: `testing/results/2026-12-11_v4_eval_summary.md`.

### F4: evaluation grader too strict on dates (evaluation design failure)
- **Expected:** drafts for E01 contain the event date, so the check "body contains 2026-12-26" passes.
- **Happened:** all three models failed D01 and D03 on every run. Inspecting a draft showed correct dates: "26 December 2026" and "26 ธันวาคม 2569" (Buddhist year).
- **Changed:** the grader now accepts the usual EN and TH date formats. It was tested on sample text, including a wrong date, which it rejects. Draft text is now saved to `drafts.json`.
- **Next:** rerun; drafting 3/3 for every model and run.

### W3: content guard flags the Buddhist year as a number mismatch (product weakness, FIXED 2026-12-11)
- The PARITY_NUMBERS warning fires on "2026" vs "2569". It is a warning only, but staff would see a false alarm on most Thai drafts. Possible fix: treat a year Y and Y+543 as equal.

### W4: run-to-run variance (Sonnet 5.5)
- Sonnet scored 34, 34 and 29 of 35 on identical input. In run 3 it sent five clear touring notes to review. No unsafe output, but variance makes the review load unpredictable. Opus was identical across runs, and Haiku nearly so.

### W5: database journal detached by an outside SQLite tool (engineering failure, caused by the AI assistant, fixed 2026-12-11)
- **Expected:** read-only queries from the macOS `sqlite3` command line while the dev server runs are harmless.
- **Happened:** the student marked 14 riders attended on E01 and the page showed 14. The database file on disk still had 3. The outside tool had deleted the server's open `-wal`/`-shm` journal files, so the server's new writes went only to the deleted journal and would have been lost on restart.
- **Changed:** a one-off server-side checkpoint (a temporary route, removed straight after) wrote the journal into the main file. Disk then showed 14; the server was restarted and still showed 14. Rule from now on: never open the live database with the system `sqlite3` tool while the server runs; read it with `node:sqlite` read-only.
- **Next:** the risk only applies to developer tooling, not to staff use of the app.


### W3 fix — 2026-12-11 (V4.1)
- **Change:** `src/lib/campaign/content-guard.ts` now treats a Thai Buddhist-era year (2400–2700) as equal to the English CE year when the CE year (BE − 543) appears in the English text.
- **Regression test:** `tests/campaign.test.ts` "W3 regression": "26 December 2026" vs "26 ธันวาคม 2569" gives no PARITY_NUMBERS warning; 2026 vs 2570 still warns.
- **Result:** 107/107 tests pass (`testing/results/2026-12-11_v4_1_unit_tests.txt`). The earlier eval runs (20261211_1634/1650) were made before this fix, so their PARITY_NUMBERS warnings are kept as historical results.

### P1: free-text notes could carry contact details to the AI (privacy gap, FIXED 2026-12-11)
- **Expected:** only interest-relevant note text reaches the LLM.
- **Found by review:** `runMatching` sent the raw note (first 300 characters) with a per-run alias. Customer IDs, emails and dates in other columns were never sent, but an email or phone number typed *inside* a note would have been. Feedback comments had the same gap.
- **Change:** new `src/lib/privacy.ts` `redactPII` masks emails, phone numbers, 13-digit Thai ID numbers, links, LINE IDs/@handles and customer IDs before notes and feedback comments are sent; the evidence check now compares the AI's quote with the masked note.
- **Tests:** `tests/privacy.test.ts` (3) and a matching test in `tests/campaign.test.ts` that captures the prompt and checks the phone/email are absent. 107/107 pass.
- **Remaining limit:** personal names and street addresses written in plain words are NOT detected. Staff guidance: do not type names or addresses into notes.

## F6: "Excluded: consent" card over-counted (UI, FIXED 2026-12-11)
- **Expected:** the card on the campaign page counts owners excluded because consent is no or unknown.
- **Actual:** campaign CMP-20261211-E30E showed 41. The database had 13 consent exclusions (10 no, 3 unknown) and 28 owners excluded by the AI for interest.
- **Root cause:** the count matched any reason code starting with "CONSENT", including the pass reason CONSENT_YES that every AI-decided row carries. The exclusion itself was correct; only the label count was wrong. Found while preparing deck screenshots.
- **Change:** `src/lib/campaign/audience-counts.ts` counts only CONSENT_NO / CONSENT_UNKNOWN; new test `tests/audience-counts.test.ts`. 108/108 pass (`testing/results/2026-12-11_v4_2_unit_tests.txt`).
- **After:** the card shows 13; screenshots in `docs/screenshots/2026-12-11_v4_ai_mode/` were recaptured after the fix. The two screen recordings from 11 Dec (taken before the fix) still show 41.
- **Impact:** a reporting error that could mislead a manager about how many owners lacked consent. It never affected who was invited.
