// Analytics from persisted rows only. Rates and profit are shown as unavailable when a denominator or input is unknown.
import { audit, type Db } from "./db-core";
import { WorkflowError } from "./campaigns";

export const METRICS = ["contacted", "responded", "cost_thb", "contribution_per_attendee_thb"] as const;
export type Metric = (typeof METRICS)[number];
export type Valued = { value: number | null; provenance: string | null; enteredBy: string | null; at: string | null };
export type Unavailable = { value: null; reason: { en: string; th: string } };
export type Rate = { value: number } | Unavailable;

/** Registration rate = unique registrations / contacted, only when contacted is known and > 0. */
export function registrationRate(unique: number, contacted: number | null): Rate {
  if (contacted === null) return { value: null, reason: { en: "Contacted count not entered", th: "ยังไม่ได้กรอกจำนวนที่ติดต่อ" } };
  if (contacted === 0) return { value: null, reason: { en: "Contacted is 0, so a rate is undefined", th: "ติดต่อ 0 คน จึงคำนวณอัตราไม่ได้" } };
  return { value: unique / contacted };
}
/** Contribution profit = attendees x contribution per attendee - campaign cost. Not revenue. */
export function contributionProfit(attended: number, contributionPerAttendee: number | null, cost: number | null): Rate {
  if (contributionPerAttendee === null || cost === null)
    return { value: null, reason: { en: "Needs cost and contribution per attendee", th: "ต้องมีต้นทุนและกำไรส่วนเพิ่มต่อผู้เข้าร่วม" } };
  return { value: attended * contributionPerAttendee - cost };
}

export function addMetric(db: Db, campaignId: string, metric: Metric, value: number, provenance: string, enteredBy: string) {
  if (!db.prepare("SELECT 1 FROM campaigns WHERE campaign_id=?").get(campaignId)) throw new WorkflowError("Campaign not found.", 404);
  if (!Number.isFinite(value) || value < 0) throw new WorkflowError("Value must be a number ≥ 0.", 400);
  if (metric !== "cost_thb" && metric !== "contribution_per_attendee_thb" && !Number.isInteger(value)) throw new WorkflowError("Counts must be whole numbers.", 400);
  const prov = provenance.trim().slice(0, 300);
  const who = enteredBy.trim().slice(0, 80);
  if (!prov) throw new WorkflowError("Say where this number came from (provenance).", 400);
  if (!who) throw new WorkflowError("Enter your name.", 400);
  db.prepare("INSERT INTO manual_metrics(campaign_id, metric, value, provenance, entered_by) VALUES (?,?,?,?,?)").run(campaignId, metric, value, prov, who);
  audit(db, "local-user", "metric.add", "campaign", campaignId, { metric, value });
}

type Row = { campaign_id: string; title: string; status: string; source: string; event_id: string | null; event_title: string | null; contacted: number | null; cost_thb: number | null };

export function campaignAnalytics(db: Db) {
  const campaigns = db.prepare(`SELECT c.campaign_id, c.title, c.status, c.source, c.event_id, e.title AS event_title, c.contacted, c.cost_thb
    FROM campaigns c LEFT JOIN events e ON e.event_id=c.event_id WHERE c.archived_at IS NULL ORDER BY (c.source='app') DESC, c.campaign_id`).all() as Row[];
  const latest = db.prepare(`SELECT metric, value, provenance, entered_by, created_at FROM manual_metrics m WHERE campaign_id=? AND id=(SELECT MAX(id) FROM manual_metrics WHERE campaign_id=m.campaign_id AND metric=m.metric)`);
  const regs = db.prepare(`SELECT channel, status, attended, source, COALESCE(customer_id, contact_key, registration_id) AS person FROM registrations WHERE campaign_id=? AND status<>'cancelled'`);

  return campaigns.map((c) => {
    const m = Object.fromEntries((latest.all(c.campaign_id) as { metric: Metric; value: number; provenance: string; entered_by: string; created_at: string }[]).map((r) => [r.metric, { value: r.value, provenance: r.provenance, enteredBy: r.entered_by, at: r.created_at }])) as Partial<Record<Metric, Valued>>;
    // Historical seed campaigns carry synthetic contacted/cost columns. Label that provenance; never treat it as real.
    const seedVal = (v: number | null): Valued | undefined => (v !== null && c.source === "synthetic" ? { value: v, provenance: "synthetic starter-kit file (not real)", enteredBy: "seed", at: null } : undefined);
    const contacted = m.contacted ?? seedVal(c.contacted) ?? { value: null, provenance: null, enteredBy: null, at: null };
    const cost = m.cost_thb ?? seedVal(c.cost_thb) ?? { value: null, provenance: null, enteredBy: null, at: null };
    const responded = m.responded ?? { value: null, provenance: null, enteredBy: null, at: null };
    const contribution = m.contribution_per_attendee_thb ?? { value: null, provenance: null, enteredBy: null, at: null };

    const rows = regs.all(c.campaign_id) as { channel: string; status: string; attended: number | null; source: string; person: string }[];
    const unique = new Set(rows.map((r) => r.person)).size;
    const byChannel: Record<string, number> = { facebook: 0, email: 0, line: 0, unknown: 0 };
    // Seed rows store "LINE"/"Facebook"; app rows store "line"/"facebook". Compare case-insensitively.
    for (const r of rows) { const ch = (r.channel ?? "").toLowerCase(); byChannel[ch in byChannel ? ch : "unknown"]++; }
    const attended = rows.filter((r) => r.attended === 1).length;
    return {
      ...c, contacted, cost, responded, contribution, unique, byChannel, attended,
      waitlisted: rows.filter((r) => r.status === "waitlisted").length,
      testRegs: rows.filter((r) => r.source === "test_submission").length,
      syntheticRegs: rows.filter((r) => r.source === "synthetic").length,
      rate: registrationRate(unique, contacted.value),
      profit: contributionProfit(attended, contribution.value, cost.value),
    };
  });
}

/** Registrations with no campaign attribution, per event. Shown separately so unknown attribution is not hidden. */
export function unattributed(db: Db) {
  return db.prepare(`SELECT r.event_id, e.title, COUNT(*) n, GROUP_CONCAT(DISTINCT COALESCE(r.attribution_note,'no campaign parameter')) notes
    FROM registrations r JOIN events e ON e.event_id=r.event_id WHERE r.campaign_id IS NULL AND r.status<>'cancelled' GROUP BY r.event_id ORDER BY r.event_id`).all().map((r) => ({ ...r })) as
    { event_id: string; title: string; n: number; notes: string }[];
}

export function metricHistory(db: Db) {
  return db.prepare("SELECT campaign_id, metric, value, provenance, entered_by, created_at FROM manual_metrics ORDER BY id DESC LIMIT 50").all().map((r) => ({ ...r })) as
    { campaign_id: string; metric: Metric; value: number; provenance: string; entered_by: string; created_at: string }[];
}
