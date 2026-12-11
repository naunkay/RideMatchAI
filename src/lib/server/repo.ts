// Data access. Takes a Db so it works in Next.js, the seed script and tests alike.
import crypto from "node:crypto";
import { audit, transaction, type Db } from "./db-core";
import { validateCustomerCsv, type CustomerRecord, type ValidationResult } from "../import/customers";

export function modelCatalog(db: Db): string[] {
  return (db.prepare("SELECT model FROM motorcycle_models ORDER BY model").all() as { model: string }[]).map((r) => r.model);
}
export function branchIds(db: Db): Set<string> {
  return new Set((db.prepare("SELECT branch_id FROM branches").all() as { branch_id: string }[]).map((r) => r.branch_id));
}
export function branches(db: Db) {
  return db.prepare("SELECT branch_id, name, source FROM branches ORDER BY branch_id").all() as { branch_id: string; name: string; source: string }[];
}

function existingMap(db: Db, ids: string[]): Map<string, Partial<CustomerRecord>> {
  const m = new Map<string, Partial<CustomerRecord>>();
  const stmt = db.prepare(
    "SELECT customer_id, model, branch_id, purchase_date, email, preferred_channel, marketing_consent, interest, notes, source FROM customers WHERE customer_id = ?",
  );
  for (const id of ids) {
    const r = stmt.get(id) as Partial<CustomerRecord> | undefined;
    if (r) m.set(id, { ...r });
  }
  return m;
}

export function validateImport(db: Db, csvText: string, defaultSource = "import"): ValidationResult {
  // First pass collects ids so we only look up rows that appear in the file.
  const pre = validateCustomerCsv(csvText, { modelCatalog: modelCatalog(db), branchIds: branchIds(db), existing: new Map(), defaultSource });
  if (!pre.ok) return pre;
  const ids = pre.rows.map((r) => r.customerId).filter((x): x is string => !!x);
  return validateCustomerCsv(csvText, { modelCatalog: modelCatalog(db), branchIds: branchIds(db), existing: existingMap(db, ids), defaultSource });
}

export type CommitResult = {
  batchId: string;
  imported: number;
  replaced: number;
  skipped: number;
  rejected: number;
  flagged: number;
  total: number;
};

/**
 * Re-validates server-side, then inserts valid + flagged rows. Rows whose id already exists are skipped
 * unless their id is in replaceIds (explicit user choice). Rejected rows are never written as customers.
 */
export function commitImport(
  db: Db,
  csvText: string,
  opts: { filename: string; replaceIds?: Iterable<string>; defaultSource?: string; actor?: string },
): { validation: ValidationResult; result: CommitResult | null } {
  const validation = validateImport(db, csvText, opts.defaultSource);
  if (!validation.ok) return { validation, result: null };
  const replace = new Set(opts.replaceIds ?? []);
  const batchId = `IMP-${new Date().toISOString().replace(/[-:T.Z]/g, "").slice(0, 14)}-${crypto.randomBytes(3).toString("hex")}`;
  const source = opts.defaultSource ?? "import";

  const result = transaction(db, () => {
    db.prepare(
      "INSERT INTO import_batches(batch_id, filename, source, total_rows, imported_rows, rejected_rows, flagged_rows) VALUES (?,?,?,?,0,0,0)",
    ).run(batchId, opts.filename.slice(0, 200), source, validation.summary.total);

    const insert = db.prepare(`INSERT INTO customers
      (customer_id, model, model_raw, model_known, branch_id, purchase_date, email, preferred_channel, marketing_consent, consent_raw, interest, notes, source, import_batch_id)
      VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?)`);
    const update = db.prepare(`UPDATE customers SET model=?, model_raw=?, model_known=?, branch_id=?, purchase_date=?, email=?, preferred_channel=?,
      marketing_consent=?, consent_raw=?, interest=?, notes=?, source=?, import_batch_id=?, updated_at=datetime('now') WHERE customer_id=?`);
    const issueStmt = db.prepare(
      "INSERT INTO import_issues(batch_id, row_number, customer_id, severity, field, code, message) VALUES (?,?,?,?,?,?,?)",
    );

    let imported = 0, replaced = 0, skipped = 0, rejected = 0, flagged = 0;
    for (const row of validation.rows) {
      for (const is of row.issues) issueStmt.run(batchId, row.rowNumber, row.customerId, is.severity, is.field ?? null, is.code, is.message);
      if (row.status === "rejected" || !row.record) { rejected++; continue; }
      const r = row.record;
      const vals = [r.model, r.model_raw, r.model_known ? 1 : 0, r.branch_id, r.purchase_date, r.email, r.preferred_channel, r.marketing_consent, r.consent_raw, r.interest, r.notes, r.source, batchId] as const;
      if (row.status === "duplicate_existing") {
        if (replace.has(r.customer_id)) { update.run(...vals, r.customer_id); replaced++; }
        else skipped++;
        continue;
      }
      insert.run(r.customer_id, ...vals);
      imported++;
      if (row.status === "flagged") flagged++;
    }
    db.prepare("UPDATE import_batches SET imported_rows=?, replaced_rows=?, skipped_rows=?, rejected_rows=?, flagged_rows=? WHERE batch_id=?").run(
      imported, replaced, skipped, rejected, flagged, batchId,
    );
    // Audit holds counts only: no emails, notes or other PII.
    audit(db, opts.actor ?? "local-user", "customers.import", "import_batch", batchId, { imported, replaced, skipped, rejected, flagged, total: validation.summary.total });
    return { batchId, imported, replaced, skipped, rejected, flagged, total: validation.summary.total };
  });
  return { validation, result };
}

