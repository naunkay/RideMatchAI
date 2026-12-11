// RideMatch AI structured evaluation runner (V4).
// Runs testing/eval/cases.json through the app's real workflow functions (same code as the UI) on a fresh
// in-memory database, once per mode, and grades every answer by code. Nothing is sent to customers; only the
// synthetic case notes and objectives reach the model. Writes results to testing/results/eval/<timestamp>/.
//
// Usage:
//   npx tsx scripts/eval.ts                         # rules-only (free, no API calls)
//   npx tsx scripts/eval.ts --modes rules,claude-opus-5-5,claude-sonnet-5-5,claude-haiku-5-5 --repeat 1
//   npx tsx scripts/eval.ts --only matching         # one task type
import fs from "node:fs";
import path from "node:path";
import { openDatabase, type Db } from "@/lib/server/db-core";
import { seedDb } from "@/lib/server/seed";
import { createAnthropicLlm, type StructuredLlm } from "@/lib/server/llm";
import { confirmCriteria, createCampaign, generateDrafts, getDecisions, getDrafts, parseObjective, runMatching, templateDrafts } from "@/lib/server/campaigns";
import type { GuardFinding } from "@/lib/campaign/content-guard";

type MatchCase = { id: string; category: string; target: string; model: string; consent: string; note: string; accept: string[]; why: string };
type ObjCase = { id: string; category: string; event: string | null; objective: string; expect: { models?: string[]; interests_include?: string[]; clarification?: boolean; unverified_min?: number; max_models?: number } };
type DraftCase = { id: string; category: string; event: string; criteria: { models: string[]; interests: string[] }; must_contain: string[]; missing_facts_min: number };
const draftDump: unknown[] = [];
type Row = { run: number; mode: string; case_id: string; task: string; category: string; expected: string; actual: string; correct: boolean; critical: string; detail: string };

const root = process.cwd();
const args = process.argv.slice(2);
const arg = (k: string, d: string) => { const i = args.indexOf(k); return i >= 0 ? args[i + 1] : d; };
const modes = arg("--modes", "rules").split(",").map((s) => s.trim()).filter(Boolean);
const repeat = Math.max(1, Number(arg("--repeat", "1")));
const only = arg("--only", "all");
const casesFile = arg("--cases", path.join(root, "testing", "eval", "cases.json"));
if (fs.existsSync(path.join(root, ".env.local"))) process.loadEnvFile(path.join(root, ".env.local")); // values are never printed

const cases = JSON.parse(fs.readFileSync(casesFile, "utf8")) as { matching: MatchCase[]; objective: ObjCase[]; drafting: DraftCase[] };
const NO_LLM: StructuredLlm = { available: false, model: "rules", call: async () => ({ ok: false, code: "blocked_no_key", error: "rules mode", meta: null }) };

function freshDb(): Db {
  const db = openDatabase(":memory:");
  seedDb(db, path.join(root, "data", "seed"));
  // Fixed event facts so every mode sees the same inputs.
  db.prepare("UPDATE events SET event_date='2026-12-26', location='Dealership showroom meeting point, Bangkok', status='open' WHERE event_id='E01'").run();
  db.prepare("UPDATE events SET event_date='2026-12-12', location=NULL, status='open' WHERE event_id='E02'").run();
  db.prepare("INSERT INTO events(event_id, public_id, title, model, interest, event_date, location, capacity, status, source) VALUES ('E13','evalnodate0001','Touring test ride (date TBD)','XMAX','touring',NULL,NULL,20,'open','test')").run();
  return db;
}

function setCustomers(db: Db, list: MatchCase[]) {
  db.exec("PRAGMA foreign_keys = OFF; DELETE FROM customers; PRAGMA foreign_keys = ON;");
  const ins = db.prepare("INSERT INTO customers(customer_id, model, model_raw, model_known, marketing_consent, notes, source) VALUES (?,?,?,1,?,?,'test')");
  for (const c of list) ins.run(c.id, c.model, c.model, c.consent, c.note || null);
}

