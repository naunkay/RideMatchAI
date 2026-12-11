import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Bike, CalendarDays, MapPin } from "lucide-react";
import { getDb } from "@/lib/server/db";
import { publicEvent } from "@/lib/server/events";
import { T, LangToggle } from "@/lib/i18n/client";
import { RegisterForm } from "@/components/events/register-form";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Event registration", robots: { index: false, follow: false } };

export default async function PublicRegistration({ params, searchParams }: { params: Promise<{ publicId: string }>; searchParams: Promise<{ c?: string; ch?: string }> }) {
  const { publicId } = await params;
  const sp = await searchParams;
  const e = publicEvent(getDb(), publicId);
  if (!e) notFound();

  return (
    <main className="min-h-dvh bg-cream px-4 py-8">
      <div className="mx-auto max-w-xl">
        <div className="mb-6 flex items-center gap-2">
          <span className="grid size-9 place-items-center rounded-xl bg-primary text-navy"><Bike className="size-5" aria-hidden /></span>
          <span className="font-semibold">RideMatch AI</span>
          <LangToggle className="ml-auto" />
        </div>
        <div className="mb-4 rounded-xl border border-sky-200 bg-sky-50 px-3 py-2 text-xs text-sky-950" role="note">
          <T b={{ en: "Local prototype. Submissions are stored as test data and nobody is contacted automatically.", th: "ต้นแบบทดลองในเครื่อง ข้อมูลที่ส่งจะถูกเก็บเป็นข้อมูลทดสอบ และไม่มีการติดต่ออัตโนมัติ" }} />
        </div>
        <article className="overflow-hidden rounded-3xl bg-white shadow-sm ring-1 ring-border">
          <header className="bg-navy px-6 py-6 text-white">
            <h1 className="text-2xl font-bold" lang="th">{e.title_th ?? e.title}</h1>
            {e.title_th && <p className="text-white/70">{e.title}</p>}
            <dl className="mt-4 grid gap-2 text-sm">
              <div className="flex items-center gap-2"><CalendarDays className="size-4 text-gold" aria-hidden /><dt className="sr-only">Date</dt><dd>{e.event_date ?? <T b={{ en: "Date to be confirmed", th: "วันที่จะแจ้งให้ทราบภายหลัง" }} inline />}{e.event_date && e.demoDate && <span className="ml-2 rounded bg-sky-100 px-1.5 py-0.5 text-[11px] font-bold text-sky-900"><T b={{ en: "demo date", th: "วันที่ตัวอย่าง" }} inline /></span>}</dd></div>
              {e.location && <div className="flex items-center gap-2"><MapPin className="size-4 text-gold" aria-hidden /><dt className="sr-only">Location</dt><dd>{e.location}</dd></div>}
              {e.model && <div className="flex items-center gap-2"><Bike className="size-4 text-gold" aria-hidden /><dt className="sr-only">For</dt><dd><T b={{ en: `For ${e.model} riders`, th: `สำหรับผู้ขับขี่ ${e.model}` }} inline /></dd></div>}
            </dl>
          </header>
          <div className="p-6">
            {e.description && <p className="mb-5 whitespace-pre-line text-sm text-muted-foreground">{e.description}</p>}
            {e.open ? (
              <RegisterForm publicId={publicId} c={sp.c ?? null} ch={sp.ch ?? null} full={e.full} />
            ) : (
              <p className="rounded-xl bg-muted p-4 text-sm" data-testid="registration-closed">
                <T b={e.status === "cancelled" ? { en: "This event has been cancelled.", th: "อีเวนต์นี้ถูกยกเลิกแล้ว" } : { en: "Registration is not open for this event yet.", th: "ยังไม่เปิดรับลงทะเบียนสำหรับอีเวนต์นี้" }} />
              </p>
            )}
          </div>
        </article>
        <p className="mt-4 text-center text-[11px] text-muted-foreground"><T b={{ en: "Independent dealership demo. Not affiliated with any motorcycle manufacturer.", th: "เดโมของตัวแทนจำหน่ายอิสระ ไม่เกี่ยวข้องกับผู้ผลิตรถจักรยานยนต์รายใด" }} /></p>
      </div>
    </main>
  );
}
