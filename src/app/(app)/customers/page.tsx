import Link from "next/link";
import { AlertTriangle, ChevronLeft, ChevronRight, Search, Users } from "lucide-react";
import { getDb } from "@/lib/server/db";
import { branches, distinctValues, importIssues, listCustomers, recentImports } from "@/lib/server/repo";
import { maskEmail } from "@/lib/import/customers";
import { T } from "@/lib/i18n/client";
import type { DictKey } from "@/lib/i18n/dict";
import { PageHeader, Panel } from "@/components/page-parts";
import { ImportPanel } from "@/components/import-panel";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export const dynamic = "force-dynamic";

type SP = Record<string, string | string[] | undefined>;
const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? "";

function ConsentBadge({ v }: { v: string }) {
  const map: Record<string, { k: DictKey; c: string }> = {
    yes: { k: "consent.yes", c: "bg-emerald-50 text-emerald-800 ring-emerald-200" },
    no: { k: "consent.no", c: "bg-orange-50 text-orange-800 ring-orange-200" },
    unknown: { k: "consent.unknown", c: "bg-slate-100 text-slate-700 ring-slate-200" },
  };
  const m = map[v] ?? map.unknown;
  return <span className={cn("inline-flex rounded-full px-2 py-0.5 text-xs font-medium ring-1", m.c)}><T k={m.k} inline /></span>;
}

const selectCls = "h-9 rounded-lg border border-input bg-white px-2.5 text-sm outline-none focus-visible:ring-3 focus-visible:ring-ring/50";

