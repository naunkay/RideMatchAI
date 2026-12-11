"use client";

import { useState } from "react";
import { ChevronRight, Mail, Send } from "lucide-react";
import { toast } from "sonner";
import { HelpNote } from "@/components/page-parts";
import { mailtoFor } from "@/lib/share";
import { T, useT } from "@/lib/i18n/client";
import { Button } from "@/components/ui/button";
import { DemoFillButton } from "@/components/demo-fill-button";
import type { WorkspaceState, useApi } from "./workspace";

type Api = ReturnType<typeof useApi>;
const field = "h-9 rounded-lg border border-input bg-white px-3 text-sm";

export function EmailTestPanel({ state, api }: { state: WorkspaceState; api: Api }) {
  const t = useT();
  const s = state.email;
  const [to, setTo] = useState("");
  const [lang, setLang] = useState<"en" | "th" | "both">("both");
  const [by, setBy] = useState("");
  const [confirm, setConfirm] = useState(false);
  const ready = s.enabled && s.smtpConfigured && s.allowlistCount > 0;

  const draft = state.drafts.find((d) => d.channel === "email");
  const canOpen = !!draft && state.approval.valid;

  // Opens the user's own email app with the approved draft filled in. RideMatch sends nothing; the person adds the recipient and decides.
  function openInEmailApp() {
    if (!draft) return;
    window.location.href = mailtoFor(draft);
  }

  async function send() {
    const r = await api.call<{ status: string; recipient: string }>("email", "/email", "POST", { to, lang, requestedBy: by, confirm });
    if (r) { toast.success(t({ en: `Test email sent to ${r.recipient}`, th: `ส่งอีเมลทดสอบถึง ${r.recipient} แล้ว` })); setConfirm(false); }
  }

  return (
    <div className="rounded-2xl border bg-white p-5 shadow-sm lg:col-span-2" data-testid="email-test-panel">
      <div className="flex flex-wrap items-center gap-3">
        <h2 className="flex items-center gap-2 text-lg font-semibold"><Mail className="size-5" aria-hidden /> <T b={{ en: "Email draft", th: "ร่างอีเมล" }} /></h2>
        <Button className="ml-auto" onClick={openInEmailApp} disabled={!canOpen} data-testid="email-open-app"><Mail className="size-4" aria-hidden /> <T b={{ en: "Open in email app", th: "เปิดในแอปอีเมล" }} inline /></Button>
      </div>
      <p className="mt-2 text-xs text-muted-foreground">
        {canOpen
          ? <T b={{ en: "Opens your email app with the approved Thai + English draft. Add the recipient yourself. RideMatch does not send anything.", th: "เปิดแอปอีเมลของคุณพร้อมร่างภาษาไทยและอังกฤษที่อนุมัติแล้ว ใส่ผู้รับเอง RideMatch ไม่ได้ส่งอะไรออกไป" }} inline />
          : <T b={{ en: "Available after the campaign has an email draft and a valid approval.", th: "ใช้ได้เมื่อแคมเปญมีร่างอีเมลและได้รับอนุมัติแล้ว" }} inline />}
      </p>
      <details className="group mt-3 border-t pt-3">
        <summary className="inline-flex cursor-pointer list-none items-center gap-1 text-xs font-medium text-muted-foreground hover:text-foreground [&::-webkit-details-marker]:hidden">
          <ChevronRight className="size-3.5 transition-transform group-open:rotate-90" aria-hidden /> <T b={{ en: "Advanced: SMTP test send", th: "ขั้นสูง: ส่งทดสอบผ่าน SMTP" }} inline /> <span className={ready ? "text-emerald-800" : "text-orange-800"}>({ready ? "ready" : "off"})</span>
        </summary>
        <div className="mt-3">
      <ul className="mb-3 grid gap-1 text-xs sm:grid-cols-4">
        <li className={s.enabled ? "text-emerald-800" : "text-orange-800"}>{s.enabled ? "✓" : "✗"} EMAIL_SEND_ENABLED</li>
        <li className={s.smtpConfigured ? "text-emerald-800" : "text-orange-800"}>{s.smtpConfigured ? "✓" : "✗"} SMTP {s.smtpHost ?? ""}</li>
        <li className={s.allowlistCount ? "text-emerald-800" : "text-orange-800"}>{s.allowlistCount ? "✓" : "✗"} <T b={{ en: `${s.allowlistCount} allowlisted test recipient(s)`, th: `ผู้รับทดสอบที่อนุญาต ${s.allowlistCount} ราย` }} inline /></li>
        <li className={state.approval.valid ? "text-emerald-800" : "text-orange-800"}>{state.approval.valid ? "✓" : "✗"} <T b={{ en: "valid approval", th: "อนุมัติแล้ว" }} inline /></li>
      </ul>
      <div className="mb-3"><HelpNote label={{ en: "Rules for test sends", th: "กติกาการส่งทดสอบ" }}><T b={{ en: `Disabled by default. Sends the approved email draft to one allowlisted test address at a time, marked [TEST]. Never sends to customers, no bulk send, limit ${s.ratePerHour} per hour. Every attempt, including blocked ones, is logged with a masked address.`, th: `ปิดไว้เป็นค่าเริ่มต้น ส่งร่างอีเมลที่อนุมัติแล้วถึงที่อยู่ทดสอบที่อนุญาตทีละหนึ่งราย พร้อมป้าย [TEST] ไม่ส่งถึงลูกค้า ไม่ส่งแบบกลุ่ม จำกัด ${s.ratePerHour} ครั้งต่อชั่วโมง ทุกครั้งรวมที่ถูกบล็อกจะถูกบันทึกโดยปิดบังที่อยู่` }} /></HelpNote></div>
      <div className="flex flex-wrap items-center gap-2">
        <input className={`${field} min-w-56 flex-1`} type="email" value={to} onChange={(e) => setTo(e.target.value)} placeholder={t({ en: "Allowlisted test address", th: "ที่อยู่ทดสอบที่อนุญาต" })} aria-label="Test recipient" />
        <select className={field} value={lang} onChange={(e) => setLang(e.target.value as typeof lang)} aria-label="Language"><option value="both">TH + EN</option><option value="th">TH</option><option value="en">EN</option></select>
        <input className={`${field} w-40`} value={by} onChange={(e) => setBy(e.target.value)} placeholder={t({ en: "Your name", th: "ชื่อของคุณ" })} aria-label="Requested by" maxLength={80} />
        <DemoFillButton className="h-9" onFill={() => setBy("Demo Manager")} />
        <label className="flex items-center gap-1.5 text-xs"><input type="checkbox" checked={confirm} onChange={(e) => setConfirm(e.target.checked)} data-testid="email-confirm" /> <T b={{ en: "I confirm this one test send", th: "ยืนยันการส่งทดสอบครั้งนี้" }} inline /></label>
        <Button variant="outline" onClick={send} disabled={!to.trim() || !by.trim() || !confirm || !!api.busy} data-testid="email-send"><Send className="size-4" aria-hidden /> <T b={{ en: "Send test", th: "ส่งทดสอบ" }} inline /></Button>
      </div>
      {!ready && <p className="mt-2 text-xs text-orange-800"><T b={{ en: "Not set up: a send is blocked and logged. To enable, set EMAIL_SEND_ENABLED, SMTP_HOST and EMAIL_TEST_ALLOWLIST in .env.local.", th: "ยังไม่ได้ตั้งค่า: การส่งจะถูกบล็อกและบันทึกไว้ หากต้องการเปิด ให้ตั้งค่า EMAIL_SEND_ENABLED, SMTP_HOST และ EMAIL_TEST_ALLOWLIST ใน .env.local" }} /></p>}
        </div>
      </details>
    </div>
  );
}
