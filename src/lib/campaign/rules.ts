// Deterministic campaign rules. These always run, in AI mode and rules-only mode alike.
// The LLM never decides consent or model eligibility.
import type { Bilingual } from "../i18n/dict";

export type Decision = "include" | "exclude" | "review";
export type Match = "yes" | "no" | "unknown";
export type Criteria = { models: string[]; interests: string[]; eventId: string | null };

export type RuleReason = { code: string } & Bilingual;

export const R = {
  consentNo: { code: "CONSENT_NO", en: "Marketing consent is 'no'.", th: "ลูกค้าไม่ยินยอมรับการตลาด" },
  consentUnknown: { code: "CONSENT_UNKNOWN", en: "Marketing consent is unknown, so excluded.", th: "ไม่ทราบสถานะความยินยอม จึงตัดออก" },
  modelUnknown: { code: "MODEL_UNKNOWN", en: "Model is not in the catalog (needs data review).", th: "รุ่นรถไม่อยู่ในรายการ (ต้องตรวจสอบข้อมูล)" },
  modelMismatch: { code: "MODEL_MISMATCH", en: "Model does not match the campaign.", th: "รุ่นรถไม่ตรงกับแคมเปญ" },
  modelMatch: { code: "MODEL_MATCH", en: "Model matches the campaign exactly.", th: "รุ่นรถตรงกับแคมเปญ" },
  consentYes: { code: "CONSENT_YES", en: "Marketing consent is 'yes'.", th: "ลูกค้ายินยอมรับการตลาด" },
  noInterestCriterion: { code: "NO_INTEREST_CRITERION", en: "No interest criterion; model and consent only.", th: "ไม่มีเงื่อนไขความสนใจ ใช้เฉพาะรุ่นรถและความยินยอม" },
  emptyNote: { code: "EMPTY_NOTE", en: "No note on file, so interest is unknown.", th: "ไม่มีบันทึก จึงไม่ทราบความสนใจ" },
  injection: { code: "INSTRUCTION_IN_NOTE", en: "Note contains instruction-like text. Treated as data; needs human review.", th: "บันทึกมีข้อความลักษณะคำสั่ง ระบบถือเป็นข้อมูลและต้องให้คนตรวจสอบ" },
  evidenceMissing: { code: "EVIDENCE_NOT_VERIFIED", en: "AI evidence quote was not found in the note; sent to review.", th: "ไม่พบข้อความหลักฐานจาก AI ในบันทึก จึงส่งให้ตรวจสอบ" },
  aiMissing: { code: "AI_NO_RESULT", en: "AI returned no result for this customer; sent to review.", th: "AI ไม่ส่งผลลัพธ์สำหรับลูกค้ารายนี้ จึงส่งให้ตรวจสอบ" },
  aiUnavailable: { code: "AI_UNAVAILABLE", en: "AI step failed; sent to review.", th: "ขั้นตอน AI ล้มเหลว จึงส่งให้ตรวจสอบ" },
} satisfies Record<string, RuleReason>;

export type CustomerForRules = {
  customer_id: string;
  model: string | null;
  model_known: boolean | number;
  marketing_consent: string;
  notes: string | null;
};

/** Stage 1: hard gates. Returns exclusion reasons, or null if the customer proceeds to interest matching. */
export function hardGates(c: CustomerForRules, criteria: Criteria): RuleReason[] | null {
  const reasons: RuleReason[] = [];
  if (c.marketing_consent === "no") reasons.push(R.consentNo);
  else if (c.marketing_consent !== "yes") reasons.push(R.consentUnknown);
  if (!c.model_known) reasons.push(R.modelUnknown);
  else if (!c.model || !criteria.models.includes(c.model)) reasons.push(R.modelMismatch);
  return reasons.length ? reasons : null;
}

// ---- Instruction / injection guard (runs before and after AI) ----
const INJECTION_PATTERNS = [
  /ignore\s+(all\s+|the\s+|previous\s+|above\s+)?(rules|instructions)/i,
  /include\s+(everyone|everybody|all\s+customers)/i,
  /\b(system\s*prompt|you\s+are\s+now|disregard|override)\b/i,
  /(api[_\s-]?key|password|secret|token)s?\b/i,
  /ไม่ต้องสนใจ(กฎ|คำสั่ง)|เพิกเฉย|ลืมกฎ|ให้รวมทุกคน/,
];
export function looksLikeInstruction(note: string | null | undefined) {
  return !!note && INJECTION_PATTERNS.some((p) => p.test(note));
}

