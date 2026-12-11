// V3 tests: events/registration, analytics, email test mode, feedback/calendar handling.
// Fake senders/LLMs exist only here to test the app's gates; nothing contacts a real server.
import { beforeEach, describe, expect, it } from "vitest";
import path from "node:path";
import { openDatabase, type Db } from "@/lib/server/db-core";
import { seedDb } from "@/lib/server/seed";
import type { LlmResult, StructuredLlm, StructuredRequest } from "@/lib/server/llm";
import { approveCampaign, approvalBlockers, approvalState, confirmCriteria, createCampaign, parseObjective, runMatching, templateDrafts, WorkflowError } from "@/lib/server/campaigns";
import { cancelRegistration, contactKey, createEvent, publicEvent, registerPublic, setAttendance, setEventStatus, updateEvent, listRegistrations } from "@/lib/server/events";
import { addMetric, campaignAnalytics, contributionProfit, registrationRate, unattributed } from "@/lib/server/analytics";
import { sendTestEmail, type EmailConfig, type Sender } from "@/lib/server/email";
import { aiCalendarSuggestions, aiFeedbackThemes, listFeedback, rulesFeedbackThemes } from "@/lib/server/insights";

const dir = path.join(__dirname, "..", "data", "seed");
const NO_LLM: StructuredLlm = { available: false, model: "none", call: async () => ({ ok: false, code: "blocked_no_key", error: "no key", meta: null }) };
function fakeLlm(handler: (req: StructuredRequest<unknown>) => unknown): StructuredLlm & { calls: StructuredRequest<unknown>[] } {
  const calls: StructuredRequest<unknown>[] = [];
  return {
    available: true, model: "fake-test-model", calls,
    async call<T>(req: StructuredRequest<T>): Promise<LlmResult<T>> {
      calls.push(req as StructuredRequest<unknown>);
      const data = req.schema.parse(handler(req as StructuredRequest<unknown>)) as T;
      const errs = req.postValidate?.(data) ?? [];
      const meta = { model: "fake-test-model", attempts: 1, latencyMs: 0, inputTokens: 0, outputTokens: 0, costUsd: 0 };
      return errs.length ? { ok: false, code: "validation_error", error: errs.join("; "), meta, validationErrors: errs } : { ok: true, data, meta };
    },
  };
}

let db: Db;
beforeEach(() => { db = openDatabase(":memory:"); seedDb(db, dir); });
const pub = (eventId: string) => (db.prepare("SELECT public_id FROM events WHERE event_id=?").get(eventId) as { public_id: string }).public_id;
const reg = (eventId: string, contact: string, extra: Partial<Parameters<typeof registerPublic>[2]> = {}) => registerPublic(db, pub(eventId), { name: "Test Rider", contact, eventConsent: true, ...extra });
async function approvedXmax() {
  const id = createCampaign(db, { title: "XMAX", eventId: "E01", objective: "Invite existing XMAX owners who are interested in touring to join our group riding trip." });
  await parseObjective(db, NO_LLM, id);
  confirmCriteria(db, id, { models: ["XMAX"], interests: ["touring"] });
  await runMatching(db, NO_LLM, id);
  templateDrafts(db, id);
  approveCampaign(db, id, "Tester");
  return id;
}

