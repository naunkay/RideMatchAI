"use client";

import { useState } from "react";
import { Save } from "lucide-react";
import { toast } from "sonner";
import { T, useT } from "@/lib/i18n/client";
import { Button } from "@/components/ui/button";
import { useMutate } from "@/components/use-mutate";
import { DemoFillButton } from "@/components/demo-fill-button";

const field = "w-full rounded-lg border border-input bg-white px-3 py-2 text-sm";
const METRICS = [
  { k: "contacted", en: "Contacted (people)", th: "ติดต่อแล้ว (คน)" },
  { k: "responded", en: "Responded (people)", th: "ตอบกลับ (คน)" },
  { k: "cost_thb", en: "Campaign cost (THB)", th: "ต้นทุนแคมเปญ (บาท)" },
  { k: "contribution_per_attendee_thb", en: "Contribution per attendee (THB, assumption)", th: "กำไรส่วนเพิ่มต่อผู้เข้าร่วม (บาท, สมมติฐาน)" },
];

export function MetricForm({ campaigns }: { campaigns: { id: string; title: string }[] }) {
  const t = useT();
  const { run, busy } = useMutate();
  const [v, setV] = useState({ campaignId: campaigns[0]?.id ?? "", metric: "contacted", value: "", provenance: "", enteredBy: "" });
  if (!campaigns.length) return <p className="text-sm text-muted-foreground"><T b={{ en: "Create a campaign first.", th: "สร้างแคมเปญก่อน" }} /></p>;
  const DEMO: Record<string, number> = { contacted: 120, responded: 18, cost_thb: 3500, contribution_per_attendee_thb: 800 };
  const demo = () => setV({ ...v, value: String(DEMO[v.metric] ?? 0), provenance: "DEMO value for testing the prototype, not a real record", enteredBy: "Demo Manager" });
  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (await run("metric", "/api/metrics", "POST", { ...v, value: Number(v.value) })) {
      toast.success(t({ en: "Saved with provenance", th: "บันทึกพร้อมที่มาแล้ว" }));
      setV({ ...v, value: "", provenance: "" });
    }
  }
  return (
    <form onSubmit={submit} className="space-y-2" data-testid="metric-form">
      <DemoFillButton onFill={demo} />
      <select className={field} value={v.campaignId} onChange={(e) => setV({ ...v, campaignId: e.target.value })} aria-label="Campaign">{campaigns.map((c) => <option key={c.id} value={c.id}>{c.id} · {c.title}</option>)}</select>
      <select className={field} value={v.metric} onChange={(e) => setV({ ...v, metric: e.target.value })} aria-label="Metric">{METRICS.map((m) => <option key={m.k} value={m.k}>{t(m)}</option>)}</select>
      <input className={field} type="number" min={0} step="any" value={v.value} onChange={(e) => setV({ ...v, value: e.target.value })} placeholder={t({ en: "Value", th: "ค่า" })} aria-label="Value" required />
      <input className={field} value={v.provenance} onChange={(e) => setV({ ...v, provenance: e.target.value })} maxLength={300} placeholder={t({ en: "Where does this number come from? (required)", th: "ตัวเลขนี้มาจากไหน (จำเป็น)" })} aria-label="Provenance" required />
      <input className={field} value={v.enteredBy} onChange={(e) => setV({ ...v, enteredBy: e.target.value })} maxLength={80} placeholder={t({ en: "Your name", th: "ชื่อของคุณ" })} aria-label="Entered by" required />
      <Button type="submit" disabled={!!busy || !v.value || !v.provenance.trim() || !v.enteredBy.trim()}><Save className="size-4" aria-hidden /> <T b={{ en: "Save number", th: "บันทึกตัวเลข" }} inline /></Button>
      <p className="text-[11px] text-muted-foreground"><T b={{ en: "This app sends nothing, so it never counts sends itself. Contacted must be entered from your own records.", th: "แอปนี้ไม่ส่งข้อความ จึงไม่นับจำนวนการส่งเอง ต้องกรอกจำนวนที่ติดต่อจากบันทึกของคุณ" }} /></p>
    </form>
  );
}
