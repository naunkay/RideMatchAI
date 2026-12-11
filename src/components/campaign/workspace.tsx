"use client";

import { useCallback, useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Bot, CalendarClock, Cpu } from "lucide-react";
import type { Bilingual } from "@/lib/i18n/dict";
import type { RuleReason } from "@/lib/campaign/rules";
import type { GuardFinding } from "@/lib/campaign/content-guard";
import type { ApprovalState } from "@/lib/server/campaigns";
import { T, useT } from "@/lib/i18n/client";
import { StatusBadge } from "./status-badge";
import { SetupPanel } from "./setup-panel";
import { AudiencePanel } from "./audience-panel";
import { DraftsPanel } from "./drafts-panel";
import { ApprovalPanel } from "./approval-panel";

export type DecisionView = {
  customer_id: string; decision: "include" | "exclude" | "review"; reasons: RuleReason[]; hardFail: boolean; evidence: string | null;
  reason_en: string | null; reason_th: string | null; decided_by: string; match_source: string | null; human_note: string | null;
  model: string | null; consent: string; notes: string | null; interest: string | null; channel: string; branch: string | null;
};
export type DraftView = { channel: "facebook" | "email" | "line"; subject_en: string; subject_th: string; body_en: string; body_th: string; missing: Bilingual[]; findings: GuardFinding[]; generated_by: string; edited: boolean; updated_at: string };
export type WorkspaceState = {
  ai: { available: boolean; model: string };
  campaign: {
    id: string; title: string; objective: string; eventId: string | null; status: string; mode: string | null;
    criteria: { models: string[]; interests: string[]; eventId: string | null } | null;
    parse: { models: string[]; interests: string[]; clarification_required: boolean; questions: Bilingual[]; unverified_facts: Bilingual[]; mode: string; parsed_at: string; model: string | null } | null;
    criteriaConfirmedAt: string | null; matchedAt: string | null; exportedAt: string | null;
  };
  event: { event_id: string; title: string; model: string | null; interest: string | null; event_date: string | null; location: string | null; capacity: number; status: string; source: string } | null;
  events: { event_id: string; title: string; event_date: string | null }[];
  catalog: string[];
  interests: string[];
  decisions: DecisionView[];
  excludedByModel: number;
  totalCustomers: number;
  drafts: DraftView[];
  approval: ApprovalState;
  blockers: Bilingual[];
  llmCalls: { purpose: string; model: string; status: string; attempts: number; latency_ms: number | null; input_tokens: number | null; output_tokens: number | null; est_cost_usd: number | null; error_code: string | null; created_at: string }[];
  links: { facebook_page_url: string; line_account_url: string; registration: Record<string, string> | null };
  email: { enabled: boolean; allowlistCount: number; smtpConfigured: boolean; smtpHost: string | null; ratePerHour: number };
};

/** Shared mutation helper: JSON request, toast on error (with blocker details), refresh server state on success. */
export function useApi(campaignId: string) {
  const router = useRouter();
  const t = useT();
  const [busy, setBusy] = useState<string | null>(null);
  const call = useCallback(
    async <R = Record<string, unknown>,>(key: string, path: string, method: string, body?: unknown): Promise<R | null> => {
      setBusy(key);
      try {
        const res = await fetch(`/api/campaigns/${campaignId}${path}`, { method, headers: { "content-type": "application/json" }, body: body === undefined ? undefined : JSON.stringify(body) });
        const json = await res.json().catch(() => ({}));
        if (!res.ok) {
          const blockers = (json.details?.blockers as Bilingual[] | undefined)?.map((b) => t(b)).join(" · ");
          toast.error(json.error ?? `HTTP ${res.status}`, { description: blockers ?? (Array.isArray(json.details) ? json.details.join("; ") : undefined), duration: 8000 });
          return null;
        }
        router.refresh();
        return json as R;
      } catch (e) {
        toast.error((e as Error).message);
        return null;
      } finally {
        setBusy(null);
      }
    },
    [campaignId, router, t],
  );
  return { call, busy, setBusy };
}

export function CampaignWorkspace({ state }: { state: WorkspaceState }) {
  const { campaign: c, event } = state;
  const api = useApi(c.id);
  const usedAi = c.mode === "ai";

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-start gap-3">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">{c.title}</h1>
            <StatusBadge status={c.status} />
            {c.mode && (
              <span className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-medium ${usedAi ? "bg-emerald-100 text-emerald-900" : "bg-orange-100 text-orange-900"}`} data-testid="mode-badge">
                {usedAi ? <Bot className="size-3" aria-hidden /> : <Cpu className="size-3" aria-hidden />}
                {usedAi ? `AI · ${state.ai.model}` : "rules-only (no AI)"}
              </span>
            )}
          </div>
          <p className="mt-1 text-xs text-muted-foreground">{c.id} · <T b={{ en: "Draft only. No messages are sent by this app.", th: "เป็นร่างเท่านั้น แอปนี้ไม่ส่งข้อความใด ๆ" }} inline /></p>
        </div>
        {event && (
          <div className="flex items-center gap-3 rounded-2xl bg-navy px-4 py-3 text-white">
            <CalendarClock className="size-5 text-gold" aria-hidden />
            <div className="text-sm">
              <div className="font-semibold">{event.title}</div>
              <div className="text-xs text-white/70">
                {event.model} · {event.interest} · <T b={{ en: "Date", th: "วันที่" }} inline />: <strong className="text-gold">{event.event_date ?? "TBD"}</strong> · cap. {event.capacity} · {event.source}
              </div>
            </div>
          </div>
        )}
      </header>

      <div className="grid gap-6 xl:grid-cols-[24rem_1fr]">
        <SetupPanel key={JSON.stringify([c.objective, c.eventId, c.criteria, c.parse?.parsed_at])} state={state} api={api} />
        <AudiencePanel state={state} api={api} />
      </div>
      <DraftsPanel state={state} api={api} />
      <ApprovalPanel state={state} api={api} />
    </div>
  );
}
