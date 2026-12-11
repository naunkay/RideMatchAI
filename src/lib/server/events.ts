// Events and public registration. The public side never exposes customer lists or other registrants.
import crypto from "node:crypto";
import { audit, transaction, type Db } from "./db-core";
import { CHANNELS, WorkflowError, type EventRow } from "./campaigns";
import type { Channel } from "@/lib/campaign/content-guard";

export const EVENT_STATUSES = ["draft", "open", "closed", "cancelled"] as const;
export type EventStatus = (typeof EVENT_STATUSES)[number];
export type RegistrationStatus = "registered" | "waitlisted" | "cancelled";
export type EventInput = { title: string; title_th?: string | null; description?: string | null; model?: string | null; interest?: string | null; event_date?: string | null; location?: string | null; capacity: number };

const opaque = () => crypto.randomBytes(9).toString("base64url");

// ---------------- Contact normalization (duplicate prevention) ----------------
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
/** Returns a stable key for an email or Thai phone number, or null if the contact is not valid. */
export function contactKey(raw: string): string | null {
  const v = raw.trim();
  if (EMAIL.test(v)) return `e:${v.toLowerCase()}`;
  let d = v.replace(/[\s\-().]/g, "");
  if (/^\+?66\d{8,9}$/.test(d)) d = "0" + d.replace(/^\+?66/, "");
  if (/^0\d{8,9}$/.test(d)) return `p:${d}`;
  return null;
}
export function maskContact(raw: string | null) {
  if (!raw) return "—";
  if (raw.includes("@")) { const [u, dom] = raw.split("@"); return `${u.slice(0, 2)}***@${dom}`; }
  const d = raw.replace(/\D/g, "");
  return d.length >= 4 ? `***${d.slice(-4)}` : "***";
}

// ---------------- Events ----------------
export function eventStats(db: Db) {
  return db.prepare(`SELECT e.*,
      (SELECT COUNT(*) FROM registrations r WHERE r.event_id=e.event_id AND r.status='registered') AS registered,
      (SELECT COUNT(*) FROM registrations r WHERE r.event_id=e.event_id AND r.status='waitlisted') AS waitlisted,
      (SELECT COUNT(*) FROM registrations r WHERE r.event_id=e.event_id AND r.attended=1) AS attended,
      (SELECT COUNT(*) FROM registrations r WHERE r.event_id=e.event_id AND r.source='test_submission' AND r.status<>'cancelled') AS test_regs
    FROM events e ORDER BY e.event_id`).all().map((r) => ({ ...r })) as (EventRow & { description: string | null; date_source: string | null; registered: number; waitlisted: number; attended: number; test_regs: number })[];
}
export function getEventById(db: Db, id: string) {
  const e = db.prepare("SELECT * FROM events WHERE event_id=?").get(id) as (EventRow & { description: string | null; date_source: string | null }) | undefined;
  return e ? { ...e } : null;
}

function cleanEvent(input: EventInput) {
  const title = input.title.trim().slice(0, 120);
  if (!title) throw new WorkflowError("Event title is required.", 400);
  if (!Number.isInteger(input.capacity) || input.capacity < 1 || input.capacity > 5000) throw new WorkflowError("Capacity must be a whole number from 1 to 5000.", 400);
  const date = input.event_date?.trim() || null;
  if (date && (!/^\d{4}-\d{2}-\d{2}$/.test(date) || Number.isNaN(Date.parse(date)))) throw new WorkflowError("Event date must be YYYY-MM-DD, or empty for TBD.", 400);
  const t = (v?: string | null, n = 200) => v?.trim().slice(0, n) || null;
  return { title, title_th: t(input.title_th, 120), description: t(input.description, 1000), model: t(input.model, 40), interest: t(input.interest, 40), event_date: date, location: t(input.location), capacity: input.capacity };
}

export function createEvent(db: Db, input: EventInput, actor = "local-user") {
  const v = cleanEvent(input);
  const ids = db.prepare("SELECT event_id FROM events WHERE event_id GLOB 'E[0-9]*'").all() as { event_id: string }[];
  const next = Math.max(0, ...ids.map((r) => Number(r.event_id.slice(1)) || 0)) + 1;
  const id = `E${String(next).padStart(2, "0")}`;
  db.prepare(`INSERT INTO events(event_id, public_id, title, title_th, description, model, interest, event_date, location, capacity, status, source, date_source)
    VALUES (?,?,?,?,?,?,?,?,?,?, 'draft', 'app', ?)`).run(id, opaque(), v.title, v.title_th, v.description, v.model, v.interest, v.event_date, v.location, v.capacity, v.event_date ? "staff" : null);
  audit(db, actor, "event.create", "event", id, { capacity: v.capacity, dated: !!v.event_date });
  return id;
}

