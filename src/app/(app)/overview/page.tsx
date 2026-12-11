import Link from "next/link";
import { AlertTriangle, ArrowRight, CalendarCheck, LayoutDashboard, Megaphone, ShieldCheck, Users } from "lucide-react";
import { getDb } from "@/lib/server/db";
import { overviewStats } from "@/lib/server/repo";
import { T } from "@/lib/i18n/client";
import { BarList, PageHeader, Panel, StatCard, SyntheticBadge } from "@/components/page-parts";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { StatusBadge } from "@/components/campaign/status-badge";

export const dynamic = "force-dynamic";

const consentColor = (k: string) => (k === "yes" ? "bg-success" : k === "no" ? "bg-orange-600" : "bg-slate-400");

export default function OverviewPage() {
  const s = overviewStats(getDb());
  const consentYes = s.customers.byConsent.find((c) => c.k === "yes")?.n ?? 0;

  return (
    <>
      <PageHeader title="overview.title" subtitle="overview.subtitle" icon={LayoutDashboard} />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="overview.customers" icon={Users} value={s.customers.total} hint={<>{s.customers.synthetic} synthetic</>} tone="navy" />
        <StatCard label="overview.consentYes" icon={ShieldCheck} value={consentYes} hint={s.customers.total ? `${Math.round((consentYes / s.customers.total) * 100)}% of customers` : "—"} />
        <StatCard label="overview.events" icon={CalendarCheck} value={s.events.total} hint={<>{s.events.undated} <T k="overview.undated" inline /></>} />
        <StatCard label="overview.campaigns" icon={Megaphone} value={s.campaigns.total} hint={<>{s.campaigns.total - s.campaigns.historical} <T b={{ en: "in this app", th: "สร้างในแอป" }} inline /> · {s.campaigns.historical} <T b={{ en: "historical (synthetic)", th: "ย้อนหลัง (สังเคราะห์)" }} inline /></>} tone="gold" />
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-2">
        <Panel title="overview.byConsent">
          <BarList items={s.customers.byConsent} colorFor={consentColor} />
          <p className="mt-4 text-xs text-muted-foreground"><T k="consent.legend" /></p>
        </Panel>
        <Panel title="overview.byModel">
          <BarList items={s.customers.byModel} colorFor={(k) => (k === "XMAX" ? "bg-primary" : "bg-navy")} />
        </Panel>
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-3">
        <Panel title="overview.funnel" badge={<SyntheticBadge />} className="lg:col-span-2">
          <div className="mb-4 flex gap-2 rounded-lg border border-amber-300 bg-gold-soft p-3 text-sm">
            <AlertTriangle className="mt-0.5 size-4 shrink-0" aria-hidden /> <T k="overview.syntheticWarn" />
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <div className="text-sm text-muted-foreground"><T k="overview.contacted" /></div>
              <div className="text-2xl font-bold tabular-nums">{s.campaigns.historicalContacted}</div>
            </div>
            <div>
              <div className="text-sm text-muted-foreground"><T k="overview.registered" /></div>
              <div className="text-2xl font-bold tabular-nums">{s.registrations.unique}</div>
              <div className="text-xs text-muted-foreground">unique (event, person)</div>
            </div>
            <div className="sm:col-span-2">
              <div className="mb-1 text-sm text-muted-foreground"><T k="col.channel" /></div>
              <BarList items={s.registrations.byChannel} />
            </div>
          </div>
          <p className="mt-4 text-xs text-muted-foreground" data-testid="test-submissions-note">
            <T b={{ en: `Synthetic historical rows only. ${s.registrations.testSubmissions} test registration(s) made in this app are counted on Events and Analytics, not here.`, th: `นับเฉพาะข้อมูลย้อนหลังที่สังเคราะห์ขึ้น การลงทะเบียนทดสอบในแอป ${s.registrations.testSubmissions} รายการแสดงในหน้าอีเวนต์และวิเคราะห์ผล ไม่นับรวมที่นี่` }} />
          </p>
        </Panel>
        <Panel title="overview.dataQuality">
          <dl className="space-y-3 text-sm">
            <div>
              <dt className="text-muted-foreground"><T k="overview.serviceDue" /></dt>
              <dd className="font-semibold tabular-nums">{s.serviceDueKnown} / {s.serviceRecords}</dd>
              <dd className="text-xs text-muted-foreground"><T k="overview.serviceDueNote" /></dd>
            </div>
            <div>
              <dt className="text-muted-foreground"><T k="overview.unknownModel" /></dt>
              <dd className="font-semibold tabular-nums">{s.customers.unknownModel}</dd>
            </div>
            <div>
              <dt className="text-muted-foreground"><T k="overview.campaignStatus" /></dt>
              <dd className="mt-1 flex flex-wrap gap-1.5">{s.campaigns.byStatus.filter((b) => b.k !== "historical_demo").map((b) => <span key={b.k} className="inline-flex items-center gap-1"><StatusBadge status={b.k} /><span className="text-xs font-semibold tabular-nums">{b.n}</span></span>)}</dd>
            </div>
          </dl>
        </Panel>
      </div>

      <div className="mt-6 flex flex-wrap items-center gap-3 rounded-2xl bg-navy p-5 text-white">
        <span className="flex-1 font-semibold"><T k="overview.nextStep" /></span>
        <Link href="/demo" className={cn(buttonVariants({ size: "lg" }), "px-4")}>
          <T k="nav.demo" inline /> <ArrowRight className="size-4" aria-hidden />
        </Link>
      </div>
    </>
  );
}
