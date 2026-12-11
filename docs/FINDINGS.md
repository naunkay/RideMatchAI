# Starter-kit review findings — 2026-12-07

These come from reading every kit file and profiling the CSVs with a script during the V1 session. They are observations about the **synthetic** data and the specification, not evidence about real dealerships.

## Data facts (measured)

| Item | Value |
|---|---|
| Customers | 500. No duplicate IDs, no blank IDs, no duplicate emails, all dates valid |
| Consent | yes 396 · no 70 · unknown 34 |
| XMAX owners | 52. XMAX + consent yes + touring: **11** (C0062, C0090, C0105, C0135, C0239, C0338, C0351, C0357, C0382, C0445, C0454). C0441 is XMAX touring with consent **no** |
| Notes | 10 fixed phrases (5 EN, 5 TH). Each maps 1:1 to the `interest` column |
| Events | 12, all `draft`, **no dates**, capacity 50 |
| Campaigns | 20 `historical_demo`, each `contacted=100`, `cost_thb=500` (illustrative) |
| Registrations | 150. Only M01–M12 have registrations; M13–M20 have none |
| Service records | 1000. `next_due_date` blank in all rows (intentional) |

## Inconsistencies and risks

1. **Mockup vs data.** `dashboard_mockup.png` shows 200 records, 42 eligible, "XMAX 300" and a "Yamaha community" message. The real data has 500 records and 11 strictly eligible XMAX touring owners. The model label is `XMAX`. The UI guide forbids implying Yamaha affiliation. The mockup also uses blue, while the guide specifies navy/yellow. *Action: the guide and data win. The mockup is treated as inspiration only.*
2. **Seed data contains none of the import edge cases** (T11–T15: duplicate, missing ID, " Xmax ", unknown model, invalid consent). *Action: added a synthetic fixture `tests/fixtures/customers_edge_cases.csv` (also downloadable in the UI).*
3. **Notes are too clean for a meaningful AI test.** Each note restates the `interest` column, so a rules-only filter on `interest` gets 100% on the seed data. That weakens the "why AI" argument. *Action for V2/V4: evaluate matching on notes (not the interest column), and add harder synthetic notes (negation, mixed language, indirect phrasing, injection) in clearly labelled test fixtures. This should be raised in the defense.*
4. **Historical registrations include customers without marketing consent** (21 with `no`, 11 with `unknown`), and 13 E01 (XMAX trip) registrants are not XMAX owners. This can be legitimate (public sign-ups use separate event consent), but analytics must not count these as campaign-attributed conversions. Event-specific consent was not recorded in the source, so it is stored as 0.
5. **`contacted=100` on every historical campaign** is synthetic. Rates computed from it must be labelled synthetic.
6. **No event dates.** Every draft must show "TBD"/omit dates (T17, T19).
7. **`.env.example` had a generic `LLM_API_KEY` with no provider.** V1 adds `LLM_PROVIDER`. **No API key is configured on this machine.**
8. **`DATABASE_URL=file:./ridematch.db`** (Prisma-style). Changed the default to `file:./data/ridematch.db`. No ORM is used.
9. **Node 26** is newer than better-sqlite3's prebuilt binaries. Used built-in `node:sqlite` instead (no native compile).
10. **Next.js 16.5 scaffold enables Cache Components**, which conflicts with per-request SQLite reads (build error). It is disabled and documented in `next.config.ts`.
11. **Assignment timing.** Due Fri 11 Dec 2026, 11:59 pm ET. Real stakeholder interviews (≥2), baseline timing, and the deck/recording are still outstanding and cannot be produced by the app.
12. **Testing threshold.** The professor's minimum is ≥25 structured cases for an agentic system *or* 2 stakeholders + 20 executions for a professional tool. The kit proposes 30 cases. Both kinds of evidence are needed for the graduate standard.
