import Link from "next/link";
import { CalendarCheck } from "lucide-react";
import { getDb } from "@/lib/server/db";
import { eventStats } from "@/lib/server/events";
import { interestVocabulary } from "@/lib/server/campaigns";
import { modelCatalog } from "@/lib/server/repo";
import { PageHeader, Panel, SyntheticBadge } from "@/components/page-parts";
import { T } from "@/lib/i18n/client";
import { EventForm } from "@/components/events/event-form";
import { EventStatusBadge } from "@/components/events/status";

export const dynamic = "force-dynamic";

export default function EventsPage() {
  const db = getDb();
  const events = eventStats(db);
  return (
    <>
      <PageHeader title="nav.events" icon={CalendarCheck} />
      <div className="grid gap-6 xl:grid-cols-[1fr_24rem]">
        <Panel title={{ en: "Events", th: "อีเวนต์" }}>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[720px] text-sm" data-testid="events-table">
              <thead className="text-left text-xs text-muted-foreground">
                <tr>
                  <th className="p-2">ID</th><th className="p-2"><T b={{ en: "Title", th: "ชื่อ" }} /></th><th className="p-2"><T b={{ en: "Date", th: "วันที่" }} /></th>
                  <th className="p-2"><T b={{ en: "Registered / capacity", th: "ลงทะเบียน / ที่รับ" }} /></th><th className="p-2"><T b={{ en: "Waitlist", th: "รอคิว" }} /></th>
                  <th className="p-2"><T b={{ en: "Status", th: "สถานะ" }} /></th><th className="p-2"><T b={{ en: "Source", th: "ที่มา" }} /></th>
                </tr>
              </thead>
              <tbody>
                {events.map((e) => (
                  <tr key={e.event_id} className="border-t">
                    <td className="p-2 font-mono text-xs">{e.event_id}</td>
                    <td className="p-2"><Link href={`/events/${e.event_id}`} className="font-medium underline-offset-2 hover:underline">{e.title}</Link>{e.title_th && <div className="text-xs text-muted-foreground" lang="th">{e.title_th}</div>}<div className="text-[11px] text-muted-foreground">{[e.model, e.interest].filter(Boolean).join(" · ")}</div></td>
                    <td className="whitespace-nowrap p-2">{e.event_date && e.date_source === "demo" && <span className="mr-1 rounded bg-sky-100 px-1 text-[10px] font-bold text-sky-900" title="Demo date, not confirmed">DEMO</span>}{e.event_date ?? <span className="rounded bg-gold-soft px-1.5 py-0.5 text-xs font-semibold">TBD</span>}</td>
                    <td className="p-2 tabular-nums">{e.registered} / {e.capacity}{e.test_regs > 0 && <span className="ml-1 text-[11px] text-sky-700">({e.test_regs} test)</span>}</td>
                    <td className="p-2 tabular-nums">{e.waitlisted}</td>
                    <td className="p-2"><EventStatusBadge status={e.status} /></td>
                    <td className="p-2">{e.source === "synthetic" ? <SyntheticBadge /> : <span className="text-xs">{e.source}</span>}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="mt-3 text-xs text-muted-foreground"><T b={{ en: "Seed registrations are synthetic. Registrations made through the public form in this prototype are stored as test submissions.", th: "การลงทะเบียนจากข้อมูลตั้งต้นเป็นข้อมูลสังเคราะห์ การลงทะเบียนผ่านฟอร์มสาธารณะในต้นแบบนี้ถูกเก็บเป็นข้อมูลทดสอบ" }} /></p>
        </Panel>
        <Panel title={{ en: "New event", th: "อีเวนต์ใหม่" }}>
          <EventForm models={modelCatalog(db)} interests={interestVocabulary(db)} />
        </Panel>
      </div>
    </>
  );
}
