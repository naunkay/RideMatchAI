"use client";

import { Wand2 } from "lucide-react";
import { T, useT } from "@/lib/i18n/client";
import { Button } from "@/components/ui/button";

/** Fills a form with clearly labelled demo values. It only fills fields; nothing is saved until the user submits. */
export function DemoFillButton({ onFill, className }: { onFill: () => void; className?: string }) {
  const t = useT();
  return (
    <Button type="button" variant="outline" size="sm" onClick={onFill} className={className} data-testid="demo-fill"
      title={t({ en: "Fills the fields with demo values. Nothing is saved until you submit.", th: "กรอกข้อมูลตัวอย่างให้ ยังไม่บันทึกจนกว่าคุณจะกดส่ง" })}>
      <Wand2 className="size-4" aria-hidden /> <T b={{ en: "Fill demo values", th: "กรอกข้อมูลตัวอย่าง" }} inline />
    </Button>
  );
}

/** Today + n days as YYYY-MM-DD (local time). */
export function daysFromNow(n: number) {
  const d = new Date();
  d.setDate(d.getDate() + n);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}