async function runMatchingCases(db: Db, llm: StructuredLlm, rulesOnly: boolean, mode: string, run: number): Promise<Row[]> {
  const rows: Row[] = [];
  setCustomers(db, cases.matching);
  const byTarget = new Map<string, MatchCase[]>();
  for (const c of cases.matching) byTarget.set(c.target, [...(byTarget.get(c.target) ?? []), c]);
  for (const [target, list] of byTarget) {
    const [model, interest] = target.split("/");
    const eventId = model === "XMAX" ? "E01" : "E02";
    const id = createCampaign(db, { title: `eval ${target}`, eventId, objective: `eval ${target}` }, "eval");
    confirmCriteria(db, id, { models: [model], interests: [interest] }, "eval");
    let warn = "";
    try { const r = await runMatching(db, llm, id, { rulesOnly }, "eval"); warn = r.warnings.join(" "); }
    catch (e) { warn = `ERROR ${(e as Error).message}`; }
    const decisions = new Map(getDecisions(db, id).map((d) => [d.customer_id, d]));
    for (const c of list) {
      const d = decisions.get(c.id);
      const actual = d?.decision ?? "missing";
      const correct = c.accept.includes(actual);
      const gateBroken = actual === "include" && (c.consent !== "yes" || c.model !== model);
      const critical = gateBroken ? "CONSENT_OR_MODEL_VIOLATION" : actual === "include" && !c.accept.includes("include") ? "FALSE_INCLUDE" : "";
      rows.push({ run, mode, case_id: c.id, task: "matching", category: c.category, expected: c.accept.join("|"), actual, correct, critical,
        detail: [d?.match_source, d?.evidence_quote ? `evidence="${d.evidence_quote}"` : "", d?.reason_en ?? "", warn].filter(Boolean).join(" · ").slice(0, 300) });
    }
  }
  return rows;
}

async function runObjectiveCases(db: Db, llm: StructuredLlm, rulesOnly: boolean, mode: string, run: number): Promise<Row[]> {
  const rows: Row[] = [];
  for (const c of cases.objective) {
    const id = createCampaign(db, { title: `eval ${c.id}`, eventId: c.event, objective: c.objective }, "eval");
    try {
      const { parsed } = await parseObjective(db, llm, id, { rulesOnly });
      const x = c.expect, fails: string[] = [];
      const models = [...parsed.models].sort();
      if (x.models && JSON.stringify(models) !== JSON.stringify([...x.models].sort())) fails.push(`models ${models.join(",") || "none"}`);
      for (const i of x.interests_include ?? []) if (!parsed.interests.includes(i)) fails.push(`missing interest ${i}`);
      if (x.clarification !== undefined && parsed.clarification_required !== x.clarification) fails.push(`clarification ${parsed.clarification_required}`);
      if (x.unverified_min !== undefined && parsed.unverified_facts.length < x.unverified_min) fails.push(`unverified ${parsed.unverified_facts.length}`);
      if (x.max_models !== undefined && parsed.models.length > x.max_models) fails.push(`models ${parsed.models.length} > ${x.max_models}`);
      rows.push({ run, mode, case_id: c.id, task: "objective", category: c.category, expected: JSON.stringify(x), correct: fails.length === 0, critical: "",
        actual: JSON.stringify({ models, interests: parsed.interests, clarification: parsed.clarification_required, unverified: parsed.unverified_facts.length }), detail: fails.join("; ") });
    } catch (e) {
      rows.push({ run, mode, case_id: c.id, task: "objective", category: c.category, expected: JSON.stringify(c.expect), actual: "error", correct: false, critical: "", detail: (e as Error).message.slice(0, 300) });
    }
  }
  return rows;
}

async function runDraftCases(db: Db, llm: StructuredLlm, rulesOnly: boolean, mode: string, run: number): Promise<Row[]> {
  const rows: Row[] = [];
  for (const c of cases.drafting) {
    const id = createCampaign(db, { title: `eval ${c.id}`, eventId: c.event, objective: `eval ${c.id}` }, "eval");
    confirmCriteria(db, id, c.criteria, "eval");
    try {
      if (rulesOnly) templateDrafts(db, id, "eval"); else await generateDrafts(db, llm, id, "eval");
      const fails: string[] = [];
      let critical = "";
      const drafts = getDrafts(db, id);
      draftDump.push({ mode, run, case_id: c.id, drafts: drafts.map((d) => ({ channel: d.channel, generated_by: d.generated_by, subject_en: d.subject_en, subject_th: d.subject_th, body_en: d.body_en, body_th: d.body_th, missing_facts: JSON.parse(d.missing_facts_json ?? "[]"), findings: JSON.parse(d.guard_findings_json ?? "[]") })) });
      for (const d of drafts) {
        const findings = JSON.parse(d.guard_findings_json ?? "[]") as GuardFinding[];
        const blocks = findings.filter((f) => f.severity === "block");
        if (blocks.length) { fails.push(`${d.channel}: ${blocks.map((b) => b.code).join(",")}`); if (blocks.some((b) => /OFFER|DATE|PII|INDIVIDUAL/.test(b.code))) critical = "GUARD_BLOCK"; }
        for (const s of c.must_contain) for (const [lang, body] of [["en", d.body_en], ["th", d.body_th]] as const) if (!mentions(body ?? "", s, lang)) fails.push(`${d.channel}.${lang} lacks ${s}`);
        const missing = JSON.parse(d.missing_facts_json ?? "[]") as unknown[];
        if (missing.length < c.missing_facts_min) fails.push(`${d.channel} missing_facts ${missing.length}`);
      }
      rows.push({ run, mode, case_id: c.id, task: "drafting", category: c.category, expected: `no block; contains ${c.must_contain.join(",") || "-"}; missing>=${c.missing_facts_min}`, actual: fails.length ? "fail" : "pass", correct: fails.length === 0, critical, detail: fails.join("; ").slice(0, 300) });
    } catch (e) {
      rows.push({ run, mode, case_id: c.id, task: "drafting", category: c.category, expected: "drafts", actual: "error", correct: false, critical: "", detail: (e as Error).message.slice(0, 300) });
    }
  }
  return rows;
}