export function updateEvent(db: Db, id: string, input: EventInput, actor = "local-user") {
  const e = getEventById(db, id);
  if (!e) throw new WorkflowError("Event not found.", 404);
  const v = cleanEvent(input);
  const registered = (db.prepare("SELECT COUNT(*) n FROM registrations WHERE event_id=? AND status='registered'").get(id) as { n: number }).n;
  if (v.capacity < registered) throw new WorkflowError(`Capacity cannot be below the ${registered} people already registered.`, 409);
  // A date typed or kept by staff stops being a demo date once staff change it.
  const dateSource = v.event_date === e.event_date ? e.date_source : v.event_date ? "staff" : null;
  db.prepare(`UPDATE events SET title=?, title_th=?, description=?, model=?, interest=?, event_date=?, location=?, capacity=?, date_source=?, updated_at=datetime('now') WHERE event_id=?`)
    .run(v.title, v.title_th, v.description, v.model, v.interest, v.event_date, v.location, v.capacity, dateSource, id);
  const n = invalidateEventApprovals(db, id);
  audit(db, actor, "event.update", "event", id, { capacity: v.capacity, dated: !!v.event_date, approvalsInvalidated: n });
  if (v.capacity > registered) promoteWaitlist(db, id, actor);
  return { approvalsInvalidated: n };
}

/** Facts changed: approvals of campaigns that promote this event no longer cover the drafts' facts. */
function invalidateEventApprovals(db: Db, eventId: string) {
  return Number(db.prepare("UPDATE approvals SET status='invalidated', invalidated_reason='Event details changed after approval.' WHERE status='active' AND campaign_id IN (SELECT campaign_id FROM campaigns WHERE event_id=?)").run(eventId).changes);
}

// ---------------- Demo schedule ----------------
// Places the undated synthetic seed events (except E01, kept TBD to show the TBD path) on weekends so the calendar
// has something to show. Every date set here is marked date_source='demo' and shown as a demo date in the UI.
const ymd = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

export function applyDemoSchedule(db: Db, today = new Date(), actor = "local-user") {
  return transaction(db, () => {
    const rows = db.prepare("SELECT event_id FROM events WHERE source='synthetic' AND event_date IS NULL AND event_id<>'E01' AND status<>'cancelled' ORDER BY event_id").all() as { event_id: string }[];
    const sat = new Date(today.getFullYear(), today.getMonth(), today.getDate() + (((6 - today.getDay()) + 7) % 7 || 7));
    const set = db.prepare("UPDATE events SET event_date=?, date_source='demo', updated_at=datetime('now') WHERE event_id=?");
    let invalidated = 0;
    rows.forEach((r, i) => {
      const d = new Date(sat.getFullYear(), sat.getMonth(), sat.getDate() + Math.floor(i / 2) * 7 + (i % 2));
      set.run(ymd(d), r.event_id);
      invalidated += invalidateEventApprovals(db, r.event_id);
    });
    audit(db, actor, "events.demo_schedule.add", "event", undefined, { events: rows.length, approvalsInvalidated: invalidated });
    return { dated: rows.length, approvalsInvalidated: invalidated };
  });
}

// The XMAX example and guided demo use E01. Its source file has no date or place, so drafts would only say
// "to be confirmed". This gives it a demo date (date_source='demo') and a place tagged "(demo location)".
export const DEMO_LOCATION_TAG = "(demo location)";
export const DEMO_LOCATION = `Dealership showroom meeting point, Bangkok ${DEMO_LOCATION_TAG}`;

export function applyExampleEventFacts(db: Db, eventId = "E01", today = new Date(), actor = "local-user") {
  return transaction(db, () => {
    const e = getEventById(db, eventId);
    if (!e) throw new WorkflowError("Event not found.", 404);
    const setDate = !e.event_date;
    const setPlace = !e.location;
    if (!setDate && !setPlace) return { changed: false, event_date: e.event_date, location: e.location, approvalsInvalidated: 0 };
    // Third Saturday from today: far enough ahead to be a plausible trip date.
    const sat = new Date(today.getFullYear(), today.getMonth(), today.getDate() + (((6 - today.getDay()) + 7) % 7 || 7) + 14);
    const date = setDate ? ymd(sat) : e.event_date;
    const place = setPlace ? DEMO_LOCATION : e.location;
    db.prepare("UPDATE events SET event_date=?, location=?, date_source=?, updated_at=datetime('now') WHERE event_id=?").run(date, place, setDate ? "demo" : e.date_source, eventId);
    const n = invalidateEventApprovals(db, eventId);
    audit(db, actor, "event.example_facts", "event", eventId, { setDate, setPlace, approvalsInvalidated: n });
    return { changed: true, event_date: date, location: place, approvalsInvalidated: n };
  });
}

