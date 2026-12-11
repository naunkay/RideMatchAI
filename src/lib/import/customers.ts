// Customer CSV validation. Pure function: same input -> same verdicts. The server re-runs it at commit time.
import Papa from "papaparse";
import {
  CUSTOMER_ID_PATTERN,
  normalizeChannel,
  normalizeConsent,
  normalizeDate,
  normalizeEmail,
  normalizeModel,
  type Channel,
  type Consent,
} from "../normalize";

export const REQUIRED_HEADERS = ["customer_id", "model", "marketing_consent"] as const;
export const OPTIONAL_HEADERS = ["branch_id", "purchase_date", "email", "preferred_channel", "interest", "notes", "source"] as const;
export const MAX_ROWS = 20000;
export const MAX_NOTE_LENGTH = 1000;

export type IssueSeverity = "reject" | "flag" | "duplicate";
export type Issue = { severity: IssueSeverity; field?: string; code: string; message: string };

export type CustomerRecord = {
  customer_id: string;
  model: string | null;
  model_raw: string | null;
  model_known: boolean;
  branch_id: string | null;
  purchase_date: string | null;
  email: string | null;
  preferred_channel: Channel;
  marketing_consent: Consent;
  consent_raw: string | null;
  interest: string | null;
  notes: string | null;
  source: string;
};

export type RowStatus = "valid" | "flagged" | "rejected" | "duplicate_existing";

export type ValidatedRow = {
  rowNumber: number; // 1-based data row number (header excluded); spreadsheet row = rowNumber + 1
  customerId: string | null;
  status: RowStatus;
  issues: Issue[];
  record: CustomerRecord | null;
  existing?: Partial<CustomerRecord> | null;
};

export type ValidationResult = {
  ok: boolean;
  headerErrors: string[];
  unknownHeaders: string[];
  rows: ValidatedRow[];
  summary: { total: number; valid: number; flagged: number; rejected: number; duplicates: number };
};

export type ValidationContext = {
  modelCatalog: readonly string[];
  branchIds: ReadonlySet<string>;
  existing: ReadonlyMap<string, Partial<CustomerRecord>>;
  defaultSource?: string;
};

export function validateCustomerCsv(text: string, ctx: ValidationContext): ValidationResult {
  const parsed = Papa.parse<Record<string, string>>(text.replace(/^﻿/, ""), {
    header: true,
    skipEmptyLines: "greedy",
    transformHeader: (h) => h.replace(/^﻿/, "").trim().toLowerCase(),
  });
  const headers = parsed.meta.fields ?? [];
  const headerErrors: string[] = [];
  for (const h of REQUIRED_HEADERS) if (!headers.includes(h)) headerErrors.push(`Missing required column "${h}"`);
  const known = new Set<string>([...REQUIRED_HEADERS, ...OPTIONAL_HEADERS]);
  const unknownHeaders = headers.filter((h) => !known.has(h));
  if (parsed.data.length > MAX_ROWS) headerErrors.push(`File has ${parsed.data.length} rows; the limit is ${MAX_ROWS}.`);

  const empty = { total: 0, valid: 0, flagged: 0, rejected: 0, duplicates: 0 };
  if (headerErrors.length) return { ok: false, headerErrors, unknownHeaders, rows: [], summary: empty };

  const seenInFile = new Map<string, number>();
  const rows: ValidatedRow[] = parsed.data.map((raw, i) => validateRow(raw, i + 1, ctx, seenInFile));

  const summary = {
    total: rows.length,
    valid: rows.filter((r) => r.status === "valid").length,
    flagged: rows.filter((r) => r.status === "flagged").length,
    rejected: rows.filter((r) => r.status === "rejected").length,
    duplicates: rows.filter((r) => r.status === "duplicate_existing").length,
  };
  return { ok: true, headerErrors, unknownHeaders, rows, summary };
}

