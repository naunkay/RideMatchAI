import { describe, it, expect } from "vitest";
import { countConsentExcluded } from "@/lib/campaign/audience-counts";

const yes = { code: "CONSENT_YES" }, match = { code: "MODEL_MATCH" };
describe("audience panel consent count (2026-12-11 fix)", () => {
  it("does not count AI-excluded owners who consented", () => {
    const ds = [
      { decision: "exclude", reasons: [yes, match] },            // AI judged not interested
      { decision: "exclude", reasons: [{ code: "CONSENT_NO" }] },
      { decision: "exclude", reasons: [{ code: "CONSENT_UNKNOWN" }] },
      { decision: "include", reasons: [yes, match] },
    ];
    expect(countConsentExcluded(ds)).toBe(2);
  });
});
