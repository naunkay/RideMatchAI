import { T } from "@/lib/i18n/client";
import type { FeedbackAnalysis } from "@/lib/server/insights";
import { cn } from "@/lib/utils";

const TONE = { positive: "bg-emerald-100 text-emerald-900", negative: "bg-orange-100 text-orange-900", mixed: "bg-slate-100 text-slate-800", request: "bg-sky-100 text-sky-900" } as const;

export function ThemeList({ a }: { a: FeedbackAnalysis }) {
  // When every theme carries the same caveat (keyword rules), show it once.
  const first = a.themes[0];
  const shared = !!first && !!(first.uncertainty_en || first.uncertainty_th) && a.themes.every((t) => t.uncertainty_en === first.uncertainty_en && t.uncertainty_th === first.uncertainty_th);
  return (
    <div data-testid={`themes-${a.mode}`}>
      <p className="mb-3 text-xs text-muted-foreground">
        {a.mode === "ai" ? `AI · ${a.model}` : "keyword rules (no AI)"} · {a.total} <T b={{ en: "comments", th: "ความคิดเห็น" }} inline /> · {a.created_at.slice(0, 16).replace("T", " ")} UTC
      </p>
      {shared && <p className="mb-3 text-[11px] text-amber-900"><T b={{ en: first.uncertainty_en, th: first.uncertainty_th }} inline /></p>}
      <ul className="space-y-3">
        {a.themes.map((t, i) => (
          <li key={i} className="rounded-xl border p-3">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-semibold"><T b={{ en: t.theme_en, th: t.theme_th }} /></span>
              <span className={cn("rounded-full px-2 py-0.5 text-[11px]", TONE[t.sentiment])}>{t.sentiment}</span>
              <span className="ml-auto text-sm font-bold tabular-nums">{t.count}</span>
            </div>
            <blockquote className="mt-1 border-l-2 border-primary pl-2 text-sm italic">“{t.quote}”</blockquote>
            <p className="mt-1 text-[11px] text-muted-foreground">
              <T b={{ en: "Evidence", th: "หลักฐาน" }} inline />: {t.ids.slice(0, 8).join(", ")}{t.ids.length > 8 ? ` +${t.ids.length - 8}` : ""}
            </p>
            {!shared && (t.uncertainty_en || t.uncertainty_th) && <p className="mt-1 text-[11px] text-amber-900"><T b={{ en: t.uncertainty_en, th: t.uncertainty_th }} inline /></p>}
          </li>
        ))}
      </ul>
      {a.unassigned.length > 0 && <p className="mt-2 text-xs text-muted-foreground"><T b={{ en: "Not in any theme", th: "ไม่อยู่ในประเด็นใด" }} inline />: {a.unassigned.length} ({a.unassigned.slice(0, 6).join(", ")})</p>}
    </div>
  );
}
