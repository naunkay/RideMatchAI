"use client";

import { useState } from "react";
import { BadgeCheck, Ban, Download, Loader2, ShieldAlert, Stamp } from "lucide-react";
import { toast } from "sonner";
import { T, useT } from "@/lib/i18n/client";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import type { WorkspaceState, useApi } from "./workspace";
import { EmailTestPanel } from "./email-test-panel";
import { DemoFillButton } from "@/components/demo-fill-button";

type Api = ReturnType<typeof useApi>;

export function ApprovalPanel({ state, api }: { state: WorkspaceState; api: Api }) {
  const t = useT();
  const [name, setName] = useState("");
  const [dropped, setDropped] = useState<{ customer_id: string; reason: string }[] | null>(null);
  const a = state.approval;
  const c = state.campaign;

  async function download(kind: "audience" | "content") {
    api.setBusy(`export-${kind}`);
    try {
      const res = await fetch(`/api/campaigns/${c.id}/export?kind=${kind}`);
      if (!res.ok) { toast.error((await res.json()).error); return; }
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = `${c.id}_${kind === "audience" ? "audience" : "drafts"}.csv`;
      link.click();
      URL.revokeObjectURL(url);
      if (kind === "audience") {
        const d = JSON.parse(res.headers.get("x-ridematch-dropped") ?? "[]");
        setDropped(d);
        toast.success(`${res.headers.get("x-ridematch-exported")} ${t({ en: "rows exported", th: "แถวถูกส่งออก" })}${d.length ? ` · ${d.length} ${t({ en: "dropped at consent recheck", th: "ถูกตัดออกเมื่อตรวจความยินยอมซ้ำ" })}` : ""}`);
      }
    } finally {
      api.setBusy(null);
    }
  }

  return (
    <section className="grid gap-6 lg:grid-cols-[1fr_1fr]" aria-labelledby="approval-title">
      <div className="rounded-2xl border bg-white p-5 shadow-sm">
        <h2 id="approval-title" className="mb-3 flex items-center gap-2 text-lg font-semibold"><Stamp className="size-5" aria-hidden /> <T b={{ en: "Human approval", th: "การอนุมัติโดยคน" }} /></h2>
        {a.valid && a.active ? (
          <div className="rounded-xl border border-emerald-300 bg-emerald-50 p-3 text-sm text-emerald-900" data-testid="approval-valid">
            <div className="flex items-center gap-1.5 font-semibold"><BadgeCheck className="size-4" aria-hidden /> <T b={{ en: "Approved", th: "อนุมัติแล้ว" }} inline /> · {a.active.approval_id}</div>
            <div className="text-xs">{a.active.approved_by} · {a.active.created_at} UTC</div>
            <div className="mt-1 text-xs"><T b={{ en: "Any change to criteria, audience or drafts invalidates this approval.", th: "การเปลี่ยนเงื่อนไข กลุ่มเป้าหมาย หรือร่างข้อความจะยกเลิกการอนุมัตินี้" }} /></div>
          </div>
        ) : (
          <>
            {state.blockers.length > 0 ? (
              <ul className="mb-3 space-y-1 rounded-xl border border-orange-200 bg-orange-50 p-3 text-sm text-orange-900" data-testid="approval-blockers">
                {state.blockers.map((b, i) => <li key={i} className="flex gap-1.5"><Ban className="mt-0.5 size-3.5 shrink-0" aria-hidden /> <T b={b} inline /></li>)}
              </ul>
            ) : (
              <p className="mb-3 text-sm text-emerald-800"><T b={{ en: "All checks pass. Review the audience and drafts, then approve.", th: "ผ่านการตรวจทั้งหมด ตรวจทานกลุ่มเป้าหมายและร่างข้อความ แล้วอนุมัติ" }} /></p>
            )}
            <div className="flex flex-wrap gap-2">
              <input value={name} onChange={(e) => setName(e.target.value)} maxLength={80} placeholder={t({ en: "Approver name", th: "ชื่อผู้อนุมัติ" })} className="h-9 flex-1 rounded-lg border border-input px-3 text-sm" aria-label="Approver name" />
              <DemoFillButton className="h-9" onFill={() => setName("Demo Manager")} />
              <Button size="lg" className="bg-success px-4 text-white hover:bg-success/90" disabled={!name.trim() || state.blockers.length > 0 || !!api.busy} onClick={() => api.call("approve", "/approve", "POST", { approvedBy: name })} data-testid="approve">
                {api.busy === "approve" ? <Loader2 className="size-4 animate-spin" aria-hidden /> : <BadgeCheck className="size-4" aria-hidden />}
                <T b={{ en: "Approve campaign draft", th: "อนุมัติร่างแคมเปญ" }} inline />
              </Button>
            </div>
          </>
        )}
        {a.history.length > 0 && (
          <details className="mt-3 text-xs text-muted-foreground">
            <summary className="cursor-pointer"><T b={{ en: "Approval history", th: "ประวัติการอนุมัติ" }} inline /> ({a.history.length})</summary>
            <ul className="mt-2 space-y-1">
              {a.history.map((h) => <li key={h.approval_id}><code>{h.approval_id}</code> · {h.status} · {h.approved_by} · {h.created_at}{h.invalidated_reason ? ` · ${h.invalidated_reason}` : ""}</li>)}
            </ul>
          </details>
        )}
      </div>

      <div className="rounded-2xl border bg-white p-5 shadow-sm">
        <h2 className="mb-3 flex items-center gap-2 text-lg font-semibold"><Download className="size-5" aria-hidden /> <T b={{ en: "Export", th: "ส่งออก" }} /></h2>
        <p className="mb-3 text-sm text-muted-foreground"><T b={{ en: "Only approved, eligible rows are exported. Consent and model are rechecked against the live customer records at export time. Exporting does not contact anyone.", th: "ส่งออกเฉพาะแถวที่อนุมัติและมีสิทธิ์ ระบบตรวจความยินยอมและรุ่นรถซ้ำกับข้อมูลล่าสุดขณะส่งออก การส่งออกไม่ได้ติดต่อลูกค้า" }} /></p>
        <div className="flex flex-wrap gap-2">
          <Button size="lg" variant="outline" disabled={!a.valid || !!api.busy} onClick={() => download("audience")} data-testid="export-audience"><Download className="size-4" aria-hidden /> <T b={{ en: "Audience CSV", th: "CSV กลุ่มเป้าหมาย" }} inline /></Button>
          <Button size="lg" variant="outline" disabled={!a.valid || !!api.busy} onClick={() => download("content")} data-testid="export-content"><Download className="size-4" aria-hidden /> <T b={{ en: "Drafts CSV", th: "CSV ร่างข้อความ" }} inline /></Button>
        </div>
        {!a.valid && <p className="mt-2 flex items-center gap-1.5 text-xs text-orange-800"><ShieldAlert className="size-3.5" aria-hidden /> <T b={{ en: "Export is blocked until the campaign has a valid approval.", th: "ส่งออกไม่ได้จนกว่าแคมเปญจะได้รับการอนุมัติที่ยังมีผล" }} inline /></p>}
        {c.exportedAt && <p className="mt-2 text-xs text-muted-foreground"><T b={{ en: "Last exported", th: "ส่งออกล่าสุด" }} inline />: {c.exportedAt} UTC</p>}
        {dropped && dropped.length > 0 && (
          <div className="mt-3 rounded-lg border border-orange-200 bg-orange-50 p-2 text-xs text-orange-900" data-testid="export-dropped">
            <T b={{ en: "Dropped at export recheck", th: "ถูกตัดออกเมื่อตรวจซ้ำขณะส่งออก" }} inline />: {dropped.map((d) => `${d.customer_id} (${d.reason})`).join(", ")}
          </div>
        )}
      </div>

      <EmailTestPanel state={state} api={api} />

      <details className="rounded-2xl border bg-white p-5 text-sm shadow-sm lg:col-span-2">
        <summary className="cursor-pointer font-semibold"><T b={{ en: "AI call log (model, latency, tokens, cost; no content stored)", th: "บันทึกการเรียก AI (รุ่น เวลา โทเค็น ค่าใช้จ่าย ไม่เก็บเนื้อหา)" }} inline /> ({state.llmCalls.length})</summary>
        {state.llmCalls.length === 0 ? <p className="mt-2 text-muted-foreground">—</p> : (
          <div className="mt-3 overflow-x-auto">
            <table className="w-full text-xs">
              <thead className="text-left text-muted-foreground"><tr><th className="p-1.5">Time (UTC)</th><th className="p-1.5">Purpose</th><th className="p-1.5">Model</th><th className="p-1.5">Status</th><th className="p-1.5">Attempts</th><th className="p-1.5">Latency</th><th className="p-1.5">Tokens in/out</th><th className="p-1.5">Est. USD</th></tr></thead>
              <tbody>
                {state.llmCalls.map((l, i) => (
                  <tr key={i} className="border-t"><td className="p-1.5">{l.created_at}</td><td className="p-1.5">{l.purpose}</td><td className="p-1.5">{l.model}</td>
                    <td className={cn("p-1.5", l.status !== "ok" && "text-orange-700")}>{l.status}{l.error_code ? ` (${l.error_code})` : ""}</td><td className="p-1.5">{l.attempts}</td>
                    <td className="p-1.5 tabular-nums">{l.latency_ms != null ? `${(l.latency_ms / 1000).toFixed(1)}s` : "—"}</td><td className="p-1.5 tabular-nums">{l.input_tokens ?? "—"} / {l.output_tokens ?? "—"}</td>
                    <td className="p-1.5 tabular-nums">{l.est_cost_usd != null ? l.est_cost_usd.toFixed(4) : "—"}</td></tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </details>
    </section>
  );
}
