// V2 evidence screenshots: campaign builder in rules-only mode.
// Read-only: it opens campaigns that were already created through the UI/API and changes nothing.
// Usage: npm run dev, create the XMAX campaign (and optionally a vague-objective campaign), then:
//   npx tsx scripts/screenshots-v2.ts <xmaxCampaignId> [vagueCampaignId]
import { chromium, type Page } from "playwright-core";
import fs from "node:fs";
import path from "node:path";

const base = process.env.APP_BASE_URL ?? "http://localhost:3000";
const [xmax, vague] = process.argv.slice(2);
if (!xmax) throw new Error("Pass the XMAX campaign id.");
const stamp = new Date().toISOString().slice(0, 10);
const outDir = path.join(process.cwd(), "docs", "screenshots", `${stamp}_v2`);
const chromePath = process.env.CHROME_PATH ?? "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";

const setLang = (page: Page, mode: "en" | "th" | "both") => page.context().addCookies([{ name: "rm_lang", value: mode, url: base }]);
async function save(page: Page, name: string, full = false) {
  await page.waitForTimeout(300);
  await page.screenshot({ path: path.join(outDir, `${name}.png`), fullPage: full });
  console.log("saved", `docs/screenshots/${stamp}_v2/${name}.png`);
}
async function go(page: Page, url: string) {
  await page.goto(base + url, { waitUntil: "networkidle" });
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(500);
}

async function main() {
  fs.mkdirSync(outDir, { recursive: true });
  const browser = await chromium.launch({ executablePath: chromePath, headless: true });
  const page = await (await browser.newContext({ viewport: { width: 1440, height: 900 } })).newPage();

  await setLang(page, "en");
  await go(page, "/campaigns");
  await save(page, "01_campaigns_list_rules_only_banner");
  await go(page, `/campaigns/${xmax}`);
  await save(page, "02_xmax_workspace_setup_and_audience");
  await save(page, "03_xmax_workspace_full", true);
  await page.getByRole("tab", { name: /Excluded/ }).click();
  await page.locator("[data-testid=row-C0441]").scrollIntoViewIfNeeded();
  await save(page, "04_xmax_excluded_tab_C0441_consent_no");

  await setLang(page, "both");
  await go(page, `/campaigns/${xmax}`);
  await page.locator("#drafts-title").scrollIntoViewIfNeeded();
  await page.evaluate(() => window.scrollBy(0, -20));
  await save(page, "05_xmax_bilingual_drafts_th_en");
  await page.locator("#approval-title").scrollIntoViewIfNeeded();
  await save(page, "06_xmax_approval_and_export");

  await setLang(page, "th");
  await go(page, `/campaigns/${xmax}`);
  await save(page, "07_xmax_workspace_th");

  if (vague) {
    await setLang(page, "both");
    await go(page, `/campaigns/${vague}`);
    await save(page, "08_vague_objective_clarification");
  }
  await setLang(page, "en");
  await go(page, "/content");
  await save(page, "09_content_studio");

  await browser.close();
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