export default async function CustomersPage({ searchParams }: { searchParams: Promise<SP> }) {
  const sp = await searchParams;
  const db = getDb();
  const f = {
    q: one(sp.q).slice(0, 100),
    model: one(sp.model),
    consent: one(sp.consent),
    branch: one(sp.branch),
    channel: one(sp.channel),
    interest: one(sp.interest),
    flagged: one(sp.flagged),
    page: Number(one(sp.page)) || 1,
  };
  const data = listCustomers(db, f);
  const opts = distinctValues(db);
  const brs = branches(db);
  const imports = recentImports(db);
  const batch = one(sp.batch);
  const batchIssues = batch ? importIssues(db, batch) : [];
  const anyFilter = !!(f.q || f.model || f.consent || f.branch || f.channel || f.interest || f.flagged);

  const pageHref = (p: number) => {
    const u = new URLSearchParams();
    for (const [k, v] of Object.entries({ ...f, page: String(p) })) if (v && k !== "page") u.set(k, String(v));
    u.set("page", String(p));
    return `/customers?${u}`;
  };

  return (
    <>
      <PageHeader title="customers.title" subtitle="customers.subtitle" icon={Users} />

      <div className="grid gap-6 xl:grid-cols-[1fr_20rem]">
        <ImportPanel />
        <Panel title="import.recent">
          {imports.length === 0 ? <p className="text-sm text-muted-foreground">—</p> : (
            <ul className="space-y-3 text-sm">
              {imports.map((b) => (
                <li key={b.batch_id} className="rounded-lg border p-2.5">
                  <div className="truncate font-medium" title={b.filename}>{b.filename}</div>
                  <div className="text-xs text-muted-foreground">{b.created_at} UTC · {b.source}</div>
                  <div className="mt-1 text-xs">+{b.imported_rows} · ↻{b.replaced_rows} · skip {b.skipped_rows} · ✕{b.rejected_rows} · ⚑{b.flagged_rows}</div>
                  {(b.rejected_rows > 0 || b.flagged_rows > 0 || b.skipped_rows > 0) && (
                    <Link href={`/customers?batch=${encodeURIComponent(b.batch_id)}#batch`} className="text-xs font-medium text-navy underline"><T k="import.viewIssues" inline /></Link>
                  )}
                </li>
              ))}
            </ul>
          )}
        </Panel>
      </div>

      {batch && (
        <Panel title={{ en: `Issues in batch ${batch}`, th: `ปัญหาในการนำเข้า ${batch}` }} className="mt-6" badge={<Link href="/customers" className="ml-auto text-xs underline">✕</Link>}>
          <div id="batch" className="max-h-72 overflow-auto rounded-lg border">
            <table className="w-full text-sm">
              <thead className="sticky top-0 bg-muted text-left text-xs"><tr><th className="p-2"><T k="import.row" /></th><th className="p-2"><T k="col.id" /></th><th className="p-2">Severity</th><th className="p-2">Code</th><th className="p-2">Message</th></tr></thead>
              <tbody>
                {batchIssues.map((i, n) => (
                  <tr key={n} className="border-t"><td className="p-2">{i.row_number}</td><td className="p-2 font-mono text-xs">{i.customer_id ?? "—"}</td><td className="p-2">{i.severity}</td><td className="p-2"><code className="text-xs">{i.code}</code></td><td className="p-2">{i.message}</td></tr>
                ))}
                {batchIssues.length === 0 && <tr><td colSpan={5} className="p-3 text-muted-foreground">—</td></tr>}
              </tbody>
            </table>
          </div>
        </Panel>
      )}

      <section className="mt-6 rounded-2xl border bg-white shadow-sm">
        <form method="get" action="/customers" className="flex flex-wrap items-end gap-2 border-b p-4" role="search">
          <label className="relative min-w-56 flex-1">
            <span className="sr-only"><T k="customers.search" /></span>
            <Search className="pointer-events-none absolute left-2.5 top-2.5 size-4 text-muted-foreground" aria-hidden />
            <input name="q" defaultValue={f.q} placeholder="Search ID, note or interest / ค้นหา" className={cn(selectCls, "w-full pl-8")} />
          </label>
          <select name="model" defaultValue={f.model} className={selectCls} aria-label="Model filter">
            <option value="">All models / ทุกรุ่น</option>
            {opts.models.map((m) => <option key={m} value={m}>{m}</option>)}
          </select>
          <select name="consent" defaultValue={f.consent} className={selectCls} aria-label="Consent filter">
            <option value="">All consent / ทุกสถานะ</option>
            <option value="yes">yes</option><option value="no">no</option><option value="unknown">unknown</option>
          </select>
          <select name="branch" defaultValue={f.branch} className={selectCls} aria-label="Branch filter">
            <option value="">All branches / ทุกสาขา</option>
            {brs.map((b) => <option key={b.branch_id} value={b.branch_id}>{b.branch_id} · {b.name}</option>)}
          </select>
          <select name="channel" defaultValue={f.channel} className={selectCls} aria-label="Channel filter">
            <option value="">All channels / ทุกช่องทาง</option>
            {opts.channels.map((m) => <option key={m} value={m}>{m}</option>)}
          </select>
          <select name="interest" defaultValue={f.interest} className={selectCls} aria-label="Interest filter">
            <option value="">All interests / ทุกความสนใจ</option>
            {opts.interests.map((m) => <option key={m} value={m}>{m}</option>)}
          </select>
          <label className="flex h-9 items-center gap-2 px-1 text-sm">
            <input type="checkbox" name="flagged" value="1" defaultChecked={f.flagged === "1"} className="size-4 accent-[var(--rm-navy)]" />
            <T k="customers.onlyFlagged" />
          </label>
          <button type="submit" className={cn(buttonVariants({ size: "lg" }), "px-4")}><T k="customers.apply" /></button>
          {anyFilter && <Link href="/customers" className={cn(buttonVariants({ variant: "ghost", size: "lg" }))}><T k="customers.reset" /></Link>}
        </form>

        <div className="flex flex-wrap items-center gap-3 px-4 py-3 text-sm text-muted-foreground">
          <span data-testid="customer-total"><strong className="text-foreground tabular-nums">{data.total}</strong> <T k="customers.showing" inline /></span>
          <span className="hidden sm:inline">·</span>
          <span className="text-xs"><T k="consent.legend" /></span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[960px] text-sm">
            <thead className="bg-muted/60 text-left text-xs text-muted-foreground">
              <tr>
                {(["col.id", "col.model", "col.branch", "col.purchase", "col.channel", "col.consent", "col.interest", "col.notes", "col.email", "col.source"] as DictKey[]).map((k) => (
                  <th key={k} scope="col" className="px-3 py-2 font-medium"><T k={k} /></th>
                ))}
              </tr>
            </thead>
            <tbody>
              {data.rows.map((c) => (
                <tr key={c.customer_id} className="border-t hover:bg-cream/60">
                  <td className="px-3 py-2 font-mono text-xs">
                    {c.customer_id}
                    {c.issue_count > 0 && <span title="Has import flags" className="ml-1 inline-flex text-amber-600"><AlertTriangle className="size-3.5" aria-label="flagged" /></span>}
                  </td>
                  <td className="px-3 py-2">
                    <span className="font-medium">{c.model ?? "—"}</span>
                    {!c.model_known && <span className="ml-1 rounded bg-orange-100 px-1 text-[10px] text-orange-800">unknown</span>}
                    {c.model_raw && c.model_raw !== c.model && <div className="text-[11px] text-muted-foreground">raw: “{c.model_raw}”</div>}
                  </td>
                  <td className="px-3 py-2">{c.branch_id ?? "—"}</td>
                  <td className="whitespace-nowrap px-3 py-2 tabular-nums">{c.purchase_date ?? "—"}</td>
                  <td className="px-3 py-2">{c.preferred_channel}</td>
                  <td className="px-3 py-2">
                    <ConsentBadge v={c.marketing_consent} />
                    {c.consent_raw && c.consent_raw.trim().toLowerCase() !== c.marketing_consent && <div className="text-[11px] text-muted-foreground">raw: “{c.consent_raw}”</div>}
                  </td>
                  <td className="px-3 py-2">{c.interest ?? "—"}</td>
                  <td className="max-w-64 px-3 py-2"><span className="line-clamp-2" title={c.notes ?? ""}>{c.notes ?? "—"}</span></td>
                  <td className="px-3 py-2 text-xs text-muted-foreground">{maskEmail(c.email) ?? "—"}</td>
                  <td className="px-3 py-2 text-xs">
                    <span className={cn("rounded-full px-2 py-0.5", c.source === "synthetic" ? "bg-gold-soft" : "bg-slate-100")}>{c.source}</span>
                  </td>
                </tr>
              ))}
              {data.rows.length === 0 && (
                <tr><td colSpan={10} className="px-3 py-10 text-center text-muted-foreground"><T k={anyFilter ? "customers.empty" : "customers.emptyDb"} /></td></tr>
              )}
            </tbody>
          </table>
        </div>

        <nav aria-label="Pagination" className="flex items-center justify-between gap-3 border-t px-4 py-3 text-sm">
          <span className="text-muted-foreground"><T k="page.page" inline /> {data.page} / {data.pages}</span>
          <div className="flex gap-2">
            {data.page > 1 ? (
              <Link href={pageHref(data.page - 1)} className={cn(buttonVariants({ variant: "outline" }))}><ChevronLeft className="size-4" aria-hidden /> <T k="page.prev" inline /></Link>
            ) : <span className={cn(buttonVariants({ variant: "outline" }), "pointer-events-none opacity-50")} aria-disabled><ChevronLeft className="size-4" aria-hidden /> <T k="page.prev" inline /></span>}
            {data.page < data.pages ? (
              <Link href={pageHref(data.page + 1)} className={cn(buttonVariants({ variant: "outline" }))}><T k="page.next" inline /> <ChevronRight className="size-4" aria-hidden /></Link>
            ) : <span className={cn(buttonVariants({ variant: "outline" }), "pointer-events-none opacity-50")} aria-disabled><T k="page.next" inline /> <ChevronRight className="size-4" aria-hidden /></span>}
          </div>
        </nav>
      </section>
    </>
  );
}
