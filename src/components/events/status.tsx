import { cn } from "@/lib/utils";

const TONE: Record<string, string> = {
  open: "bg-emerald-100 text-emerald-900",
  draft: "bg-slate-100 text-slate-800",
  closed: "bg-orange-100 text-orange-900",
  cancelled: "bg-red-100 text-red-900",
  registered: "bg-emerald-100 text-emerald-900",
  waitlisted: "bg-amber-100 text-amber-900",
};
export function EventStatusBadge({ status }: { status: string }) {
  return <span className={cn("rounded-full px-2 py-0.5 text-xs font-medium", TONE[status] ?? "bg-muted")}>{status}</span>;
}
