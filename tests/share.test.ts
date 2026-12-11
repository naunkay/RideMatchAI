import { describe, expect, it } from "vitest";
import { bilingualText, lineShareUrl, mailtoFor, reasonLabel } from "@/lib/share";

const d = { subject_en: "Invitation", subject_th: "ขอเชิญ", body_en: "Join us\non 26 December", body_th: "ร่วมกับเรา" };

describe("draft hand-off helpers", () => {
  it("puts Thai first, then English, and encodes for email and LINE", () => {
    expect(bilingualText(d)).toBe("ร่วมกับเรา\n\n— English —\n\nJoin us\non 26 December");
    const m = new URL(mailtoFor(d));
    expect(m.protocol).toBe("mailto:");
    expect(m.searchParams.get("subject")).toBe("ขอเชิญ / Invitation");
    expect(m.searchParams.get("body")).toContain("Join us\r\non 26 December");
    expect(new URL(lineShareUrl(d)).origin).toBe("https://line.me");
    expect(new URL(lineShareUrl(d)).searchParams.get("text")).toBe(bilingualText(d));
  });
  it("labels approval-cancel reasons in both languages", () => {
    expect(reasonLabel("Event details changed after approval.")).toEqual({ en: "event details changed", th: "ข้อมูลอีเวนต์เปลี่ยน" });
    expect(reasonLabel("Draft edited (line).").en).toBe("line draft edited");
  });
});
