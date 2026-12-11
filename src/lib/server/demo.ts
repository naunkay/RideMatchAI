// Guided demo: runs the real campaign → registration → analytics loop step by step on one labelled demo campaign.
// Every step calls the same functions as the UI. Simulated registrations are stored as test submissions with
// "(simulated)" names and .invalid addresses, and demo numbers carry a DEMO provenance. Nothing contacts anyone.
import { audit, type Db } from "./db-core";
import type { StructuredLlm } from "./llm";
import {
  approvalBlockers, approvalState, approveCampaign, confirmCriteria, createCampaign, exportAudience, generateDrafts, getDrafts, parseCriteria,
  parseObjective, runMatching, setArchived, templateDrafts, WorkflowError, type CampaignRow,
} from "./campaigns";
import { applyExampleEventFacts, registerPublic, setAttendance, setEventStatus } from "./events";
import { addMetric } from "./analytics";
import type { Bilingual } from "@/lib/i18n/dict";

export const DEMO_EVENT = "E01";
export const DEMO_OBJECTIVE = "Invite existing XMAX owners who are interested in touring to join our group riding trip.";
const APPROVER = "Demo Manager";
const KEY_ID = "demo_campaign_id";
const KEY_MODE = "demo_mode";

export const DEMO_STEPS = ["create", "parse", "confirm", "match", "drafts", "approve", "export", "open", "register", "metrics"] as const;
export type DemoStep = (typeof DEMO_STEPS)[number];
export type DemoMode = "ai" | "rules";

export const STEP_INFO: Record<DemoStep, { title: Bilingual; detail: Bilingual; href: (id: string | null, publicId?: string | null) => string }> = {
  create: { title: { en: "Create the campaign", th: "สร้างแคมเปญ" }, detail: { en: "XMAX Touring Trip for event E01, with the objective written in plain English. If E01 has no date or place, it gets a demo date and a place tagged \"(demo location)\".", th: "XMAX Touring Trip สำหรับอีเวนต์ E01 พร้อมวัตถุประสงค์เป็นภาษาธรรมดา หาก E01 ยังไม่มีวันที่หรือสถานที่ จะได้วันที่ตัวอย่างและสถานที่ที่มีป้าย \"(demo location)\"" }, href: () => "/campaigns" },
  parse: { title: { en: "Extract criteria from the objective", th: "ดึงเงื่อนไขจากวัตถุประสงค์" }, detail: { en: "AI (or keyword rules) proposes models and interests. Nothing is decided yet.", th: "AI (หรือกฎคำสำคัญ) เสนอรุ่นรถและความสนใจ ยังไม่มีการตัดสินใจ" }, href: (id) => `/campaigns/${id}` },
  confirm: { title: { en: "Confirm the criteria", th: "ยืนยันเงื่อนไข" }, detail: { en: "The proposed criteria are accepted as they are. A person would review them here.", th: "ยอมรับเงื่อนไขที่เสนอตามเดิม ปกติคนจะตรวจทานที่ขั้นนี้" }, href: (id) => `/campaigns/${id}` },
  match: { title: { en: "Match the audience", th: "คัดเลือกกลุ่มเป้าหมาย" }, detail: { en: "Consent and model are checked by rules. Interest is judged from notes with quoted evidence.", th: "ตรวจความยินยอมและรุ่นรถด้วยกฎ ส่วนความสนใจพิจารณาจากบันทึกพร้อมหลักฐาน" }, href: (id) => `/campaigns/${id}#audience-title` },
  drafts: { title: { en: "Write Facebook, email and LINE drafts", th: "เขียนร่าง Facebook อีเมล และ LINE" }, detail: { en: "Thai and English side by side. A content check blocks invented offers, dates and links.", th: "ไทยและอังกฤษคู่กัน ระบบตรวจเนื้อหาบล็อกส่วนลด วันที่ และลิงก์ที่แต่งขึ้น" }, href: (id) => `/campaigns/${id}#drafts-title` },
  approve: { title: { en: "Approve (as Demo Manager)", th: "อนุมัติ (ในนาม Demo Manager)" }, detail: { en: "Approval is blocked if any check fails, and any later change cancels it.", th: "อนุมัติไม่ได้หากมีการตรวจไม่ผ่าน และการแก้ไขภายหลังจะยกเลิกการอนุมัติ" }, href: (id) => `/campaigns/${id}#approval-title` },
  export: { title: { en: "Export the audience", th: "ส่งออกกลุ่มเป้าหมาย" }, detail: { en: "Consent is rechecked against live records. Exporting does not contact anyone.", th: "ตรวจความยินยอมซ้ำกับข้อมูลล่าสุด การส่งออกไม่ได้ติดต่อใคร" }, href: (id) => `/campaigns/${id}#approval-title` },
  open: { title: { en: "Open registration for E01", th: "เปิดรับลงทะเบียน E01" }, detail: { en: "The public sign-up page starts accepting registrations. Open shows the page a customer sees.", th: "หน้าลงทะเบียนสาธารณะเริ่มรับผู้สมัคร กด เปิด เพื่อดูหน้าที่ลูกค้าเห็น" }, href: (_id, pub) => (pub ? `/r/${pub}` : `/events/${DEMO_EVENT}`) },
  register: { title: { en: "Simulate 3 registrations and record attendance", th: "จำลองการลงทะเบียน 3 รายการและบันทึกการเข้าร่วม" }, detail: { en: "One rider each via the Facebook, LINE and email links, through the real public form logic (stored as test submissions named \"(simulated)\"). Then two attend and one does not show.", th: "ช่องทางละ 1 คนผ่านลิงก์ Facebook, LINE และอีเมล ด้วยตรรกะฟอร์มสาธารณะจริง (เก็บเป็นข้อมูลทดสอบชื่อ \"(simulated)\") จากนั้น 2 คนมาร่วม 1 คนไม่มา" }, href: () => `/events/${DEMO_EVENT}` },
  metrics: { title: { en: "Enter demo cost and contact numbers", th: "กรอกต้นทุนและจำนวนที่ติดต่อ (ตัวอย่าง)" }, detail: { en: "Marked DEMO. Contacted = exported audience size (an assumption); cost 1,500 THB; contribution 500 THB per attendee.", th: "มีป้าย DEMO ติดต่อแล้ว = จำนวนที่ส่งออก (สมมติฐาน) ต้นทุน 1,500 บาท กำไรส่วนเพิ่ม 500 บาทต่อผู้เข้าร่วม" }, href: () => "/analytics" },
};

