import Link from "next/link";
import { Bot, ChevronRight, Sparkles } from "lucide-react";
import { getDb } from "@/lib/server/db";
import { listCampaigns, listEvents } from "@/lib/server/campaigns";
import { llmConfig } from "@/lib/server/llm";
import { T } from "@/lib/i18n/client";
import { PageHeader, Panel, SyntheticBadge, Fold } from "@/components/page-parts";
import { NewCampaignForm } from "@/components/campaign/new-campaign-form";
import { AiModeBanner } from "@/components/campaign/ai-mode-banner";
import { StatusBadge } from "@/components/campaign/status-badge";
import { ArchiveButton } from "@/components/campaign/archive-button";

export const dynamic = "force-dynamic";

export default async function CampaignsPage({ searchParams }: { searchParams: Promise<{ archived?: string }> }) {
  const showArchived = (await searchParams).archived === "1";
  const db = getDb();
  const campaigns = listCampaigns(db);
  const archived = listCampaigns(db, { archived: true });
  const events = listEvents(db).map((e) => ({ event_id: e.event_id, title: e.title, model: e.model, interest: e.interest, event_date: e.event_date }));
  const cfg = llmConfig();
  const mine = campaigns.filter((c) => c.source === "app");
  const historical = campaigns.filter((c) => c.source !== "app");

  return (
    <>
      <PageHeader title="nav.campaigns" icon={Sparkles} />
      <AiModeBanner available={cfg.available} model={cfg.model} />

      <div className="mt-6 grid gap-6 xl:grid-cols-[26rem_1fr]">
        <NewCampaignForm events={events} />
        <Panel title={{ en: "Your campaigns", th: "แคมเปญของคุณ" }}>
          {mine.length === 0 ? (
            <p className="text-sm text-muted-foreground"><T b={{ en: "No campaigns yet. Create one on the left (try the XMAX Touring Trip example).", th: "ยังไม่มีแคมเปญ สร้างแคมเปญทางด้านซ้าย (ลองตัวอย่าง XMAX Touring Trip)" }} /></p>
          ) : (
            <ul className="divide-y">
              {mine.map((c) => (
                <li key={c.campaign_id} className="flex items-center gap-1">
                  <Link href={`/campaigns/${c.campaign_id}`} className="flex min-w-0 flex-1 items-center gap-3 py-3 hover:bg-cream/60">
                    <div className="min-w-0 flex-1">
                      <div className="truncate font-medium">{c.title}{c.demo_run ? <span className="ml-2 rounded bg-sky-100 px-1.5 py-0.5 align-middle text-[10px] font-bold text-sky-900">DEMO RUN</span> : null}</div>
                      <div className="text-xs text-muted-foreground">{c.campaign_id} · {c.event_title ?? "no event"} · {c.created_at} UTC</div>
                    </div>
                    <span className="text-xs text-muted-foreground tabular-nums">{c.included} incl.</span>
                    {c.mode && <span className="inline-flex items-center gap-1 rounded-full bg-muted px-2 py-0.5 text-[11px]"><Bot className="size-3" aria-hidden />{c.mode === "ai" ? "AI" : "rules-only"}</span>}
                    <StatusBadge status={c.status} />
                    <ChevronRight className="size-4 text-muted-foreground" aria-hidden />
                  </Link>
                  <ArchiveButton id={c.campaign_id} archived={false} />
                </li>
              ))}
            </ul>
          )}
          {archived.length > 0 && (
            <div className="mt-3 border-t pt-3 text-sm">
              <Link href={showArchived ? "/campaigns" : "/campaigns?archived=1"} className="text-xs text-muted-foreground underline-offset-2 hover:underline">
                <T b={showArchived ? { en: "Hide archived", th: "ซ่อนที่เก็บถาวร" } : { en: `Show archived (${archived.length})`, th: `แสดงที่เก็บถาวร (${archived.length})` }} inline />
              </Link>
              {showArchived && (
                <ul className="mt-2 divide-y opacity-80" data-testid="archived-campaigns">
                  {archived.map((c) => (
                    <li key={c.campaign_id} className="flex items-center gap-2 py-2">
                      <Link href={`/campaigns/${c.campaign_id}`} className="min-w-0 flex-1 truncate hover:underline">{c.title} <span className="text-xs text-muted-foreground">{c.campaign_id}</span></Link>
                      <StatusBadge status={c.status} />
                      <ArchiveButton id={c.campaign_id} archived />
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}
        </Panel>
      </div>

      <Fold title={{ en: `Historical demo campaigns (${historical.length}, read-only)`, th: `แคมเปญตัวอย่างย้อนหลัง (${historical.length}, อ่านอย่างเดียว)` }} badge={<SyntheticBadge />} className="mt-6">
        <p className="mb-3 text-xs text-muted-foreground"><T k="overview.syntheticWarn" /></p>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-muted/60 text-left text-xs text-muted-foreground">
              <tr><th className="p-2">ID</th><th className="p-2">Title</th><th className="p-2">Event</th><th className="p-2">Contacted*</th><th className="p-2">Cost (THB)*</th><th className="p-2">Status</th></tr>
            </thead>
            <tbody>
              {historical.map((c) => (
                <tr key={c.campaign_id} className="border-t"><td className="p-2 font-mono text-xs">{c.campaign_id}</td><td className="p-2">{c.title}</td><td className="p-2">{c.event_title}</td><td className="p-2 tabular-nums">{c.contacted ?? "unknown"}</td><td className="p-2 tabular-nums">{c.cost_thb ?? "—"}</td><td className="p-2">{c.status}</td></tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="mt-2 text-[11px] text-muted-foreground"><T b={{ en: "* starter-kit synthetic values, illustrative only.", th: "* ค่าสังเคราะห์จากชุดเริ่มต้น ใช้เป็นตัวอย่างเท่านั้น" }} inline /></p>
      </Fold>
    </>
  );
}
