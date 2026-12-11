// Captures dated evidence screenshots from a running dev/prod server.
// Usage: npm run dev (in another terminal), then: npm run screenshots -- [label]
// Uses the locally installed Google Chrome via playwright-core (no browser download).
// Non-destructive: the import step only runs the dry-run validation.
import { chromium, type Page } from "playwright-core";
import fs from "node:fs";
import path from "node:path";

const base = process.env.APP_BASE_URL ?? "http://localhost:3000";
const label = process.argv[2] ?? "v1";
const stamp = new Date().toISOString().slice(0, 10);
const outDir = path.join(process.cwd(), "docs", "screenshots", `${stamp}_${label}`);
const chromePath = process.env.CHROME_PATH ?? "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";

async function setLang(page: Page, mode: "en" | "th" | "both") {
  await page.context().addCookies([{ name: "rm_lang", value: mode, url: base }]);
}

async function shot(page: Page, name: string, url: string, opts: { full?: boolean } = {}) {
  await page.goto(base + url, { waitUntil: "networkidle" });
  const file = path.join(outDir, `${name}.png`);
  await page.screenshot({ path: file, fullPage: opts.full ?? true });
  console.log("saved", path.relative(process.cwd(), file));
}

async function main() {
  fs.mkdirSync(outDir, { recursive: true });
  const browser = await chromium.launch({ executablePath: chromePath, headless: true });
  const desktop = await browser.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 });
  const page = await desktop.newPage();

  await setLang(page, "en");
  await shot(page, "01_landing_en", "/");
  await shot(page, "02_overview_en", "/overview");
  await shot(page, "03_customers_en", "/customers", { full: false });
  await shot(page, "04_customers_filter_xmax_touring_consent_yes", "/customers?model=XMAX&consent=yes&interest=touring");

  // Import validation preview (dry run) with the synthetic edge-case fixture.
  await page.goto(base + "/customers", { waitUntil: "networkidle" });
  await page.setInputFiles("[data-testid=csv-input]", path.join(process.cwd(), "tests", "fixtures", "customers_edge_cases.csv"));
  await page.getByRole("button", { name: /Validate file/ }).click();
  await page.waitForSelector("[data-testid=import-preview]");
  await page.locator("#import-title").scrollIntoViewIfNeeded();
  await page.screenshot({ path: path.join(outDir, "05_import_validation_preview.png"), fullPage: true });
  console.log("saved", `docs/screenshots/${stamp}_${label}/05_import_validation_preview.png`);

  await setLang(page, "both");
  await shot(page, "06_customers_th_en", "/customers", { full: false });
  await shot(page, "07_landing_th_en", "/");
  await setLang(page, "th");
  await shot(page, "08_overview_th", "/overview", { full: false });
  await shot(page, "09_planned_campaigns_th", "/campaigns", { full: false });

  const mobile = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
  const m = await mobile.newPage();
  await setLang(m, "en");
  await shot(m, "10_mobile_landing", "/", { full: false });
  await shot(m, "11_mobile_customers", "/customers", { full: false });
  await m.getByRole("button", { name: "Open menu" }).click();
  await m.waitForTimeout(400);
  await m.screenshot({ path: path.join(outDir, "12_mobile_nav_open.png") });
  console.log("saved", `docs/screenshots/${stamp}_${label}/12_mobile_nav_open.png`);

  await browser.close();
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
