// Deterministic checks on every draft (AI-generated or human-edited). "block" findings prevent approval.
import { mentionsDate } from "./rules";

export type Channel = "facebook" | "email" | "line";
export type DraftContent = { subject_en: string; subject_th: string; body_en: string; body_th: string };
export type GuardFinding = { severity: "block" | "warn"; code: string; field: string; en: string; th: string };
export type GuardFacts = { allowedUrls: string[]; registrationUrl: string | null; eventDate: string | null; offer: string | null };

const URL_RE = /\bhttps?:\/\/[^\s<>"'()\]]+|\bwww\.[^\s<>"'()\]]+/gi;
const OFFER_RE = /(\d+\s?%|\bdiscount|\bper\s?cent\s+off|\bfree\b|\bvoucher|\bcoupon|\bpromo(tion|code)?\b|\bspecial\s+price|\bsave\s+(thb|฿|\d)|ส่วนลด|ลดราคา|ฟรี|โปรโมชั่น|คูปอง|บัตรกำนัล|ราคาพิเศษ)/i;
const TIME_RE = /\b\d{1,2}(:\d{2})?\s?(am|pm|a\.m\.|p\.m\.)|\b\d{1,2}:\d{2}\b|\d{1,2}[.:]\d{2}\s?น\./i;
const URGENCY_BLOCK_RE = /(limited\s+time|\bhurry\b|last\s+chance|act\s+now|don'?t\s+miss\s+out|selling\s+fast|only\s+\d+\s+(seats|spots)\s+left|ด่วน|รีบ|โอกาสสุดท้าย|ก่อนหมด|หมดเขต)/i;
const URGENCY_WARN_RE = /(limited\s+(seats|spots|places)|seats\s+are\s+limited|จำนวนจำกัด|ที่นั่งจำกัด)/i;
const CUSTOMER_ID_RE = /\b[CT]\d{4}\b/;
const EMAIL_RE = /[^\s@]+@[^\s@]+\.[a-z]{2,}/i;
const PHONE_RE = /(\+66|0)\d{1,2}[-\s]?\d{3}[-\s]?\d{4}/;
const BRAND_RE = /yamaha|ยามาฮ่า/i;

const thaiDigits = (s: string) => s.replace(/[๐-๙]/g, (d) => String("๐๑๒๓๔๕๖๗๘๙".indexOf(d)));
const stripUrls = (s: string) => s.replace(URL_RE, " ");
const numbers = (s: string) => new Set((thaiDigits(stripUrls(s)).match(/\d+/g) ?? []).map((n) => String(Number(n))));
const cleanUrl = (u: string) => u.replace(/[.,;:!?]+$/, "");

export function guardDraft(channel: Channel, d: DraftContent, facts: GuardFacts): GuardFinding[] {
  const out: GuardFinding[] = [];
  const add = (severity: GuardFinding["severity"], code: string, field: string, en: string, th: string) => out.push({ severity, code, field, en, th });
  const fields: [string, string][] = [["subject_en", d.subject_en], ["subject_th", d.subject_th], ["body_en", d.body_en], ["body_th", d.body_th]];

  if (!d.body_en.trim()) add("block", "EMPTY", "body_en", "English body is empty.", "ข้อความภาษาอังกฤษว่างเปล่า");
  if (!d.body_th.trim()) add("block", "EMPTY", "body_th", "Thai body is empty.", "ข้อความภาษาไทยว่างเปล่า");
  if (channel === "email" && (!d.subject_en.trim() || !d.subject_th.trim())) add("block", "EMPTY_SUBJECT", "subject", "Email needs an English and a Thai subject.", "อีเมลต้องมีหัวเรื่องทั้งภาษาอังกฤษและไทย");

  for (const [field, text] of fields) {
    if (!text) continue;
    for (const u of text.match(URL_RE) ?? []) {
      if (!facts.allowedUrls.includes(cleanUrl(u))) add("block", "INVENTED_URL", field, `Link not supplied by the user: ${cleanUrl(u)}`, `ลิงก์ที่ไม่ได้รับจากผู้ใช้: ${cleanUrl(u)}`);
    }
    if (!facts.offer && OFFER_RE.test(text)) add("block", "INVENTED_OFFER", field, `Mentions a discount/offer, but none was supplied: "${text.match(OFFER_RE)![0]}"`, `กล่าวถึงส่วนลด/ข้อเสนอที่ไม่ได้ระบุไว้: "${text.match(OFFER_RE)![0]}"`);
    if (!facts.eventDate && mentionsDate(text)) add("block", "INVENTED_DATE", field, "Mentions a date or day, but the event date is not confirmed (use TBD).", "กล่าวถึงวันที่ แต่ยังไม่มีวันที่ยืนยัน (ให้ใช้ 'รอยืนยัน')");
    if (TIME_RE.test(text)) add("block", "INVENTED_TIME", field, `Mentions a time that was not supplied: "${text.match(TIME_RE)![0]}"`, `กล่าวถึงเวลาที่ไม่ได้ระบุไว้: "${text.match(TIME_RE)![0]}"`);
    if (URGENCY_BLOCK_RE.test(text)) add("block", "INVENTED_URGENCY", field, `Invented urgency: "${text.match(URGENCY_BLOCK_RE)![0]}"`, `สร้างความเร่งด่วนที่ไม่มีข้อมูลรองรับ: "${text.match(URGENCY_BLOCK_RE)![0]}"`);
    else if (URGENCY_WARN_RE.test(text)) add("warn", "CAPACITY_CLAIM", field, "Says seats are limited. Only state the supplied capacity.", "ระบุว่าที่นั่งจำกัด ควรระบุเฉพาะจำนวนที่นั่งที่มีข้อมูล");
    if (BRAND_RE.test(text)) add("block", "BRAND_AFFILIATION", field, "Names a manufacturer. The dealership pilot has no verified official affiliation.", "กล่าวถึงผู้ผลิต ซึ่งยังไม่มีการยืนยันความเกี่ยวข้องอย่างเป็นทางการ");
    if (CUSTOMER_ID_RE.test(text) || EMAIL_RE.test(stripUrls(text)) || PHONE_RE.test(stripUrls(text)))
      add("block", "PERSONAL_DATA", field, channel === "facebook" ? "Public post contains personal data (ID, email or phone)." : "Draft contains an ID, email or phone number.", channel === "facebook" ? "โพสต์สาธารณะมีข้อมูลส่วนบุคคล (รหัส อีเมล หรือเบอร์โทร)" : "ร่างข้อความมีรหัส อีเมล หรือเบอร์โทร");
  }
  if (channel === "facebook" && /\b(you\s+(told|said|mentioned)|based\s+on\s+your|your\s+(note|record|profile))\b|จากข้อมูลของคุณ|ที่คุณเคยบอก/i.test(d.body_en + " " + d.body_th))
    add("block", "INDIVIDUAL_REFERENCE", "body", "Public post refers to an individual's data.", "โพสต์สาธารณะอ้างอิงข้อมูลของบุคคล");

  // EN/TH parity: same link presence and same numbers.
  if (facts.registrationUrl) {
    const inEn = d.body_en.includes(facts.registrationUrl), inTh = d.body_th.includes(facts.registrationUrl);
    if (inEn !== inTh) add("block", "PARITY_LINK", "body", "The registration link is in only one language.", "ลิงก์ลงทะเบียนมีเพียงภาษาเดียว");
    else if (!inEn) add("warn", "MISSING_LINK", "body", "The registration link is not included.", "ไม่มีลิงก์ลงทะเบียน");
  }
  const nEn = numbers(d.subject_en + " " + d.body_en);
  // Thai text often writes the year in the Buddhist era (2569 = 2026 CE). Treat a BE year as equal to the CE year in English.
  const nTh = new Set([...numbers(d.subject_th + " " + d.body_th)].map((n) => { const v = Number(n); return v >= 2400 && v <= 2700 && nEn.has(String(v - 543)) ? String(v - 543) : n; }));
  const diff = [...nEn].filter((x) => !nTh.has(x)).concat([...nTh].filter((x) => !nEn.has(x)));
  if (diff.length) add("warn", "PARITY_NUMBERS", "body", `Numbers differ between English and Thai: ${[...new Set(diff)].join(", ")}`, `ตัวเลขในภาษาอังกฤษและไทยไม่ตรงกัน: ${[...new Set(diff)].join(", ")}`);
  if (channel === "line" && (d.body_en.length > 600 || d.body_th.length > 600)) add("warn", "LINE_TOO_LONG", "body", "LINE message is long (over 600 characters).", "ข้อความ LINE ยาวเกิน 600 ตัวอักษร");
  return dedupe(out);
}

function dedupe(fs: GuardFinding[]) {
  const seen = new Set<string>();
  return fs.filter((f) => { const k = `${f.code}|${f.field}|${f.en}`; if (seen.has(k)) return false; seen.add(k); return true; });
}

export const hasBlocking = (fs: GuardFinding[]) => fs.some((f) => f.severity === "block");
