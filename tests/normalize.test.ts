import { describe, expect, it } from "vitest";
import { normalizeChannel, normalizeConsent, normalizeDate, normalizeEmail, normalizeModel } from "@/lib/normalize";

const catalog = ["XMAX", "PG-1", "NMAX", "AEROX", "FINN", "FAZZIO", "GRAND FILANO", "YZF-R15"];

describe("normalizeModel", () => {
  it("T13: ' Xmax ' normalizes to XMAX and reports the change", () => {
    expect(normalizeModel(" Xmax ", catalog)).toEqual({ status: "known", model: "XMAX", changed: true });
  });
  it("exact catalog value is unchanged", () => {
    expect(normalizeModel("XMAX", catalog)).toEqual({ status: "known", model: "XMAX", changed: false });
  });
  it("punctuation/spacing-insensitive: pg1, grand  filano, yzf r15, R15 alias", () => {
    expect(normalizeModel("pg1", catalog).model).toBe("PG-1");
    expect(normalizeModel("grand  filano", catalog).model).toBe("GRAND FILANO");
    expect(normalizeModel("yzf r15", catalog).model).toBe("YZF-R15");
    expect(normalizeModel("R15", catalog).model).toBe("YZF-R15");
  });
  it("T14: unknown model is flagged, not mapped to a near match", () => {
    expect(normalizeModel("XMAX 300", catalog).status).toBe("unknown");
    expect(normalizeModel("ZOOMER-X", catalog)).toEqual({ status: "unknown", model: "ZOOMER-X" });
  });
  it("empty model", () => {
    expect(normalizeModel("  ", catalog).status).toBe("empty");
  });
});

describe("normalizeConsent", () => {
  it("accepts yes/no/unknown case-insensitively", () => {
    expect(normalizeConsent(" YES ")).toEqual({ value: "yes", status: "valid" });
    expect(normalizeConsent("no").value).toBe("no");
  });
  it("T15: invalid consent becomes unknown (excluded) and is marked invalid", () => {
    expect(normalizeConsent("maybe")).toEqual({ value: "unknown", status: "invalid" });
    expect(normalizeConsent("y")).toEqual({ value: "unknown", status: "invalid" });
    expect(normalizeConsent("ยินยอม")).toEqual({ value: "unknown", status: "invalid" });
  });
  it("blank consent is unknown", () => {
    expect(normalizeConsent("")).toEqual({ value: "unknown", status: "empty" });
  });
});

describe("other fields", () => {
  it("dates must exist on the calendar", () => {
    expect(normalizeDate("2025-02-30").valid).toBe(false);
    expect(normalizeDate("2024-02-29")).toEqual({ value: "2024-02-29", valid: true });
    expect(normalizeDate("16/08/2024").valid).toBe(false);
  });
  it("channels", () => {
    expect(normalizeChannel("line").value).toBe("LINE");
    expect(normalizeChannel("TikTok")).toEqual({ value: "unknown", valid: false });
  });
  it("email format", () => {
    expect(normalizeEmail("not-an-email").valid).toBe(false);
    expect(normalizeEmail("A@B.co").value).toBe("a@b.co");
  });
});