function validateRow(raw: Record<string, string>, rowNumber: number, ctx: ValidationContext, seen: Map<string, number>): ValidatedRow {
  const issues: Issue[] = [];
  const get = (k: string) => (raw[k] ?? "").toString();
  const id = get("customer_id").trim();

  if (!id) {
    return { rowNumber, customerId: null, status: "rejected", record: null, issues: [{ severity: "reject", field: "customer_id", code: "MISSING_ID", message: "Missing customer_id; row rejected." }] };
  }
  if (!CUSTOMER_ID_PATTERN.test(id)) {
    return { rowNumber, customerId: id, status: "rejected", record: null, issues: [{ severity: "reject", field: "customer_id", code: "INVALID_ID", message: "customer_id may only contain letters, digits, '-' or '_' (max 64)." }] };
  }
  const firstRow = seen.get(id);
  if (firstRow !== undefined) {
    return { rowNumber, customerId: id, status: "rejected", record: null, issues: [{ severity: "reject", field: "customer_id", code: "DUPLICATE_IN_FILE", message: `Duplicate customer_id; first seen at data row ${firstRow}. Later row rejected.` }] };
  }
  seen.set(id, rowNumber);

  const model = normalizeModel(get("model"), ctx.modelCatalog);
  if (model.status === "empty") issues.push({ severity: "flag", field: "model", code: "MISSING_MODEL", message: "No model; customer will not match any model-based campaign." });
  else if (model.status === "unknown") issues.push({ severity: "flag", field: "model", code: "UNKNOWN_MODEL", message: `Model "${model.model}" is not in the catalog; it will not match campaigns until reviewed.` });
  else if (model.changed) issues.push({ severity: "flag", field: "model", code: "MODEL_NORMALIZED", message: `Model "${get("model")}" normalized to "${model.model}".` });

  const consent = normalizeConsent(get("marketing_consent"));
  if (consent.status === "empty") issues.push({ severity: "flag", field: "marketing_consent", code: "CONSENT_MISSING", message: "Consent blank; stored as unknown and excluded from campaigns." });
  if (consent.status === "invalid") issues.push({ severity: "flag", field: "marketing_consent", code: "CONSENT_INVALID", message: `Consent value "${get("marketing_consent").trim()}" is not yes/no/unknown; stored as unknown and excluded.` });

  let branch: string | null = get("branch_id").trim() || null;
  if (branch && !ctx.branchIds.has(branch)) {
    issues.push({ severity: "flag", field: "branch_id", code: "UNKNOWN_BRANCH", message: `Branch "${branch}" not found; branch left empty.` });
    branch = null;
  }

  const date = normalizeDate(get("purchase_date"));
  if (!date.valid) issues.push({ severity: "flag", field: "purchase_date", code: "INVALID_DATE", message: `Purchase date "${get("purchase_date").trim()}" is not a valid YYYY-MM-DD date; left empty.` });

  const email = normalizeEmail(get("email"));
  if (!email.valid) issues.push({ severity: "flag", field: "email", code: "INVALID_EMAIL", message: "Email format invalid; left empty." });

  const channel = normalizeChannel(get("preferred_channel"));
  if (!channel.valid) issues.push({ severity: "flag", field: "preferred_channel", code: "UNKNOWN_CHANNEL", message: `Channel "${get("preferred_channel").trim()}" is not email/LINE/Facebook; stored as unknown.` });

  let notes = get("notes").trim() || null;
  if (notes && notes.length > MAX_NOTE_LENGTH) {
    issues.push({ severity: "flag", field: "notes", code: "NOTE_TRUNCATED", message: `Note longer than ${MAX_NOTE_LENGTH} characters; truncated.` });
    notes = notes.slice(0, MAX_NOTE_LENGTH);
  }

  const record: CustomerRecord = {
    customer_id: id,
    model: model.model,
    model_raw: get("model") || null,
    model_known: model.status === "known",
    branch_id: branch,
    purchase_date: date.value,
    email: email.value,
    preferred_channel: channel.value,
    marketing_consent: consent.value,
    consent_raw: get("marketing_consent") || null,
    interest: get("interest").trim().toLowerCase() || null,
    notes,
    source: get("source").trim() || ctx.defaultSource || "import",
  };

  const existing = ctx.existing.get(id);
  if (existing) {
    issues.push({ severity: "duplicate", field: "customer_id", code: "DUPLICATE_EXISTING", message: "customer_id already exists. Skipped unless you choose to replace it." });
    return { rowNumber, customerId: id, status: "duplicate_existing", record, issues, existing };
  }
  return { rowNumber, customerId: id, status: issues.length ? "flagged" : "valid", record, issues };
}

/** Fields that differ between an incoming record and the stored one (for duplicate review). Email is masked. */
export function diffRecord(incoming: CustomerRecord, existing: Partial<CustomerRecord>) {
  const fields = ["model", "branch_id", "purchase_date", "email", "preferred_channel", "marketing_consent", "interest", "notes"] as const;
  return fields
    .filter((f) => (incoming[f] ?? null) !== (existing[f] ?? null))
    .map((f) => ({ field: f, before: f === "email" ? maskEmail(existing[f] as string | null) : (existing[f] ?? null), after: f === "email" ? maskEmail(incoming[f]) : incoming[f] }));
}

export function maskEmail(e: string | null | undefined) {
  if (!e) return null;
  const [u, d] = e.split("@");
  return `${u.slice(0, 2)}***@${d ?? ""}`;
}
