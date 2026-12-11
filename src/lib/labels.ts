// Human-readable labels for internal status codes and channel keys. Every label has EN and TH.
import type { Bilingual } from "@/lib/i18n/dict";

export const CAMPAIGN_STATUS: Record<string, Bilingual> = {
  draft: { en: "Draft", th: "ร่าง" },
  needs_clarification: { en: "Needs clarification", th: "ต้องการคำชี้แจง" },
  criteria_proposed: { en: "Criteria proposed", th: "เสนอเงื่อนไขแล้ว" },
  criteria_confirmed: { en: "Criteria confirmed", th: "ยืนยันเงื่อนไขแล้ว" },
  audience_ready: { en: "Audience ready", th: "กลุ่มเป้าหมายพร้อม" },
  approved: { en: "Approved", th: "อนุมัติแล้ว" },
  exported: { en: "Exported", th: "ส่งออกแล้ว" },
  historical_demo: { en: "Historical (synthetic)", th: "ย้อนหลัง (สังเคราะห์)" },
};
export const statusLabel = (s: string): Bilingual => CAMPAIGN_STATUS[s] ?? { en: s.replace(/_/g, " "), th: s.replace(/_/g, " ") };

const CHANNEL: Record<string, string> = { facebook: "Facebook", email: "Email", line: "LINE" };
export const channelLabel = (c: string) => CHANNEL[c.toLowerCase()] ?? c;
