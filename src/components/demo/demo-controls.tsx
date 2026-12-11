"use client";

import { useState } from "react";
import { FastForward, Loader2, Play, RotateCcw, StepForward } from "lucide-react";
import { toast } from "sonner";
import { T, useT } from "@/lib/i18n/client";
import { Button } from "@/components/ui/button";
import { useMutate } from "@/components/use-mutate";

export function DemoControls({ aiAvailable, model, mode, hasRun, next }: { aiAvailable: boolean; model: string; mode: "ai" | "rules"; hasRun: boolean; next: string | null }) {
  const t = useT();
  const { run, busy } = useMutate();
  const [pick, setPick] = useState<"ai" | "rules">(aiAvailable ? mode : "rules");
  const start = async () => { if (await run("start", "/api/demo", "POST", { action: "start", mode: pick })) toast.success(t({ en: "New demo run started", th: "เริ่มรันเดโมใหม่แล้ว" })); };
  const step = async () => { if (next && (await run("step", "/api/demo", "POST", { action: "step", step: next }))) toast.success(t({ en: "Step done", th: "เสร็จหนึ่งขั้น" })); };
  const all = async () => { const r = await run<{ ran: unknown[] }>("all", "/api/demo", "POST", { action: "all" }); if (r) toast.success(t({ en: `${r.ran.length} step(s) done`, th: `เสร็จ ${r.ran.length} ขั้น` })); };

  return (
    <div className="space-y-3" data-testid="demo-controls">
      <fieldset className="space-y-1 text-sm">
        <legend className="mb-1 text-xs font-medium text-muted-foreground"><T b={{ en: "Mode for a new run", th: "โหมดสำหรับการรันใหม่" }} inline /></legend>
        <label className="flex items-center gap-2"><input type="radio" name="mode" checked={pick === "ai"} disabled={!aiAvailable} onChange={() => setPick("ai")} /> <T b={{ en: `AI (${model})`, th: `AI (${model})` }} inline /></label>
        <label className="flex items-center gap-2"><input type="radio" name="mode" checked={pick === "rules"} onChange={() => setPick("rules")} /> <T b={{ en: "Rules-only (no AI, instant, free)", th: "กฎเท่านั้น (ไม่ใช้ AI เร็ว ไม่มีค่าใช้จ่าย)" }} inline /></label>
        {!aiAvailable && <p className="text-xs text-orange-800"><T b={{ en: "AI is not configured (no LLM_API_KEY).", th: "ยังไม่ได้ตั้งค่า AI (ไม่มี LLM_API_KEY)" }} inline /></p>}
      </fieldset>
      <div className="flex flex-wrap gap-2">
        <Button variant={hasRun ? "outline" : "default"} onClick={start} disabled={!!busy} data-testid="demo-start">
          {busy === "start" ? <Loader2 className="size-4 animate-spin" aria-hidden /> : hasRun ? <RotateCcw className="size-4" aria-hidden /> : <Play className="size-4" aria-hidden />}
          <T b={hasRun ? { en: "Start a new run", th: "เริ่มรันใหม่" } : { en: "Start demo run", th: "เริ่มรันเดโม" }} inline />
        </Button>
        {hasRun && next && (
          <>
            <Button onClick={step} disabled={!!busy} data-testid="demo-next">
              {busy === "step" ? <Loader2 className="size-4 animate-spin" aria-hidden /> : <StepForward className="size-4" aria-hidden />} <T b={{ en: "Next step", th: "ขั้นถัดไป" }} inline />
            </Button>
            <Button variant="outline" onClick={all} disabled={!!busy} data-testid="demo-all">
              {busy === "all" ? <Loader2 className="size-4 animate-spin" aria-hidden /> : <FastForward className="size-4" aria-hidden />} <T b={{ en: "Run all remaining", th: "รันที่เหลือทั้งหมด" }} inline />
            </Button>
          </>
        )}
      </div>
      {busy && busy !== "start" && mode === "ai" && <p className="text-xs text-muted-foreground"><T b={{ en: "AI steps can take up to a minute each.", th: "ขั้นที่ใช้ AI อาจใช้เวลาถึงหนึ่งนาทีต่อขั้น" }} inline /></p>}
      {hasRun && !next && <p className="text-sm font-medium text-emerald-800"><T b={{ en: "Loop complete. Open Analytics to see the result.", th: "ครบทุกขั้นแล้ว เปิดหน้าวิเคราะห์เพื่อดูผล" }} inline /></p>}
      <p className="text-[11px] text-muted-foreground"><T b={{ en: "A new run archives the previous demo campaign (hidden, not deleted). In AI mode each run makes a few Claude calls (shown in the campaign's AI call log).", th: "การรันใหม่จะเก็บถาวรแคมเปญเดโมก่อนหน้า (ซ่อน ไม่ลบ) ในโหมด AI แต่ละรันเรียก Claude ประมาณ 3 ครั้ง" }} inline /></p>
    </div>
  );
}

/** "Run this step" shown on the current step's card, so the step can be run where it is read. */
export function RunStepButton({ step }: { step: string }) {
  const t = useT();
  const { run, busy } = useMutate();
  const go = async () => { if (await run("step", "/api/demo", "POST", { action: "step", step })) toast.success(t({ en: "Step done", th: "เสร็จหนึ่งขั้น" })); };
  return (
    <Button size="sm" className="shrink-0 self-center" onClick={go} disabled={!!busy} data-testid={`run-${step}`}>
      {busy ? <Loader2 className="size-3.5 animate-spin" aria-hidden /> : <StepForward className="size-3.5" aria-hidden />} <T b={{ en: "Run this step", th: "รันขั้นนี้" }} inline />
    </Button>
  );
}
