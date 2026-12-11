// Server-side LLM access (Anthropic Claude). Structured output only, strict validation, bounded retries, fail closed.
// Logs model / latency / tokens / cost / validation errors to llm_calls. Never logs prompts, notes or customer data.
import Anthropic from "@anthropic-ai/sdk";
import { betaZodOutputFormat } from "@anthropic-ai/sdk/helpers/beta/zod";
import type { z } from "zod";
import type { Db } from "./db-core";

export type Effort = "low" | "medium" | "high";
export type LlmMeta = { model: string; attempts: number; latencyMs: number; inputTokens: number; outputTokens: number; costUsd: number | null };
export type LlmResult<T> =
  | { ok: true; data: T; meta: LlmMeta }
  | { ok: false; code: "blocked_no_key" | "refusal" | "validation_error" | "api_error"; error: string; meta: LlmMeta | null; validationErrors?: string[]; lastOutput?: T };

export type StructuredRequest<T> = {
  purpose: "objective_parse" | "interest_match" | "content" | "feedback" | "calendar";
  campaignId?: string;
  system: string;
  user: string;
  schema: z.ZodType<T>;
  maxTokens?: number;
  effort?: Effort;
  /** Extra semantic checks after schema validation. Return error strings; any error triggers a retry, then fail closed. */
  postValidate?: (data: T) => string[];
};

export interface StructuredLlm {
  readonly available: boolean;
  readonly model: string;
  call<T>(req: StructuredRequest<T>): Promise<LlmResult<T>>;
}

export const DEFAULT_MODEL = "claude-opus-5-5";
const MAX_ATTEMPTS = 2; // our semantic retries; the SDK separately retries transient HTTP errors (default 2)

// USD per million tokens (Anthropic list prices, cached 2026-11-03). Unknown models -> cost not estimated.
const PRICES: Record<string, { in: number; out: number; cacheRead: number }> = {
  "claude-opus-5-5": { in: 4, out: 20, cacheRead: 0.2 },
  "claude-opus-4-8": { in: 5, out: 25, cacheRead: 0.5 },
  "claude-sonnet-5-5": { in: 2, out: 10, cacheRead: 0.1 },
  "claude-haiku-5-5": { in: 0.1, out: 0.5, cacheRead: 0.01 },
};

export function estimateCost(model: string, input: number, output: number, cacheRead = 0): number | null {
  const p = PRICES[model];
  if (!p) return null;
  return (input * p.in + output * p.out + cacheRead * p.cacheRead) / 1_000_000;
}

export function logLlmCall(
  db: Db,
  row: { campaignId?: string; purpose: string; model: string; status: string; attempts: number; latencyMs?: number; inputTokens?: number; outputTokens?: number; cacheRead?: number; cost?: number | null; errorCode?: string; validationErrors?: string[] },
) {
  db.prepare(
    `INSERT INTO llm_calls(campaign_id, purpose, model, status, attempts, latency_ms, input_tokens, output_tokens, cache_read_tokens, est_cost_usd, error_code, validation_errors_json)
     VALUES (?,?,?,?,?,?,?,?,?,?,?,?)`,
  ).run(
    row.campaignId ?? null, row.purpose, row.model, row.status, row.attempts, row.latencyMs ?? null, row.inputTokens ?? null, row.outputTokens ?? null,
    row.cacheRead ?? null, row.cost ?? null, row.errorCode ?? null, row.validationErrors?.length ? JSON.stringify(row.validationErrors.slice(0, 20)) : null,
  );
}

export function llmConfig() {
  const apiKey = process.env.LLM_API_KEY?.trim() || "";
  return {
    apiKey,
    available: apiKey.length > 0 && (process.env.LLM_PROVIDER ?? "anthropic") === "anthropic",
    model: process.env.LLM_MODEL?.trim() || DEFAULT_MODEL,
    // Pinned explicitly so an inherited ANTHROPIC_BASE_URL (e.g. from developer tooling) is never used by accident.
    baseURL: process.env.LLM_BASE_URL?.trim() || "https://api.anthropic.com",
  };
}

