"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2, Plus, Wand2 } from "lucide-react";
import { toast } from "sonner";
import { T, useT } from "@/lib/i18n/client";
import { Button } from "@/components/ui/button";

type Ev = { event_id: string; title: string; model: string | null; interest: string | null; event_date: string | null };
const field = "w-full rounded-lg border border-input bg-white px-3 py-2 text-sm outline-none focus-visible:ring-3 focus-visible:ring-ring/50";

export function NewCampaignForm({ events }: { events: Ev[] }) {
  const router = useRouter();
  const t = useT();
  const [title, setTitle] = useState("");
  const [eventId, setEventId] = useState("");
  const [objective, setObjective] = useState("");
  const [busy, setBusy] = useState(false);

  const example = async () => {
    setTitle("XMAX Touring Trip");
    setEventId("E01");
    setObjective("Invite existing XMAX owners who are interested in touring to join our group riding trip.");
    // E01 has no date or place in the source data; give it labelled demo values so drafts can state them.
    const res = await fetch("/api/demo", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ action: "example-event" }) });
    const j = await res.json().catch(() => ({}));
    if (!res.ok) { toast.error(j.error ?? `HTTP ${res.status}`); return; }
    if (j.changed) {
      toast.success(t({ en: `E01 set to ${j.event_date} at a demo location`, th: `ตั้ง E01 เป็นวันที่ ${j.event_date} ที่สถานที่ตัวอย่าง` }), { description: t({ en: "Both are marked as demo values, not confirmed facts.", th: "ทั้งสองค่าเป็นค่าตัวอย่าง ไม่ใช่ข้อมูลที่ยืนยันแล้ว" }) });
      router.refresh();
    }
  };

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    try {
      const res = await fetch("/api/campaigns", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ title, eventId: eventId || null, objective }) });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error);
      router.push(`/campaigns/${json.id}`);
    } catch (err) {
      toast.error((err as Error).message);
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} className="space-y-4 rounded-2xl border bg-white p-5 shadow-sm" aria-labelledby="new-campaign">
      <div className="flex items-center gap-2">
        <h2 id="new-campaign" className="flex-1 font-semibold"><T b={{ en: "New campaign", th: "สร้างแคมเปญใหม่" }} /></h2>
        <Button type="button" variant="outline" onClick={example}><Wand2 className="size-4" aria-hidden /> <T b={{ en: "XMAX example", th: "ตัวอย่าง XMAX" }} inline /></Button>
      </div>
      <label className="block space-y-1 text-sm">
        <span className="font-medium"><T b={{ en: "Title", th: "ชื่อแคมเปญ" }} /></span>
        <input required maxLength={120} value={title} onChange={(e) => setTitle(e.target.value)} className={field} name="title" />
      </label>
      <label className="block space-y-1 text-sm">
        <span className="font-medium"><T b={{ en: "Event", th: "อีเวนต์" }} /></span>
        <select value={eventId} onChange={(e) => setEventId(e.target.value)} className={field} name="eventId">
          <option value="">{t({ en: "No event (drafts need one)", th: "ไม่เลือกอีเวนต์ (ต้องมีเพื่อร่างข้อความ)" })}</option>
          {events.map((e) => <option key={e.event_id} value={e.event_id}>{e.event_id} · {e.title} · {e.event_date ?? "date TBD"}</option>)}
        </select>
      </label>
      <label className="block space-y-1 text-sm">
        <span className="font-medium"><T b={{ en: "Objective (natural language, English or Thai)", th: "วัตถุประสงค์ (ภาษาธรรมดา ไทยหรืออังกฤษ)" }} /></span>
        <textarea required maxLength={2000} rows={4} value={objective} onChange={(e) => setObjective(e.target.value)} className={field} name="objective" />
        <span className="block text-right text-xs text-muted-foreground tabular-nums">{objective.length} / 2000</span>
      </label>
      <Button type="submit" size="lg" className="h-10 w-full" disabled={busy}>
        {busy ? <Loader2 className="size-4 animate-spin" aria-hidden /> : <Plus className="size-4" aria-hidden />}
        <T b={{ en: "Create campaign", th: "สร้างแคมเปญ" }} />
      </Button>
    </form>
  );
}
