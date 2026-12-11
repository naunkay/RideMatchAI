"use client";

import { useState } from "react";
import { CheckCircle2, Hourglass, Loader2 } from "lucide-react";
import { T, useT } from "@/lib/i18n/client";
import { Button } from "@/components/ui/button";
import { DemoFillButton } from "@/components/demo-fill-button";

const field = "w-full rounded-xl border border-input bg-white px-3 py-2.5 text-sm outline-none focus-visible:ring-3 focus-visible:ring-ring/50";

export function RegisterForm({ publicId, c, ch, full }: { publicId: string; c: string | null; ch: string | null; full: boolean }) {
  const t = useT();
  const [name, setName] = useState("");
  const [contact, setContact] = useState("");
  const [consent, setConsent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<{ status: "registered" | "waitlisted"; registrationId: string } | null>(null);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const res = await fetch(`/api/r/${publicId}`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ name, contact, eventConsent: consent, c, ch }) });
      const j = await res.json().catch(() => ({}));
      if (!res.ok) {
        const code = j.details?.code as string | undefined;
        const msg: Record<string, { en: string; th: string }> = {
          DUPLICATE: { en: "This email or phone number is already registered for this event.", th: "อีเมลหรือเบอร์โทรนี้ลงทะเบียนอีเวนต์นี้แล้ว" },
          CONSENT: { en: "Please agree to be contacted about this event.", th: "กรุณายินยอมให้ติดต่อเกี่ยวกับอีเวนต์นี้" },
          CONTACT: { en: "Please enter a valid email or Thai mobile number.", th: "กรุณากรอกอีเมลหรือเบอร์มือถือที่ถูกต้อง" },
          NAME: { en: "Please enter your name.", th: "กรุณากรอกชื่อ" },
          NOT_OPEN: { en: "Registration is not open.", th: "ยังไม่เปิดรับลงทะเบียน" },
          RATE: { en: "Too many attempts. Please wait a minute.", th: "ลองหลายครั้งเกินไป กรุณารอสักครู่" },
        };
        setError(code && msg[code] ? t(msg[code]) : (j.error ?? `HTTP ${res.status}`));
        return;
      }
      setDone(j);
    } finally {
      setBusy(false);
    }
  }

  if (done)
    return (
      <div className={`rounded-2xl p-5 ${done.status === "registered" ? "bg-emerald-50 text-emerald-950" : "bg-amber-50 text-amber-950"}`} role="status" data-testid="registration-result">
        <div className="flex items-center gap-2 text-lg font-semibold">
          {done.status === "registered" ? <CheckCircle2 className="size-5" aria-hidden /> : <Hourglass className="size-5" aria-hidden />}
          <T b={done.status === "registered" ? { en: "You're registered", th: "ลงทะเบียนเรียบร้อย" } : { en: "You're on the waitlist", th: "คุณอยู่ในรายชื่อรอคิว" }} />
        </div>
        <p className="mt-1 text-sm"><T b={done.status === "registered" ? { en: "The dealership will contact you about this event only.", th: "ทางร้านจะติดต่อคุณเฉพาะเรื่องอีเวนต์นี้เท่านั้น" } : { en: "The event is full. We will contact you if a seat opens.", th: "อีเวนต์เต็มแล้ว หากมีที่ว่างทางร้านจะติดต่อกลับ" }} /></p>
        <p className="mt-2 font-mono text-xs opacity-70">{done.registrationId}</p>
      </div>
    );

  return (
    <form onSubmit={submit} className="space-y-4" data-testid="register-form" noValidate>
      <div className="flex flex-wrap items-center gap-2">
        <DemoFillButton onFill={() => { setName("Demo Tester"); setContact(`demo.${Math.random().toString(36).slice(2, 6)}@example.invalid`); setError(null); }} />
        <span className="text-[11px] text-muted-foreground"><T b={{ en: "Test address (.invalid never receives mail). Tick the consent box yourself.", th: "ที่อยู่ทดสอบ (.invalid รับอีเมลไม่ได้) กรุณาติ๊กช่องยินยอมเอง" }} inline /></span>
      </div>
      {full && <p className="rounded-xl bg-amber-50 px-3 py-2 text-sm text-amber-950"><T b={{ en: "This event is full. New registrations join the waitlist.", th: "อีเวนต์เต็มแล้ว การลงทะเบียนใหม่จะเข้าสู่รายชื่อรอคิว" }} /></p>}
      <label className="block text-sm"><span className="mb-1 block font-medium"><T b={{ en: "Name", th: "ชื่อ" }} inline /></span>
        <input className={field} value={name} onChange={(e) => setName(e.target.value)} autoComplete="name" maxLength={80} required /></label>
      <label className="block text-sm"><span className="mb-1 block font-medium"><T b={{ en: "Email or mobile number", th: "อีเมลหรือเบอร์มือถือ" }} inline /></span>
        <input className={field} value={contact} onChange={(e) => setContact(e.target.value)} autoComplete="email" maxLength={120} required /></label>
      <label className="flex items-start gap-2 rounded-xl bg-muted/60 p-3 text-sm">
        <input type="checkbox" className="mt-1 size-4 accent-[#10192C]" checked={consent} onChange={(e) => setConsent(e.target.checked)} data-testid="event-consent" />
        <span><T b={{ en: "I agree that the dealership may contact me about this event (confirmations and changes). This is not consent to marketing messages.", th: "ฉันยินยอมให้ทางร้านติดต่อเกี่ยวกับอีเวนต์นี้ (ยืนยันและแจ้งการเปลี่ยนแปลง) ไม่ใช่การยินยอมรับข้อความการตลาด" }} /></span>
      </label>
      {error && <p className="rounded-xl bg-orange-50 px-3 py-2 text-sm text-orange-900" role="alert" data-testid="register-error">{error}</p>}
      <Button type="submit" size="lg" className="w-full" disabled={busy || !name.trim() || !contact.trim()}>
        {busy && <Loader2 className="size-4 animate-spin" aria-hidden />} <T b={full ? { en: "Join waitlist", th: "เข้ารายชื่อรอคิว" } : { en: "Register", th: "ลงทะเบียน" }} inline />
      </Button>
    </form>
  );
}
