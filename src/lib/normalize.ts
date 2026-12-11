// Deterministic normalization rules. No AI involved here.

export const CONSENT_VALUES = ["yes", "no", "unknown"] as const;
export type Consent = (typeof CONSENT_VALUES)[number];

const compact = (s: string) => s.toUpperCase().replace(/[^A-Z0-9]/g, "");

// Explicit, reviewable aliases only. Anything else that does not match the catalog is flagged as unknown.
const MODEL_ALIASES: Record<string, string> = {
  R15: "YZF-R15",
};

export type ModelResult =
  | { status: "empty"; model: null }
  | { status: "known"; model: string; changed: boolean }
  | { status: "unknown"; model: string };

/** Normalize a motorcycle model label against the catalog: trim, collapse spaces, case/punctuation-insensitive match. */
export function normalizeModel(raw: string | null | undefined, catalog: readonly string[]): ModelResult {
  const trimmed = (raw ?? "").replace(/\s+/g, " ").trim();
  if (!trimmed) return { status: "empty", model: null };
  const key = compact(trimmed);
  const hit = catalog.find((m) => compact(m) === key) ?? (MODEL_ALIASES[key] && catalog.includes(MODEL_ALIASES[key]) ? MODEL_ALIASES[key] : undefined);
  if (hit) return { status: "known", model: hit, changed: hit !== (raw ?? "") };
  return { status: "unknown", model: trimmed.toUpperCase() };
}

export type ConsentResult = { value: Consent; status: "valid" | "empty" | "invalid" };

/** Only explicit yes/no/unknown are accepted. Anything else becomes 'unknown' (= excluded) and is flagged. */
export function normalizeConsent(raw: string | null | undefined): ConsentResult {
  const v = (raw ?? "").trim().toLowerCase();
  if (!v) return { value: "unknown", status: "empty" };
  if ((CONSENT_VALUES as readonly string[]).includes(v)) return { value: v as Consent, status: "valid" };
  return { value: "unknown", status: "invalid" };
}

export const CHANNELS = ["email", "LINE", "Facebook"] as const;
export type Channel = (typeof CHANNELS)[number] | "unknown";

export function normalizeChannel(raw: string | null | undefined): { value: Channel; valid: boolean } {
  const v = (raw ?? "").trim().toLowerCase();
  if (!v) return { value: "unknown", valid: true };
  const hit = CHANNELS.find((c) => c.toLowerCase() === v);
  return hit ? { value: hit, valid: true } : { value: "unknown", valid: false };
}

/** Accepts ISO dates (YYYY-MM-DD) that exist on the calendar. */
export function normalizeDate(raw: string | null | undefined): { value: string | null; valid: boolean } {
  const v = (raw ?? "").trim();
  if (!v) return { value: null, valid: true };
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(v);
  if (!m) return { value: null, valid: false };
  const d = new Date(Date.UTC(+m[1], +m[2] - 1, +m[3]));
  const ok = d.getUTCFullYear() === +m[1] && d.getUTCMonth() === +m[2] - 1 && d.getUTCDate() === +m[3];
  return ok ? { value: v, valid: true } : { value: null, valid: false };
}

export function normalizeEmail(raw: string | null | undefined): { value: string | null; valid: boolean } {
  const v = (raw ?? "").trim().toLowerCase();
  if (!v) return { value: null, valid: true };
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v) ? { value: v, valid: true } : { value: null, valid: false };
}

export const CUSTOMER_ID_PATTERN = /^[A-Za-z0-9_-]{1,64}$/;
