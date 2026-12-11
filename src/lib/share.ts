// Hand-off helpers: they open the person's own app with a draft filled in. RideMatch itself sends nothing.
type Draft = { subject_en: string; subject_th: string; body_en: string; body_th: string };

export const bilingualText = (d: Draft) => [d.body_th, d.body_en].filter(Boolean).join("\n\n— English —\n\n");

export function mailtoFor(d: Draft) {
  const subject = [d.subject_th, d.subject_en].filter(Boolean).join(" / ");
  return `mailto:?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(bilingualText(d).replace(/\r?\n/g, "\r\n"))}`;
}

/** LINE's official share link: opens LINE with the text filled in; the person picks the chat and sends. */
export const lineShareUrl = (d: Draft) => `https://line.me/R/share?text=${encodeURIComponent(bilingualText(d))}`;

/** Bilingual labels for the stored (English) approval-invalidation reasons. */
const REASONS: Record<string, { en: string; th: string }> = {
  "Event details changed after approval.": { en: "event details changed", th: "ข้อมูลอีเวนต์เปลี่ยน" },
  "Audience or content changed after approval (hash mismatch).": { en: "audience or drafts changed", th: "กลุ่มเป้าหมายหรือร่างเปลี่ยน" },
  "Audience re-matched.": { en: "audience re-matched", th: "คัดเลือกกลุ่มเป้าหมายใหม่" },
  "Criteria changed.": { en: "criteria changed", th: "เงื่อนไขเปลี่ยน" },
  "Criteria re-extracted.": { en: "criteria re-extracted", th: "ดึงเงื่อนไขใหม่" },
  "Drafts regenerated.": { en: "drafts regenerated", th: "สร้างร่างใหม่" },
  "Objective or event changed.": { en: "objective or event changed", th: "วัตถุประสงค์หรืออีเวนต์เปลี่ยน" },
};
export function reasonLabel(r: string | null): { en: string; th: string } {
  if (!r) return { en: "changed", th: "มีการเปลี่ยนแปลง" };
  if (REASONS[r]) return REASONS[r];
  const draft = /^Draft edited \((\w+)\)/.exec(r);
  if (draft) return { en: `${draft[1]} draft edited`, th: `แก้ไขร่าง ${draft[1]}` };
  if (r.startsWith("Manual audience change")) return { en: "audience changed by hand", th: "แก้ไขกลุ่มเป้าหมายด้วยตนเอง" };
  return { en: r, th: r };
}