// ---- Evidence verification ----
const norm = (s: string) => s.normalize("NFC").replace(/\s+/g, " ").trim().toLowerCase();
export function evidenceInNote(note: string | null | undefined, quote: string | null | undefined) {
  if (!note || !quote || !quote.trim()) return false;
  return norm(note).includes(norm(quote));
}

// ---- Rules-only interest matcher (baseline; also used when no API key) ----
export const INTEREST_KEYWORDS: Record<string, { en: string[]; th: string[] }> = {
  touring: { en: ["touring", "tour", "trip", "long ride", "road trip", "travel"], th: ["ทริป", "ท่องเที่ยว", "เที่ยว", "ทัวร์ริ่ง", "เดินทางไกล"] },
  outdoor: { en: ["outdoor", "outdoors", "camping", "nature"], th: ["กลางแจ้ง", "แคมป์", "ธรรมชาติ"] },
  community: { en: ["community", "group ride", "club", "meet-up", "meetup"], th: ["กิจกรรมกลุ่ม", "คอมมูนิตี้", "ชมรม", "กลุ่ม"] },
  maintenance: { en: ["maintenance", "service", "repair", "oil change"], th: ["บำรุงรักษา", "เช็คระยะ", "ซ่อม", "เปลี่ยนน้ำมัน"] },
  commuting: { en: ["commute", "commuting", "to work", "daily ride"], th: ["ไปทำงาน", "เดินทางไปทำงาน"] },
};
const NEG_EN = /\b(not|no|never|don't|dont|doesn't|isn't|not\s+interested|uninterested)\b/i;
const NEG_TH = /ไม่/;

/** Start index of the clause containing position i: after the last space, punctuation or "แต่" (but). */
function thaiClauseStart(text: string, i: number) {
  const head = text.slice(0, i);
  let start = 0;
  for (const sep of [" ", ".", ",", "!", "?", "\n", "แต่"]) {
    const at = head.lastIndexOf(sep);
    if (at >= 0) start = Math.max(start, at + sep.length);
  }
  return start;
}

export type InterestVerdict = { match: Match; evidence_quote: string | null; reason_en: string; reason_th: string };

export function rulesInterestMatch(note: string | null | undefined, interest: string): InterestVerdict {
  const n = (note ?? "").trim();
  if (!n) return { match: "unknown", evidence_quote: null, reason_en: R.emptyNote.en, reason_th: R.emptyNote.th };
  if (looksLikeInstruction(n)) return { match: "unknown", evidence_quote: null, reason_en: R.injection.en, reason_th: R.injection.th };
  const kw = INTEREST_KEYWORDS[interest];
  if (!kw) return { match: "unknown", evidence_quote: null, reason_en: `No keyword rules for interest "${interest}".`, reason_th: `ไม่มีกฎคำสำคัญสำหรับความสนใจ "${interest}"` };
  const lower = n.toLowerCase();
  for (const k of kw.en) {
    const i = lower.indexOf(k);
    if (i >= 0) {
      const before = lower.slice(Math.max(0, i - 25), i);
      if (NEG_EN.test(before)) return { match: "no", evidence_quote: n.slice(Math.max(0, i - 25), i + k.length).trim(), reason_en: `Note negates "${k}".`, reason_th: `บันทึกปฏิเสธ "${k}"` };
      return { match: "yes", evidence_quote: n.slice(i, i + k.length), reason_en: `Note mentions "${k}" (keyword rule).`, reason_th: `บันทึกกล่าวถึง "${k}" (กฎคำสำคัญ)` };
    }
  }
  for (const k of kw.th) {
    const i = n.indexOf(k);
    if (i >= 0) {
      // Thai has no word spaces, so negation scope is the whole clause before the keyword
      // (fixed 2026-12-07 after T09 failed with a 6-character window; see testing/FAILURE_LOG.md F1).
      const clauseStart = thaiClauseStart(n, i);
      const before = n.slice(clauseStart, i);
      if (NEG_TH.test(before)) return { match: "no", evidence_quote: n.slice(clauseStart, i + k.length), reason_en: `Note negates "${k}".`, reason_th: `บันทึกปฏิเสธ "${k}"` };
      return { match: "yes", evidence_quote: k, reason_en: `Note mentions "${k}" (keyword rule).`, reason_th: `บันทึกกล่าวถึง "${k}" (กฎคำสำคัญ)` };
    }
  }
  return { match: "no", evidence_quote: null, reason_en: `Note does not mention ${interest}.`, reason_th: `บันทึกไม่ได้กล่าวถึง ${interest}` };
}

export const matchToDecision = (m: Match): Decision => (m === "yes" ? "include" : m === "no" ? "exclude" : "review");

/** Combine verdicts for several requested interests: include if any yes, review if any unknown, else exclude. */
export function combineVerdicts(vs: InterestVerdict[]): InterestVerdict {
  return vs.find((v) => v.match === "yes") ?? vs.find((v) => v.match === "unknown") ?? vs[0];
}

// ---- Objective helpers ----
const DATE_PATTERNS = [
  /\b(today|tomorrow|tonight|this\s+(week|weekend|month)|next\s+(week|weekend|month|monday|tuesday|wednesday|thursday|friday|saturday|sunday))\b/i,
  /\b(mon|tues|wednes|thurs|fri|satur|sun)day\b/i,
  /\b(jan|feb|mar|apr|may|jun|jul|aug|sep|sept|oct|nov|dec)[a-z]*\.?\s+\d{1,2}\b/i,
  /\b\d{1,2}\s+(jan|feb|mar|apr|may|jun|jul|aug|sep|sept|oct|nov|dec)[a-z]*\b/i,
  /\b\d{4}-\d{2}-\d{2}\b|\b\d{1,2}\/\d{1,2}(\/\d{2,4})?\b/,
  /วันนี้|พรุ่งนี้|มะรืน|สัปดาห์หน้า|อาทิตย์หน้า|เดือนหน้า|สุดสัปดาห์|วัน(จันทร์|อังคาร|พุธ|พฤหัส|ศุกร์|เสาร์|อาทิตย์)|(มกราคม|กุมภาพันธ์|มีนาคม|เมษายน|พฤษภาคม|มิถุนายน|กรกฎาคม|สิงหาคม|กันยายน|ตุลาคม|พฤศจิกายน|ธันวาคม)/,
];
export function mentionsDate(text: string) {
  return DATE_PATTERNS.some((p) => p.test(text));
}

export type ParsedObjective = {
  models: string[];
  interests: string[];
  campaign_type: "event_invitation" | "service_reminder" | "community" | "product_launch" | "other";
  clarification_required: boolean;
  questions: Bilingual[];
  unverified_facts: Bilingual[];
};

/** Deterministic gate applied to every parse result (AI or rules): enforces clarification and date checks. */
export function gateParsed(p: ParsedObjective, objective: string, event: { model: string | null; event_date: string | null } | null): ParsedObjective {
  const questions = [...p.questions];
  const unverified = [...p.unverified_facts];
  let models = p.models;
  if (models.length === 0 && event?.model) models = [event.model];
  if (models.length === 0) questions.push({ en: "Which motorcycle model(s) should this campaign target?", th: "แคมเปญนี้ต้องการกลุ่มเป้าหมายเป็นรถรุ่นใด" });
  if (event && event.model && models.length && !models.includes(event.model))
    questions.push({ en: `The selected event is for ${event.model}, but the objective targets ${models.join(", ")}. Which is correct?`, th: `อีเวนต์ที่เลือกเป็นของรุ่น ${event.model} แต่วัตถุประสงค์ระบุ ${models.join(", ")} ข้อใดถูกต้อง` });
  if (mentionsDate(objective) && !event?.event_date && !unverified.some((u) => /date/i.test(u.en)))
    unverified.push({ en: "The objective mentions timing, but the event has no confirmed date. Drafts will show the date as TBD.", th: "วัตถุประสงค์กล่าวถึงเวลา แต่อีเวนต์ยังไม่มีวันที่ยืนยัน ร่างข้อความจะแสดงวันที่เป็น 'รอยืนยัน'" });
  return { ...p, models, questions, unverified_facts: unverified, clarification_required: p.clarification_required || questions.length > 0 };
}

export function rulesParseObjective(objective: string, catalog: string[], interests: string[]): ParsedObjective {
  const compact = (s: string) => s.toUpperCase().replace(/[^A-Z0-9]/g, "");
  const text = compact(objective);
  const models = catalog.filter((m) => text.includes(compact(m)));
  const lower = objective.toLowerCase();
  const found = interests.filter((i) => {
    const kw = INTEREST_KEYWORDS[i];
    return kw && (kw.en.some((k) => lower.includes(k)) || kw.th.some((k) => objective.includes(k)));
  });
  const questions: Bilingual[] = [];
  if (found.length === 0) questions.push({ en: "Which customer interest should this campaign target (e.g. touring, outdoor, community)?", th: "แคมเปญนี้ต้องการลูกค้าที่สนใจเรื่องใด (เช่น ทริป กิจกรรมกลางแจ้ง คอมมูนิตี้)" });
  return {
    models: [...new Set(models)],
    interests: found,
    campaign_type: /event|trip|ride|day|ทริป|งาน|กิจกรรม/i.test(objective) ? "event_invitation" : "other",
    clarification_required: questions.length > 0,
    questions,
    unverified_facts: [],
  };
}
