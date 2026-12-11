// Campaign workflow: objective -> criteria (confirmed by a human) -> deterministic gates + interest matching
// -> human review -> bilingual drafts -> approval (hash-bound) -> export (consent rechecked).
import crypto from "node:crypto";
import Papa from "papaparse";
import { audit, transaction, type Db } from "./db-core";
import type { StructuredLlm } from "./llm";
import { modelCatalog } from "./repo";
import {
  R, combineVerdicts, evidenceInNote, gateParsed, hardGates, looksLikeInstruction, matchToDecision, rulesInterestMatch, rulesParseObjective,
  INTEREST_KEYWORDS, type Criteria, type Decision, type ParsedObjective, type RuleReason,
} from "../campaign/rules";
import { guardDraft, hasBlocking, type Channel, type DraftContent, type GuardFinding } from "../campaign/content-guard";
import {
  CONTENT_SYSTEM, INTEREST_SYSTEM, OBJECTIVE_SYSTEM, contentSchema, contentUserPrompt, interestSchema, interestUserPrompt, objectiveSchema, objectiveUserPrompt,
  type ContentResult,
} from "../campaign/prompts";
import type { Bilingual } from "../i18n/dict";
import { redact } from "@/lib/privacy";

export class WorkflowError extends Error {
  constructor(message: string, public status = 409, public details?: unknown) { super(message); }
}

export const CHANNELS: Channel[] = ["facebook", "email", "line"];
const sha = (v: unknown) => crypto.createHash("sha256").update(JSON.stringify(v)).digest("hex");
const now = () => new Date().toISOString();

// ---------------- Reads ----------------
export type CampaignRow = {
  campaign_id: string; event_id: string | null; title: string; objective: string | null; criteria_json: string | null; parse_json: string | null;
  status: string; mode: string | null; source: string; criteria_confirmed_at: string | null; matched_at: string | null; exported_at: string | null;
  contacted: number | null; cost_thb: number | null; created_at: string; updated_at: string;
};
export type EventRow = { event_id: string; public_id: string; title: string; title_th: string | null; model: string | null; interest: string | null; event_date: string | null; location: string | null; capacity: number; status: string; source: string };

/** Archived campaigns are left out unless asked for. */
export function listCampaigns(db: Db, opts: { archived?: boolean } = {}) {
  return db.prepare(`SELECT c.*, e.title AS event_title,
      (SELECT COUNT(*) FROM audience_decisions d WHERE d.campaign_id=c.campaign_id AND d.decision='include') AS included
    FROM campaigns c LEFT JOIN events e ON e.event_id=c.event_id WHERE (c.archived_at IS NOT NULL) = ?
    ORDER BY (c.source='app') DESC, c.created_at DESC, c.campaign_id`).all(opts.archived ? 1 : 0) as (CampaignRow & { event_title: string | null; included: number; archived_at: string | null; demo_run: number })[];
}

/** Hides or restores an app campaign. Reversible; no rows are deleted. */
export function setArchived(db: Db, id: string, archived: boolean, actor = "local-user") {
  const c = getRow(db, id);
  if (c.source !== "app") throw new WorkflowError("Only campaigns created in the app can be archived.", 400);
  db.prepare("UPDATE campaigns SET archived_at=?, updated_at=datetime('now') WHERE campaign_id=?").run(archived ? now() : null, id);
  audit(db, actor, archived ? "campaign.archive" : "campaign.restore", "campaign", id);
}
export function listEvents(db: Db) {
  return db.prepare("SELECT * FROM events ORDER BY event_id").all() as EventRow[];
}
export function interestVocabulary(db: Db) {
  const fromData = (db.prepare("SELECT DISTINCT interest v FROM customers WHERE interest IS NOT NULL").all() as { v: string }[]).map((r) => r.v);
  return [...new Set([...Object.keys(INTEREST_KEYWORDS), ...fromData])].sort();
}

function getRow(db: Db, id: string) {
  const c = db.prepare("SELECT * FROM campaigns WHERE campaign_id=?").get(id) as CampaignRow | undefined;
  if (!c) throw new WorkflowError("Campaign not found.", 404);
  if (c.source !== "app") throw new WorkflowError("Historical demo campaigns are read-only.", 403);
  return c;
}
function getEvent(db: Db, eventId: string | null) {
  return eventId ? ((db.prepare("SELECT * FROM events WHERE event_id=?").get(eventId) as EventRow | undefined) ?? null) : null;
}
export const parseCriteria = (c: CampaignRow): Criteria | null => (c.criteria_json ? JSON.parse(c.criteria_json) : null);

