import Link from "next/link";
import { CalendarDays, ChevronLeft, ChevronRight } from "lucide-react";
import { getDb } from "@/lib/server/db";
import { listCampaigns, listEvents } from "@/lib/server/campaigns";
import { latestAnalysis, type Suggestion } from "@/lib/server/insights";
import { llmConfig } from "@/lib/server/llm";
import { PageHeader, Panel } from "@/components/page-parts";
import { T } from "@/lib/i18n/client";
import { CalendarSuggestButton } from "@/components/calendar/suggest-button";
import { DemoScheduleButton } from "@/components/calendar/demo-schedule-button";
import { cn } from "@/lib/utils";

export const dynamic = "force-dynamic";
const DOW = [["Mon", "จ."], ["Tue", "อ."], ["Wed", "พ."], ["Thu", "พฤ."], ["Fri", "ศ."], ["Sat", "ส."], ["Sun", "อา."]];

export default async function CalendarPage({ searchParams }: { searchParams: Promise<{ m?: string }> }) {
  const { m } = await searchParams;
  const db = getDb();
  const today = new Date();
  const [y, mo] = /^\d{4}-\d{2}$/.test(m ?? "") ? m!.split("-").map(Number) : [today.getUTCFullYear(), today.getUTCMonth() + 1];
  const first = new Date(Date.UTC(y, mo - 1, 1));
  const days = new Date(Date.UTC(y, mo, 0)).getUTCDate();
  const lead = (first.getUTCDay() + 6) % 7;
  const key = (d: number) => `${y}-${String(mo).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
  const nav = (delta: number) => { const d = new Date(Date.UTC(y, mo - 1 + delta, 1)); return `/calendar?m=${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}`; };

  const events = listEvents(db).filter((e) => e.status !== "cancelled");
  const dated = events.filter((e) => e.event_date);
  const undated = events.filter((e) => !e.event_date);
  const campaigns = listCampaigns(db).filter((c) => c.source === "app");
  const demoIds = new Set((db.prepare("SELECT event_id FROM events WHERE date_source='demo'").all() as { event_id: string }[]).map((r) => r.event_id));
  const undatedSeed = undated.filter((e) => e.source === "synthetic" && e.event_id !== "E01").length;
  const byDay = new Map<string, { kind: "event" | "demo" | "campaign"; id: string; label: string; href: string }[]>();
  for (const e of dated) byDay.set(e.event_date!, [...(byDay.get(e.event_date!) ?? []), { kind: demoIds.has(e.event_id) ? "demo" : "event", id: e.event_id, label: e.title, href: `/events/${e.event_id}` }]);
  // One marker per day for campaigns created, so several test campaigns do not crowd out events.
  const createdByDay = new Map<string, typeof campaigns>();
  for (const c of campaigns) { const d = c.created_at.slice(0, 10); createdByDay.set(d, [...(createdByDay.get(d) ?? []), c]); }
  for (const [d, cs] of createdByDay) byDay.set(d, [...(byDay.get(d) ?? []), cs.length === 1
    ? { kind: "campaign", id: cs[0].campaign_id, label: cs[0].title, href: `/campaigns/${cs[0].campaign_id}` }
    : { kind: "campaign", id: `created-${d}`, label: `${cs.length} campaigns created`, href: "/campaigns" }]);
  const sugg = latestAnalysis<{ model: string; suggestions: Suggestion[]; created_at: string }>(db, "calendar", "all");
  const ai = llmConfig().available;

  return (
    <>
      <PageHeader title="nav.calendar" icon={CalendarDays} />
      <div className="grid gap-6 xl:grid-cols-[1fr_22rem]">
        <Panel title={{ en: first.toLocaleString("en", { month: "long", year: "numeric", timeZone: "UTC" }), th: first.toLocaleString("th-TH", { month: "long", year: "numeric", timeZone: "UTC" }) }}
          badge={<span className="ml-auto flex gap-1"><Link href={nav(-1)} className="rounded-md border p-1 hover:bg-muted" aria-label="Previous month"><ChevronLeft className="size-4" /></Link><Link href={nav(1)} className="rounded-md border p-1 hover:bg-muted" aria-label="Next month"><ChevronRight className="size-4" /></Link></span>}>
          <div className="grid grid-cols-7 gap-1 text-xs" data-testid="calendar-grid">
            {DOW.map(([en, th]) => <div key={en} className="p-1 text-center font-medium text-muted-foreground"><T b={{ en, th }} inline /></div>)}
            {Array.from({ length: lead }, (_, i) => <div key={`l${i}`} />)}
            {Array.from({ length: days }, (_, i) => {
              const items = byDay.get(key(i + 1)) ?? [];
              return (
                <div key={i} className={cn("min-h-20 rounded-lg border bg-white p-1", key(i + 1) === today.toISOString().slice(0, 10) && "ring-2 ring-primary")}>
                  <div className="text-[11px] text-muted-foreground">{i + 1}</div>
                  {items.map((it) => <Link key={it.id} href={it.href} data-kind={it.kind} className={cn("mt-0.5 block truncate rounded px-1 py-0.5 text-[11px]", it.kind === "event" ? "bg-navy text-white" : it.kind === "demo" ? "border border-dashed border-navy/60 bg-white text-navy" : "bg-gold-soft text-navy")} title={`${it.id} ${it.label}${it.kind === "demo" ? " (demo date, not confirmed)" : ""}`}>{it.kind === "campaign" ? "✎ " : it.kind === "demo" ? <span className="mr-0.5 rounded bg-sky-100 px-0.5 text-[9px] font-bold text-sky-900">DEMO</span> : ""}{it.label}</Link>)}
                </div>
              );
            })}
          </div>
          <p className="mt-2 text-xs text-muted-foreground"><span className="rounded bg-navy px-1 text-white">■</span> <T b={{ en: "event date", th: "วันอีเวนต์" }} inline /> · <span className="rounded border border-dashed border-navy/60 px-1 text-[9px] font-bold text-sky-900">DEMO</span> <T b={{ en: "demo date (not confirmed)", th: "วันที่ตัวอย่าง (ยังไม่ยืนยัน)" }} inline /> · <span className="rounded bg-gold-soft px-1">■</span> <T b={{ en: "campaign created", th: "วันสร้างแคมเปญ" }} inline /></p>
        </Panel>
        <div className="space-y-6">
          <Panel title={{ en: "Demo schedule", th: "ตารางตัวอย่าง" }}>
            <DemoScheduleButton demoCount={demoIds.size} undatedSeed={undatedSeed} />
          </Panel>
          <Panel title={{ en: "Date to be confirmed", th: "รอยืนยันวันที่" }}>
            <ul className="space-y-1 text-sm" data-testid="tbd-events">{undated.map((e) => <li key={e.event_id}><Link href={`/events/${e.event_id}`} className="hover:underline"><span className="font-mono text-xs">{e.event_id}</span> {e.title}</Link></li>)}</ul>
            {undated.length > 0 && <p className="mt-2 text-xs text-muted-foreground"><T b={{ en: "These events are not placed on the calendar until a date is entered.", th: "อีเวนต์เหล่านี้จะไม่แสดงบนปฏิทินจนกว่าจะกรอกวันที่" }} /></p>}
          </Panel>
          <Panel title={{ en: "AI campaign suggestions", th: "ข้อเสนอแนะแคมเปญจาก AI" }} badge={<CalendarSuggestButton available={ai} />}>
            {sugg ? (
              <ul className="space-y-2 text-sm">{sugg.suggestions.map((s, i) => (
                <li key={i} className="rounded-lg border p-2"><div className="font-medium">{s.event_id} · {s.target_model} · {s.target_interest} · {s.channel}</div><div className="text-xs"><T b={{ en: s.rationale_en, th: s.rationale_th }} /></div>{s.needs_date_confirmation && <div className="mt-1 text-[11px] text-amber-900"><T b={{ en: "Date must be confirmed first", th: "ต้องยืนยันวันที่ก่อน" }} inline /></div>}</li>
              ))}<li className="text-[11px] text-muted-foreground">AI · {sugg.model} · {sugg.created_at.slice(0, 16).replace("T", " ")} UTC · <T b={{ en: "suggestions only, nothing is scheduled", th: "เป็นข้อเสนอแนะเท่านั้น ไม่มีการตั้งเวลาอัตโนมัติ" }} inline /></li></ul>
            ) : (
              <p className="text-sm text-muted-foreground"><T b={ai ? { en: "Not run yet.", th: "ยังไม่ได้ใช้งาน" } : { en: "Blocked: no LLM_API_KEY. There is no non-AI substitute for suggestions; the calendar itself works without AI.", th: "ถูกบล็อก: ไม่มี LLM_API_KEY ไม่มีการแทนที่ด้วยระบบอื่น ปฏิทินยังใช้งานได้ตามปกติ" }} /></p>
            )}
          </Panel>
        </div>
      </div>
    </>
  );
}
