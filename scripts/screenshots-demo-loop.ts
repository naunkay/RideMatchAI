// Evidence for the polish + guided demo pass. Read-only: opens pages, submits nothing.
import { chromium, type Page } from "playwright-core";
import fs from "node:fs";
import path from "node:path";
import { DatabaseSync } from "node:sqlite";

const base = process.env.APP_BASE_URL ?? "http://localhost:3000";
const stamp = new Date().toISOString().slice(0, 10);
const outDir = path.join(process.cwd(), "docs", "screenshots", `${stamp}_v3_demo_loop`);
const chromePath = process.env.CHROME_PATH ?? "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";
const db = new DatabaseSync(path.join(process.cwd(), "data", "ridematch.db"), { readOnly: true });
const demoId = (db.prepare("SELECT value FROM settings WHERE key='demo_campaign_id'").get() as { value: string } | undefined)?.value;

async function go(page: Page, url: string) { await page.goto(base + url, { waitUntil: "networkidle" }); await page.evaluate(() => document.fonts.ready); await page.waitForTimeout(500); }
async function save(page: Page, name: string, full = false) { await page.waitForTimeout(300); await page.screenshot({ path: path.join(outDir, `${name}.png`), fullPage: full }); console.log("saved", name); }

async function main() {
  fs.mkdirSync(outDir, { recursive: true });
  const browser = await chromium.launch({ executablePath: chromePath, headless: true });
  const page = await (await browser.newContext({ viewport: { width: 1440, height: 900 } })).newPage();
  await page.context().addCookies([{ name: "rm_lang", value: "en", url: base }]);
  await go(page, "/demo"); await save(page, "01_guided_demo_complete", true);
  await go(page, "/overview"); await page.mouse.wheel(0, 500); await save(page, "02_overview_status_labels");
  await go(page, "/campaigns"); await save(page, "03_campaigns_archive_buttons");
  await go(page, "/content"); await save(page, "04_content_studio_tidy");
  if (demoId) {
    await go(page, `/campaigns/${demoId}`); await page.locator("#drafts-title").scrollIntoViewIfNeeded(); await save(page, "05_registration_link_chips");
    await page.locator("#approval-title").scrollIntoViewIfNeeded(); await save(page, "06_demo_approved_exported");
  }
  await go(page, "/events/E01"); await save(page, "07_event_E01_simulated_registrations");
  await go(page, "/analytics"); await save(page, "08_analytics_demo_numbers", true);
  await go(page, "/calendar"); await save(page, "09_calendar_collapsed_markers");
  await go(page, "/events"); await save(page, "10_events_dates_one_line");
  await browser.close();
}
main().catch((e) => { console.error(e); process.exit(1); });