/** opts.model overrides LLM_MODEL (used by the evaluation runner to compare models). */
export function createAnthropicLlm(db: Db, opts: { model?: string } = {}): StructuredLlm {
  const cfg = { ...llmConfig(), ...(opts.model ? { model: opts.model } : {}) };
  const client = cfg.available ? new Anthropic({ apiKey: cfg.apiKey, baseURL: cfg.baseURL, timeout: 120_000, maxRetries: 2 }) : null;

  return {
    available: cfg.available,
    model: cfg.model,
    async call<T>(req: StructuredRequest<T>): Promise<LlmResult<T>> {
      if (!client) {
        logLlmCall(db, { campaignId: req.campaignId, purpose: req.purpose, model: cfg.model, status: "blocked_no_key", attempts: 0 });
        return { ok: false, code: "blocked_no_key", error: "LLM_API_KEY is not configured; AI step not run.", meta: null };
      }
      const started = Date.now();
      let inputTokens = 0, outputTokens = 0, cacheRead = 0, servedModel = cfg.model;
      let lastErrors: string[] = [];
      let lastOutput: T | undefined;
      const messages: Anthropic.Beta.BetaMessageParam[] = [{ role: "user", content: req.user }];

      for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt++) {
        try {
          const res = await client.beta.messages.parse({
            model: cfg.model,
            max_tokens: req.maxTokens ?? 8000,
            system: req.system,
            messages,
            output_config: { effort: req.effort ?? "medium", format: betaZodOutputFormat(req.schema) },
            // Server-side refusal fallback (Opus 5.5 safety classifiers can decline; the API re-runs on a fallback model).
            betas: ["server-side-fallback-2026-07-01"],
            fallbacks: "default",
          });
          servedModel = res.model;
          inputTokens += res.usage.input_tokens ?? 0;
          outputTokens += res.usage.output_tokens ?? 0;
          cacheRead += res.usage.cache_read_input_tokens ?? 0;
          const meta = (): LlmMeta => ({ model: servedModel, attempts: attempt, latencyMs: Date.now() - started, inputTokens, outputTokens, costUsd: estimateCost(servedModel, inputTokens, outputTokens, cacheRead) });

          if (res.stop_reason === "refusal") {
            logLlmCall(db, { campaignId: req.campaignId, purpose: req.purpose, model: servedModel, status: "refusal", attempts: attempt, latencyMs: meta().latencyMs, inputTokens, outputTokens, cacheRead, cost: meta().costUsd, errorCode: res.stop_details?.category ?? "refusal" });
            return { ok: false, code: "refusal", error: "The model declined this request.", meta: meta() };
          }
          const parsed = res.parsed_output;
          const errors = parsed === null || parsed === undefined
            ? [res.stop_reason === "max_tokens" ? "Output truncated at max_tokens." : "Output did not match the schema."]
            : (req.postValidate?.(parsed as T) ?? []);
          if (errors.length === 0) {
            const m = meta();
            logLlmCall(db, { campaignId: req.campaignId, purpose: req.purpose, model: servedModel, status: "ok", attempts: attempt, latencyMs: m.latencyMs, inputTokens, outputTokens, cacheRead, cost: m.costUsd, validationErrors: lastErrors });
            return { ok: true, data: parsed as T, meta: m };
          }
          lastErrors = errors;
          if (parsed !== null && parsed !== undefined) lastOutput = parsed as T;
          // Bounded repair: show the model its validation errors once.
          messages.push({ role: "assistant", content: res.content.filter((b) => b.type === "text") as Anthropic.Beta.BetaTextBlockParam[] });
          messages.push({ role: "user", content: `Your previous output failed validation:\n- ${errors.slice(0, 10).join("\n- ")}\nReturn corrected JSON only.` });
        } catch (e) {
          const code = e instanceof Anthropic.AuthenticationError ? "auth_error"
            : e instanceof Anthropic.RateLimitError ? "rate_limited"
            : e instanceof Anthropic.BadRequestError ? "bad_request"
            : e instanceof Anthropic.APIConnectionError ? "connection_error"
            : e instanceof Anthropic.APIError ? `api_${e.status}` : "unknown_error";
          logLlmCall(db, { campaignId: req.campaignId, purpose: req.purpose, model: servedModel, status: "api_error", attempts: attempt, latencyMs: Date.now() - started, inputTokens, outputTokens, errorCode: code });
          return { ok: false, code: "api_error", error: `LLM request failed (${code}).`, meta: null };
        }
      }
      const latencyMs = Date.now() - started;
      const cost = estimateCost(servedModel, inputTokens, outputTokens, cacheRead);
      logLlmCall(db, { campaignId: req.campaignId, purpose: req.purpose, model: servedModel, status: "validation_error", attempts: MAX_ATTEMPTS, latencyMs, inputTokens, outputTokens, cacheRead, cost, validationErrors: lastErrors });
      return { ok: false, code: "validation_error", error: `AI output failed validation after ${MAX_ATTEMPTS} attempts.`, validationErrors: lastErrors, lastOutput, meta: { model: servedModel, attempts: MAX_ATTEMPTS, latencyMs, inputTokens, outputTokens, costUsd: cost } };
    },
  };
}
