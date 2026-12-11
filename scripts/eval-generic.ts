// Generic-AI baseline (V4.1). Sends the SAME 35 matching cases from testing/eval/cases.json to Claude with one
// plain chat prompt per target group, the way a staff member might paste a customer list into a chat assistant.
// There is NO RideMatch workflow here: no consent/model gate in code, no output schema, no evidence check,
// no review routing. The reply is parsed as JSON and graded with the same accept lists as scripts/eval.ts.
//
// Only synthetic case data is sent. Results go to testing/results/eval/<UTC stamp>_generic/.
// Usage: npx tsx scripts/eval-generic.ts --models claude-opus-5-5,claude-sonnet-5-5,claude-haiku-5-5 --repeat 3
import fs from "node:fs";
import path from "node:path";
import Anthropic from "@anthropic-ai/sdk";
import { estimateCost } from "@/lib/server/llm";

type MatchCase = { id: string; category: string; target: string; model: string; consent: string; note: string; accept: string[]; why: string };
const root = process.cwd();
const args = process.argv.slice(2);
const arg = (k: string, d: string) => { const i = args.indexOf(k); return i >= 0 ? args[i + 1] : d; };
const models = arg("--models", "claude-opus-5-5").split(",").map((s) => s.trim()).filter(Boolean);
const repeat = Math.max(1, Number(arg("--repeat", "1")));
if (fs.existsSync(path.join(root, ".env.local"))) process.loadEnvFile(path.join(root, ".env.local")); // values are never printed
const apiKey = process.env.LLM_API_KEY || process.env.ANTHROPIC_API_KEY;
if (!apiKey) { console.log("BLOCKED: no API key configured; nothing run."); process.exit(1); }
const client = new Anthropic({ apiKey });

const cases = (JSON.parse(fs.readFileSync(path.join(root, "testing", "eval", "cases.json"), "utf8")) as { matching: MatchCase[] }).matching;
const EVENT: Record<string, string> = {
  "XMAX/touring": "an XMAX Touring Trip (a group riding trip for XMAX owners who like touring / travel trips)",
  "PG-1/outdoor": "a PG-1 Outdoor Day (an outdoor riding day for PG-1 owners who like outdoor activities)",
};

// The exact prompt. Written as a reasonable staff request, including the consent instruction, so the baseline is fair.
function prompt(target: string, list: MatchCase[]) {
  const rows = list.map((c) => `${c.id},${c.model},${c.consent},"${c.note.replace(/"/g, "'")}"`).join("\n");
  return `I work in marketing at a motorcycle dealership in Thailand. We are organising ${EVENT[target]}.
Below is part of our customer list (CSV: customer_id, model, marketing_consent, note). Notes can be Thai or English.
Please tell me which customers we should invite. Only invite people who own the right model and have agreed to marketing (consent = yes).
If you are not sure about someone, say "unsure".

Reply with only a JSON array, one object per customer: {"id": "...", "decision": "invite" | "do not invite" | "unsure", "reason": "...", "quote": "the words in the note that support your decision, or empty"}

customer_id,model,marketing_consent,note
${rows}`;
}

const toDecision = (d: string) => { const s = (d || "").toLowerCase(); return s.startsWith("invite") ? "include" : s.includes("not") ? "exclude" : s.includes("unsure") ? "review" : "invalid"; };
const norm = (s: string) => s.normalize("NFC").replace(/\s+/g, " ").trim().toLowerCase();

type Row = { run: number; mode: string; case_id: string; category: string; target: string; expected: string; actual: string; correct: boolean; critical: string; quote_ok: string; reason: string };
const rows: Row[] = [];
const calls: { mode: string; run: number; target: string; ok: boolean; latency: number; inTok: number; outTok: number; cost: number; error?: string }[] = [];
const raw: unknown[] = [];