const setting = (db: Db, key: string) => (db.prepare("SELECT value FROM settings WHERE key=?").get(key) as { value: string } | undefined)?.value ?? null;
const putSetting = (db: Db, key: string, value: string) =>
  db.prepare("INSERT INTO settings(key, value) VALUES (?,?) ON CONFLICT(key) DO UPDATE SET value=excluded.value, updated_at=datetime('now')").run(key, value);

function demoCampaign(db: Db) {
  const id = setting(db, KEY_ID);
  return id ? ((db.prepare("SELECT * FROM campaigns WHERE campaign_id=?").get(id) as (CampaignRow & { archived_at: string | null }) | undefined) ?? null) : null;
}
const demoRegs = (db: Db, id: string) =>
  db.prepare("SELECT registration_id, status, attended FROM registrations WHERE campaign_id=? AND source='test_submission' AND attendee_name LIKE '%(simulated)' ORDER BY attendee_name").all(id) as
    { registration_id: string; status: string; attended: number | null }[];

export function demoStatus(db: Db, aiAvailable: boolean) {
  const c = demoCampaign(db);
  const id = c?.campaign_id ?? null;
  const mode: DemoMode = (setting(db, KEY_MODE) as DemoMode | null) ?? (aiAvailable ? "ai" : "rules");
  const regs = id ? demoRegs(db, id) : [];
  const event = db.prepare("SELECT status FROM events WHERE event_id=?").get(DEMO_EVENT) as { status: string } | undefined;
  const done: Record<DemoStep, boolean> = {
    create: !!c,
    parse: !!c?.parse_json,
    confirm: !!c?.criteria_confirmed_at,
    match: !!c?.matched_at,
    drafts: !!id && getDrafts(db, id).length === 3,
    approve: !!id && (approvalState(db, id).valid || !!c?.exported_at),
    export: !!c?.exported_at,
    open: event?.status === "open",
    register: regs.length >= 3 && regs.every((r) => r.attended !== null || r.status !== "registered"),
    metrics: !!id && !!db.prepare("SELECT 1 FROM manual_metrics WHERE campaign_id=? AND metric='contacted'").get(id),
  };
  const next = DEMO_STEPS.find((s) => !done[s]) ?? null;
  return { campaignId: id, title: c?.title ?? null, status: c?.status ?? null, archived: !!c?.archived_at, mode, done, next, regs: regs.length };
}

/** Starts a fresh demo run. The previous demo campaign is archived (hidden, not deleted). */
export function startDemo(db: Db, mode: DemoMode, aiAvailable: boolean) {
  if (mode === "ai" && !aiAvailable) throw new WorkflowError("AI mode needs LLM_API_KEY. Choose rules-only.", 409);
  const prev = demoCampaign(db);
  if (prev && !prev.archived_at) setArchived(db, prev.campaign_id, true, "demo");
  applyExampleEventFacts(db, DEMO_EVENT, new Date(), "demo");
  const id = createCampaign(db, { title: "XMAX Touring Trip (guided demo)", eventId: DEMO_EVENT, objective: DEMO_OBJECTIVE }, "demo");
  db.prepare("UPDATE campaigns SET demo_run=1 WHERE campaign_id=?").run(id);
  putSetting(db, KEY_ID, id);
  putSetting(db, KEY_MODE, mode);
  audit(db, "demo", "demo.start", "campaign", id, { mode });
  return id;
}