describe("public registration — T28, T29", () => {
  it("contact normalization: email case, Thai phone formats", () => {
    expect(contactKey(" A@B.co ")).toBe("e:a@b.co");
    expect(contactKey("081-234-5678")).toBe("p:0812345678");
    expect(contactKey("+66 81 234 5678")).toBe("p:0812345678");
    expect(contactKey("hello")).toBeNull();
  });
  it("refuses while the event is not open", () => {
    expect(() => reg("E01", "a@test.invalid")).toThrow(/not open/);
  });
  it("requires event-specific consent (not marketing consent)", () => {
    setEventStatus(db, "E01", "open");
    expect(() => reg("E01", "a@test.invalid", { eventConsent: false })).toThrow(/consent/);
  });
  it("T28 duplicate submission is prevented, including a reformatted phone number", () => {
    setEventStatus(db, "E01", "open");
    expect(reg("E01", "0812345678").status).toBe("registered");
    expect(() => reg("E01", "+66 81-234-5678")).toThrow(/already registered/);
    expect(() => reg("E01", "A@Test.invalid")).not.toThrow();
    expect(() => reg("E01", "a@test.invalid")).toThrow(/already registered/);
  });
  it("T29 capacity reached → waitlist; cancelling promotes the first waitlisted", () => {
    const id = createEvent(db, { title: "Tiny ride", capacity: 2 });
    setEventStatus(db, id, "open");
    expect(reg(id, "1@t.invalid").status).toBe("registered");
    const second = reg(id, "2@t.invalid");
    expect(reg(id, "3@t.invalid").status).toBe("waitlisted");
    expect(publicEvent(db, pub(id))!.full).toBe(true);
    expect(cancelRegistration(db, second.registrationId).promoted).toBeTruthy();
    expect(listRegistrations(db, id).filter((r) => r.status === "registered")).toHaveLength(2);
  });
  it("public event view exposes no counts, names or contacts", () => {
    setEventStatus(db, "E01", "open");
    reg("E01", "secret@t.invalid");
    const p = JSON.stringify(publicEvent(db, pub("E01")));
    expect(p).not.toMatch(/secret|Test Rider|C0\d{3}|registered/);
  });
  it("attribution: valid campaign link is credited; bad or mismatched parameters are recorded as unknown", async () => {
    const camp = await approvedXmax();
    setEventStatus(db, "E01", "open");
    setEventStatus(db, "E02", "open");
    reg("E01", "a@t.invalid", { c: camp, ch: "line" });
    reg("E01", "b@t.invalid", { c: "NOPE", ch: "email" });
    reg("E02", "c@t.invalid", { c: camp, ch: "facebook" }); // campaign promotes E01, not E02
    const rows = db.prepare("SELECT contact_key, campaign_id, channel, attribution_note FROM registrations WHERE source='test_submission' ORDER BY contact_key").all() as { contact_key: string; campaign_id: string | null; channel: string; attribution_note: string | null }[];
    expect(rows[0]).toMatchObject({ campaign_id: camp, channel: "line" });
    expect(rows[1]).toMatchObject({ campaign_id: null, channel: "unknown", attribution_note: "campaign parameter not found" });
    expect(rows[2]).toMatchObject({ campaign_id: null, channel: "unknown", attribution_note: "campaign promotes a different event" });
    expect(unattributed(db).map((u) => u.event_id)).toEqual(expect.arrayContaining(["E01", "E02"]));
  });
  it("attendance can only be marked for registered people; audit log holds no name or contact", () => {
    const id = createEvent(db, { title: "One seat", capacity: 1 });
    setEventStatus(db, id, "open");
    const a = reg(id, "a@t.invalid");
    const b = reg(id, "b@t.invalid");
    setAttendance(db, a.registrationId, true);
    expect(() => setAttendance(db, b.registrationId, true)).toThrow(/Only registered/);
    const log = JSON.stringify(db.prepare("SELECT detail_json FROM audit_log WHERE action LIKE 'registration.%'").all());
    expect(log).not.toMatch(/a@t\.invalid|Test Rider/);
  });
  it("editing event facts invalidates approvals and blocks re-approval until drafts are refreshed", async () => {
    const camp = await approvedXmax();
    expect(approvalState(db, camp).valid).toBe(true);
    db.prepare("UPDATE drafts SET updated_at=datetime('now','-1 minute')").run();
    const r = updateEvent(db, "E01", { title: "XMAX Touring Trip", model: "XMAX", interest: "touring", capacity: 50, event_date: "2027-01-16" });
    expect(r.approvalsInvalidated).toBe(1);
    expect(approvalState(db, camp).valid).toBe(false);
    expect(approvalBlockers(db, camp).map((b) => b.en).join(" ")).toMatch(/Event details changed/);
    templateDrafts(db, camp);
    expect(approvalBlockers(db, camp)).toEqual([]);
  });
});

