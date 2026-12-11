import { describe, expect, it } from "vitest";
import path from "node:path";
import { openDatabase } from "@/lib/server/db-core";
import { resetDb, seedDb } from "@/lib/server/seed";
import { listCustomers, overviewStats } from "@/lib/server/repo";

const dir = path.join(__dirname, "..", "data", "seed");

describe("seed database", () => {
  const db = openDatabase(":memory:");
  const r = seedDb(db, dir);
  const s = overviewStats(db);

  it("loads every starter-kit row; all customers pass validation", () => {
    expect(r).toMatchObject({ imported: 500, rejected: 0, flagged: 0 });
    expect(s.customers.total).toBe(500);
    expect(s.events.total).toBe(12);
    expect(s.campaigns.total).toBe(20);
    expect(s.registrations.total).toBe(150);
    expect(s.feedback).toBe(100);
    expect(s.serviceRecords).toBe(1000);
  });
  it("matches the profiled distributions", () => {
    expect(Object.fromEntries(s.customers.byConsent.map((x) => [x.k, x.n]))).toEqual({ yes: 396, no: 70, unknown: 34 });
    expect(s.customers.byModel.find((x) => x.k === "XMAX")?.n).toBe(52);
  });
  it("labels everything synthetic and keeps unknowns unknown", () => {
    expect(s.customers.synthetic).toBe(500);
    expect(s.registrations.synthetic).toBe(150);
    expect(s.serviceDueKnown).toBe(0);
    expect(s.events.undated).toBe(12);
  });
  it("events get opaque public IDs distinct from internal IDs", () => {
    const ev = db.prepare("SELECT event_id, public_id FROM events").all() as { event_id: string; public_id: string }[];
    expect(new Set(ev.map((e) => e.public_id)).size).toBe(12);
    for (const e of ev) {
      expect(e.public_id).not.toContain(e.event_id);
      expect(e.public_id).toMatch(/^[A-Za-z0-9_-]{12}$/);
    }
  });
  it("filters: XMAX + consent yes + touring", () => {
    expect(listCustomers(db, { model: "XMAX", consent: "yes", interest: "touring" }).total).toBe(11);
    expect(listCustomers(db, { q: "สนใจทริป" }).total).toBe(42);
  });
  it("reset + reseed is repeatable", () => {
    resetDb(db);
    seedDb(db, dir);
    expect(overviewStats(db).customers.total).toBe(500);
  });
});
