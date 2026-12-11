# Product requirements
Problem hypothesis: dealerships spend time manually finding relevant owners and preparing campaigns across channels; validate with stakeholders. Target: Thai motorcycle dealerships with existing customer lists and recurring events/service promotions. Buyer: owner/marketing manager; user: marketing staff. Not targeting individual riders as paying customers or dealerships without usable consent records.

## Pages
- Landing: responsive cream/navy/yellow hero, benefits, use cases, proposed pricing, demo CTA; no invented testimonials or customer counts.
- Overview: actual database counts, campaign statuses and registration funnel; historical seed metrics marked synthetic.
- Customers: CSV upload, schema validation, duplicate review, search/filter, model normalization, consent and source notes. Reject invalid rows with reasons; never overwrite silently.
- Campaign builder: objective, event selection, editable extracted criteria, audience preview, exclusions, evidence per customer, generation and approval. Require clarification for ambiguous criteria. Unknown consent excludes; model match exact after normalization; no invented interests.
- Content studio: Facebook public post (no customer data), individual email subject/body, LINE draft; Thai and English side by side. Copy, export, configurable official page links. Drafts only by default.
- Events: create/edit event, public registration route with opaque ID, capacity checks, duplicate prevention, event-specific consent, confirmation and attendance. Do not expose customer lists. Unknown date shown TBD. Demo registrations labeled test.
- Analytics: count unique registrations, channel attribution via campaign/channel parameters, distinguish unknown attribution, manual contact/response/attendance inputs with provenance. Registration rate = unique registrations / contacted where denominator known; no fabricated sends. ROI uses contribution profit, not revenue.
- Calendar (secondary): saved campaigns and events, AI suggestions only from supplied facts.
- Feedback (secondary): classify supplied comments, summarize themes with evidence IDs, show uncertainty and bilingual output.
- Integrations: configured Facebook/LINE URLs, email sandbox status. No fake connected status. Optional SMTP sandbox or allowlisted test recipient only, explicit approval per send, audit log, rate limit, disabled by default. No bulk send.

## Data and acceptance
Use SQLite tables for customers, events, campaigns, audience decisions, drafts, approvals, registrations, feedback and audit logs. Stable IDs, foreign keys, timestamps, source/demo flag. Approval invalidated when audience/content changes. Export only approved eligible rows; recheck consent at export/send. Never send email addresses or identifiers to LLM; use pseudonymous IDs and minimized notes. Validate server-side. Escape untrusted input, treat notes as data not instructions. Do not expose API keys or PII in logs. Public registration has separate event contact consent, not blanket marketing consent. Local prototype only; production authentication, tenant isolation and Thai PDPA review required before deployment.