export type CustomerFilters = {
  q?: string;
  model?: string;
  consent?: string;
  branch?: string;
  channel?: string;
  interest?: string;
  flagged?: string; // "1" => only rows with import issues
  page?: number;
  pageSize?: number;
};

export type CustomerRow = CustomerRecord & { import_batch_id: string | null; issue_count: number; created_at: string };

export function listCustomers(db: Db, f: CustomerFilters) {
  const where: string[] = [];
  const args: (string | number)[] = [];
  if (f.q) {
    where.push("(c.customer_id LIKE ? OR c.notes LIKE ? OR c.interest LIKE ?)");
    const like = `%${f.q}%`;
    args.push(like, like, like);
  }
  if (f.model) { where.push("c.model = ?"); args.push(f.model); }
  if (f.consent) { where.push("c.marketing_consent = ?"); args.push(f.consent); }
  if (f.branch) { where.push("c.branch_id = ?"); args.push(f.branch); }
  if (f.channel) { where.push("c.preferred_channel = ?"); args.push(f.channel); }
  if (f.interest) { where.push("c.interest = ?"); args.push(f.interest); }
  const issueSub = `(SELECT COUNT(*) FROM import_issues i WHERE i.batch_id = c.import_batch_id AND i.customer_id = c.customer_id AND i.severity <> 'reject')`;
  if (f.flagged === "1") where.push(`${issueSub} > 0`);
  const w = where.length ? `WHERE ${where.join(" AND ")}` : "";
  const pageSize = Math.min(Math.max(f.pageSize ?? 25, 5), 100);
  const total = (db.prepare(`SELECT COUNT(*) n FROM customers c ${w}`).get(...args) as { n: number }).n;
  const pages = Math.max(1, Math.ceil(total / pageSize));
  const page = Math.min(Math.max(f.page ?? 1, 1), pages);
  const rows = db
    .prepare(
      `SELECT c.customer_id, c.model, c.model_raw, c.model_known, c.branch_id, c.purchase_date, c.email, c.preferred_channel, c.marketing_consent,
              c.consent_raw, c.interest, c.notes, c.source, c.import_batch_id, c.created_at, ${issueSub} AS issue_count
       FROM customers c ${w} ORDER BY c.customer_id LIMIT ? OFFSET ?`,
    )
    .all(...args, pageSize, (page - 1) * pageSize) as unknown as CustomerRow[];
  return { rows: rows.map((r) => ({ ...r, model_known: !!r.model_known })), total, page, pages, pageSize };
}

