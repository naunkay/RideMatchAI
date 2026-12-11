// Framework-free DB core so the seed script and tests can use it outside Next.js.
import { DatabaseSync } from "node:sqlite";
import fs from "node:fs";
import path from "node:path";

export type Db = DatabaseSync;

export function resolveDbPath(url = process.env.DATABASE_URL ?? "file:./data/ridematch.db") {
  if (url === ":memory:" || url === "file::memory:") return ":memory:";
  const p = url.startsWith("file:") ? url.slice(5) : url;
  return path.isAbsolute(p) ? p : path.join(/*turbopackIgnore: true*/ process.cwd(), p);
}

export function openDatabase(url?: string): Db {
  const file = resolveDbPath(url);
  if (file !== ":memory:") fs.mkdirSync(path.dirname(file), { recursive: true });
  const db = new DatabaseSync(file);
  db.exec("PRAGMA foreign_keys = ON; PRAGMA journal_mode = WAL; PRAGMA busy_timeout = 5000;");
  migrate(db);
  return db;
}

export const SCHEMA_VERSION = 4;

// Every table carries a stable id, timestamps and a source flag
// ('synthetic' = starter-kit demo data, 'import' = user CSV, 'app' = created in app, 'test' = demo/test action).
export function migrate(db: Db) {
  db.exec(`
CREATE TABLE IF NOT EXISTS meta (key TEXT PRIMARY KEY, value TEXT NOT NULL);

CREATE TABLE IF NOT EXISTS motorcycle_models (
  model TEXT PRIMARY KEY,
  source TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS branches (
  branch_id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  source TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS import_batches (
  batch_id TEXT PRIMARY KEY,
  filename TEXT NOT NULL,
  source TEXT NOT NULL,
  total_rows INTEGER NOT NULL,
  imported_rows INTEGER NOT NULL,
  replaced_rows INTEGER NOT NULL DEFAULT 0,
  skipped_rows INTEGER NOT NULL DEFAULT 0,
  rejected_rows INTEGER NOT NULL,
  flagged_rows INTEGER NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS import_issues (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  batch_id TEXT NOT NULL REFERENCES import_batches(batch_id) ON DELETE CASCADE,
  row_number INTEGER NOT NULL,
  customer_id TEXT,
  severity TEXT NOT NULL CHECK (severity IN ('reject','flag','duplicate')),
  field TEXT,
  code TEXT NOT NULL,
  message TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS customers (
  customer_id TEXT PRIMARY KEY,
  model TEXT,                 -- normalized model label
  model_raw TEXT,             -- value as received
  model_known INTEGER NOT NULL DEFAULT 0,
  branch_id TEXT REFERENCES branches(branch_id),
  purchase_date TEXT,
  email TEXT,
  preferred_channel TEXT NOT NULL DEFAULT 'unknown',
  marketing_consent TEXT NOT NULL DEFAULT 'unknown' CHECK (marketing_consent IN ('yes','no','unknown')),
  consent_raw TEXT,
  interest TEXT,
  notes TEXT,
  source TEXT NOT NULL,
  import_batch_id TEXT REFERENCES import_batches(batch_id),
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_customers_model ON customers(model);
CREATE INDEX IF NOT EXISTS idx_customers_consent ON customers(marketing_consent);

CREATE TABLE IF NOT EXISTS service_records (
  service_id TEXT PRIMARY KEY,
  customer_id TEXT NOT NULL REFERENCES customers(customer_id) ON DELETE CASCADE,
  service_date TEXT,
  next_due_date TEXT,         -- intentionally blank in seed data: never infer maintenance eligibility
  source TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS events (
  event_id TEXT PRIMARY KEY,
  public_id TEXT NOT NULL UNIQUE,   -- opaque id used in the public registration URL
  title TEXT NOT NULL,
  title_th TEXT,
  model TEXT,
  interest TEXT,
  event_date TEXT,                  -- NULL => shown as TBD
  location TEXT,
  capacity INTEGER NOT NULL CHECK (capacity >= 0),
  status TEXT NOT NULL,
  source TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS campaigns (
  campaign_id TEXT PRIMARY KEY,
  event_id TEXT REFERENCES events(event_id),
  title TEXT NOT NULL,
  objective TEXT,
  criteria_json TEXT,
  status TEXT NOT NULL,
  contacted INTEGER,                -- NULL = unknown; never fabricated
  contacted_provenance TEXT,
  cost_thb REAL,
  source TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS audience_decisions (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  campaign_id TEXT NOT NULL REFERENCES campaigns(campaign_id) ON DELETE CASCADE,
  customer_id TEXT NOT NULL REFERENCES customers(customer_id) ON DELETE CASCADE,
  decision TEXT NOT NULL CHECK (decision IN ('include','exclude','review')),
  rule_reasons_json TEXT NOT NULL,
  evidence_quote TEXT,
  reason_en TEXT,
  reason_th TEXT,
  decided_by TEXT NOT NULL,         -- 'rules' | 'llm' | 'human'
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  UNIQUE (campaign_id, customer_id)
);

CREATE TABLE IF NOT EXISTS drafts (
  draft_id TEXT PRIMARY KEY,
  campaign_id TEXT NOT NULL REFERENCES campaigns(campaign_id) ON DELETE CASCADE,
  channel TEXT NOT NULL CHECK (channel IN ('facebook','email','line')),
  subject_en TEXT, subject_th TEXT, body_en TEXT, body_th TEXT,
  missing_facts_json TEXT,
  generated_by TEXT NOT NULL,       -- model id or 'human'
  content_hash TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS approvals (
  approval_id TEXT PRIMARY KEY,
  campaign_id TEXT NOT NULL REFERENCES campaigns(campaign_id) ON DELETE CASCADE,
  audience_hash TEXT NOT NULL,
  content_hash TEXT NOT NULL,
  approved_by TEXT NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('active','invalidated')),
  invalidated_reason TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS registrations (
  registration_id TEXT PRIMARY KEY,
  event_id TEXT NOT NULL REFERENCES events(event_id),
  campaign_id TEXT REFERENCES campaigns(campaign_id),
  customer_id TEXT REFERENCES customers(customer_id),
  attendee_name TEXT,
  attendee_contact TEXT,
  contact_key TEXT,                 -- normalized contact for duplicate prevention
  channel TEXT NOT NULL DEFAULT 'unknown',
  event_contact_consent INTEGER NOT NULL DEFAULT 0,
  status TEXT NOT NULL,
  attended INTEGER,
  source TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE UNIQUE INDEX IF NOT EXISTS uq_reg_event_contact ON registrations(event_id, contact_key) WHERE contact_key IS NOT NULL;
CREATE UNIQUE INDEX IF NOT EXISTS uq_reg_event_customer ON registrations(event_id, customer_id) WHERE customer_id IS NOT NULL;

CREATE TABLE IF NOT EXISTS feedback (
  feedback_id TEXT PRIMARY KEY,
  event_id TEXT REFERENCES events(event_id),
  text TEXT NOT NULL,
  source TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS audit_log (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  actor TEXT NOT NULL,
  action TEXT NOT NULL,
  entity TEXT,
  entity_id TEXT,
  detail_json TEXT,                 -- never contains PII or secrets
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS settings (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL,
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);
`);
  migrateV2(db);
  migrateV3(db);
  migrateV4(db);
  db.prepare("INSERT OR REPLACE INTO meta(key, value) VALUES ('schema_version', ?)").run(String(SCHEMA_VERSION));
}

