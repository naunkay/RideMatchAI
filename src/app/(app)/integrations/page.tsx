import { CheckCircle2, CircleSlash, Plug } from "lucide-react";
import { getDb } from "@/lib/server/db";
import { getSettings } from "@/lib/server/campaigns";
import { emailStatus, outbox } from "@/lib/server/email";
import { llmConfig } from "@/lib/server/llm";
import { PageHeader, Panel } from "@/components/page-parts";
import { T } from "@/lib/i18n/client";
import { cn } from "@/lib/utils";

export const dynamic = "force-dynamic";

function Row({ ok, label, value, note }: { ok: boolean; label: React.ReactNode; value: React.ReactNode; note?: React.ReactNode }) {
  return (
    <li className="flex items-start gap-3 border-t py-3 first:border-t-0">
      {ok ? <CheckCircle2 className="mt-0.5 size-4 text-emerald-700" aria-hidden /> : <CircleSlash className="mt-0.5 size-4 text-muted-foreground" aria-hidden />}
      <div className="min-w-0 flex-1"><div className="font-medium">{label}</div>{note && <div className="text-xs text-muted-foreground">{note}</div>}</div>
      <div className={cn("text-right text-sm", ok ? "text-emerald-800" : "text-muted-foreground")}>{value}</div>
    </li>
  );
}

export default function IntegrationsPage() {
  const db = getDb();
  const s = getSettings(db);
  const e = emailStatus();
  const l = llmConfig();
  const log = outbox(db);
  return (
    <>
      <PageHeader title="nav.integrations" icon={Plug} />
      <p className="mb-6 max-w-3xl text-sm text-muted-foreground"><T b={{ en: "This page shows what is actually configured on this machine. Nothing here posts to Facebook or LINE: those are links that staff use by hand.", th: "หน้านี้แสดงเฉพาะสิ่งที่ตั้งค่าไว้จริงในเครื่องนี้ ไม่มีการโพสต์ไป Facebook หรือ LINE โดยอัตโนมัติ เป็นเพียงลิงก์ที่พนักงานใช้เอง" }} /></p>
      <div className="grid gap-6 xl:grid-cols-2">
        <Panel title={{ en: "Configuration", th: "การตั้งค่า" }}>
          <ul className="text-sm" data-testid="integration-status">
            <Row ok={l.available} label={<T b={{ en: "LLM (Anthropic Claude)", th: "LLM (Anthropic Claude)" }} inline />} value={l.available ? `key set · ${l.model}` : "not configured"} note={<T b={{ en: "Key is read from LLM_API_KEY on the server and is never shown.", th: "อ่านคีย์จาก LLM_API_KEY บนเซิร์ฟเวอร์ และไม่แสดงคีย์" }} inline />} />
            <Row ok={!!s.facebook_page_url} label="Facebook page link" value={s.facebook_page_url || "not configured"} note={<T b={{ en: "Link only. No Facebook API connection.", th: "เป็นลิงก์เท่านั้น ไม่ได้เชื่อมต่อ API ของ Facebook" }} inline />} />
            <Row ok={!!s.line_account_url} label="LINE account link" value={s.line_account_url || "not configured"} note={<T b={{ en: "Link only. No LINE Messaging API connection.", th: "เป็นลิงก์เท่านั้น ไม่ได้เชื่อมต่อ LINE Messaging API" }} inline />} />
            <Row ok={e.enabled} label={<T b={{ en: "Email sending", th: "การส่งอีเมล" }} inline />} value={e.enabled ? "enabled (test mode)" : "disabled"} note={<T b={{ en: "Default is disabled. Even when enabled, only allowlisted test addresses can receive mail.", th: "ค่าเริ่มต้นคือปิด แม้เปิดแล้วก็ส่งได้เฉพาะที่อยู่ทดสอบที่อนุญาต" }} inline />} />
            <Row ok={e.smtpConfigured} label="SMTP" value={e.smtpHost ?? "not configured"} />
            <Row ok={e.allowlistCount > 0} label={<T b={{ en: "Test recipient allowlist", th: "รายชื่อผู้รับทดสอบที่อนุญาต" }} inline />} value={`${e.allowlistCount}`} note={`Rate limit: ${e.ratePerHour}/hour · one recipient per send · approval required`} />
          </ul>
        </Panel>
        <Panel title={{ en: "Email attempts (masked)", th: "ประวัติการส่งอีเมล (ปิดบังที่อยู่)" }}>
          {log.length === 0 ? <p className="text-sm text-muted-foreground"><T b={{ en: "No send attempts yet.", th: "ยังไม่มีการพยายามส่ง" }} /></p> : (
            <div className="overflow-x-auto"><table className="w-full min-w-[560px] text-xs" data-testid="outbox"><thead className="text-left text-muted-foreground"><tr><th className="p-1.5">Time (UTC)</th><th className="p-1.5">Campaign</th><th className="p-1.5">To</th><th className="p-1.5">Status</th><th className="p-1.5">Reason</th><th className="p-1.5">By</th></tr></thead>
              <tbody>{log.map((r, i) => <tr key={i} className="border-t"><td className="p-1.5">{r.created_at}</td><td className="p-1.5 font-mono">{r.campaign_id}</td><td className="p-1.5">{r.recipient_masked}</td><td className={cn("p-1.5", r.status === "sent" ? "text-emerald-800" : "text-orange-800")}>{r.status}</td><td className="p-1.5">{r.reason ?? "—"}</td><td className="p-1.5">{r.requested_by}</td></tr>)}</tbody></table></div>
          )}
        </Panel>
      </div>
    </>
  );
}
