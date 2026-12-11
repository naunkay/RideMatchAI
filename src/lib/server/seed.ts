// Loads the starter-kit synthetic CSVs. Customers go through the same validator as user uploads.
import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import Papa from "papaparse";
import { audit, transaction, type Db } from "./db-core";
import { commitImport } from "./repo";
import { normalizeChannel } from "../normalize";

const read = (dir: string, f: string) => fs.readFileSync(path.join(dir, f), "utf8").replace(/^﻿/, "");
const rows = (dir: string, f: string) =>
  Papa.parse<Record<string, string>>(read(dir, f), { header: true, skipEmptyLines: "greedy", transformHeader: (h) => h.trim() }).data;

export const SEED_TABLES = [
  "llm_calls", "manual_metrics", "email_outbox", "analyses", "audit_log", "approvals", "drafts", "audience_decisions", "registrations", "feedback", "campaigns", "events",
  "service_records", "customers", "import_issues", "import_batches", "branches", "motorcycle_models", "settings",
];

export function resetDb(db: Db) {
  transaction(db, () => {
    for (const t of SEED_TABLES) db.exec(`DELETE FROM ${t}`);
    db.exec("DELETE FROM sqlite_sequence WHERE name IN ('audit_log','audience_decisions','import_issues','llm_calls')");
  });
}

export function opaqueId() {
  return crypto.randomBytes(9).toString("base64url");
}

export function seedDb(db: Db, dir = path.join(process.cwd(), "data", "seed")) {
  transaction(db, () => {
    const ins = (sql: string) => db.prepare(sql);
    const m = ins("INSERT INTO motorcycle_models(model, source) VALUES (?,?)");
    for (const r of rows(dir, "motorcycles.csv")) m.run(r.model.trim(), r.source);
    const b = ins("INSERT INTO branches(branch_id, name, source) VALUES (?,?,?)");
    for (const r of rows(dir, "branches.csv")) b.run(r.branch_id.trim(), r.name, r.source);
  });

  const { result, validation } = commitImport(db, read(dir, "customers.csv"), { filename: "customers.csv (starter kit seed)", defaultSource: "synthetic", actor: "seed" });
  if (!result) throw new Error(`Seed customers failed validation: ${validation.headerErrors.join("; ")}`);

  transaction(db, () => {
    const e = db.prepare("INSERT INTO events(event_id, public_id, title, model, interest, event_date, capacity, status, source) VALUES (?,?,?,?,?,?,?,?,?)");
    for (const r of rows(dir, "events.csv")) e.run(r.event_id, opaqueId(), r.title, r.model || null, r.interest || null, r.date?.trim() || null, Number(r.capacity), r.status, r.source);

    const c = db.prepare("INSERT INTO campaigns(campaign_id, event_id, title, status, contacted, contacted_provenance, cost_thb, source) VALUES (?,?,?,?,?,?,?,?)");
    for (const r of rows(dir, "campaigns.csv"))
      c.run(r.campaign_id, r.event_id, r.title, r.status, r.contacted === "" ? null : Number(r.contacted), "starter-kit synthetic value (illustrative, not an actual outcome)", r.cost_thb === "" ? null : Number(r.cost_thb), r.source);

    // Historical registrations: event-specific contact consent was not recorded in the source file, so it is stored as 0 (not given).
    const g = db.prepare("INSERT INTO registrations(registration_id, event_id, campaign_id, customer_id, channel, event_contact_consent, status, source) VALUES (?,?,?,?,?,0,?,?)");
    for (const r of rows(dir, "registrations.csv")) g.run(r.registration_id, r.event_id, r.campaign_id || null, r.customer_id || null, normalizeChannel(r.channel).value, r.status, r.source);

    const f = db.prepare("INSERT INTO feedback(feedback_id, event_id, text, source) VALUES (?,?,?,?)");
    for (const r of rows(dir, "feedback.csv")) f.run(r.feedback_id, r.event_id || null, r.text, r.source);

    const s = db.prepare("INSERT INTO service_records(service_id, customer_id, service_date, next_due_date, source) VALUES (?,?,?,?,?)");
    for (const r of rows(dir, "service_records.csv")) s.run(r.service_id, r.customer_id, r.service_date || null, r.next_due_date?.trim() || null, r.source);

    db.prepare("INSERT OR REPLACE INTO meta(key, value) VALUES ('seeded_at', ?)").run(new Date().toISOString());
    audit(db, "seed", "db.seed", undefined, undefined, { customers: result.imported, rejected: result.rejected, flagged: result.flagged });
  });
  return result;
}