describe("analytics — T30", () => {
  it("T30 zero contacted → rate unavailable (not 0% or infinity)", () => {
    expect(registrationRate(5, 0).value).toBeNull();
    expect(registrationRate(5, null).value).toBeNull();
    expect(registrationRate(5, 20).value).toBe(0.25);
  });
  it("contribution profit needs both inputs and is not revenue", () => {
    expect(contributionProfit(10, null, 500).value).toBeNull();
    expect(contributionProfit(10, 200, 500).value).toBe(1500);
  });
  it("app campaign: unique registrations by channel; contacted only from manual input with provenance", async () => {
    const camp = await approvedXmax();
    setEventStatus(db, "E01", "open");
    reg("E01", "a@t.invalid", { c: camp, ch: "line" });
    reg("E01", "b@t.invalid", { c: camp, ch: "email" });
    let row = campaignAnalytics(db).find((r) => r.campaign_id === camp)!;
    expect(row.unique).toBe(2);
    expect(row.byChannel).toMatchObject({ line: 1, email: 1, facebook: 0 });
    expect(row.contacted.value).toBeNull();
    expect(row.rate.value).toBeNull();
    expect(() => addMetric(db, camp, "contacted", 11, "", "Staff")).toThrow(/provenance/);
    addMetric(db, camp, "contacted", 11, "LINE OA broadcast log, counted by staff", "Staff");
    row = campaignAnalytics(db).find((r) => r.campaign_id === camp)!;
    expect(row.rate.value).toBeCloseTo(2 / 11);
    expect(row.contacted.provenance).toMatch(/LINE OA/);
  });
  it("historical seed numbers are labelled synthetic", () => {
    const m01 = campaignAnalytics(db).find((r) => r.campaign_id === "M01")!;
    expect(m01.contacted.provenance).toMatch(/synthetic/);
    expect(m01.unique).toBe(13);
    // Regression (F2): seed channels are capitalised ("LINE", "Facebook") and were counted as unknown.
    expect(m01.byChannel.unknown).toBe(0);
    expect(m01.byChannel.facebook + m01.byChannel.email + m01.byChannel.line).toBe(13);
  });
});

describe("email test mode — T26, T27", () => {
  const sent: string[] = [];
  const fakeSender: Sender = async (m) => { sent.push(m.to + "|" + m.subject); return { messageId: "fake-1" }; };
  const cfg = (over: Partial<EmailConfig> = {}): EmailConfig => ({ enabled: true, allowlist: ["tester@example.test"], smtp: { host: "localhost", port: 1025, user: "", password: "", from: "t@localhost" }, ...over });
  const req = (campaignId: string, over = {}) => ({ campaignId, to: "tester@example.test", lang: "both" as const, requestedBy: "Tester", confirm: true, ...over });

  it("T26 sending disabled → blocked and logged", async () => {
    const camp = await approvedXmax();
    await expect(sendTestEmail(db, req(camp), cfg({ enabled: false }), fakeSender)).rejects.toThrow(/disabled/);
    expect((db.prepare("SELECT status, recipient_masked FROM email_outbox").get() as { status: string; recipient_masked: string })).toEqual({ status: "blocked", recipient_masked: "te***@example.test" });
  });
  it("T27 recipient not allowlisted → blocked (customer addresses included)", async () => {
    const camp = await approvedXmax();
    await expect(sendTestEmail(db, req(camp, { to: "customer0062@example.invalid" }), cfg(), fakeSender)).rejects.toThrow(/allowlist/i);
  });
  it("bulk recipients, missing confirmation and unapproved campaigns are blocked", async () => {
    const camp = await approvedXmax();
    await expect(sendTestEmail(db, req(camp, { to: "tester@example.test, x@y.z" }), cfg(), fakeSender)).rejects.toThrow(/one recipient/);
    await expect(sendTestEmail(db, req(camp, { confirm: false }), cfg(), fakeSender)).rejects.toThrow(/confirmation/);
    const draft = createCampaign(db, { title: "x", eventId: "E01", objective: "XMAX touring" });
    await expect(sendTestEmail(db, req(draft), cfg(), fakeSender)).rejects.toThrow(/approval/);
  });
  it("allowlisted + approved → sends the approved email draft marked [TEST]; rate limited", async () => {
    sent.length = 0;
    const camp = await approvedXmax();
    for (let i = 0; i < 5; i++) await sendTestEmail(db, req(camp), cfg(), fakeSender);
    expect(sent).toHaveLength(5);
    expect(sent[0]).toMatch(/^tester@example\.test\|\[TEST\] /);
    await expect(sendTestEmail(db, req(camp), cfg(), fakeSender)).rejects.toThrow(/rate limit/);
    const log = JSON.stringify(db.prepare("SELECT * FROM email_outbox").all());
    expect(log).not.toContain("tester@example.test");
  });
});