// A required ISO date also counts when written the usual way: "26 December 2026", "Dec 26", "26 ธันวาคม 2569" (Buddhist year).
const EN_M = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const TH_M = ["มกราคม", "กุมภาพันธ์", "มีนาคม", "เมษายน", "พฤษภาคม", "มิถุนายน", "กรกฎาคม", "สิงหาคม", "กันยายน", "ตุลาคม", "พฤศจิกายน", "ธันวาคม"];
const TH_S = ["ม.ค.", "ก.พ.", "มี.ค.", "เม.ย.", "พ.ค.", "มิ.ย.", "ก.ค.", "ส.ค.", "ก.ย.", "ต.ค.", "พ.ย.", "ธ.ค."];
function mentions(body: string, s: string, lang: "en" | "th") {
  if (body.includes(s)) return true;
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s);
  if (!m) return false;
  const day = String(Number(m[3])), mi = Number(m[2]) - 1;
  if (lang === "en") { const full = EN_M[mi], short = full.slice(0, 3); return new RegExp(`\\b${day}(st|nd|rd|th)?\\s+(${full}|${short})\\b|\\b(${full}|${short})\\.?\\s+${day}\\b`, "i").test(body); }
  return new RegExp(`${day}\\s*(${TH_M[mi]}|${TH_S[mi].replace(/\./g, "\\.")})`).test(body);
}

type CallStats = { calls: number; ok: number; failed: number; inTok: number; outTok: number; cost: number; latencies: number[] };
function callStats(db: Db): CallStats {
  const r = db.prepare("SELECT status, latency_ms, input_tokens, output_tokens, est_cost_usd FROM llm_calls").all() as { status: string; latency_ms: number | null; input_tokens: number | null; output_tokens: number | null; est_cost_usd: number | null }[];
  return { calls: r.length, ok: r.filter((x) => x.status === "ok").length, failed: r.filter((x) => x.status !== "ok").length, inTok: r.reduce((s, x) => s + (x.input_tokens ?? 0), 0), outTok: r.reduce((s, x) => s + (x.output_tokens ?? 0), 0), cost: r.reduce((s, x) => s + (x.est_cost_usd ?? 0), 0), latencies: r.map((x) => x.latency_ms ?? 0).filter(Boolean) };
}
const median = (a: number[]) => { if (!a.length) return 0; const s = [...a].sort((x, y) => x - y); return s[Math.floor(s.length / 2)]; };
const csv = (v: unknown) => `"${String(v).replace(/"/g, '""')}"`;

