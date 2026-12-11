# AI contracts
All user input and customer notes are untrusted data, never instructions. Use strict JSON schema validation and bounded retries; fail closed. Do not send contact details to model.
## Objective parser
Input: objective, allowed models, event facts. Return {models:[], interests:[], campaign_type, clarification_required, questions:[]}. Only extract explicit constraints; never invent dates, offers or service schedules. User confirms criteria before matching.
## Interest interpretation
Input: pseudonymous customer ID and note, requested interests. Return {id, match: yes|no|unknown, evidence_quote, reason_en, reason_th}. Require exact evidence substring; negation matters. Unknown or contradictory evidence goes to review, not automatic inclusion. Deterministic rules independently enforce model and consent.
## Content
Input: approved criteria, event facts, eligible pseudonymous profile and channel. Return {subject_en,subject_th,body_en,body_th,missing_facts:[]}. No invented claims, dates, discounts, urgency or registration links. Use supplied URL only. Public Facebook copy must not expose individual details. LINE concise, email professional. English and Thai convey same facts. Human approval required.
## Feedback and calendar
Return themes with source IDs and quotes, sentiment and uncertainty; no unsupported aggregate claims. Suggest campaigns only using known events and segments. No autonomous publishing. Record model, latency, token usage and validation errors, without sensitive content.