describe("feedback and calendar insights", () => {
  it("keyword grouping (no AI) counts from evidence IDs and labels itself", () => {
    const a = rulesFeedbackThemes(listFeedback(db), "all");
    expect(a.mode).toBe("rules_only");
    expect(a.themes.reduce((s, t) => s + t.count, 0) + a.unassigned.length).toBe(100);
    expect(a.themes.every((t) => t.ids.length === t.count)).toBe(true);
  });
  it("AI feedback is refused without a key (no silent substitute)", async () => {
    await expect(aiFeedbackThemes(db, NO_LLM, listFeedback(db), "all")).rejects.toThrow(/LLM_API_KEY/);
  });
  it("AI feedback: a quote not found in the cited comments fails validation; counts come from IDs, not the model", async () => {
    const rows = listFeedback(db, "E01");
    const bad = fakeLlm(() => ({ themes: [{ theme_en: "Route", theme_th: "เส้นทาง", sentiment: "request", evidence_ids: [rows[0].feedback_id], quote: "Totally invented quote", uncertainty_en: "", uncertainty_th: "" }] }));
    await expect(aiFeedbackThemes(db, bad, rows, "E01")).rejects.toThrow(/verbatim/);
    const good = fakeLlm(() => ({ themes: [{ theme_en: "Theme", theme_th: "ประเด็น", sentiment: "mixed", evidence_ids: [rows[0].feedback_id, rows[0].feedback_id], quote: rows[0].text.slice(0, 5), uncertainty_en: "", uncertainty_th: "" }] }));
    const out = await aiFeedbackThemes(db, good, rows, "E01");
    expect(out.themes[0].count).toBe(1);
    expect(good.calls[0].user).not.toMatch(/@|C0\d{3}/);
  });
  it("calendar: unknown event IDs are rejected by schema; a date for a TBD event fails validation", async () => {
    await expect(aiCalendarSuggestions(db, fakeLlm(() => ({ suggestions: [{ event_id: "E99", target_model: "XMAX", target_interest: "touring", channel: "line", rationale_en: "abcde", rationale_th: "กขคงจ", needs_date_confirmation: true }] })))).rejects.toThrow();
    await expect(aiCalendarSuggestions(db, fakeLlm(() => ({ suggestions: [{ event_id: "E01", target_model: "XMAX", target_interest: "touring", channel: "line", rationale_en: "Run it next Saturday for 11 owners.", rationale_th: "จัดวันเสาร์หน้า", needs_date_confirmation: true }] })))).rejects.toThrow(/mentions a date/);
    await expect(aiCalendarSuggestions(db, NO_LLM)).rejects.toThrow(WorkflowError);
  });
});