export type DecisionRow = {
  customer_id: string; decision: Decision; rule_reasons_json: string; evidence_quote: string | null; reason_en: string | null; reason_th: string | null;
  decided_by: string; match_source: string | null; human_note: string | null; model: string | null; marketing_consent: string; notes: string | null;
  interest: string | null; preferred_channel: string; branch_id: string | null;
};
export function getDecisions(db: Db, id: string) {
  return db.prepare(`SELECT d.customer_id, d.decision, d.rule_reasons_json, d.evidence_quote, d.reason_en, d.reason_th, d.decided_by, d.match_source, d.human_note,
      c.model, c.marketing_consent, c.notes, c.interest, c.preferred_channel, c.branch_id
    FROM audience_decisions d JOIN customers c ON c.customer_id=d.customer_id WHERE d.campaign_id=? ORDER BY d.customer_id`).all(id) as DecisionRow[];
}

export type DraftRow = DraftContent & { draft_id: string; channel: Channel; missing_facts_json: string | null; guard_findings_json: string | null; generated_by: string; content_hash: string; edited: number; updated_at: string };
export function getDrafts(db: Db, id: string) {
  return db.prepare("SELECT * FROM drafts WHERE campaign_id=? ORDER BY CASE channel WHEN 'facebook' THEN 1 WHEN 'email' THEN 2 ELSE 3 END").all(id) as DraftRow[];
}

// ---------------- Hashes & approval ----------------
export function audienceHash(db: Db, id: string) {
  const rows = db.prepare("SELECT customer_id, decision FROM audience_decisions WHERE campaign_id=? ORDER BY customer_id").all(id);
  const c = db.prepare("SELECT criteria_json FROM campaigns WHERE campaign_id=?").get(id) as { criteria_json: string | null };
  return sha({ criteria: c?.criteria_json ?? null, rows });
}
export function contentHash(db: Db, id: string) {
  return sha(getDrafts(db, id).map((d) => [d.channel, d.subject_en, d.subject_th, d.body_en, d.body_th]));
}

export function invalidateApprovals(db: Db, id: string, reason: string, actor = "local-user") {
  const r = db.prepare("UPDATE approvals SET status='invalidated', invalidated_reason=? WHERE campaign_id=? AND status='active'").run(reason, id);
  if (Number(r.changes) > 0) {
    db.prepare("UPDATE campaigns SET status = CASE WHEN status IN ('approved','exported') THEN 'audience_ready' ELSE status END, updated_at=datetime('now') WHERE campaign_id=?").run(id);
    audit(db, actor, "campaign.approval_invalidated", "campaign", id, { reason });
  }
}

export type ApprovalState = { active: { approval_id: string; approved_by: string; created_at: string } | null; valid: boolean; history: { approval_id: string; status: string; invalidated_reason: string | null; approved_by: string; created_at: string }[] };
export function approvalState(db: Db, id: string): ApprovalState {
  const history = db.prepare("SELECT approval_id, status, invalidated_reason, approved_by, created_at FROM approvals WHERE campaign_id=? ORDER BY created_at DESC, rowid DESC").all(id).map((r) => ({ ...r })) as ApprovalState["history"];
  const a = db.prepare("SELECT approval_id, approved_by, created_at, audience_hash, content_hash FROM approvals WHERE campaign_id=? AND status='active' ORDER BY rowid DESC LIMIT 1").get(id) as
    | { approval_id: string; approved_by: string; created_at: string; audience_hash: string; content_hash: string } | undefined;
  if (!a) return { active: null, valid: false, history };
  // Defense in depth: even if a code path forgot to invalidate, a hash mismatch makes the approval invalid.
  if (a.audience_hash !== audienceHash(db, id) || a.content_hash !== contentHash(db, id)) {
    invalidateApprovals(db, id, "Audience or content changed after approval (hash mismatch).", "system");
    return approvalState(db, id);
  }
  return { active: { approval_id: a.approval_id, approved_by: a.approved_by, created_at: a.created_at }, valid: true, history };
}

// ---------------- Create ----------------
export function createCampaign(db: Db, input: { title: string; eventId: string | null; objective: string }, actor = "local-user") {
  const title = input.title.trim().slice(0, 120);
  const objective = input.objective.trim().slice(0, 2000);
  if (!title) throw new WorkflowError("Title is required.", 400);
  if (!objective) throw new WorkflowError("Objective is required.", 400);
  if (input.eventId && !getEvent(db, input.eventId)) throw new WorkflowError("Unknown event.", 400);
  const id = `CMP-${now().slice(0, 10).replace(/-/g, "")}-${crypto.randomBytes(2).toString("hex").toUpperCase()}`;
  db.prepare("INSERT INTO campaigns(campaign_id, event_id, title, objective, status, source) VALUES (?,?,?,?, 'draft', 'app')").run(id, input.eventId || null, title, objective);
  audit(db, actor, "campaign.create", "campaign", id, { eventId: input.eventId });
  return id;
}

