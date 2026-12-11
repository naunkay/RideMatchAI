// V4 evidence screenshots of the real AI-mode campaign (default CMP-20261211-E30E, run with claude-opus-5-5 on 2026-12-11).
// Read-only: opens pages and clicks tabs/toggles that only change the view. Submits nothing, sends nothing.
// Usage: npx tsx scripts/screenshots-v4.ts [campaignId]
import { chromium, type Page } from "playwright-core";
import fs from "node:fs";
import path from "node:path";
import { DatabaseSync } from "node:sqlite";

const base = process.env.APP_BASE_URL ?? "http://localhost:3000";
const id = process.argv[2] ?? "CMP-20261211-E30E";
const outDir = path.join(process.cwd(), "docs", "screenshots", "2026-12-11_v4_ai_mode");
const chromePath = process.env.CHROME_PATH ?? "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";
const db = new DatabaseSync(path.join(process.cwd(), "data", "ridematch.db"), { readOnly: true });
const pub = (db.prepare("SELECT public_id FROM events WHERE event_id='E01'").get() as { public_id: string }).public_id;
const mode = (db.prepare("SELECT mode FROM campaigns WHERE campaign_id=?").get(id) as { mode: string } | undefined)?.mode;
if (mode !== "ai") { console.error(`${id} is not an AI-mode campaign (mode=${mode}); refusing to label it as AI evidence.`); process.exit(1); }

async function go(page: Page, url: string) { await page.goto(base + url, { waitUntil: "networkidle" }); await page.evaluate(() => document.fonts.ready); await page.waitForTimeout(600); }
async function shot(page: Page, name: string, full = false) { await page.waitForTimeout(300); await page.screenshot({ path: path.join(outDir, `${name}.png`), fullPage: full }); console.log("saved", name); }
async function el(page: Page, sel: string, name: string) { const l = page.locator(sel).first(); await l.scrollIntoViewIfNeeded(); await page.waitForTimeout(300); await l.screenshot({ path: path.join(outDir, `${name}.png`) }); console.log("saved", name); }

async function main() {
  fs.mkdirSync(outDir, { recursive: true });
  const browser = await chromium.launch({ executablePath: chromePath, headless: true });
  const page = await (await browser.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 2 })).newPage();
  await page.context().addCookies([{ name: "rm_lang", value: "en", url: base }]);

  await go(page, `/campaigns/${id}`); await shot(page, "01_ai_campaign_included_evidence");
  await page.getByRole("tab", { name: /Excluded/ }).first().click(); await page.waitForTimeout(400);
  await shot(page, "02_ai_campaign_excluded_reasons");
  await page.getByRole("tab", { name: /Needs review/ }).first().click(); await page.waitForTimeout(400);
  await shot(page, "03_ai_campaign_review_queue");
  await page.locator("#drafts-title").scrollIntoViewIfNeeded(); await page.mouse.wheel(0, -80); await shot(page, "04_ai_drafts_facebook_en_th");
  await page.mouse.wheel(0, 900); await shot(page, "05_ai_drafts_email_line");
  await page.locator("#approval-title").scrollIntoViewIfNeeded(); await page.mouse.wheel(0, -120); await shot(page, "06_approval_export_email_handoff");
  const log = page.getByText(/AI call log/).first(); await log.scrollIntoViewIfNeeded(); await log.click(); await page.waitForTimeout(400); await page.mouse.wheel(0, 300); await shot(page, "07_ai_call_log");

  await go(page, "/content"); await shot(page, "08_content_studio_handoff");
  await go(page, `/r/${pub}`); await shot(page, "09_public_registration_page");
  await go(page, "/events/E01"); await shot(page, "10_event_E01_registrations");
  await go(page, "/analytics"); await shot(page, "11_analytics_attribution");
  await go(page, "/campaigns"); await shot(page, "12_campaign_builder_ai_on");
  await browser.close();
}
main().catch((e) => { console.error(e); process.exit(1); });
