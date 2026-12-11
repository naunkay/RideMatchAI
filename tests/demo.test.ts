// Guided demo loop (rules-only, no network) and campaign archiving.
import { beforeEach, describe, expect, it } from "vitest";
import path from "node:path";
import { openDatabase, type Db } from "@/lib/server/db-core";
import { seedDb } from "@/lib/server/seed";
import type { StructuredLlm } from "@/lib/server/llm";
import { createCampaign, listCampaigns, setArchived, approvalState } from "@/lib/server/campaigns";
import { campaignAnalytics } from "@/lib/server/analytics";
import { DEMO_STEPS, STEP_INFO, demoStatus, runDemoAll, runDemoStep, startDemo } from "@/lib/server/demo";
import { applyExampleEventFacts, clearDemoSchedule, getEventById, updateEvent } from "@/lib/server/events";
import { getDrafts } from "@/lib/server/campaigns";

const dir = path.join(__dirname, "..", "data", "seed");
const NO_LLM: StructuredLlm = { available: false, model: "none", call: async () => ({ ok: false, code: "blocked_no_key", error: "no key", meta: null }) };
let db: Db;
beforeEach(() => { db = openDatabase(":memory:"); seedDb(db, dir); });

describe("guided demo", () => {
  it("runs the whole loop rules-only and ends with labelled demo data", async () => {
    const r = await runDemoAll(db, NO_LLM);
    expect(r.ran.map((x) => x.step)).toEqual([...DEMO_STEPS]);
    const s = demoStatus(db, false);
    expect(s.next).toBeNull();
    expect(s.mode).toBe("rules");
    const id = s.campaignId!;
    expect(approvalState(db, id).valid).toBe(true);
    const regs = db.prepare("SELECT attendee_name, attendee_contact, channel, attended, source FROM registrations WHERE campaign_id=? ORDER BY attendee_name").all(id) as { attendee_name: string; attendee_contact: string; channel: string; attended: number; source: string }[];
    expect(regs.map((x) => x.channel)).toEqual(["facebook", "line", "email"]);
    for (const x of regs) { expect(x.attendee_name).toMatch(/\(simulated\)$/); expect(x.attendee_contact).toMatch(/@example\.invalid$/); expect(x.source).toBe("test_submission"); }
    expect(regs.map((x) => x.attended)).toEqual([1, 1, 0]);
    const a = campaignAnalytics(db).find((c) => c.campaign_id === id)!;
    expect(a.unique).toBe(3);
    expect(a.attended).toBe(2);
    expect(a.contacted.provenance).toMatch(/^DEMO/);
    expect(a.rate.value).not.toBeNull();
    expect(a.profit.value).toBe(2 * 500 - 1500);
  });

  it("enforces step order and refuses AI mode without a key", async () => {
    expect(() => startDemo(db, "ai", false)).toThrow(/LLM_API_KEY/);
    startDemo(db, "rules", false);
    await expect(runDemoStep(db, NO_LLM, "match")).rejects.toThrow(/in order/);
  });

  it("a new run archives the previous demo campaign without deleting it", () => {
    const first = startDemo(db, "rules", false);
    const second = startDemo(db, "rules", false);
    expect(listCampaigns(db).some((c) => c.campaign_id === first)).toBe(false);
    expect(listCampaigns(db, { archived: true }).some((c) => c.campaign_id === first)).toBe(true);
    expect(demoStatus(db, false).campaignId).toBe(second);
  });
});

describe("example event facts", () => {
  it("gives E01 a labelled demo date and place, and drafts state them", async () => {
    await runDemoAll(db, NO_LLM);
    const e = getEventById(db, "E01")!;
    expect(e.event_date).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    expect(e.date_source).toBe("demo");
    expect(e.location).toMatch(/\(demo location\)$/);
    const fb = getDrafts(db, demoStatus(db, false).campaignId!).find((d) => d.channel === "facebook")!;
    expect(fb.body_en).toContain(e.event_date!);
    expect(fb.body_en).toContain("(demo location)");
  });

  it("third Saturday from today, never overwrites staff facts, and is cleared with the demo schedule", () => {
    const r = applyExampleEventFacts(db, "E01", new Date(2026, 11, 7));
    expect(r.event_date).toBe("2026-12-26");
    const e = getEventById(db, "E01")!;
    updateEvent(db, "E01", { title: e.title, capacity: e.capacity, model: e.model, interest: e.interest, event_date: "2027-01-30", location: "Real place" });
    expect(applyExampleEventFacts(db, "E01").changed).toBe(false);
    expect(getEventById(db, "E01")!.location).toBe("Real place");
    applyExampleEventFacts(db, "E02", new Date(2026, 11, 7));
    clearDemoSchedule(db);
    expect(getEventById(db, "E02")!.event_date).toBeNull();
    expect(getEventById(db, "E02")!.location).toBeNull();
    expect(getEventById(db, "E01")!.event_date).toBe("2027-01-30");
  });
});

describe("archive", () => {
  it("hides and restores app campaigns only", () => {
    const id = createCampaign(db, { title: "Test", eventId: "E01", objective: "Invite XMAX owners." });
    setArchived(db, id, true);
    expect(listCampaigns(db).some((c) => c.campaign_id === id)).toBe(false);
    expect(campaignAnalytics(db).some((c) => c.campaign_id === id)).toBe(false);
    setArchived(db, id, false);
    expect(listCampaigns(db).some((c) => c.campaign_id === id)).toBe(true);
    expect(() => setArchived(db, "M01", true)).toThrow(/read-only|created in the app/);
  });
});

describe("guided demo step links", () => {
  it("step 8 opens the public sign-up page; registration and attendance are one step", () => {
    expect(STEP_INFO.open.href(null, "abc123")).toBe("/r/abc123");
    expect(DEMO_STEPS).toHaveLength(10);
    expect(DEMO_STEPS).not.toContain("attend");
  });
});