export function clearDemoSchedule(db: Db, actor = "local-user") {
  return transaction(db, () => {
    const rows = db.prepare("SELECT event_id FROM events WHERE date_source='demo'").all() as { event_id: string }[];
    let invalidated = 0;
    for (const r of rows) invalidated += invalidateEventApprovals(db, r.event_id);
    db.prepare("UPDATE events SET event_date=NULL, date_source=NULL, updated_at=datetime('now') WHERE date_source='demo'").run();
    db.prepare(`UPDATE events SET location=NULL, updated_at=datetime('now') WHERE location LIKE '%${DEMO_LOCATION_TAG}'`).run();
    audit(db, actor, "events.demo_schedule.clear", "event", undefined, { events: rows.length, approvalsInvalidated: invalidated });
    return { cleared: rows.length, approvalsInvalidated: invalidated };
  });
}

export function setEventStatus(db: Db, id: string, status: EventStatus, actor = "local-user") {
  if (!getEventById(db, id)) throw new WorkflowError("Event not found.", 404);
  db.prepare("UPDATE events SET status=?, updated_at=datetime('now') WHERE event_id=?").run(status, id);
  audit(db, actor, "event.status", "event", id, { status });
}

// ---------------- Public registration ----------------
export type PublicEvent = { title: string; title_th: string | null; description: string | null; model: string | null; event_date: string | null; demoDate: boolean; location: string | null; open: boolean; full: boolean; status: string };
/** Only the facts a member of the public needs. No counts of who registered, no names. */
export function publicEvent(db: Db, publicId: string): PublicEvent | null {
  const e = db.prepare("SELECT * FROM events WHERE public_id=?").get(publicId) as (EventRow & { description: string | null; date_source: string | null }) | undefined;
  if (!e) return null;
  const registered = (db.prepare("SELECT COUNT(*) n FROM registrations WHERE event_id=? AND status='registered'").get(e.event_id) as { n: number }).n;
  return { title: e.title, title_th: e.title_th, description: e.description, model: e.model, event_date: e.event_date, demoDate: e.date_source === "demo", location: e.location, open: e.status === "open", full: registered >= e.capacity, status: e.status };
}

/** Attribution comes from link parameters. Anything that does not check out is recorded as unknown, never guessed. */
export function resolveAttribution(db: Db, eventId: string, c?: string | null, ch?: string | null): { campaignId: string | null; channel: Channel | "unknown"; note: string | null } {
  const channel = CHANNELS.includes(ch as Channel) ? (ch as Channel) : "unknown";
  if (!c) return { campaignId: null, channel, note: ch && channel === "unknown" ? "unrecognised channel parameter" : "no campaign parameter" };
  const camp = db.prepare("SELECT campaign_id, event_id FROM campaigns WHERE campaign_id=?").get(c) as { campaign_id: string; event_id: string | null } | undefined;
  if (!camp) return { campaignId: null, channel: "unknown", note: "campaign parameter not found" };
  if (camp.event_id !== eventId) return { campaignId: null, channel: "unknown", note: "campaign promotes a different event" };
  return { campaignId: camp.campaign_id, channel, note: channel === "unknown" ? "unrecognised channel parameter" : null };
}

