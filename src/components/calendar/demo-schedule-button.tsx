"use client";

import { CalendarPlus, CalendarX, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { T, useT } from "@/lib/i18n/client";
import { Button } from "@/components/ui/button";
import { useMutate } from "@/components/use-mutate";

/** Adds or removes demo dates on the undated synthetic seed events. Demo dates are labelled everywhere they appear. */
export function DemoScheduleButton({ demoCount, undatedSeed }: { demoCount: number; undatedSeed: number }) {
  const t = useT();
  const { run, busy } = useMutate();
  async function go(action: "add" | "remove") {
    const r = await run<{ dated?: number; cleared?: number; approvalsInvalidated: number }>("demo", "/api/calendar/demo", "POST", { action });
    if (!r) return;
    const n = action === "add" ? r.dated ?? 0 : r.cleared ?? 0;
    toast.success(t(action === "add" ? { en: `${n} demo date(s) added`, th: `เพิ่มวันที่ตัวอย่าง ${n} รายการ` } : { en: `${n} demo date(s) removed`, th: `ลบวันที่ตัวอย่าง ${n} รายการ` }),
      { description: r.approvalsInvalidated ? t({ en: `${r.approvalsInvalidated} campaign approval(s) invalidated because event dates changed.`, th: `ยกเลิกการอนุมัติแคมเปญ ${r.approvalsInvalidated} รายการ เพราะวันที่อีเวนต์เปลี่ยน` }) : undefined });
  }
  return (
    <div className="space-y-2" data-testid="demo-schedule">
      <div className="flex flex-wrap gap-2">
        <Button size="sm" variant="outline" disabled={!!busy || undatedSeed === 0} onClick={() => go("add")} data-testid="demo-schedule-add">
          {busy ? <Loader2 className="size-4 animate-spin" aria-hidden /> : <CalendarPlus className="size-4" aria-hidden />} <T b={{ en: "Add demo schedule", th: "เพิ่มตารางตัวอย่าง" }} inline />
        </Button>
        <Button size="sm" variant="ghost" disabled={!!busy || demoCount === 0} onClick={() => go("remove")} data-testid="demo-schedule-remove">
          <CalendarX className="size-4" aria-hidden /> <T b={{ en: `Remove demo dates (${demoCount})`, th: `ลบวันที่ตัวอย่าง (${demoCount})` }} inline />
        </Button>
      </div>
      <p className="text-xs text-muted-foreground"><T b={{ en: "Puts the undated synthetic events E02–E12 on upcoming weekends. E01 stays TBD. These are demo dates, not confirmed dates, and are marked DEMO on the calendar and event pages.", th: "วางอีเวนต์สังเคราะห์ E02–E12 ที่ยังไม่มีวันที่ลงในวันหยุดสุดสัปดาห์ถัดไป E01 ยังคงรอยืนยัน วันที่เหล่านี้เป็นวันที่ตัวอย่าง ไม่ใช่วันที่ยืนยันแล้ว และมีป้าย DEMO ในปฏิทินและหน้าอีเวนต์" }} /></p>
    </div>
  );
}
