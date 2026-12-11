"use client";

import { useState } from "react";
import { AlertTriangle, Copy, Eye, FileText, Pencil, Loader2, Mail, MessageCircle, Megaphone, Save, Sparkles, XCircle } from "lucide-react";
import { toast } from "sonner";
import { T, useT } from "@/lib/i18n/client";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import type { DraftView, WorkspaceState, useApi } from "./workspace";
import { ChannelPreview } from "./channel-preview";
import { channelLabel } from "@/lib/labels";

type Api = ReturnType<typeof useApi>;
const META = {
  facebook: { icon: Megaphone, label: { en: "Facebook public post", th: "โพสต์สาธารณะ Facebook" }, hint: { en: "Public. No customer data.", th: "สาธารณะ ห้ามมีข้อมูลลูกค้า" } },
  email: { icon: Mail, label: { en: "Individual email", th: "อีเมลรายบุคคล" }, hint: { en: "Professional; one template sent individually.", th: "เป็นทางการ ใช้แม่แบบเดียวส่งรายบุคคล" } },
  line: { icon: MessageCircle, label: { en: "LINE message", th: "ข้อความ LINE" }, hint: { en: "Short and friendly.", th: "สั้นและเป็นกันเอง" } },
} as const;
const area = "w-full rounded-lg border border-input bg-white px-3 py-2 text-sm leading-relaxed outline-none focus-visible:ring-3 focus-visible:ring-ring/50";

function DraftCard({ d, api }: { d: DraftView; api: Api }) {
  const t = useT();
  const [view, setView] = useState<"edit" | "preview">("edit");
  const [v, setV] = useState({ subject_en: d.subject_en, subject_th: d.subject_th, body_en: d.body_en, body_th: d.body_th });
  const dirty = v.subject_en !== d.subject_en || v.subject_th !== d.subject_th || v.body_en !== d.body_en || v.body_th !== d.body_th;
  const m = META[d.channel];
  const blocks = d.findings.filter((f) => f.severity === "block");
  const warns = d.findings.filter((f) => f.severity === "warn");
  const copy = async (s: string) => { await navigator.clipboard.writeText(s); toast.success(t({ en: "Copied", th: "คัดลอกแล้ว" })); };

  return (
    <article className={cn("rounded-2xl border bg-white p-4 shadow-sm", blocks.length && "border-orange-300")} data-testid={`draft-${d.channel}`}>
      <header className="mb-3 flex flex-wrap items-center gap-2">
        <m.icon className="size-5 text-navy" aria-hidden />
        <h3 className="font-semibold"><T b={m.label} inline /></h3>
        <span className="text-xs text-muted-foreground"><T b={m.hint} inline /></span>
        <span className="ml-auto inline-flex rounded-lg border p-0.5 text-xs" role="group" aria-label="View">
          <button type="button" onClick={() => setView("edit")} className={cn("inline-flex items-center gap-1 rounded-md px-2 py-0.5", view === "edit" && "bg-navy text-white")} aria-pressed={view === "edit"}><Pencil className="size-3" aria-hidden /> <T b={{ en: "Edit", th: "แก้ไข" }} inline /></button>
          <button type="button" onClick={() => setView("preview")} className={cn("inline-flex items-center gap-1 rounded-md px-2 py-0.5", view === "preview" && "bg-navy text-white")} aria-pressed={view === "preview"} data-testid={`preview-${d.channel}`}><Eye className="size-3" aria-hidden /> <T b={{ en: "Preview", th: "ตัวอย่าง" }} inline /></button>
        </span>
        <span className="rounded bg-muted px-1.5 py-0.5 text-[11px]">{d.generated_by === "template" ? "fact template (no AI)" : `AI: ${d.generated_by}`}{d.edited ? " · edited by staff" : ""}</span>
      </header>
      <div className="grid gap-3 md:grid-cols-2">
        {(["en", "th"] as const).map((lang) => (
          <div key={lang} className={cn("rounded-xl p-3", lang === "en" ? "bg-sky-50/60" : "bg-violet-50/60")}>
            <div className="mb-2 flex items-center gap-2 text-xs font-semibold">
              <span className="rounded bg-white px-1.5 py-0.5 ring-1 ring-border">{lang.toUpperCase()}</span>
              {lang === "en" ? "English" : "ภาษาไทย"}
              <button type="button" className="ml-auto inline-flex items-center gap-1 text-muted-foreground hover:text-foreground" onClick={() => copy((d.channel === "email" ? v[`subject_${lang}`] + "\n\n" : "") + v[`body_${lang}`])}>
                <Copy className="size-3.5" aria-hidden /> {t({ en: "Copy", th: "คัดลอก" })}
              </button>
            </div>
            {view === "preview" ? <ChannelPreview channel={d.channel} lang={lang} c={{ subject: v[`subject_${lang}`], body: v[`body_${lang}`] }} /> : <>
            {d.channel === "email" && (
              <input value={v[`subject_${lang}`]} onChange={(e) => setV({ ...v, [`subject_${lang}`]: e.target.value })} className={cn(area, "mb-2 font-medium")} aria-label={`${d.channel} subject ${lang}`} lang={lang} />
            )}
            <textarea value={v[`body_${lang}`]} onChange={(e) => setV({ ...v, [`body_${lang}`]: e.target.value })} rows={d.channel === "line" ? 5 : 8} className={area} aria-label={`${d.channel} body ${lang}`} lang={lang} />
            </>}
          </div>
        ))}
      </div>
      {(blocks.length > 0 || warns.length > 0) && (
        <ul className="mt-3 space-y-1 text-xs" aria-label="Content checks">
          {blocks.map((f, i) => <li key={`b${i}`} className="flex gap-1.5 text-orange-800"><XCircle className="size-3.5 shrink-0" aria-hidden /> <span><code>{f.code}</code> · {f.field} · <T b={f} inline /></span></li>)}
          {warns.map((f, i) => <li key={`w${i}`} className="flex gap-1.5 text-amber-800"><AlertTriangle className="size-3.5 shrink-0" aria-hidden /> <span><code>{f.code}</code> · <T b={f} inline /></span></li>)}
        </ul>
      )}
      {d.missing.length > 0 && (
        <p className="mt-2 text-xs text-muted-foreground"><T b={{ en: "Missing facts to confirm", th: "ข้อมูลที่ยังขาด" }} inline />: {d.missing.map((x) => t(x)).join(" · ")}</p>
      )}
      {dirty && (
        <div className="mt-3 flex items-center gap-2">
          <Button onClick={() => api.call(`draft-${d.channel}`, "/drafts", "PUT", { channel: d.channel, ...v })} disabled={!!api.busy}><Save className="size-4" aria-hidden /> <T b={{ en: "Save edit (re-checks and invalidates approval)", th: "บันทึก (ตรวจใหม่และยกเลิกการอนุมัติ)" }} inline /></Button>
          <Button variant="ghost" onClick={() => setV({ subject_en: d.subject_en, subject_th: d.subject_th, body_en: d.body_en, body_th: d.body_th })}><T b={{ en: "Undo", th: "ยกเลิก" }} inline /></Button>
        </div>
      )}
    </article>
  );
}

