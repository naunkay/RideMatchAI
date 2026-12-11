import { describe, expect, it } from "vitest";
import { redactPII } from "@/lib/privacy";

describe("redactPII (masking before notes/comments are sent to the AI)", () => {
  it("masks email, Thai phone numbers, international phone, Thai ID, links, LINE IDs and customer IDs", () => {
    const r = redactPII("ชอบทริป โทร 081-234-5678 or +66 81 234 5678, mail somchai.k@example.com, LINE: somchai_99, id 1-1037-01234-56-1, see https://x.example/p, ref C0062");
    expect(r.text).not.toMatch(/081|5678|@example|somchai_99|01234|https|C0062/);
    expect(r.text).toContain("ชอบทริป");
    expect(r.masked).toMatchObject({ email: 1, link: 1, line_id: 1, thai_id: 1, customer_id: 1 });
    expect(r.masked.phone).toBe(2);
  });
  it("leaves ordinary interest notes, model names, dates and capacities unchanged", () => {
    for (const s of ["Interested in touring trips", "สนใจทริปเดินทาง ไม่สนใจกิจกรรมกลางแจ้ง", "Rode to Doi Inthanon in 2025 with 50 riders", "XMAX 300, PG-1"]) {
      expect(redactPII(s).text).toBe(s);
    }
  });
  it("masks Thai 'ไลน์' handles and @handles", () => {
    const r = redactPII("ติดต่อไลน์ somchai.bike หรือ @bikerboy");
    expect(r.text).toBe("ติดต่อ[line-id] หรือ [handle]");
  });
});
