// Fixes after the V3 manual check (2026-12-07): Overview channel grouping and synthetic/test split, demo calendar schedule.
import { beforeEach, describe, expect, it } from "vitest";
import path from "node:path";
import { openDatabase, type Db } from "@/lib/server/db-core";
import { seedDb } from "@/lib/server/seed";
import { overviewStats } from "@/lib/server/repo";
import { approveCampaign, approvalState, confirmCriteria, createCampaign, parseObjective, runMatching, templateDrafts } from "@/lib/server/campaigns";
import { applyDemoSchedule, clearDemoSchedule, getEventById, publicEvent, registerPublic, setEventStatus, updateEvent } from "@/lib/server/events";
import type { StructuredLlm } from "@/lib/server/llm";

const dir = path.join(__dirname, "..", "data", "seed");
const NO_LLM: StructuredLlm = { available: false, model: "none", call: async () => ({ ok: false, code: "blocked_no_key", error: "no key", meta: null }) };
let db: Db;
beforeEach(() => { db = openDatabase(":memory:"); seedDb(db, dir); });
const pub = (id: string) => (db.prepare("SELECT public_id FROM events WHERE event_id=?").get(id) as { public_id: string }).public_id;
const dateOf = (id: string) => getEventById(db, id)!.event_date;

describe("Overview channel split (F3)", () => {
  it("groups channels case-insensitively into LINE / Facebook / Email / unknown", () => {
    const s = overviewStats(db);
    const keys = s.registrations.byChannel.map((c) => c.k);
    expect(new Set(keys).size).toBe(keys.length);
    for (const k of keys) expect(["LINE", "Facebook", "Email", "unknown"]).toContain(k);
    const total = s.registrations.byChannel.reduce((a, c) => a + c.n, 0);
    expect(total).toBe(s.registrations.synthetic);
  });

  it("keeps test submissions out of the synthetic funnel and counts them separately", () => {
    const before = overviewStats(db);
    setEventStatus(db, "E01", "open");
    registerPublic(db, pub("E01"), { name: "Demo Tester", contact: "demo.ab12@example.invalid", eventConsent: true, ch: "line" });
    const after = overviewStats(db);
    expect(after.registrations.unique).toBe(before.registrations.unique);
    expect(after.registrations.byChannel).toEqual(before.registrations.byChannel);
    expect(after.registrations.testSubmissions).toBe(before.registrations.testSubmissions + 1);
  });
});

describe("Demo calendar schedule", () => {
  const monday = new Date(2026, 11, 7); // Mon 7 Dec 2026

  it("dates E02–E12 on upcoming weekends, keeps E01 TBD, and marks them demo", () => {
    const r = applyDemoSchedule(db, monday);
    expect(r.dated).toBe(11);
    expect(dateOf("E01")).toBeNull();
    expect(dateOf("E02")).toBe("2026-12-12");
    expect(dateOf("E03")).toBe("2026-12-13");
    expect(dateOf("E12")).toBe("2027-01-16");
    for (const id of ["E02", "E07", "E12"]) {
      expect(getEventById(db, id)!.date_source).toBe("demo");
      const d = new Date(dateOf(id)!).getUTCDay();
      expect([0, 6]).toContain(d);
    }
    expect(publicEvent(db, pub("E02"))!.demoDate).toBe(true);
    expect(publicEvent(db, pub("E01"))!.demoDate).toBe(false);
  });

  it("is idempotent and removes only demo dates", () => {
    applyDemoSchedule(db, monday);
    expect(applyDemoSchedule(db, monday).dated).toBe(0);
    const e = getEventById(db, "E03")!;
    updateEvent(db, "E03", { title: e.title, capacity: e.capacity, model: e.model, interest: e.interest, event_date: "2027-02-06" });
    expect(getEventById(db, "E03")!.date_source).toBe("staff");
    const r = clearDemoSchedule(db);
    expect(r.cleared).toBe(10);
    expect(dateOf("E02")).toBeNull();
    expect(dateOf("E03")).toBe("2027-02-06");
  });

  it("invalidates approvals of campaigns whose event date changes", async () => {
    const id = createCampaign(db, { title: "PG-1", eventId: "E02", objective: "Invite PG-1 owners who like outdoor trips." });
    await parseObjective(db, NO_LLM, id);
    confirmCriteria(db, id, { models: ["PG-1"], interests: [] });
    await runMatching(db, NO_LLM, id);
    templateDrafts(db, id);
    approveCampaign(db, id, "Tester");
    expect(approvalState(db, id).valid).toBe(true);
    expect(applyDemoSchedule(db, monday).approvalsInvalidated).toBe(1);
    expect(approvalState(db, id).valid).toBe(false);
  });
});