export function DraftsPanel({ state, api }: { state: WorkspaceState; api: Api }) {
  const c = state.campaign;
  const ready = !!c.criteriaConfirmedAt && !!state.event;
  const gen = async (action: "ai" | "template") => {
    const r = await api.call<{ warning: string | null }>(`gen-${action}`, "/drafts", "POST", { action });
    if (r?.warning) toast.warning(r.warning, { duration: 10000 });
  };

  return (
    <section className="space-y-4" aria-labelledby="drafts-title">
      <div className="flex flex-wrap items-center gap-2">
        <h2 id="drafts-title" className="flex-1 text-lg font-semibold"><T b={{ en: "Bilingual drafts", th: "ร่างข้อความสองภาษา" }} /></h2>
        <Button onClick={() => gen("ai")} disabled={!ready || !state.ai.available || !!api.busy} title={state.ai.available ? undefined : "LLM_API_KEY not configured"} data-testid="generate-ai">
          {api.busy === "gen-ai" ? <Loader2 className="size-4 animate-spin" aria-hidden /> : <Sparkles className="size-4" aria-hidden />}
          <T b={{ en: "Generate with AI", th: "สร้างด้วย AI" }} inline />
        </Button>
        <Button variant="outline" onClick={() => gen("template")} disabled={!ready || !!api.busy} data-testid="generate-template">
          <FileText className="size-4" aria-hidden /> <T b={{ en: "Fact template (no AI)", th: "แม่แบบข้อเท็จจริง (ไม่ใช้ AI)" }} inline />
        </Button>
      </div>
      {!state.ai.available && <p className="text-xs text-orange-800"><T b={{ en: "AI drafting is disabled (no LLM_API_KEY). The fact template is a plain fill-in of event facts, clearly labelled. It is not AI output.", th: "ปิดการร่างด้วย AI (ไม่มี LLM_API_KEY) แม่แบบข้อเท็จจริงเป็นการเติมข้อมูลอีเวนต์แบบธรรมดา ไม่ใช่ผลลัพธ์จาก AI" }} /></p>}
      {!ready && <p className="text-sm text-muted-foreground"><T b={{ en: "Confirm criteria and select an event to create drafts.", th: "ยืนยันเงื่อนไขและเลือกอีเวนต์เพื่อสร้างร่างข้อความ" }} /></p>}
      {state.links.registration && (
        <div className="flex flex-wrap items-center gap-2 text-xs" data-testid="registration-links">
          <span className="text-muted-foreground"><T b={{ en: "Registration links (one per channel, for attribution)", th: "ลิงก์ลงทะเบียน (แยกตามช่องทางเพื่อวัดผล)" }} inline />:</span>
          {Object.entries(state.links.registration).map(([k, u]) => <LinkChip key={k} channel={k} url={u} />)}
        </div>
      )}
      <div className="space-y-4">{state.drafts.map((d) => <DraftCard key={`${d.channel}-${d.updated_at}`} d={d} api={api} />)}</div>
    </section>
  );
}

function LinkChip({ channel, url }: { channel: string; url: string }) {
  const t = useT();
  return (
    <span className="inline-flex items-center gap-1 rounded-full border bg-white py-0.5 pl-2.5 pr-1 shadow-sm" title={url}>
      <a href={url} target="_blank" rel="noreferrer" className="font-medium underline-offset-2 hover:underline">{channelLabel(channel)}</a>
      <button type="button" className="rounded-full p-1 hover:bg-muted" aria-label={`Copy ${channelLabel(channel)} link`}
        onClick={async () => { await navigator.clipboard.writeText(url); toast.success(t({ en: `${channelLabel(channel)} link copied`, th: `คัดลอกลิงก์ ${channelLabel(channel)} แล้ว` })); }}>
        <Copy className="size-3.5" aria-hidden />
      </button>
    </span>
  );
}