export async function runDemoStep(db: Db, llm: StructuredLlm, step: DemoStep): Promise<{ step: DemoStep; note?: string }> {
  const st = demoStatus(db, llm.available);
  if (step === "create") { startDemo(db, st.mode, llm.available); return { step }; }
  const id = st.campaignId;
  if (!id) throw new WorkflowError("Start a demo run first.", 409);
  if (st.next !== step) throw new WorkflowError(`Steps run in order. Next step is "${st.next ?? "none"}".`, 409);
  const rulesOnly = st.mode === "rules";
  switch (step) {
    case "parse":
      await parseObjective(db, llm, id, { rulesOnly });
      return { step };
    case "confirm": {
      const c = db.prepare("SELECT * FROM campaigns WHERE campaign_id=?").get(id) as CampaignRow;
      const crit = parseCriteria(c);
      if (c.status === "needs_clarification" || !crit?.models.length)
        throw new WorkflowError("The objective needs clarification, so the demo stops here. Open the campaign to set the criteria by hand.", 409);
      confirmCriteria(db, id, { models: crit.models, interests: crit.interests }, "demo");
      return { step };
    }
    case "match":
      await runMatching(db, llm, id, { rulesOnly }, "demo");
      return { step };
    case "drafts": {
      applyExampleEventFacts(db, DEMO_EVENT, new Date(), "demo"); // runs started before this existed
      if (rulesOnly) { templateDrafts(db, id, "demo"); return { step, note: "fact template (no AI)" }; }
      const r = await generateDrafts(db, llm, id, "demo");
      return { step, note: r.warning ?? undefined };
    }
    case "approve": {
      const b = approvalBlockers(db, id);
      if (b.length) throw new WorkflowError(`Approval is blocked: ${b.map((x) => x.en).join(" ")} Open the campaign to fix this.`, 409);
      approveCampaign(db, id, APPROVER, "demo");
      return { step };
    }
    case "export": {
      const r = exportAudience(db, id, "demo");
      return { step, note: `${r.exported} rows exported, ${r.dropped.length} dropped at recheck` };
    }
    case "open":
      setEventStatus(db, DEMO_EVENT, "open", "demo");
      return { step };
    case "register": {
      const pub = (db.prepare("SELECT public_id FROM events WHERE event_id=?").get(DEMO_EVENT) as { public_id: string }).public_id;
      const tag = id.slice(-4).toLowerCase();
      const have = demoRegs(db, id).length;
      const riders = [["A", "facebook"], ["B", "line"], ["C", "email"]] as const;
      for (const [n, ch] of riders.slice(have))
        registerPublic(db, pub, { name: `Demo Rider ${n} (simulated)`, contact: `demo.${tag}.${ch}@example.invalid`, eventConsent: true, c: id, ch });
      // Then record attendance: the first two riders (by name) attended, the third did not show.
      demoRegs(db, id).filter((r) => r.status === "registered").forEach((r, i) => setAttendance(db, r.registration_id, i < 2, "demo"));
      return { step };
    }
    case "metrics": {
      const included = (db.prepare("SELECT COUNT(*) n FROM audience_decisions WHERE campaign_id=? AND decision='include'").get(id) as { n: number }).n;
      const prov = "DEMO value from the guided demo, not a real record";
      addMetric(db, id, "contacted", included, `${prov} (assumes every exported customer was contacted)`, APPROVER);
      addMetric(db, id, "cost_thb", 1500, prov, APPROVER);
      addMetric(db, id, "contribution_per_attendee_thb", 500, `${prov} (assumption)`, APPROVER);
      return { step };
    }
  }
}

/** Runs every remaining step in order, stopping at the first error. */
export async function runDemoAll(db: Db, llm: StructuredLlm) {
  const ran: { step: DemoStep; note?: string }[] = [];
  for (let i = 0; i < DEMO_STEPS.length; i++) {
    const next = demoStatus(db, llm.available).next;
    if (!next) break;
    try { ran.push(await runDemoStep(db, llm, next)); }
    catch (e) {
      if (e instanceof WorkflowError) throw new WorkflowError(`${ran.length} step(s) done, then "${next}" stopped: ${e.message}`, e.status, e.details);
      throw e;
    }
  }
  return { ran };
}