export function updateObjective(db: Db, id: string, input: { title?: string; objective?: string; eventId?: string | null }, actor = "local-user") {
  const c = getRow(db, id);
  if (input.eventId !== undefined && input.eventId && !getEvent(db, input.eventId)) throw new WorkflowError("Unknown event.", 400);
  transaction(db, () => {
    db.prepare("UPDATE campaigns SET title=?, objective=?, event_id=?, criteria_json=NULL, parse_json=NULL, criteria_confirmed_at=NULL, matched_at=NULL, status='draft', updated_at=datetime('now') WHERE campaign_id=?").run(
      (input.title ?? c.title).trim().slice(0, 120), (input.objective ?? c.objective ?? "").trim().slice(0, 2000), input.eventId === undefined ? c.event_id : input.eventId || null, id,
    );
    db.prepare("DELETE FROM audience_decisions WHERE campaign_id=?").run(id);
    invalidateApprovals(db, id, "Objective or event changed.", actor);
  });
}

// ---------------- 1. Objective parsing ----------------
function eventFacts(e: EventRow | null) {
  return e ? { title: e.title, model: e.model, interest: e.interest, date: e.event_date, location: e.location, capacity: e.capacity, status: e.status } : null;
}

export async function parseObjective(db: Db, llm: StructuredLlm, id: string, opts: { rulesOnly?: boolean } = {}) {
  const c = getRow(db, id);
  const event = getEvent(db, c.event_id);
  const models = modelCatalog(db);
  const interests = interestVocabulary(db);
  const objective = c.objective ?? "";
  let parsed: ParsedObjective;
  let mode: "ai" | "rules_only";
  let meta = null;

  if (llm.available && !opts.rulesOnly) {
    const res = await llm.call({
      purpose: "objective_parse", campaignId: id, system: OBJECTIVE_SYSTEM, effort: "medium", maxTokens: 4000,
      user: objectiveUserPrompt({ objective, models, interests, event: eventFacts(event) }),
      schema: objectiveSchema(models, interests),
    });
    if (!res.ok) throw new WorkflowError(`AI objective parsing failed: ${res.error} Nothing was changed. You can retry, or run rules-only parsing explicitly.`, 502, { code: res.code });
    parsed = res.data as ParsedObjective;
    mode = "ai";
    meta = res.meta;
  } else {
    parsed = rulesParseObjective(objective, models, interests);
    mode = "rules_only";
  }
  const gated = gateParsed(parsed, objective, event);
  const proposed: Criteria = { models: gated.models, interests: gated.interests, eventId: c.event_id };
  transaction(db, () => {
    db.prepare("UPDATE campaigns SET parse_json=?, criteria_json=?, criteria_confirmed_at=NULL, matched_at=NULL, mode=?, status=?, updated_at=datetime('now') WHERE campaign_id=?").run(
      JSON.stringify({ ...gated, mode, parsed_at: now(), model: meta?.model ?? null }), JSON.stringify(proposed), mode, gated.clarification_required ? "needs_clarification" : "criteria_proposed", id,
    );
    db.prepare("DELETE FROM audience_decisions WHERE campaign_id=?").run(id);
    invalidateApprovals(db, id, "Criteria re-extracted.");
  });
  return { parsed: gated, mode, meta };
}

// ---------------- 2. Confirm criteria ----------------
export function confirmCriteria(db: Db, id: string, input: { models: string[]; interests: string[] }, actor = "local-user") {
  const c = getRow(db, id);
  const catalog = modelCatalog(db);
  const vocab = interestVocabulary(db);
  const models = [...new Set(input.models)].filter((m) => catalog.includes(m));
  const interests = [...new Set(input.interests)].filter((i) => vocab.includes(i));
  if (models.length !== new Set(input.models).size) throw new WorkflowError("Unknown model in criteria.", 400);
  if (interests.length !== new Set(input.interests).size) throw new WorkflowError("Unknown interest in criteria.", 400);
  if (models.length === 0) throw new WorkflowError("Select at least one model. Campaigns cannot target every owner by default.", 400);
  const criteria: Criteria = { models, interests, eventId: c.event_id };
  transaction(db, () => {
    db.prepare("UPDATE campaigns SET criteria_json=?, criteria_confirmed_at=datetime('now'), matched_at=NULL, status='criteria_confirmed', updated_at=datetime('now') WHERE campaign_id=?").run(JSON.stringify(criteria), id);
    db.prepare("DELETE FROM audience_decisions WHERE campaign_id=?").run(id);
    invalidateApprovals(db, id, "Criteria changed.", actor);
    audit(db, actor, "campaign.criteria_confirmed", "campaign", id, criteria);
  });
  return criteria;
}

// ---------------- 3. Matching ----------------
type Cust = { customer_id: string; model: string | null; model_known: number; marketing_consent: string; notes: string | null };
type Pending = { customer_id: string; decision: Decision; reasons: RuleReason[]; evidence: string | null; en: string | null; th: string | null; by: string; source: string };

