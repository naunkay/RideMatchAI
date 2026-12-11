import Link from "next/link";
import { emailStatus } from "@/lib/server/email";
import { notFound, redirect } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { getDb } from "@/lib/server/db";
import {
  approvalBlockers, approvalState, getDecisions, getDrafts, getSettings, interestVocabulary, listEvents, llmCallsFor, parseCriteria, registrationUrl, CHANNELS,
  type CampaignRow,
} from "@/lib/server/campaigns";
import { modelCatalog } from "@/lib/server/repo";
import { llmConfig } from "@/lib/server/llm";
import { CampaignWorkspace, type WorkspaceState } from "@/components/campaign/workspace";
import type { RuleReason } from "@/lib/campaign/rules";
import type { GuardFinding } from "@/lib/campaign/content-guard";

export const dynamic = "force-dynamic";

export default async function CampaignPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const db = getDb();
  const c = db.prepare("SELECT * FROM campaigns WHERE campaign_id=?").get(id) as CampaignRow | undefined;
  if (!c) notFound();
  if (c.source !== "app") redirect("/campaigns");

  const events = listEvents(db);
  const event = events.find((e) => e.event_id === c.event_id) ?? null;
  const decisions = getDecisions(db, id).map((d) => ({ ...d, reasons: JSON.parse(d.rule_reasons_json) as RuleReason[] }));
  const HARD = ["CONSENT_NO", "CONSENT_UNKNOWN", "MODEL_UNKNOWN", "MODEL_MISMATCH"];
  const modelMismatchOnly = (d: (typeof decisions)[number]) => d.reasons.some((r) => r.code === "MODEL_MISMATCH" || r.code === "MODEL_UNKNOWN");
  const excludedOther = decisions.filter((d) => d.decision === "exclude" && modelMismatchOnly(d));
  const state: WorkspaceState = {
    ai: { available: llmConfig().available, model: llmConfig().model },
    campaign: {
      id: c.campaign_id, title: c.title, objective: c.objective ?? "", eventId: c.event_id, status: c.status, mode: c.mode,
      criteria: parseCriteria(c), parse: c.parse_json ? JSON.parse(c.parse_json) : null,
      criteriaConfirmedAt: c.criteria_confirmed_at, matchedAt: c.matched_at, exportedAt: c.exported_at,
    },
    event: event && { event_id: event.event_id, title: event.title, model: event.model, interest: event.interest, event_date: event.event_date, location: event.location, capacity: event.capacity, status: event.status, source: event.source },
    events: events.map((e) => ({ event_id: e.event_id, title: e.title, event_date: e.event_date })),
    catalog: modelCatalog(db),
    interests: interestVocabulary(db),
    decisions: decisions
      .filter((d) => !(d.decision === "exclude" && modelMismatchOnly(d)))
      .map((d) => ({
        customer_id: d.customer_id, decision: d.decision, reasons: d.reasons, hardFail: d.reasons.some((r) => HARD.includes(r.code)), evidence: d.evidence_quote,
        reason_en: d.reason_en, reason_th: d.reason_th, decided_by: d.decided_by, match_source: d.match_source, human_note: d.human_note,
        model: d.model, consent: d.marketing_consent, notes: d.notes, interest: d.interest, channel: d.preferred_channel, branch: d.branch_id,
      })),
    excludedByModel: excludedOther.length,
    totalCustomers: decisions.length,
    drafts: getDrafts(db, id).map((d) => ({
      channel: d.channel, subject_en: d.subject_en ?? "", subject_th: d.subject_th ?? "", body_en: d.body_en ?? "", body_th: d.body_th ?? "",
      missing: JSON.parse(d.missing_facts_json ?? "[]"), findings: JSON.parse(d.guard_findings_json ?? "[]") as GuardFinding[], generated_by: d.generated_by, edited: !!d.edited, updated_at: d.updated_at,
    })),
    approval: approvalState(db, id),
    blockers: approvalBlockers(db, id),
    llmCalls: llmCallsFor(db, id),
    email: emailStatus(),
    links: { ...getSettings(db), registration: event ? Object.fromEntries(CHANNELS.map((ch) => [ch, registrationUrl(event, id, ch)])) as Record<string, string> : null },
  };

  return (
    <>
      <Link href="/campaigns" className="mb-4 inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"><ArrowLeft className="size-4" aria-hidden /> Campaigns</Link>
      <CampaignWorkspace state={state} />
    </>
  );
}
