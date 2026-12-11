import { cn } from "@/lib/utils";
import { T } from "@/lib/i18n/client";
import { statusLabel } from "@/lib/labels";

const STYLES: Record<string, string> = {
  draft: "bg-slate-100 text-slate-700",
  needs_clarification: "bg-orange-100 text-orange-900",
  criteria_proposed: "bg-gold-soft text-navy",
  criteria_confirmed: "bg-gold-soft text-navy",
  audience_ready: "bg-sky-100 text-sky-900",
  approved: "bg-emerald-100 text-emerald-900",
  exported: "bg-navy text-white",
  historical_demo: "bg-muted text-muted-foreground",
};

export function StatusBadge({ status }: { status: string }) {
  return <span className={cn("whitespace-nowrap rounded-full px-2 py-0.5 text-[11px] font-medium", STYLES[status] ?? "bg-muted")}><T b={statusLabel(status)} inline /></span>;
}