export function distinctValues(db: Db) {
  const col = (c: string) => (db.prepare(`SELECT DISTINCT ${c} v FROM customers WHERE ${c} IS NOT NULL ORDER BY ${c}`).all() as { v: string }[]).map((r) => r.v);
  return { models: col("model"), interests: col("interest"), channels: col("preferred_channel") };
}

export function recentImports(db: Db, limit = 5) {
  return db.prepare("SELECT * FROM import_batches ORDER BY created_at DESC, batch_id DESC LIMIT ?").all(limit) as {
    batch_id: string; filename: string; source: string; total_rows: number; imported_rows: number; replaced_rows: number;
    skipped_rows: number; rejected_rows: number; flagged_rows: number; created_at: string;
  }[];
}

export function importIssues(db: Db, batchId: string) {
  return db.prepare("SELECT row_number, customer_id, severity, field, code, message FROM import_issues WHERE batch_id=? ORDER BY row_number, id").all(batchId) as {
    row_number: number; customer_id: string | null; severity: string; field: string | null; code: string; message: string;
  }[];
}

export function overviewStats(db: Db) {
  const one = (sql: string, ...a: string[]) => (db.prepare(sql).get(...a) as { n: number }).n;
  const group = (sql: string) => db.prepare(sql).all() as { k: string; n: number }[];
  return {
    customers: {
      total: one("SELECT COUNT(*) n FROM customers"),
      synthetic: one("SELECT COUNT(*) n FROM customers WHERE source='synthetic'"),
      byConsent: group("SELECT marketing_consent k, COUNT(*) n FROM customers GROUP BY 1 ORDER BY 2 DESC"),
      byModel: group("SELECT COALESCE(model,'(none)') k, COUNT(*) n FROM customers GROUP BY 1 ORDER BY 2 DESC"),
      unknownModel: one("SELECT COUNT(*) n FROM customers WHERE model_known = 0"),
    },
    events: {
      total: one("SELECT COUNT(*) n FROM events"),
      undated: one("SELECT COUNT(*) n FROM events WHERE event_date IS NULL"),
      byStatus: group("SELECT status k, COUNT(*) n FROM events GROUP BY 1"),
    },
    campaigns: {
      total: one("SELECT COUNT(*) n FROM campaigns"),
      byStatus: group("SELECT status k, COUNT(*) n FROM campaigns GROUP BY 1"),
      historical: one("SELECT COUNT(*) n FROM campaigns WHERE source<>'app'"),
      historicalContacted: one("SELECT COALESCE(SUM(contacted),0) n FROM campaigns WHERE status='historical_demo'"),
    },
    registrations: {
      total: one("SELECT COUNT(*) n FROM registrations"),
      synthetic: one("SELECT COUNT(*) n FROM registrations WHERE source='synthetic'"),
      // The historical funnel is synthetic-only, so test submissions made in the app are never labelled synthetic.
      unique: one("SELECT COUNT(*) n FROM (SELECT DISTINCT event_id, COALESCE(customer_id, contact_key) FROM registrations WHERE source='synthetic')"),
      testSubmissions: one("SELECT COUNT(*) n FROM registrations WHERE source<>'synthetic' AND status<>'cancelled'"),
      // Seed rows store "LINE"/"Facebook"/"email"; app rows store lowercase. Group case-insensitively, then label.
      byChannel: group(`SELECT CASE lower(COALESCE(channel,'')) WHEN 'line' THEN 'LINE' WHEN 'facebook' THEN 'Facebook' WHEN 'email' THEN 'Email' ELSE 'unknown' END k,
        COUNT(*) n FROM registrations WHERE source='synthetic' GROUP BY 1 ORDER BY 2 DESC`),
    },
    feedback: one("SELECT COUNT(*) n FROM feedback"),
    serviceRecords: one("SELECT COUNT(*) n FROM service_records"),
    serviceDueKnown: one("SELECT COUNT(*) n FROM service_records WHERE next_due_date IS NOT NULL AND next_due_date <> ''"),
    imports: one("SELECT COUNT(*) n FROM import_batches"),
  };
}