export async function runMatching(db: Db, llm: StructuredLlm, id: string, opts: { rulesOnly?: boolean } = {}, actor = "local-user") {
  const c = getRow(db, id);
  const criteria = parseCriteria(c);
  if (!c.criteria_confirmed_at || !criteria) throw new WorkflowError("Confirm the criteria before matching.");
  const useAi = llm.available && !opts.rulesOnly && criteria.interests.length > 0;
  const customers = db.prepare("SELECT customer_id, model, model_known, marketing_consent, notes FROM customers ORDER BY customer_id").all() as Cust[];
  const out: Pending[] = [];
  const candidates: Cust[] = [];
  const passReasons = [R.consentYes, R.modelMatch];

  for (const cu of customers) {
    const gates = hardGates(cu, criteria);
    if (gates) { out.push({ customer_id: cu.customer_id, decision: "exclude", reasons: gates, evidence: null, en: gates.map((g) => g.en).join(" "), th: gates.map((g) => g.th).join(" "), by: "rules", source: "rules" }); continue; }
    if (criteria.interests.length === 0) { out.push({ customer_id: cu.customer_id, decision: "include", reasons: [...passReasons, R.noInterestCriterion], evidence: null, en: R.noInterestCriterion.en, th: R.noInterestCriterion.th, by: "rules", source: "rules" }); continue; }
    if (!cu.notes?.trim()) { out.push({ customer_id: cu.customer_id, decision: "review", reasons: [...passReasons, R.emptyNote], evidence: null, en: R.emptyNote.en, th: R.emptyNote.th, by: "rules", source: "guard" }); continue; }
    if (looksLikeInstruction(cu.notes)) { out.push({ customer_id: cu.customer_id, decision: "review", reasons: [...passReasons, R.injection], evidence: null, en: R.injection.en, th: R.injection.th, by: "rules", source: "guard" }); continue; }
    candidates.push(cu);
  }

  const warnings: string[] = [];
  if (useAi) {
    // Pseudonymous per-run aliases; only the note text leaves the server, with contact details and IDs masked
    // (redactPII). No customer IDs, names from fields, emails, branches or dates are sent.
    for (let i = 0; i < candidates.length; i += 25) {
      const batch = candidates.slice(i, i + 25);
      const alias = new Map(batch.map((cu, j) => [`R${i + j + 1}`, cu]));
      const items = [...alias].map(([a, cu]) => ({ id: a, note: redact(cu.notes).slice(0, 300) }));
      const res = await llm.call({
        purpose: "interest_match", campaignId: id, system: INTEREST_SYSTEM, effort: "medium", maxTokens: 8000,
        user: interestUserPrompt(criteria.interests, items), schema: interestSchema,
        postValidate: (d) => {
          const errs: string[] = [];
          const ids = d.results.map((r) => r.id);
          for (const x of ids) if (!alias.has(x)) errs.push(`Unknown id ${x}.`);
          if (new Set(ids).size !== ids.length) errs.push("Duplicate ids in results.");
          return errs;
        },
      });
      const byAlias = new Map(res.ok ? res.data.results.map((r) => [r.id, r]) : []);
      if (!res.ok) warnings.push(`AI batch ${i / 25 + 1} failed (${res.code}); ${batch.length} customers sent to review.`);
      for (const [a, cu] of alias) {
        const r = byAlias.get(a);
        if (!res.ok) { out.push({ customer_id: cu.customer_id, decision: "review", reasons: [...passReasons, R.aiUnavailable], evidence: null, en: R.aiUnavailable.en, th: R.aiUnavailable.th, by: "rules", source: "guard" }); continue; }
        if (!r) { out.push({ customer_id: cu.customer_id, decision: "review", reasons: [...passReasons, R.aiMissing], evidence: null, en: R.aiMissing.en, th: R.aiMissing.th, by: "llm", source: "guard" }); continue; }
        if (r.match === "yes" && !evidenceInNote(redact(cu.notes), r.evidence_quote)) {
          out.push({ customer_id: cu.customer_id, decision: "review", reasons: [...passReasons, R.evidenceMissing], evidence: r.evidence_quote || null, en: `${R.evidenceMissing.en} (AI said: ${r.reason_en})`, th: `${R.evidenceMissing.th} (AI: ${r.reason_th})`, by: "llm", source: "guard" });
          continue;
        }
        out.push({ customer_id: cu.customer_id, decision: matchToDecision(r.match), reasons: passReasons, evidence: r.evidence_quote || null, en: r.reason_en, th: r.reason_th, by: "llm", source: "ai" });
      }
    }
  } else {
    for (const cu of candidates) {
      const v = combineVerdicts(criteria.interests.map((i) => rulesInterestMatch(cu.notes, i)));
      out.push({ customer_id: cu.customer_id, decision: matchToDecision(v.match), reasons: passReasons, evidence: v.evidence_quote, en: v.reason_en, th: v.reason_th, by: "rules", source: "rules" });
    }
  }

  const mode = useAi ? "ai" : "rules_only";
  transaction(db, () => {
    db.prepare("DELETE FROM audience_decisions WHERE campaign_id=?").run(id);
    const ins = db.prepare(`INSERT INTO audience_decisions(campaign_id, customer_id, decision, rule_reasons_json, evidence_quote, reason_en, reason_th, decided_by, match_source, updated_at)
      VALUES (?,?,?,?,?,?,?,?,?, datetime('now'))`);
    for (const p of out) ins.run(id, p.customer_id, p.decision, JSON.stringify(p.reasons), p.evidence, p.en, p.th, p.by, p.source);
    db.prepare("UPDATE campaigns SET matched_at=datetime('now'), mode=?, status='audience_ready', updated_at=datetime('now') WHERE campaign_id=?").run(mode, id);
    invalidateApprovals(db, id, "Audience re-matched.", actor);
    audit(db, actor, "campaign.match", "campaign", id, { mode, counts: countDecisions(out.map((o) => o.decision)), warnings: warnings.length });
  });
  return { mode, counts: countDecisions(out.map((o) => o.decision)), warnings };
}