function addColumn(db: Db, table: string, col: string, ddl: string) {
  const cols = db.prepare(`PRAGMA table_info(${table})`).all() as { name: string }[];
  if (!cols.some((c) => c.name === col)) db.exec(`ALTER TABLE ${table} ADD COLUMN ${col} ${ddl}`);
}

// V2: campaign workflow + LLM call log (metadata only, never prompt or customer content).
function migrateV2(db: Db) {
  db.exec(`
CREATE TABLE IF NOT EXISTS llm_calls (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  campaign_id TEXT,
  purpose TEXT NOT NULL,            -- objective_parse | interest_match | content
  model TEXT NOT NULL,
  status TEXT NOT NULL,             -- ok | validation_error | refusal | api_error | blocked_no_key
  attempts INTEGER NOT NULL DEFAULT 1,
  latency_ms INTEGER,
  input_tokens INTEGER,
  output_tokens INTEGER,
  cache_read_tokens INTEGER,
  est_cost_usd REAL,
  error_code TEXT,
  validation_errors_json TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
`);
  addColumn(db, "campaigns", "mode", "TEXT");                      // 'ai' | 'rules_only'
  addColumn(db, "campaigns", "parse_json", "TEXT");                // last parser output (questions, unverified facts)
  addColumn(db, "campaigns", "criteria_confirmed_at", "TEXT");
  addColumn(db, "campaigns", "matched_at", "TEXT");
  addColumn(db, "campaigns", "exported_at", "TEXT");
  addColumn(db, "audience_decisions", "match_source", "TEXT");     // 'ai' | 'rules' | 'guard' | 'human'
  addColumn(db, "audience_decisions", "human_note", "TEXT");
  addColumn(db, "audience_decisions", "updated_at", "TEXT");
  addColumn(db, "drafts", "guard_findings_json", "TEXT");
  addColumn(db, "drafts", "edited", "INTEGER NOT NULL DEFAULT 0");
}