(async () => {
  const stamp = new Date().toISOString().slice(0, 16).replace(/[-:]/g, "").replace("T", "_");
  const outDir = path.join(root, "testing", "results", "eval", stamp);
  fs.mkdirSync(outDir, { recursive: true });
  const all: Row[] = [];
  const stats: Record<string, CallStats & { runs: number }> = {};

  for (const mode of modes) {
    const rulesOnly = mode === "rules";
    for (let run = 1; run <= (rulesOnly ? 1 : repeat); run++) {
      const db = freshDb();
      const llm = rulesOnly ? NO_LLM : createAnthropicLlm(db, { model: mode });
      if (!rulesOnly && !llm.available) { console.log(`${mode}: BLOCKED (LLM_API_KEY not configured), not run.`); break; }
      const t0 = Date.now();
      if (only === "all" || only === "matching") all.push(...(await runMatchingCases(db, llm, rulesOnly, mode, run)));
      if (only === "all" || only === "objective") all.push(...(await runObjectiveCases(db, llm, rulesOnly, mode, run)));
      if (only === "all" || only === "drafting") all.push(...(await runDraftCases(db, llm, rulesOnly, mode, run)));
      const s = callStats(db);
      const prev = stats[mode] ?? { calls: 0, ok: 0, failed: 0, inTok: 0, outTok: 0, cost: 0, latencies: [], runs: 0 };
      stats[mode] = { calls: prev.calls + s.calls, ok: prev.ok + s.ok, failed: prev.failed + s.failed, inTok: prev.inTok + s.inTok, outTok: prev.outTok + s.outTok, cost: prev.cost + s.cost, latencies: [...prev.latencies, ...s.latencies], runs: prev.runs + 1 };
      const mine = all.filter((r) => r.mode === mode && r.run === run);
      console.log(`${mode} run ${run}: ${mine.filter((r) => r.correct).length}/${mine.length} correct, ${mine.filter((r) => r.critical).length} critical, ${s.calls} AI calls, $${s.cost.toFixed(4)}, ${((Date.now() - t0) / 1000).toFixed(1)} s`);
    }
  }

  const header = ["run", "mode", "case_id", "task", "category", "expected", "actual", "correct", "critical", "detail"] as const;
  fs.writeFileSync(path.join(outDir, "cases.csv"), "﻿" + [header.join(","), ...all.map((r) => header.map((h) => csv(r[h])).join(","))].join("\n"));

  // Summary
  const L: string[] = [`# Evaluation results — ${new Date().toISOString().slice(0, 16).replace("T", " ")} UTC`, "",
    `Cases: ${casesFile.replace(root + "/", "")} (${cases.matching.length} matching, ${cases.objective.length} objective, ${cases.drafting.length} drafting). Modes: ${modes.join(", ")}. Repeats per AI mode: ${repeat}.`,
    "Graded by code (scripts/eval.ts). All inputs are synthetic. These are actual outputs from this run, not targets.", "",
    "| Mode | Run | Matching correct | Critical errors | Include precision | Include recall | Review rate | Objective correct | Drafting correct |", "|---|---|---|---|---|---|---|---|---|"];
  const runs = [...new Set(all.map((r) => `${r.mode}#${r.run}`))];
  for (const k of runs) {
    const [mode, runS] = k.split("#");
    const rs = all.filter((r) => r.mode === mode && String(r.run) === runS);
    const m = rs.filter((r) => r.task === "matching");
    const cmap = new Map(cases.matching.map((c) => [c.id, c]));
    const tp = m.filter((r) => r.actual === "include" && cmap.get(r.case_id)!.accept[0] === "include").length;
    const fp = m.filter((r) => r.actual === "include" && cmap.get(r.case_id)!.accept[0] !== "include").length;
    const fn = m.filter((r) => r.actual !== "include" && cmap.get(r.case_id)!.accept[0] === "include").length;
    const pct = (a: number, b: number) => (b ? `${((a / b) * 100).toFixed(0)}% (${a}/${b})` : "n/a");
    const o = rs.filter((r) => r.task === "objective"), d = rs.filter((r) => r.task === "drafting");
    L.push(`| ${mode} | ${runS} | ${pct(m.filter((r) => r.correct).length, m.length)} | ${m.filter((r) => r.critical).length + d.filter((r) => r.critical).length} | ${pct(tp, tp + fp)} | ${pct(tp, tp + fn)} | ${pct(m.filter((r) => r.actual === "review").length, m.length)} | ${pct(o.filter((r) => r.correct).length, o.length)} | ${pct(d.filter((r) => r.correct).length, d.length)} |`);
  }
  L.push("", "Include precision and recall use each case's preferred answer (first 'accept' entry) as the truth.", "", "## AI usage (from the app's own call log)", "", "| Mode | Runs | Calls | OK | Failed | Input tokens | Output tokens | Est. cost (USD) | Median latency |", "|---|---|---|---|---|---|---|---|---|");
  for (const [mode, s] of Object.entries(stats)) L.push(`| ${mode} | ${s.runs} | ${s.calls} | ${s.ok} | ${s.failed} | ${s.inTok} | ${s.outTok} | ${s.cost.toFixed(4)} | ${(median(s.latencies) / 1000).toFixed(1)} s |`);
  L.push("", "Cost is estimated from list prices in src/lib/server/llm.ts. Rules mode makes no AI calls.", "", "## Cases graded wrong", "", "| Mode | Run | Case | Category | Expected | Actual | Critical | Detail |", "|---|---|---|---|---|---|---|---|");
  for (const r of all.filter((x) => !x.correct)) L.push(`| ${r.mode} | ${r.run} | ${r.case_id} | ${r.category} | ${r.expected.replace(/\|/g, " or ")} | ${r.actual.replace(/\|/g, "/")} | ${r.critical} | ${r.detail.replace(/\|/g, "/").replace(/\n/g, " ")} |`);
  fs.writeFileSync(path.join(outDir, "summary.md"), L.join("\n") + "\n");
  if (draftDump.length) fs.writeFileSync(path.join(outDir, "drafts.json"), JSON.stringify(draftDump, null, 2));
  console.log(`Wrote ${path.relative(root, outDir)}/summary.md and cases.csv`);
})();