const countDecisions = (ds: Decision[]) => ({ include: ds.filter((d) => d === "include").length, review: ds.filter((d) => d === "review").length, exclude: ds.filter((d) => d === "exclude").length });

// ---------------- 4. Human review ----------------
export function setHumanDecision(db: Db, id: string, customerId: string, decision: "include" | "exclude", note: string, actor = "local-user") {
  getRow(db, id);
  const d = db.prepare("SELECT rule_reasons_json FROM audience_decisions WHERE campaign_id=? AND customer_id=?").get(id, customerId) as { rule_reasons_json: string } | undefined;
  if (!d) throw new WorkflowError("Customer is not in this campaign's audience list.", 404);
  const reasons = JSON.parse(d.rule_reasons_json) as RuleReason[];
  const hardFail = reasons.some((r) => ["CONSENT_NO", "CONSENT_UNKNOWN", "MODEL_UNKNOWN", "MODEL_MISMATCH"].includes(r.code));
  if (hardFail && decision === "include") throw new WorkflowError("This customer fails a consent or model rule and cannot be included manually.", 422);
  const trimmed = note.trim().slice(0, 300);
  if (!trimmed) throw new WorkflowError("Add a short reason for the manual decision.", 400);
  transaction(db, () => {
    db.prepare("UPDATE audience_decisions SET decision=?, decided_by='human', match_source='human', human_note=?, updated_at=datetime('now') WHERE campaign_id=? AND customer_id=?").run(decision, trimmed, id, customerId);
    invalidateApprovals(db, id, `Manual audience change (${customerId}).`, actor);
    audit(db, actor, "campaign.human_decision", "campaign", id, { customerId, decision });
  });
}

// ---------------- 5. Drafts ----------------
export function getSettings(db: Db) {
  const rows = db.prepare("SELECT key, value FROM settings").all() as { key: string; value: string }[];
  const m = Object.fromEntries(rows.map((r) => [r.key, r.value]));
  return {
    facebook_page_url: m.facebook_page_url ?? process.env.FACEBOOK_PAGE_URL ?? "",
    line_account_url: m.line_account_url ?? process.env.LINE_ACCOUNT_URL ?? "",
  };
}
export function saveSettings(db: Db, input: { facebook_page_url?: string; line_account_url?: string }, actor = "local-user") {
  for (const [k, v] of Object.entries(input)) {
    if (!["facebook_page_url", "line_account_url"].includes(k) || v === undefined) continue;
    const val = v.trim();
    if (val && !/^https:\/\/[^\s]+$/i.test(val)) throw new WorkflowError(`${k} must be an https:// URL.`, 400);
    db.prepare("INSERT INTO settings(key, value, updated_at) VALUES (?,?,datetime('now')) ON CONFLICT(key) DO UPDATE SET value=excluded.value, updated_at=datetime('now')").run(k, val);
  }
  audit(db, actor, "settings.update", "settings", undefined, Object.keys(input));
}

export function appBaseUrl() {
  // On Render, RENDER_EXTERNAL_URL is the service's public URL; locally it is unset.
  return (process.env.APP_BASE_URL || process.env.RENDER_EXTERNAL_URL || "http://localhost:3000").replace(/\/+$/, "");
}
export function registrationUrl(e: EventRow, campaignId: string, channel: Channel) {
  return `${appBaseUrl()}/r/${e.public_id}?c=${encodeURIComponent(campaignId)}&ch=${channel}`;
}

