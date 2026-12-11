"use client";

import { useState } from "react";
import { countConsentExcluded } from "@/lib/campaign/audience-counts";
import { CheckCircle2, CircleHelp, ShieldCheck, UserCheck, UserX, Users, XCircle } from "lucide-react";
import { T, useT } from "@/lib/i18n/client";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import type { DecisionView, WorkspaceState, useApi } from "./workspace";

type Api = ReturnType<typeof useApi>;
type Tab = "include" | "review" | "exclude";

function Highlight({ text, quote }: { text: string | null; quote: string | null }) {
  if (!text) return <span className="text-muted-foreground">— (empty note)</span>;
  if (!quote) return <>{text}</>;
  const i = text.toLowerCase().indexOf(quote.toLowerCase());
  if (i < 0) return <>{text}</>;
  return <>{text.slice(0, i)}<mark className="rounded bg-primary/60 px-0.5 text-navy">{text.slice(i, i + quote.length)}</mark>{text.slice(i + quote.length)}</>;
}

function Override({ d, api }: { d: DecisionView; api: Api }) {
  const t = useT();
  const [note, setNote] = useState("");
  if (d.hardFail) return <span className="text-[11px] text-muted-foreground"><T b={{ en: "Locked by consent/model rule", th: "ถูกล็อกด้วยกฎความยินยอม/รุ่นรถ" }} /></span>;
  const send = (decision: "include" | "exclude") => api.call(`dec-${d.customer_id}`, "/decisions", "POST", { customerId: d.customer_id, decision, note }).then((r) => r && setNote(""));
  return (
    <div className="flex min-w-48 flex-col gap-1">
      <input value={note} onChange={(e) => setNote(e.target.value)} maxLength={300} placeholder={t({ en: "Reason (required)", th: "เหตุผล (จำเป็น)" })} className="h-7 rounded-md border border-input px-2 text-xs" aria-label={`Reason for ${d.customer_id}`} />
      <div className="flex gap-1">
        <Button size="xs" variant="outline" disabled={!note.trim() || !!api.busy || d.decision === "include"} onClick={() => send("include")}><UserCheck aria-hidden /> <T b={{ en: "Include", th: "รวม" }} inline /></Button>
        <Button size="xs" variant="outline" disabled={!note.trim() || !!api.busy || d.decision === "exclude"} onClick={() => send("exclude")}><UserX aria-hidden /> <T b={{ en: "Exclude", th: "ตัดออก" }} inline /></Button>
      </div>
    </div>
  );
}