// V3: events/registration, manual metrics with provenance, email sandbox outbox, feedback/calendar analyses.
function migrateV3(db: Db) {
  db.exec(`
CREATE TABLE IF NOT EXISTS manual_metrics (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  campaign_id TEXT NOT NULL REFERENCES campaigns(campaign_id) ON DELETE CASCADE,
  metric TEXT NOT NULL CHECK (metric IN ('contacted','responded','cost_thb','contribution_per_attendee_thb')),
  value REAL NOT NULL CHECK (value >= 0),
  provenance TEXT NOT NULL,         -- where the number came from (who counted, from what record)
  entered_by TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE TABLE IF NOT EXISTS email_outbox (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  campaign_id TEXT REFERENCES campaigns(campaign_id) ON DELETE SET NULL,
  recipient_masked TEXT NOT NULL,   -- never the full address
  status TEXT NOT NULL,             -- sent | blocked | failed
  reason TEXT,
  approval_id TEXT,
  requested_by TEXT NOT NULL,
  message_id TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE TABLE IF NOT EXISTS analyses (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  kind TEXT NOT NULL,               -- feedback | calendar
  scope TEXT,                       -- event id or 'all'
  mode TEXT NOT NULL,               -- ai | rules_only
  model TEXT,
  result_json TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
`);
  addColumn(db, "registrations", "attribution_note", "TEXT");
  addColumn(db, "registrations", "updated_at", "TEXT");
  addColumn(db, "events", "description", "TEXT");
}

// V4: where an event date came from. NULL = source file, 'staff' = entered in the app, 'demo' = demo schedule button.
function migrateV4(db: Db) {
  addColumn(db, "events", "date_source", "TEXT");
  addColumn(db, "campaigns", "archived_at", "TEXT");                // hidden from lists; nothing is deleted
  addColumn(db, "campaigns", "demo_run", "INTEGER NOT NULL DEFAULT 0"); // created by the guided demo
}

export function audit(db: Db, actor: string, action: string, entity?: string, entityId?: string, detail?: unknown) {
  db.prepare("INSERT INTO audit_log(actor, action, entity, entity_id, detail_json) VALUES (?,?,?,?,?)").run(
    actor,
    action,
    entity ?? null,
    entityId ?? null,
    detail === undefined ? null : JSON.stringify(detail),
  );
}

export function transaction<T>(db: Db, fn: () => T): T {
  db.exec("BEGIN");
  try {
    const r = fn();
    db.exec("COMMIT");
    return r;
  } catch (e) {
    db.exec("ROLLBACK");
    throw e;
  }
}