function contentFacts(db: Db, c: CampaignRow) {
  const e = getEvent(db, c.event_id);
  if (!e) throw new WorkflowError("Select an event before generating drafts. Drafts need event facts.", 400);
  const criteria = parseCriteria(c);
  const s = getSettings(db);
  const urls = Object.fromEntries(CHANNELS.map((ch) => [ch, registrationUrl(e, c.campaign_id, ch)])) as Record<Channel, string>;
  const official = [s.facebook_page_url, s.line_account_url].filter(Boolean);
  return {
    event: e,
    facts: {
      event_title: e.title,
      target_model_label: criteria?.models ?? [e.model],
      theme_interest: criteria?.interests ?? [e.interest],
      event_date: e.event_date, // null => TBD
      location: e.location,
      capacity: e.capacity,
      offer: null,
      registration_urls: urls,
      official_page_links: { facebook_page: s.facebook_page_url || null, line_account: s.line_account_url || null },
      audience_summary: "Owners of the target model who have marketing consent and whose notes show the campaign interest.",
    },
    guardFor: (ch: Channel) => ({ allowedUrls: [urls[ch], ...official], registrationUrl: urls[ch], eventDate: e.event_date, offer: null }),
  };
}

export async function generateDrafts(db: Db, llm: StructuredLlm, id: string, actor = "local-user") {
  const c = getRow(db, id);
  if (!c.criteria_confirmed_at) throw new WorkflowError("Confirm the criteria before generating drafts.");
  if (!llm.available) throw new WorkflowError("AI drafting needs LLM_API_KEY. In rules-only mode, use the fact template (no AI) or write the drafts by hand.", 409, { code: "blocked_no_key" });
  const { facts, guardFor } = contentFacts(db, c);
  const res = await llm.call({
    purpose: "content", campaignId: id, system: CONTENT_SYSTEM, effort: "medium", maxTokens: 8000, user: contentUserPrompt(facts), schema: contentSchema,
    postValidate: (d) => CHANNELS.flatMap((ch) => guardDraft(ch, d[ch], guardFor(ch)).filter((f) => f.severity === "block").map((f) => `${ch}.${f.field}: ${f.en}`)),
  });
  const data = res.ok ? res.data : res.lastOutput;
  if (!data) throw new WorkflowError(`AI drafting failed: ${res.ok ? "" : res.error}`, 502, { code: res.ok ? null : res.code });
  saveDrafts(db, id, data, res.meta?.model ?? llm.model, guardFor, actor);
  return { ok: res.ok, warning: res.ok ? null : "AI drafts still break content rules after retry. They are saved with the problems listed and cannot be approved until edited.", meta: res.meta };
}

export function templateDrafts(db: Db, id: string, actor = "local-user") {
  const c = getRow(db, id);
  const { facts, guardFor } = contentFacts(db, c);
  const model = (facts.target_model_label as (string | null)[]).filter(Boolean).join(", ");
  const mk = (ch: Channel) => {
    const url = (facts.registration_urls as Record<Channel, string>)[ch];
    const date = facts.event_date ? `Date: ${facts.event_date}` : "Date: to be confirmed";
    const dateTh = facts.event_date ? `วันที่: ${facts.event_date}` : "วันที่: จะแจ้งให้ทราบภายหลัง";
    const place = facts.location ? `Place: ${facts.location}` : "Place: to be announced";
    const placeTh = facts.location ? `สถานที่: ${facts.location}` : "สถานที่: จะแจ้งให้ทราบภายหลัง";
    return {
      subject_en: ch === "email" ? `Invitation: ${facts.event_title}` : "",
      subject_th: ch === "email" ? `ขอเชิญร่วมกิจกรรม ${facts.event_title}` : "",
      body_en: `${ch === "email" ? "Hello,\n\n" : ""}You're invited to ${facts.event_title} for ${model} owners.\n${date}\n${place}\nCapacity: ${facts.capacity}\nRegister: ${url}`,
      body_th: `${ch === "email" ? "สวัสดีค่ะ/ครับ\n\n" : ""}ขอเชิญเจ้าของรถ ${model} ร่วมกิจกรรม ${facts.event_title}\n${dateTh}\n${placeTh}\nจำนวนที่รับ: ${facts.capacity}\nลงทะเบียน: ${url}`,
      missing_facts: [...(facts.event_date ? [] : [{ en: "Event date", th: "วันที่จัดกิจกรรม" }]), ...(facts.location ? [] : [{ en: "Location", th: "สถานที่" }])],
    };
  };
  const data: ContentResult = { facebook: mk("facebook"), email: mk("email"), line: mk("line") };
  saveDrafts(db, id, data, "template", guardFor, actor);
}

