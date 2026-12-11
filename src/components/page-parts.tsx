import type { ReactNode } from "react";
import { ChevronRight, Info, type LucideIcon } from "lucide-react";
import { T } from "@/lib/i18n/client";
import type { Bilingual, DictKey } from "@/lib/i18n/dict";
import { cn } from "@/lib/utils";

export function PageHeader({ title, subtitle, icon: Icon, actions }: { title: DictKey; subtitle?: DictKey; icon?: LucideIcon; actions?: ReactNode }) {
  return (
    <div className="mb-6 flex flex-wrap items-start gap-4">
      {Icon && (
        <span className="grid size-12 shrink-0 place-items-center rounded-2xl bg-white text-navy shadow-sm ring-1 ring-border">
          <Icon className="size-6" aria-hidden />
        </span>
      )}
      <div className="min-w-0 flex-1">
        <h1 className="text-2xl font-bold tracking-tight sm:text-3xl"><T k={title} /></h1>
        {subtitle && <p className="mt-1 text-muted-foreground"><T k={subtitle} /></p>}
      </div>
      {actions}
    </div>
  );
}

export function StatCard({ label, value, hint, icon: Icon, tone = "default" }: { label: DictKey; value: ReactNode; hint?: ReactNode; icon?: LucideIcon; tone?: "default" | "gold" | "navy" }) {
  return (
    <div className={cn("rounded-2xl border p-5 shadow-sm", tone === "navy" ? "border-navy bg-navy text-white" : tone === "gold" ? "border-amber-300 bg-gold-soft" : "bg-white")}>
      <div className="flex items-center gap-2 text-sm font-medium opacity-80">
        {Icon && <Icon className="size-4" aria-hidden />} <T k={label} />
      </div>
      <div className="mt-2 text-3xl font-bold tabular-nums">{value}</div>
      {hint && <div className="mt-1 text-xs opacity-70">{hint}</div>}
    </div>
  );
}

export function Panel({ title, children, className, badge }: { title: DictKey | Bilingual; children: ReactNode; className?: string; badge?: ReactNode }) {
  return (
    <section className={cn("rounded-2xl border bg-white p-5 shadow-sm", className)}>
      <div className="mb-4 flex items-center gap-2">
        <h2 className="font-semibold">{typeof title === "string" ? <T k={title} /> : <T b={title} />}</h2>
        {badge}
      </div>
      {children}
    </section>
  );
}

/** Collapsed section: keeps long secondary content one click away. */
export function Fold({ title, badge, children, className, open }: { title: DictKey | Bilingual; badge?: ReactNode; children: ReactNode; className?: string; open?: boolean }) {
  return (
    <details open={open} className={cn("group rounded-2xl border bg-white shadow-sm", className)}>
      <summary className="flex cursor-pointer list-none items-center gap-2 p-5 font-semibold [&::-webkit-details-marker]:hidden">
        <ChevronRight className="size-4 shrink-0 text-muted-foreground transition-transform group-open:rotate-90" aria-hidden />
        {typeof title === "string" ? <T k={title} /> : <T b={title} />}
        {badge}
      </summary>
      <div className="px-5 pb-5">{children}</div>
    </details>
  );
}

/** Small "how is this calculated" toggle for help text. */
export function HelpNote({ children, label = { en: "How this works", th: "วิธีการทำงาน" } }: { children: ReactNode; label?: Bilingual }) {
  return (
    <details className="group text-xs text-muted-foreground">
      <summary className="inline-flex cursor-pointer list-none items-center gap-1 font-medium hover:text-foreground [&::-webkit-details-marker]:hidden">
        <Info className="size-3.5" aria-hidden /> <T b={label} inline />
      </summary>
      <div className="mt-1.5 max-w-3xl">{children}</div>
    </details>
  );
}

export function SyntheticBadge({ className }: { className?: string }) {
  return <span className={cn("rounded-full border border-amber-300 bg-gold-soft px-2 py-0.5 text-[11px] font-medium text-navy", className)}>synthetic</span>;
}

/** Horizontal bar list rendered with CSS (exact values shown as text). */
export function BarList({ items, colorFor }: { items: { k: string; n: number; label?: ReactNode }[]; colorFor?: (k: string) => string }) {
  const max = Math.max(1, ...items.map((i) => i.n));
  const total = items.reduce((s, i) => s + i.n, 0);
  return (
    <ul className="space-y-2.5">
      {items.map((i) => (
        <li key={i.k} className="grid grid-cols-[7.5rem_1fr_4.5rem] items-center gap-3 text-sm">
          <span className="truncate font-medium">{i.label ?? i.k}</span>
          <span className="h-2.5 overflow-hidden rounded-full bg-muted">
            <span className={cn("block h-full rounded-full", colorFor?.(i.k) ?? "bg-navy")} style={{ width: `${(i.n / max) * 100}%` }} />
          </span>
          <span className="text-right tabular-nums text-muted-foreground">
            {i.n} <span className="text-xs">({total ? Math.round((i.n / total) * 100) : 0}%)</span>
          </span>
        </li>
      ))}
    </ul>
  );
}
