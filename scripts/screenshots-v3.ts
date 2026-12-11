// V3 evidence screenshots. Read-only: opens pages for data already created through the UI/API; submits nothing.
// Usage: npm run dev, then: npx tsx scripts/screenshots-v3.ts <campaignId>
import { chromium, type Page } from "playwright-core";
import { DatabaseSync } from "node:sqlite";
import fs from "node:fs";
import path from "node:path";

const base = process.env.APP_BASE_URL ?? "http://localhost:3000";
const campaign = process.argv[2];
if (!campaign) throw new Error("Pass the campaign id.");
const stamp = new Date().toISOString().slice(0, 10);
const outDir = path.join(process.cwd(), "docs", "screenshots", `${stamp}_v3`);
const chromePath = process.env.CHROME_PATH ?? "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";

const db = new DatabaseSync(path.join(process.cwd(), "data", "ridematch.db"), { readOnly: true });
const pubId = (id: string) => (db.prepare("SELECT public_id FROM events WHERE event_id=?").get(id) as { public_id: string }).public_id;

const setLang = (page: Page, mode: "en" | "th" | "both") => page.context().addCookies([{ name: "rm_lang", value: mode, url: base }]);
async function go(page: Page, url: string) {
  await page.goto(base + url, { waitUntil: "networkidle" });
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(500);
}
async function save(page: Page, name: string, full = false) {
  await page.waitForTimeout(300);
  await page.screenshot({ path: path.join(outDir, `${name}.png`), fullPage: full });
  console.log("saved", `docs/screenshots/${stamp}_v3/${name}.png`);
}

async function main() {
  fs.mkdirSync(outDir, { recursive: true });
  const browser = await chromium.launch({ executablePath: chromePath, headless: true });
  const page = await (await browser.newContext({ viewport: { width: 1440, height: 900 } })).newPage();
  await setLang(page, "en");
  await go(page, "/events"); await save(page, "01_events_list");
  await go(page, "/events/E01"); await save(page, "02_event_E01_registrations_attendance");
  await go(page, "/events/E13"); await save(page, "03_event_capacity1_waitlist");
  await go(page, `/r/${pubId("E01")}?c=${campaign}&ch=line`); await save(page, "04_public_registration_open_en");
  await go(page, `/r/${pubId("E02")}`); await save(page, "05_public_registration_closed");
  await go(page, "/analytics"); await save(page, "06_analytics_rate_unavailable", true);
  await go(page, `/campaigns/${campaign}`);
  await page.locator("[data-testid=preview-facebook]").click();
  await page.locator("[data-testid=preview-email]").click();
  await page.locator("[data-testid=preview-line]").click();
  await page.locator("#drafts-title").scrollIntoViewIfNeeded();
  await save(page, "07_channel_previews");
  await page.locator("[data-testid=email-test-panel]").scrollIntoViewIfNeeded();
  await save(page, "08_email_test_mode_disabled");
  await go(page, "/integrations"); await save(page, "09_integrations_real_status");
  await go(page, "/feedback"); await save(page, "10_feedback_keyword_vs_ai_blocked");
  await go(page, "/calendar"); await save(page, "11_calendar");
  await setLang(page, "th");
  await go(page, `/r/${pubId("E01")}?c=${campaign}&ch=line`); await save(page, "12_public_registration_th");
  await setLang(page, "both");
  await go(page, "/analytics"); await save(page, "13_analytics_th_en");
  const mobile = await (await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true })).newPage();
  await setLang(mobile, "both");
  await go(mobile, `/r/${pubId("E01")}?c=${campaign}&ch=line`); await save(mobile, "14_mobile_public_registration");
  await browser.close();
}

main().catch((e) => { console.error(e); process.exit(1); });