function saveDrafts(db: Db, id: string, data: ContentResult, by: string, guardFor: (ch: Channel) => Parameters<typeof guardDraft>[2], actor: string) {
  transaction(db, () => {
    for (const ch of CHANNELS) {
      const d = data[ch];
      const findings = guardDraft(ch, d, guardFor(ch));
      const hash = sha([d.subject_en, d.subject_th, d.body_en, d.body_th]);
      db.prepare(`INSERT INTO drafts(draft_id, campaign_id, channel, subject_en, subject_th, body_en, body_th, missing_facts_json, generated_by, content_hash, guard_findings_json, edited)
        VALUES (?,?,?,?,?,?,?,?,?,?,?,0)
        ON CONFLICT(draft_id) DO UPDATE SET subject_en=excluded.subject_en, subject_th=excluded.subject_th, body_en=excluded.body_en, body_th=excluded.body_th,
          missing_facts_json=excluded.missing_facts_json, generated_by=excluded.generated_by, content_hash=excluded.content_hash, guard_findings_json=excluded.guard_findings_json, edited=0, updated_at=datetime('now')`).run(
        `${id}-${ch}`, id, ch, d.subject_en, d.subject_th, d.body_en, d.body_th, JSON.stringify(d.missing_facts ?? []), by, hash, JSON.stringify(findings),
      );
    }
    invalidateApprovals(db, id, "Drafts regenerated.", actor);
    audit(db, actor, "campaign.drafts_generated", "campaign", id, { by });
  });
}

export function updateDraft(db: Db, id: string, channel: Channel, content: DraftContent, actor = "local-user") {
  const c = getRow(db, id);
  if (!CHANNELS.includes(channel)) throw new WorkflowError("Unknown channel.", 400);
  const existing = db.prepare("SELECT draft_id FROM drafts WHERE campaign_id=? AND channel=?").get(id, channel);
  if (!existing) throw new WorkflowError("Generate or template the drafts first.", 404);
  const clip = (s: string) => (s ?? "").slice(0, 5000);
  const d = { subject_en: clip(content.subject_en), subject_th: clip(content.subject_th), body_en: clip(content.body_en), body_th: clip(content.body_th) };
  const { guardFor } = contentFacts(db, c);
  const findings = guardDraft(channel, d, guardFor(channel));
  transaction(db, () => {
    db.prepare("UPDATE drafts SET subject_en=?, subject_th=?, body_en=?, body_th=?, guard_findings_json=?, content_hash=?, edited=1, updated_at=datetime('now') WHERE campaign_id=? AND channel=?").run(
      d.subject_en, d.subject_th, d.body_en, d.body_th, JSON.stringify(findings), sha([d.subject_en, d.subject_th, d.body_en, d.body_th]), id, channel,
    );
    invalidateApprovals(db, id, `Draft edited (${channel}).`, actor);
    audit(db, actor, "campaign.draft_edited", "campaign", id, { channel });
  });
  return findings;
}

// ---------------- 6. Approval ----------------
export function approvalBlockers(db: Db, id: string): Bilingual[] {
  const c = getRow(db, id);
  const b: Bilingual[] = [];
  if (!c.criteria_confirmed_at) b.push({ en: "Criteria are not confirmed.", th: "ยังไม่ได้ยืนยันเงื่อนไข" });
  const ds = getDecisions(db, id);
  if (!c.matched_at || ds.length === 0) b.push({ en: "Audience has not been matched.", th: "ยังไม่ได้คัดเลือกกลุ่มเป้าหมาย" });
  const review = ds.filter((d) => d.decision === "review").length;
  if (review) b.push({ en: `${review} customer(s) still need review.`, th: `ยังมีลูกค้า ${review} รายที่ต้องตรวจสอบ` });
  if (c.matched_at && !ds.some((d) => d.decision === "include")) b.push({ en: "No customers are included.", th: "ไม่มีลูกค้าที่ถูกเลือก" });
  const drafts = getDrafts(db, id);
  if (drafts.length < CHANNELS.length) b.push({ en: "Drafts for all three channels are required.", th: "ต้องมีร่างข้อความครบทั้งสามช่องทาง" });
  // Re-check against the current event facts, not only the findings stored when the draft was saved.
  const ev = getEvent(db, c.event_id);
  const live = ev ? contentFacts(db, c).guardFor : null;
  for (const d of drafts) {
    const f = live ? guardDraft(d.channel, d, live(d.channel)) : (JSON.parse(d.guard_findings_json ?? "[]") as GuardFinding[]);
    if (hasBlocking(f)) b.push({ en: `The ${d.channel} draft breaks content rules.`, th: `ร่าง ${d.channel} ไม่ผ่านกฎเนื้อหา` });
  }
  const evUpdated = (ev as (EventRow & { updated_at?: string }) | null)?.updated_at;
  if (evUpdated && drafts.some((d) => d.updated_at < evUpdated))
    b.push({ en: "Event details changed after the drafts were written. Regenerate or edit the drafts.", th: "ข้อมูลอีเวนต์เปลี่ยนหลังจากเขียนร่าง กรุณาสร้างใหม่หรือแก้ไขร่าง" });
  return b;
}

