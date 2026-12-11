"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Save, Plus } from "lucide-react";
import { toast } from "sonner";
import { T, useT } from "@/lib/i18n/client";
import { Button } from "@/components/ui/button";
import { useMutate } from "@/components/use-mutate";
import { DemoFillButton, daysFromNow } from "@/components/demo-fill-button";

export type EventFormValues = { title: string; title_th: string; description: string; model: string; interest: string; event_date: string; location: string; capacity: number };
const field = "w-full rounded-lg border border-input bg-white px-3 py-2 text-sm";

export function EventForm({ eventId, initial, models, interests }: { eventId?: string; initial?: EventFormValues; models: string[]; interests: string[] }) {
  const t = useT();
  const router = useRouter();
  const { run, busy } = useMutate();
  const empty: EventFormValues = { title: "", title_th: "", description: "", model: "", interest: "", event_date: "", location: "", capacity: 30 };
  const [v, setV] = useState<EventFormValues>(initial ?? empty);
  const pick = (list: string[], want: string[]) => want.find((w) => list.includes(w)) ?? "";
  const demo = () => setV({
    title: "Sunday Community Ride (demo)",
    title_th: "ทริปขี่รถชุมชนวันอาทิตย์ (ตัวอย่าง)",
    description: "Demo event for testing the prototype. Meet at the showroom, short group ride, coffee after. Not a real event.",
    model: pick(models, ["PG-1", "GRAND FILANO", "XMAX"]),
    interest: pick(interests, ["community", "community event", "touring"]),
    event_date: daysFromNow(21),
    location: "Dealership showroom (demo location)",
    capacity: 20,
  });
  const set = (k: keyof EventFormValues) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => setV({ ...v, [k]: k === "capacity" ? Number(e.target.value) : e.target.value });

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const payload = { ...v, event_date: v.event_date || null, model: v.model || null, interest: v.interest || null };
    if (eventId) {
      const r = await run<{ approvalsInvalidated: number }>("save", `/api/events/${eventId}`, "PUT", payload);
      if (r) toast.success(t({ en: "Event saved", th: "บันทึกอีเวนต์แล้ว" }), { description: r.approvalsInvalidated ? t({ en: `${r.approvalsInvalidated} campaign approval(s) invalidated because event facts changed.`, th: `ยกเลิกการอนุมัติแคมเปญ ${r.approvalsInvalidated} รายการ เพราะข้อมูลอีเวนต์เปลี่ยน` }) : undefined });
    } else {
      const r = await run<{ id: string }>("create", "/api/events", "POST", payload, { refresh: false });
      if (r) router.push(`/events/${r.id}`);
    }
  }

  return (
    <form onSubmit={submit} className="grid gap-3 sm:grid-cols-2" data-testid="event-form">
      {!eventId && <div className="sm:col-span-2"><DemoFillButton onFill={demo} /></div>}
      <label className="text-sm sm:col-span-2"><span className="mb-1 block font-medium"><T b={{ en: "Title (English)", th: "ชื่อ (อังกฤษ)" }} inline /> *</span><input className={field} value={v.title} onChange={set("title")} required maxLength={120} /></label>
      <label className="text-sm sm:col-span-2"><span className="mb-1 block font-medium"><T b={{ en: "Title (Thai)", th: "ชื่อ (ไทย)" }} inline /></span><input className={field} value={v.title_th} onChange={set("title_th")} maxLength={120} lang="th" /></label>
      <label className="text-sm"><span className="mb-1 block font-medium"><T b={{ en: "Model", th: "รุ่นรถ" }} inline /></span>
        <select className={field} value={v.model} onChange={set("model")}><option value="">—</option>{models.map((m) => <option key={m}>{m}</option>)}</select></label>
      <label className="text-sm"><span className="mb-1 block font-medium"><T b={{ en: "Interest", th: "ความสนใจ" }} inline /></span>
        <select className={field} value={v.interest} onChange={set("interest")}><option value="">—</option>{interests.map((m) => <option key={m}>{m}</option>)}</select></label>
      <label className="text-sm"><span className="mb-1 block font-medium"><T b={{ en: "Date (empty = TBD)", th: "วันที่ (เว้นว่าง = รอยืนยัน)" }} inline /></span><input type="date" className={field} value={v.event_date} onChange={set("event_date")} /></label>
      <label className="text-sm"><span className="mb-1 block font-medium"><T b={{ en: "Capacity", th: "จำนวนที่รับ" }} inline /> *</span><input type="number" min={1} max={5000} className={field} value={v.capacity} onChange={set("capacity")} required /></label>
      <label className="text-sm sm:col-span-2"><span className="mb-1 block font-medium"><T b={{ en: "Location", th: "สถานที่" }} inline /></span><input className={field} value={v.location} onChange={set("location")} maxLength={200} /></label>
      <label className="text-sm sm:col-span-2"><span className="mb-1 block font-medium"><T b={{ en: "Description (shown on the public page)", th: "รายละเอียด (แสดงบนหน้าสาธารณะ)" }} inline /></span><textarea rows={3} className={field} value={v.description} onChange={set("description")} maxLength={1000} /></label>
      <div className="sm:col-span-2">
        <Button type="submit" disabled={!!busy}>{eventId ? <Save className="size-4" aria-hidden /> : <Plus className="size-4" aria-hidden />} <T b={eventId ? { en: "Save event", th: "บันทึกอีเวนต์" } : { en: "Create event (as draft)", th: "สร้างอีเวนต์ (ร่าง)" }} inline /></Button>
      </div>
    </form>
  );
}
