// Counts shown on the audience panel. Kept pure so it can be unit-tested.
// Only CONSENT_NO / CONSENT_UNKNOWN are consent exclusions; CONSENT_YES is a pass reason that AI-excluded rows also carry.
export const CONSENT_FAIL_CODES = ["CONSENT_NO", "CONSENT_UNKNOWN"] as const;

export function countConsentExcluded(decisions: { decision: string; reasons: { code: string }[] }[]): number {
  return decisions.filter((d) => d.decision === "exclude" && d.reasons.some((r) => (CONSENT_FAIL_CODES as readonly string[]).includes(r.code))).length;
}
