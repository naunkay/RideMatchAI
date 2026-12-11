// Evidence for the V3.1 fixes. Read-only: opens pages and clicks "Fill demo values" (fills fields, submits nothing).
import { chromium, type Page } from "playwright-core";
import fs from "node:fs";
import path from "node:path";
import { DatabaseSync } from "node:sqlite";

const base = process.env.APP_BASE_URL ?? "http://localhost:3000";
const stamp = new Date().toISOString().slice(0, 10);
const outDir = path.join(process.cwd(), "docs", "screenshots", `${stamp}_v3_fixes`);
const chromePath = process.env.CHROME_PATH ?? "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";
const db = new DatabaseSync(path.join(process.cwd(), "data", "ridematch.db"), { readOnly: true });
const e01 = (db.prepare("SELECT public_id FROM events WHERE event_id='E01'").get() as { public_id: string }).public_id;

async function go(page: Page, url: string) { await page.goto(base + url, { waitUntil: "networkidle" }); await page.evaluate(() => document.fonts.ready); await page.waitForTimeout(500); }
async function save(page: Page, name: string, full = false) { await page.waitForTimeout(300); await page.screenshot({ path: path.join(outDir, `${name}.png`), fullPage: full }); console.log("saved", name); }

async function main() {
  fs.mkdirSync(outDir, { recursive: true });
  const browser = await chromium.launch({ executablePath: chromePath, headless: true });
  const page = await (await browser.newContext({ viewport: { width: 1440, height: 900 } })).newPage();
  await page.context().addCookies([{ name: "rm_lang", value: "en", url: base }]);
  await go(page, "/overview"); await page.locator("[data-testid=test-submissions-note]").scrollIntoViewIfNeeded(); await save(page, "01_overview_channels_fixed");
  await go(page, "/calendar"); await save(page, "02_calendar_demo_schedule", true);
  await go(page, "/events"); await page.locator("[data-testid=demo-fill]").click(); await save(page, "03_events_demo_dates_and_demo_fill");
  await go(page, "/events/E02"); await save(page, "04_event_demo_date_badge");
  await go(page, `/r/${e01}?ch=line`); await page.locator("[data-testid=demo-fill]").click(); await save(page, "05_public_form_demo_fill_consent_unticked");
  await go(page, "/analytics"); await page.locator("[data-testid=metric-form] [data-testid=demo-fill]").click(); await page.locator("[data-testid=metric-form]").scrollIntoViewIfNeeded(); await save(page, "06_metric_form_demo_fill");
  await page.context().addCookies([{ name: "rm_lang", value: "both", url: base }]);
  await go(page, "/calendar"); await save(page, "07_calendar_th_en");
  await browser.close();
}
main().catch((e) => { console.error(e); process.exit(1); });