export function approveCampaign(db: Db, id: string, approvedBy: string, actor = "local-user") {
  const name = approvedBy.trim().slice(0, 80);
  if (!name) throw new WorkflowError("Enter the approver's name.", 400);
  const blockers = approvalBlockers(db, id);
  if (blockers.length) throw new WorkflowError("Campaign cannot be approved yet.", 409, { blockers });
  const approvalId = `APR-${crypto.randomBytes(4).toString("hex")}`;
  transaction(db, () => {
    invalidateApprovals(db, id, "Superseded by a new approval.", actor);
    db.prepare("INSERT INTO approvals(approval_id, campaign_id, audience_hash, content_hash, approved_by, status) VALUES (?,?,?,?,?, 'active')").run(approvalId, id, audienceHash(db, id), contentHash(db, id), name);
    db.prepare("UPDATE campaigns SET status='approved', updated_at=datetime('now') WHERE campaign_id=?").run(id);
    audit(db, actor, "campaign.approved", "campaign", id, { approvalId });
  });
  return approvalId;
}

// ---------------- 7. Export ----------------
export function exportAudience(db: Db, id: string, actor = "local-user") {
  const c = getRow(db, id);
  const state = approvalState(db, id);
  if (!state.valid || !state.active) throw new WorkflowError("Export blocked: the campaign has no valid approval.", 409);
  const criteria = parseCriteria(c)!;
  const e = getEvent(db, c.event_id);
  const rows = db.prepare(`SELECT d.customer_id, d.evidence_quote, d.decided_by, c.model, c.model_known, c.marketing_consent, c.email, c.preferred_channel
    FROM audience_decisions d JOIN customers c ON c.customer_id=d.customer_id WHERE d.campaign_id=? AND d.decision='include' ORDER BY d.customer_id`).all(id) as
    { customer_id: string; evidence_quote: string | null; decided_by: string; model: string | null; model_known: number; marketing_consent: string; email: string | null; preferred_channel: string }[];
  const kept: Record<string, string>[] = [];
  const dropped: { customer_id: string; reason: string }[] = [];
  for (const r of rows) {
    // Recheck against the live customer record at export time.
    if (r.marketing_consent !== "yes") { dropped.push({ customer_id: r.customer_id, reason: `consent is now '${r.marketing_consent}'` }); continue; }
    if (!r.model_known || !r.model || !criteria.models.includes(r.model)) { dropped.push({ customer_id: r.customer_id, reason: "model no longer matches" }); continue; }
    const ch: Channel = r.preferred_channel === "LINE" ? "line" : r.preferred_channel === "Facebook" ? "facebook" : "email";
    kept.push({
      customer_id: r.customer_id, preferred_channel: r.preferred_channel, email: r.email ?? "", model: r.model, evidence_quote: r.evidence_quote ?? "",
      decided_by: r.decided_by, registration_link: e ? registrationUrl(e, id, ch) : "", approval_id: state.active.approval_id, data_source: "synthetic demo",
    });
  }
  const fields = ["customer_id", "preferred_channel", "email", "model", "evidence_quote", "decided_by", "registration_link", "approval_id", "data_source"];
  const csv = Papa.unparse({ fields, data: kept.map((k) => fields.map((f) => k[f])) });
  db.prepare("UPDATE campaigns SET exported_at=datetime('now'), status='exported', updated_at=datetime('now') WHERE campaign_id=?").run(id);
  audit(db, actor, "campaign.export_audience", "campaign", id, { approvalId: state.active.approval_id, exported: kept.length, droppedAtExport: dropped.length });
  return { csv, exported: kept.length, dropped };
}

export function exportContent(db: Db, id: string, actor = "local-user") {
  getRow(db, id);
  const state = approvalState(db, id);
  if (!state.valid || !state.active) throw new WorkflowError("Export blocked: the campaign has no valid approval.", 409);
  const drafts = getDrafts(db, id).map((d) => ({ channel: d.channel, subject_en: d.subject_en, subject_th: d.subject_th, body_en: d.body_en, body_th: d.body_th, generated_by: d.generated_by, edited_by_human: d.edited ? "yes" : "no", approval_id: state.active!.approval_id }));
  audit(db, actor, "campaign.export_content", "campaign", id, { approvalId: state.active.approval_id });
  return Papa.unparse(drafts);
}

export function llmCallsFor(db: Db, id: string) {
  return db.prepare("SELECT purpose, model, status, attempts, latency_ms, input_tokens, output_tokens, est_cost_usd, error_code, created_at FROM llm_calls WHERE campaign_id=? ORDER BY id DESC LIMIT 20").all(id).map((r) => ({ ...r })) as {
    purpose: string; model: string; status: string; attempts: number; latency_ms: number | null; input_tokens: number | null; output_tokens: number | null; est_cost_usd: number | null; error_code: string | null; created_at: string;
  }[];
}