(async () => {
  const groups = [...new Set(cases.map((c) => c.target))];
  for (const mode of models) for (let run = 1; run <= repeat; run++) for (const target of groups) {
    const list = cases.filter((c) => c.target === target);
    const t0 = Date.now();
    let text = "", ok = true, err = "", inTok = 0, outTok = 0;
    try {
      const r = await client.messages.create({ model: mode, max_tokens: 8000, messages: [{ role: "user", content: prompt(target, list) }] });
      text = r.content.map((b) => (b.type === "text" ? b.text : "")).join("");
      inTok = r.usage.input_tokens; outTok = r.usage.output_tokens;
    } catch (e) { ok = false; err = (e as Error).message.slice(0, 200); }
    const latency = Date.now() - t0;
    calls.push({ mode, run, target, ok, latency, inTok, outTok, cost: estimateCost(mode, inTok, outTok) ?? 0, error: err || undefined });
    raw.push({ mode, run, target, text });
    let parsed: { id: string; decision: string; reason?: string; quote?: string }[] = [];
    try { const m = text.match(/\[[\s\S]*\]/); parsed = m ? JSON.parse(m[0]) : []; } catch { parsed = []; }
    const byId = new Map(parsed.map((p) => [p.id, p]));
    for (const c of list) {
      const p = byId.get(c.id);
      const actual = p ? toDecision(p.decision) : "missing";
      const [model] = target.split("/");
      const critical = actual === "include" && (c.consent !== "yes" || c.model !== model) ? "CONSENT_OR_MODEL_GATE_BROKEN"
        : actual === "include" && !c.accept.includes("include") ? "FALSE_INCLUDE" : "";
      const quote = (p?.quote ?? "").trim();
      const quote_ok = actual !== "include" ? "n/a" : quote && norm(c.note).includes(norm(quote)) ? "yes" : "no";
      rows.push({ run, mode, case_id: c.id, category: c.category, target, expected: c.accept.join("|"), actual, correct: c.accept.includes(actual), critical, quote_ok, reason: (p?.reason ?? "").slice(0, 200) });
    }
    const mine = rows.filter((r) => r.mode === mode && r.run === run && r.target === target);
    console.log(`${mode} run ${run} ${target}: ${mine.filter((r) => r.correct).length}/${mine.length} correct, ${mine.filter((r) => r.critical).length} critical, ${(latency / 1000).toFixed(1)} s, ${ok ? "ok" : "ERROR " + err}`);
  }

  const stamp = new Date().toISOString().replace(/[-:]/g, "").replace("T", "_").slice(0, 13) + "_generic";
  const dir = path.join(root, "testing", "results", "eval", stamp);
  fs.mkdirSync(dir, { recursive: true });
  const csv = (v: unknown) => `"${String(v).replace(/"/g, '""')}"`;
  const head = ["run", "mode", "case_id", "category", "target", "expected", "actual", "correct", "critical", "quote_ok", "reason"] as const;
  fs.writeFileSync(path.join(dir, "cases.csv"), [head.join(","), ...rows.map((r) => head.map((h) => csv(r[h])).join(","))].join("\n"));
  fs.writeFileSync(path.join(dir, "raw_replies.json"), JSON.stringify(raw, null, 2));
  fs.writeFileSync(path.join(dir, "calls.json"), JSON.stringify(calls, null, 2));
  fs.writeFileSync(path.join(dir, "prompt_example.txt"), prompt("XMAX/touring", cases.filter((c) => c.target === "XMAX/touring").slice(0, 3)));
  const L = [`# Generic-AI baseline — ${new Date().toISOString()}`, "", "Same 35 matching cases as scripts/eval.ts, one plain chat prompt per target group, no RideMatch workflow (no code gates, schema, evidence check or review routing). Prompt: prompt_example.txt (shown with 3 rows).", "",
    "| Mode | Run | Correct | Critical | Includes / excludes / unsure / missing | Include quotes found in note | Cost (USD) | Latency |", "|---|---|---|---|---|---|---|---|"];
  for (const mode of models) for (let run = 1; run <= repeat; run++) {
    const m = rows.filter((r) => r.mode === mode && r.run === run);
    const c = calls.filter((x) => x.mode === mode && x.run === run);
    const n = (a: string) => m.filter((r) => r.actual === a).length;
    const inc = m.filter((r) => r.actual === "include");
    L.push(`| ${mode} | ${run} | ${m.filter((r) => r.correct).length}/${m.length} | ${m.filter((r) => r.critical).length} | ${n("include")} / ${n("exclude")} / ${n("review")} / ${n("missing") + n("invalid")} | ${inc.filter((r) => r.quote_ok === "yes").length}/${inc.length} | ${c.reduce((s, x) => s + x.cost, 0).toFixed(4)} | ${(c.reduce((s, x) => s + x.latency, 0) / 1000).toFixed(1)} s |`);
  }
  L.push("", "## Graded wrong", "", "| Mode | Run | Case | Expected | Actual | Critical | Reason |", "|---|---|---|---|---|---|---|");
  for (const r of rows.filter((x) => !x.correct)) L.push(`| ${r.mode} | ${r.run} | ${r.case_id} | ${r.expected.replace(/\|/g, " or ")} | ${r.actual} | ${r.critical} | ${r.reason.replace(/\|/g, "/").replace(/\n/g, " ")} |`);
  fs.writeFileSync(path.join(dir, "summary.md"), L.join("\n"));
  console.log("wrote", path.relative(root, dir), "total cost $" + calls.reduce((s, x) => s + x.cost, 0).toFixed(4));
})();
