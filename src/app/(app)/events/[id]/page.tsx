import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, CalendarCheck } from "lucide-react";
import { getDb } from "@/lib/server/db";
import { getEventById, listRegistrations } from "@/lib/server/events";
import { appBaseUrl, interestVocabulary } from "@/lib/server/campaigns";
import { modelCatalog } from "@/lib/server/repo";
import { Panel, SyntheticBadge } from "@/components/page-parts";
import { T } from "@/lib/i18n/client";
import { EventForm } from "@/components/events/event-form";
import { EventStatusControls, RegistrationActions } from "@/components/events/event-controls";
import { EventStatusBadge } from "@/components/events/status";

export const dynamic = "force-dynamic";

export default async function EventPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const db = getDb();
  const e = getEventById(db, id);
  if (!e) notFound();
  const regs = listRegistrations(db, id);
  const active = regs.filter((r) => r.status !== "cancelled");
  const registered = regs.filter((r) => r.status === "registered").length;
  const waitlisted = regs.filter((r) => r.status === "waitlisted").length;
  const attended = regs.filter((r) => r.attended === 1).length;

  return (
    <>
      <Link href="/events" className="mb-4 inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"><ArrowLeft className="size-4" aria-hidden /> <T k="nav.events" inline /></Link>
      <div className="mb-6 flex flex-wrap items-start gap-3">
        <span className="grid size-12 place-items-center rounded-2xl bg-white shadow-sm ring-1 ring-border"><CalendarCheck className="size-6" aria-hidden /></span>
        <div className="flex-1">
          <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">{e.title} {e.source === "synthetic" && <SyntheticBadge className="align-middle" />}</h1>
          <p className="text-sm text-muted-foreground">{[e.event_id, e.title_th].filter(Boolean).join(" · ")} · <T b={{ en: "Date", th: "วันที่" }} inline />: <strong>{e.event_date ?? "TBD"}</strong>
            {e.event_date && e.date_source === "demo" && <span className="ml-1 rounded bg-sky-100 px-1.5 py-0.5 text-[11px] font-bold text-sky-900" data-testid="demo-date-badge"><T b={{ en: "DEMO date, not confirmed", th: "วันที่ตัวอย่าง ยังไม่ยืนยัน" }} inline /></span>}</p>
        </div>
        <div className="grid grid-cols-4 gap-2 text-center text-sm">
          {[["Registered", "ลงทะเบียน", `${registered}/${e.capacity}`], ["Waitlist", "รอคิว", waitlisted], ["Attended", "มาร่วม", attended], ["Seats left", "ที่ว่าง", Math.max(0, e.capacity - registered)]].map(([en, th, n]) => (
            <div key={String(en)} className="rounded-xl border bg-white px-3 py-2 shadow-sm"><div className="text-[11px] text-muted-foreground"><T b={{ en: String(en), th: String(th) }} /></div><div className="text-xl font-bold tabular-nums">{n}</div></div>
          ))}
        </div>
      </div>

      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_24rem]">
        <Panel className="min-w-0" title={{ en: "Registrations (staff view)", th: "รายชื่อผู้ลงทะเบียน (สำหรับพนักงาน)" }}>
          <div className="max-h-[36rem] overflow-auto">
            <table className="w-full min-w-[680px] text-sm" data-testid="registrations-table">
              <thead className="sticky top-0 bg-white text-left text-xs text-muted-foreground">
                <tr><th className="p-2">ID</th><th className="p-2"><T b={{ en: "Person", th: "ผู้ลงทะเบียน" }} /></th><th className="p-2"><T b={{ en: "Attribution", th: "ที่มา (ช่องทาง)" }} /></th><th className="p-2"><T b={{ en: "Event consent", th: "ยินยอมติดต่อเรื่องอีเวนต์" }} /></th><th className="p-2"><T b={{ en: "Status", th: "สถานะ" }} /></th><th className="p-2"><T b={{ en: "Actions", th: "จัดการ" }} /></th></tr>
              </thead>
              <tbody>
                {regs.map((r) => (
                  <tr key={r.registration_id} className={`border-t ${r.status === "cancelled" ? "opacity-50" : ""}`} data-testid={`reg-${r.registration_id}`}>
                    <td className="p-2"><div className="font-mono text-xs">{r.registration_id}</div>{r.source === "synthetic" ? <SyntheticBadge className="mt-1 inline-block" /> : <span className="mt-1 inline-block rounded-full bg-sky-100 px-2 py-0.5 text-[11px] text-sky-900">test</span>}</td>
                    <td className="p-2">{r.attendee_name ?? r.customer_id ?? "—"}<div className="text-xs text-muted-foreground">{r.attendee_name ? r.attendee_contact : r.customer_id ? "existing customer" : ""}</div></td>
                    <td className="p-2 text-xs">{r.campaign_id ?? <span className="text-orange-800">unattributed</span>} · {r.channel}{r.attribution_note && <div className="text-muted-foreground">{r.attribution_note}</div>}</td>
                    <td className="p-2 text-xs">{r.event_contact_consent ? "yes" : <span title="Not recorded in the historical source file">not recorded</span>}</td>
                    <td className="whitespace-nowrap p-2"><EventStatusBadge status={r.status} />{r.attended === 1 && <span className="ml-1 text-xs text-emerald-800">✓ attended</span>}{r.attended === 0 && <span className="ml-1 text-xs text-orange-800">no-show</span>}</td>
                    <td className="p-2"><RegistrationActions id={r.registration_id} status={r.status} attended={r.attended} /></td>
                  </tr>
                ))}
                {regs.length === 0 && <tr><td colSpan={6} className="p-8 text-center text-muted-foreground"><T b={{ en: "No registrations yet.", th: "ยังไม่มีผู้ลงทะเบียน" }} /></td></tr>}
              </tbody>
            </table>
          </div>
          <p className="mt-2 text-xs text-muted-foreground">{active.length} active · <T b={{ en: "Contacts are masked. This list is never shown on the public page.", th: "ข้อมูลติดต่อถูกปิดบังบางส่วน และไม่แสดงบนหน้าสาธารณะ" }} inline /></p>
        </Panel>
        <div className="space-y-6">
          <Panel title={{ en: "Registration", th: "การลงทะเบียน" }}>
            <EventStatusControls eventId={e.event_id} status={e.status} publicUrl={`${appBaseUrl()}/r/${e.public_id}`} />
          </Panel>
          <Panel title={{ en: "Edit event", th: "แก้ไขอีเวนต์" }}>
            <EventForm eventId={e.event_id} models={modelCatalog(db)} interests={interestVocabulary(db)}
              initial={{ title: e.title, title_th: e.title_th ?? "", description: e.description ?? "", model: e.model ?? "", interest: e.interest ?? "", event_date: e.event_date ?? "", location: e.location ?? "", capacity: e.capacity }} />
            <p className="mt-2 text-xs text-muted-foreground"><T b={{ en: "Changing event facts invalidates approvals of campaigns for this event, so drafts are re-checked against the new facts.", th: "การแก้ไขข้อมูลอีเวนต์จะยกเลิกการอนุมัติของแคมเปญที่เกี่ยวข้อง เพื่อตรวจร่างข้อความกับข้อมูลใหม่" }} /></p>
          </Panel>
        </div>
      </div>
    </>
  );
}