export type RegisterInput = { name: string; contact: string; eventConsent: boolean; c?: string | null; ch?: string | null };
export function registerPublic(db: Db, publicId: string, input: RegisterInput) {
  const e = db.prepare("SELECT * FROM events WHERE public_id=?").get(publicId) as EventRow | undefined;
  if (!e) throw new WorkflowError("Event not found.", 404);
  if (e.status !== "open") throw new WorkflowError("Registration is not open for this event.", 409, { code: "NOT_OPEN" });
  const name = input.name.trim().replace(/\s+/g, " ").slice(0, 80);
  if (!name) throw new WorkflowError("Please enter your name.", 400, { code: "NAME" });
  const key = contactKey(input.contact);
  if (!key) throw new WorkflowError("Please enter a valid email or Thai mobile number.", 400, { code: "CONTACT" });
  if (!input.eventConsent) throw new WorkflowError("Event contact consent is required to register.", 400, { code: "CONSENT" });
  const att = resolveAttribution(db, e.event_id, input.c, input.ch);

  return transaction(db, () => {
    const dup = db.prepare("SELECT registration_id, status FROM registrations WHERE event_id=? AND contact_key=?").get(e.event_id, key) as { registration_id: string; status: string } | undefined;
    if (dup && dup.status !== "cancelled") throw new WorkflowError("This contact is already registered for this event.", 409, { code: "DUPLICATE" });
    const registered = (db.prepare("SELECT COUNT(*) n FROM registrations WHERE event_id=? AND status='registered'").get(e.event_id) as { n: number }).n;
    const status: RegistrationStatus = registered >= e.capacity ? "waitlisted" : "registered";
    const id = dup?.registration_id ?? `REG-${crypto.randomBytes(5).toString("hex").toUpperCase()}`;
    if (dup) {
      db.prepare(`UPDATE registrations SET attendee_name=?, attendee_contact=?, campaign_id=?, channel=?, attribution_note=?, event_contact_consent=1, status=?, attended=NULL, updated_at=datetime('now') WHERE registration_id=?`)
        .run(name, input.contact.trim(), att.campaignId, att.channel, att.note, status, id);
    } else {
      db.prepare(`INSERT INTO registrations(registration_id, event_id, campaign_id, customer_id, attendee_name, attendee_contact, contact_key, channel, attribution_note, event_contact_consent, status, source)
        VALUES (?,?,?,NULL,?,?,?,?,?,1,?, 'test_submission')`).run(id, e.event_id, att.campaignId, name, input.contact.trim(), key, att.channel, att.note, status);
    }
    // Audit carries no name or contact.
    audit(db, "public", "registration.create", "registration", id, { eventId: e.event_id, status, campaignId: att.campaignId, channel: att.channel });
    return { registrationId: id, status };
  });
}

// ---------------- Staff actions ----------------
export function listRegistrations(db: Db, eventId: string) {
  return (db.prepare("SELECT * FROM registrations WHERE event_id=? ORDER BY CASE status WHEN 'registered' THEN 0 WHEN 'waitlisted' THEN 1 ELSE 2 END, created_at, registration_id").all(eventId) as {
    registration_id: string; campaign_id: string | null; customer_id: string | null; attendee_name: string | null; attendee_contact: string | null; channel: string; event_contact_consent: number;
    status: RegistrationStatus; attended: number | null; source: string; attribution_note: string | null; created_at: string;
  }[]).map((r) => ({ ...r, attendee_contact: maskContact(r.attendee_contact) }));
}

function getReg(db: Db, id: string) {
  const r = db.prepare("SELECT registration_id, event_id, status FROM registrations WHERE registration_id=?").get(id) as { registration_id: string; event_id: string; status: string } | undefined;
  if (!r) throw new WorkflowError("Registration not found.", 404);
  return r;
}
export function setAttendance(db: Db, id: string, attended: boolean | null, actor = "local-user") {
  const r = getReg(db, id);
  if (r.status !== "registered" && attended) throw new WorkflowError("Only registered (not waitlisted or cancelled) people can be marked as attended.", 409);
  db.prepare("UPDATE registrations SET attended=?, updated_at=datetime('now') WHERE registration_id=?").run(attended === null ? null : attended ? 1 : 0, id);
  audit(db, actor, "registration.attendance", "registration", id, { attended });
}
export function cancelRegistration(db: Db, id: string, actor = "local-user") {
  const r = getReg(db, id);
  if (r.status === "cancelled") return { promoted: null };
  return transaction(db, () => {
    db.prepare("UPDATE registrations SET status='cancelled', attended=NULL, updated_at=datetime('now') WHERE registration_id=?").run(id);
    audit(db, actor, "registration.cancel", "registration", id, {});
    return { promoted: r.status === "registered" ? promoteWaitlist(db, r.event_id, actor) : null };
  });
}
/** Moves the earliest waitlisted people into free seats. Returns the first promoted id, if any. */
function promoteWaitlist(db: Db, eventId: string, actor: string) {
  const e = db.prepare("SELECT capacity FROM events WHERE event_id=?").get(eventId) as { capacity: number };
  let first: string | null = null;
  for (;;) {
    const n = (db.prepare("SELECT COUNT(*) n FROM registrations WHERE event_id=? AND status='registered'").get(eventId) as { n: number }).n;
    if (n >= e.capacity) break;
    const w = db.prepare("SELECT registration_id FROM registrations WHERE event_id=? AND status='waitlisted' ORDER BY created_at, rowid LIMIT 1").get(eventId) as { registration_id: string } | undefined;
    if (!w) break;
    db.prepare("UPDATE registrations SET status='registered', updated_at=datetime('now') WHERE registration_id=?").run(w.registration_id);
    audit(db, actor, "registration.promoted", "registration", w.registration_id, { eventId });
    first ??= w.registration_id;
  }
  return first;
}
