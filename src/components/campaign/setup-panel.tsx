"use client";

import { useState } from "react";
import { AlertTriangle, CheckCircle2, HelpCircle, Loader2, Save, ScanSearch, Users } from "lucide-react";
import { T, useT } from "@/lib/i18n/client";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import type { WorkspaceState, useApi } from "./workspace";

type Api = ReturnType<typeof useApi>;
const field = "w-full rounded-lg border border-input bg-white px-3 py-2 text-sm outline-none focus-visible:ring-3 focus-visible:ring-ring/50";

function Step({ n, title, done, children }: { n: number; title: { en: string; th: string }; done?: boolean; children: React.ReactNode }) {
  return (
    <section className="border-t pt-4 first:border-t-0 first:pt-0">
      <h3 className="mb-3 flex items-center gap-2 font-semibold">
        <span className={cn("grid size-6 place-items-center rounded-full text-xs font-bold", done ? "bg-success text-white" : "bg-navy text-white")}>{done ? "✓" : n}</span>
        <T b={title} />
      </h3>
      {children}
    </section>
  );
}

export function SetupPanel({ state, api }: { state: WorkspaceState; api: Api }) {
  const t = useT();
  const c = state.campaign;
  const [objective, setObjective] = useState(c.objective);
  const [eventId, setEventId] = useState(c.eventId ?? "");
  const [models, setModels] = useState<string[]>(c.criteria?.models ?? []);
  const [interests, setInterests] = useState<string[]>(c.criteria?.interests ?? []);

  const dirtyObjective = objective !== c.objective || (eventId || null) !== c.eventId;
  const toggle = (list: string[], set: (v: string[]) => void, v: string) => set(list.includes(v) ? list.filter((x) => x !== v) : [...list, v]);
  const p = c.parse;
  const criteriaChanged = JSON.stringify([...models].sort()) !== JSON.stringify([...(c.criteria?.models ?? [])].sort()) || JSON.stringify([...interests].sort()) !== JSON.stringify([...(c.criteria?.interests ?? [])].sort());

  return (
    <aside className="space-y-4 rounded-2xl border bg-white p-5 shadow-sm" aria-label="Campaign setup">
      <h2 className="text-lg font-semibold"><T b={{ en: "Campaign setup", th: "ตั้งค่าแคมเปญ" }} /></h2>

      <Step n={1} title={{ en: "Objective and event", th: "วัตถุประสงค์และอีเวนต์" }} done={!!p}>
        <select value={eventId} onChange={(e) => setEventId(e.target.value)} className={cn(field, "mb-2")} aria-label="Event">
          <option value="">{t({ en: "No event", th: "ไม่มีอีเวนต์" })}</option>
          {state.events.map((e) => <option key={e.event_id} value={e.event_id}>{e.event_id} · {e.title} · {e.event_date ?? "TBD"}</option>)}
        </select>
        <textarea rows={4} value={objective} onChange={(e) => setObjective(e.target.value)} className={field} aria-label="Objective" maxLength={2000} />
        <div className="mt-2 flex flex-wrap gap-2">
          {dirtyObjective && (
            <Button variant="outline" onClick={() => api.call("save", "", "PATCH", { objective, eventId: eventId || null })} disabled={!!api.busy}>
              <Save className="size-4" aria-hidden /> <T b={{ en: "Save (resets criteria)", th: "บันทึก (ล้างเงื่อนไข)" }} inline />
            </Button>
          )}
          <Button onClick={() => api.call("parse", "/parse", "POST", {})} disabled={!!api.busy || dirtyObjective} data-testid="extract-criteria">
            {api.busy === "parse" ? <Loader2 className="size-4 animate-spin" aria-hidden /> : <ScanSearch className="size-4" aria-hidden />}
            <T b={state.ai.available ? { en: "Extract criteria with AI", th: "ดึงเงื่อนไขด้วย AI" } : { en: "Extract criteria (rules-only)", th: "ดึงเงื่อนไข (กฎเท่านั้น)" }} inline />
          </Button>
          {state.ai.available && (
            <Button variant="ghost" onClick={() => api.call("parse", "/parse", "POST", { rulesOnly: true })} disabled={!!api.busy || dirtyObjective}>
              <T b={{ en: "Rules-only instead", th: "ใช้กฎเท่านั้นแทน" }} inline />
            </Button>
          )}
        </div>

        {p && (
          <div className="mt-3 space-y-2 text-sm" data-testid="parse-result">
            <p className="text-xs text-muted-foreground">
              <T b={{ en: "Extracted by", th: "ดึงโดย" }} inline />: {p.mode === "ai" ? `AI (${p.model ?? state.ai.model})` : "keyword rules (no AI)"} · {p.parsed_at?.slice(0, 19).replace("T", " ")} UTC
            </p>
            {p.questions.length > 0 && (
              <div className="rounded-lg border border-orange-300 bg-orange-50 p-3 text-orange-950" role="alert">
                <div className="mb-1 flex items-center gap-1.5 font-semibold"><HelpCircle className="size-4" aria-hidden /> <T b={{ en: "Clarification needed", th: "ต้องการคำชี้แจง" }} inline /></div>
                <ul className="list-disc space-y-1 pl-5">{p.questions.map((q, i) => <li key={i}><T b={q} /></li>)}</ul>
                <p className="mt-2 text-xs"><T b={{ en: "Edit the objective and extract again, or set the criteria below yourself.", th: "แก้ไขวัตถุประสงค์แล้วดึงใหม่ หรือกำหนดเงื่อนไขด้านล่างเอง" }} /></p>
              </div>
            )}
            {p.unverified_facts.length > 0 && (
              <div className="rounded-lg border border-amber-300 bg-gold-soft p-3">
                <div className="mb-1 flex items-center gap-1.5 font-semibold"><AlertTriangle className="size-4" aria-hidden /> <T b={{ en: "Unverified facts", th: "ข้อมูลที่ยังไม่ยืนยัน" }} inline /></div>
                <ul className="list-disc space-y-1 pl-5">{p.unverified_facts.map((q, i) => <li key={i}><T b={q} /></li>)}</ul>
              </div>
            )}
          </div>
        )}
      </Step>

      <Step n={2} title={{ en: "Confirm criteria", th: "ยืนยันเงื่อนไข" }} done={!!c.criteriaConfirmedAt && !criteriaChanged}>
        {!p ? <p className="text-sm text-muted-foreground"><T b={{ en: "Extract criteria first.", th: "ดึงเงื่อนไขก่อน" }} /></p> : (
          <>
            <fieldset className="mb-3">
              <legend className="mb-1 text-xs font-medium text-muted-foreground"><T b={{ en: "Models (exact match after normalization)", th: "รุ่นรถ (ต้องตรงกันหลังปรับรูปแบบ)" }} /></legend>
              <div className="flex flex-wrap gap-1.5">
                {state.catalog.map((m) => (
                  <label key={m} className={cn("cursor-pointer rounded-full border px-2.5 py-1 text-xs", models.includes(m) ? "border-navy bg-navy text-white" : "bg-white hover:bg-muted")}>
                    <input type="checkbox" className="sr-only" checked={models.includes(m)} onChange={() => toggle(models, setModels, m)} /> {m}
                  </label>
                ))}
              </div>
            </fieldset>
            <fieldset className="mb-3">
              <legend className="mb-1 text-xs font-medium text-muted-foreground"><T b={{ en: "Interests (judged from notes)", th: "ความสนใจ (พิจารณาจากบันทึก)" }} /></legend>
              <div className="flex flex-wrap gap-1.5">
                {state.interests.map((m) => (
                  <label key={m} className={cn("cursor-pointer rounded-full border px-2.5 py-1 text-xs", interests.includes(m) ? "border-amber-400 bg-primary text-navy" : "bg-white hover:bg-muted")}>
                    <input type="checkbox" className="sr-only" checked={interests.includes(m)} onChange={() => toggle(interests, setInterests, m)} /> {m}
                  </label>
                ))}
              </div>
            </fieldset>
            <p className="mb-2 text-xs text-muted-foreground"><T b={{ en: "Always enforced: marketing consent = yes. No / unknown consent is excluded.", th: "บังคับเสมอ: ต้องยินยอมรับการตลาด ลูกค้าที่ไม่ยินยอมหรือไม่ทราบสถานะจะถูกตัดออก" }} /></p>
            <Button onClick={() => api.call("criteria", "/criteria", "POST", { models, interests })} disabled={!!api.busy || models.length === 0} data-testid="confirm-criteria">
              <CheckCircle2 className="size-4" aria-hidden /> <T b={{ en: "Confirm criteria", th: "ยืนยันเงื่อนไข" }} inline />
            </Button>
            {models.length === 0 && <p className="mt-1 text-xs text-orange-700"><T b={{ en: "Select at least one model.", th: "เลือกอย่างน้อยหนึ่งรุ่น" }} /></p>}
          </>
        )}
      </Step>

      <Step n={3} title={{ en: "Match audience", th: "คัดเลือกกลุ่มเป้าหมาย" }} done={!!c.matchedAt}>
        <Button
          onClick={() => api.call("match", "/match", "POST", {})}
          disabled={!!api.busy || !c.criteriaConfirmedAt || criteriaChanged}
          data-testid="run-matching"
        >
          {api.busy === "match" ? <Loader2 className="size-4 animate-spin" aria-hidden /> : <Users className="size-4" aria-hidden />}
          <T b={state.ai.available ? { en: "Match with rules + AI evidence", th: "คัดเลือกด้วยกฎ + หลักฐานจาก AI" } : { en: "Match (rules-only)", th: "คัดเลือก (กฎเท่านั้น)" }} inline />
        </Button>
        {state.ai.available && c.criteriaConfirmedAt && (
          <Button variant="ghost" className="ml-1" onClick={() => api.call("match", "/match", "POST", { rulesOnly: true })} disabled={!!api.busy || criteriaChanged}>
            <T b={{ en: "Rules-only", th: "กฎเท่านั้น" }} inline />
          </Button>
        )}
        {criteriaChanged && c.criteriaConfirmedAt && <p className="mt-1 text-xs text-orange-700"><T b={{ en: "Criteria edited. Confirm again before matching.", th: "เงื่อนไขถูกแก้ไข ยืนยันอีกครั้งก่อนคัดเลือก" }} /></p>}
        {c.matchedAt && <p className="mt-2 text-xs text-muted-foreground"><T b={{ en: "Last matched", th: "คัดเลือกล่าสุด" }} inline />: {c.matchedAt} UTC</p>}
      </Step>
    </aside>
  );
}