export function AudiencePanel({ state, api }: { state: WorkspaceState; api: Api }) {
  const ds = state.decisions;
  const inc = ds.filter((d) => d.decision === "include");
  const rev = ds.filter((d) => d.decision === "review");
  const exc = ds.filter((d) => d.decision === "exclude");
  const [tab, setTab] = useState<Tab>(rev.length ? "review" : "include");
  const rows = tab === "include" ? inc : tab === "review" ? rev : exc;
  const consentExcluded = countConsentExcluded(ds);

  if (!state.campaign.matchedAt)
    return (
      <section className="flex flex-col items-center justify-center gap-2 self-start rounded-2xl border border-dashed bg-white/60 p-10 text-center text-muted-foreground">
        <Users className="mb-2 size-8" aria-hidden />
        <T b={{ en: "No audience yet. Extract and confirm criteria, then match.", th: "ยังไม่มีกลุ่มเป้าหมาย ดึงและยืนยันเงื่อนไข แล้วกดคัดเลือก" }} />
      </section>
    );

  const tabs: { k: Tab; n: number; label: { en: string; th: string }; icon: typeof CheckCircle2; tone: string }[] = [
    { k: "include", n: inc.length, label: { en: "Included", th: "ถูกเลือก" }, icon: CheckCircle2, tone: "text-emerald-700" },
    { k: "review", n: rev.length, label: { en: "Needs review", th: "ต้องตรวจสอบ" }, icon: CircleHelp, tone: "text-amber-700" },
    { k: "exclude", n: exc.length, label: { en: "Excluded (model matched)", th: "ถูกตัดออก (รุ่นตรง)" }, icon: XCircle, tone: "text-orange-700" },
  ];

  return (
    <section className="min-w-0 space-y-4" aria-label="Audience">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <div className="rounded-2xl border bg-white p-4 shadow-sm"><div className="text-xs text-muted-foreground"><T b={{ en: "Eligible", th: "มีสิทธิ์" }} /></div><div className="text-3xl font-bold tabular-nums" data-testid="count-include">{inc.length}</div></div>
        <div className={cn("rounded-2xl border p-4 shadow-sm", rev.length ? "border-amber-300 bg-gold-soft" : "bg-white")}><div className="text-xs text-muted-foreground"><T b={{ en: "Needs review", th: "ต้องตรวจสอบ" }} /></div><div className="text-3xl font-bold tabular-nums" data-testid="count-review">{rev.length}</div></div>
        <div className="rounded-2xl border bg-white p-4 shadow-sm"><div className="text-xs text-muted-foreground"><T b={{ en: "Excluded: consent", th: "ตัดออก: ความยินยอม" }} /></div><div className="text-3xl font-bold tabular-nums">{consentExcluded}</div></div>
        <div className="rounded-2xl border bg-white p-4 shadow-sm"><div className="text-xs text-muted-foreground"><T b={{ en: "Other models", th: "รุ่นอื่น" }} /></div><div className="text-3xl font-bold tabular-nums">{state.excludedByModel}</div><div className="text-[11px] text-muted-foreground">of {state.totalCustomers}</div></div>
      </div>

      <div className="rounded-2xl border bg-white shadow-sm">
        <div role="tablist" className="flex flex-wrap gap-1 border-b p-2">
          {tabs.map(({ k, n, label, icon: Icon, tone }) => (
            <button key={k} role="tab" aria-selected={tab === k} onClick={() => setTab(k)} className={cn("inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm font-medium", tab === k ? "bg-navy text-white" : "hover:bg-muted")}>
              <Icon className={cn("size-4", tab !== k && tone)} aria-hidden /> <T b={label} inline /> <span className="tabular-nums opacity-80">({n})</span>
            </button>
          ))}
          <span className="ml-auto flex items-center gap-1 px-2 text-[11px] text-muted-foreground"><ShieldCheck className="size-3.5" aria-hidden /> <T b={{ en: "Consent + model: deterministic rules", th: "ความยินยอม + รุ่น: กฎตายตัว" }} inline /></span>
        </div>
        <div className="max-h-[32rem] overflow-auto">
          <table className="w-full min-w-[820px] text-sm">
            <thead className="sticky top-0 z-10 bg-muted text-left text-xs text-muted-foreground">
              <tr>
                <th className="p-2"><T k="col.id" /></th><th className="p-2"><T k="col.model" /></th><th className="p-2"><T k="col.consent" /></th>
                <th className="p-2"><T b={{ en: "Note (evidence highlighted)", th: "บันทึก (ไฮไลต์หลักฐาน)" }} /></th>
                <th className="p-2"><T b={{ en: "Reason", th: "เหตุผล" }} /></th><th className="p-2"><T b={{ en: "Decided by", th: "ตัดสินโดย" }} /></th>
                <th className="p-2"><T b={{ en: "Human override", th: "ปรับโดยคน" }} /></th>
              </tr>
            </thead>
            <tbody>
              {rows.map((d) => (
                <tr key={d.customer_id} className="border-t align-top" data-testid={`row-${d.customer_id}`}>
                  <td className="p-2 font-mono text-xs">{d.customer_id}</td>
                  <td className="p-2">{d.model}</td>
                  <td className="p-2"><span className={cn("rounded-full px-2 py-0.5 text-xs", d.consent === "yes" ? "bg-emerald-50 text-emerald-800" : d.consent === "no" ? "bg-orange-50 text-orange-800" : "bg-slate-100")}>{d.consent}</span></td>
                  <td className="max-w-64 p-2"><Highlight text={d.notes} quote={d.evidence} /></td>
                  <td className="max-w-72 p-2 text-xs">
                    {d.reason_en && <T b={{ en: d.reason_en, th: d.reason_th ?? d.reason_en }} />}
                    {d.human_note && <div className="mt-1 rounded bg-sky-50 px-1.5 py-0.5 text-sky-900">Staff: {d.human_note}</div>}
                  </td>
                  <td className="p-2 text-xs"><span className="rounded bg-muted px-1.5 py-0.5">{d.match_source === "ai" ? "AI + rules" : d.match_source === "guard" ? "safety guard" : d.match_source === "human" ? "human" : "rules"}</span></td>
                  <td className="p-2"><Override d={d} api={api} /></td>
                </tr>
              ))}
              {rows.length === 0 && <tr><td colSpan={7} className="p-8 text-center text-muted-foreground">—</td></tr>}
            </tbody>
          </table>
        </div>
      </div>
    </section>
  );
}
