import Link from "next/link";
import { CheckCircle2, Circle, ExternalLink, PlayCircle } from "lucide-react";
import { getDb } from "@/lib/server/db";
import { llmConfig } from "@/lib/server/llm";
import { DEMO_EVENT, DEMO_STEPS, STEP_INFO, demoStatus } from "@/lib/server/demo";
import { PageHeader, Panel } from "@/components/page-parts";
import { T } from "@/lib/i18n/client";
import { StatusBadge } from "@/components/campaign/status-badge";
import { DemoControls, RunStepButton } from "@/components/demo/demo-controls";
import { cn } from "@/lib/utils";
import { buttonVariants } from "@/components/ui/button";

export const dynamic = "force-dynamic";

export default function DemoPage() {
  const db = getDb();
  const ai = llmConfig();
  const s = demoStatus(db, ai.available);
  const pub = (db.prepare("SELECT public_id FROM events WHERE event_id=?").get(DEMO_EVENT) as { public_id: string } | undefined)?.public_id;
  const doneCount = DEMO_STEPS.filter((k) => s.done[k]).length;

  return (
    <>
      <PageHeader title="nav.demo" icon={PlayCircle} />
      <p className="mb-6 max-w-3xl text-sm text-muted-foreground">
        <T b={{ en: "One labelled demo campaign, from objective to analytics. Each step uses the same code as the normal screens; press Open to see the result. Nobody is contacted.", th: "แคมเปญเดโมหนึ่งแคมเปญ ตั้งแต่วัตถุประสงค์จนถึงการวิเคราะห์ผล แต่ละขั้นใช้โค้ดเดียวกับหน้าจอปกติ กด เปิด เพื่อดูผล ไม่มีการติดต่อใคร" }} />
      </p>
      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_22rem]">
        <Panel title={{ en: `Steps (${doneCount}/${DEMO_STEPS.length} done)`, th: `ขั้นตอน (เสร็จ ${doneCount}/${DEMO_STEPS.length})` }} className="min-w-0">
          <ol className="space-y-2" data-testid="demo-steps">
            {DEMO_STEPS.map((k, i) => {
              const info = STEP_INFO[k];
              const isNext = s.next === k;
              return (
                <li key={k} data-step={k} data-done={s.done[k] ? "1" : "0"} className={cn("flex items-start gap-3 rounded-xl border p-3", s.done[k] ? "bg-emerald-50/60" : isNext ? "border-primary bg-gold-soft/50" : "bg-white")}>
                  {s.done[k] ? <CheckCircle2 className="mt-0.5 size-5 shrink-0 text-emerald-700" aria-label="done" /> : <Circle className={cn("mt-0.5 size-5 shrink-0", isNext ? "text-navy" : "text-muted-foreground")} aria-label="not done" />}
                  <div className="min-w-0 flex-1">
                    <div className="font-medium"><span className="mr-1.5 text-muted-foreground tabular-nums">{i + 1}.</span><T b={info.title} inline /></div>
                    <div className="text-xs text-muted-foreground"><T b={info.detail} inline /></div>
                  </div>
                  {isNext && s.campaignId && <RunStepButton step={k} />}
                  {(s.campaignId || k === "create") && (s.done[k] || isNext) && (
                    <Link href={info.href(s.campaignId, pub)} className={cn(buttonVariants({ variant: isNext && !s.campaignId ? "default" : "outline", size: "sm" }), "shrink-0 self-center")} data-testid={`open-${k}`}><T b={{ en: "Open", th: "เปิด" }} inline /> <ExternalLink className="size-3.5" aria-hidden /></Link>
                  )}
                </li>
              );
            })}
          </ol>
        </Panel>
        <div className="space-y-6">
          <Panel title={{ en: "Run", th: "เริ่มรัน" }}>
            <DemoControls aiAvailable={ai.available} model={ai.model} mode={s.mode} hasRun={!!s.campaignId} next={s.next} />
          </Panel>
          {s.campaignId && (
            <Panel title={{ en: "Current demo campaign", th: "แคมเปญเดโมปัจจุบัน" }}>
              <div className="space-y-2 text-sm">
                <Link href={`/campaigns/${s.campaignId}`} className="font-medium hover:underline">{s.title}</Link>
                <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground"><span className="font-mono">{s.campaignId}</span>{s.status && <StatusBadge status={s.status} />}<span>{s.mode === "ai" ? `AI · ${ai.model}` : "rules-only"}</span></div>
                <ul className="space-y-1 pt-1 text-xs">
                  <li><Link className="underline-offset-2 hover:underline" href={`/events/${DEMO_EVENT}`}><T b={{ en: "Event E01: registrations and attendance", th: "อีเวนต์ E01: ผู้ลงทะเบียนและการเข้าร่วม" }} inline /></Link></li>
                  {pub && <li><a className="underline-offset-2 hover:underline" href={`/r/${pub}?c=${s.campaignId}&ch=line`} target="_blank" rel="noreferrer"><T b={{ en: "Public registration page (LINE link)", th: "หน้าลงทะเบียนสาธารณะ (ลิงก์ LINE)" }} inline /></a></li>}
                  <li><Link className="underline-offset-2 hover:underline" href="/analytics"><T b={{ en: "Analytics", th: "การวิเคราะห์" }} inline /></Link></li>
                </ul>
              </div>
            </Panel>
          )}
          <Panel title={{ en: "What is real here", th: "อะไรเป็นของจริง" }}>
            <ul className="list-disc space-y-1 pl-4 text-xs text-muted-foreground">
              <li><T b={{ en: "Customers are synthetic starter-kit data.", th: "ลูกค้าเป็นข้อมูลสังเคราะห์จากชุดเริ่มต้น" }} inline /></li>
              <li><T b={{ en: "In AI mode, the criteria, evidence and drafts are real Claude output, logged with tokens and cost.", th: "ในโหมด AI เงื่อนไข หลักฐาน และร่างข้อความเป็นผลลัพธ์จริงจาก Claude บันทึกโทเค็นและค่าใช้จ่าย" }} inline /></li>
              <li><T b={{ en: "The 3 registrations are simulated test submissions named \"(simulated)\" with .invalid addresses.", th: "การลงทะเบียน 3 รายการเป็นข้อมูลทดสอบจำลอง ชื่อ \"(simulated)\" ใช้ที่อยู่ .invalid" }} inline /></li>
              <li><T b={{ en: "Contacted, cost and contribution are DEMO numbers, labelled as such on Analytics.", th: "จำนวนที่ติดต่อ ต้นทุน และกำไรส่วนเพิ่มเป็นตัวเลข DEMO และมีป้ายกำกับในหน้าวิเคราะห์" }} inline /></li>
            </ul>
          </Panel>
        </div>
      </div>
    </>
  );
}
