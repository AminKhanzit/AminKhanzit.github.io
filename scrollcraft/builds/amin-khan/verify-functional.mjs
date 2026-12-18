import { createRequire } from "node:module";
import path from "node:path";

const { chromium } = createRequire(path.join(process.cwd(), "package.json"))("playwright-core");
const CHROME = "C:/Program Files/Google/Chrome/Application/chrome.exe";
const URL = process.argv[2] || "http://localhost:4513";

const browser = await chromium.launch({ executablePath: CHROME, headless: true });

async function checkViewport(w, h, label) {
  const page = await browser.newPage({ viewport: { width: w, height: h }, deviceScaleFactor: 1 });
  const errors = [];
  const failed = [];
  page.on("console", (m) => { if (m.type() === "error") errors.push(m.text()); });
  page.on("pageerror", (e) => errors.push(String(e)));
  page.on("requestfailed", (r) => failed.push(`${r.failure()?.errorText} ${r.url()}`));

  await page.goto(URL, { waitUntil: "domcontentloaded" });
  await page.waitForSelector("html.sc-ready", { timeout: 10000 });
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(400);

  const metrics = await page.evaluate(() => {
    const imgs = [...document.querySelectorAll("img")];
    const brokenImgs = imgs.filter((i) => !i.complete || i.naturalWidth === 0).map((i) => i.src);
    const missingAlt = imgs.filter((i) => !i.hasAttribute("alt")).length;
    const overflow = Math.max(0, document.documentElement.scrollWidth - window.innerWidth);
    const rail = document.querySelector("[data-sc-pan]");
    const railOverflow = rail ? rail.scrollWidth - window.innerWidth : null;
    const h1Count = document.querySelectorAll("h1").length;
    return { brokenImgs, missingAlt, overflow, railOverflow, h1Count };
  });

  // Test skills filter
  await page.click('[data-skill-filter="learning"]');
  const dimmedProven = await page.evaluate(() => {
    const p = document.querySelector('.skill-chip[data-tier="proven"]');
    return p ? p.getAttribute("data-dim") : null;
  });
  await page.click('[data-skill-filter="all"]');

  // Test Learning Journey tabs
  await page.click('.journey-step-btn[data-phase="2"]');
  const phase2Visible = await page.evaluate(() => {
    const p = document.querySelector('[data-phase-panel="2"]');
    return p ? !p.hidden : false;
  });

  // Test QA Audit Drawer
  await page.click("#open-qa-drawer");
  const drawerItems = await page.evaluate(() => document.querySelectorAll("#qa-check-list .qa-check-item").length);
  await page.keyboard.press("Escape");
  const drawerHidden = await page.evaluate(() => document.getElementById("qa-drawer").hidden);

  // Check local sub-pages & CV asset
  const resCase = await page.request.get(`${URL}/portfolio/projects/day-01-ai-in-qa/index.html`);
  const resCv = await page.request.get(`${URL}/Amin-Khan-CV.pdf`);

  await page.close();
  return {
    label, w, h, errors, failed, ...metrics,
    dimmedProven, phase2Visible, drawerItems, drawerHidden,
    caseStudyStatus: resCase.status(), cvStatus: resCv.status(),
  };
}

const results = [
  await checkViewport(1440, 900, "desktop-1440"),
  await checkViewport(1024, 768, "laptop-1024"),
  await checkViewport(390, 844, "mobile-390"),
  await checkViewport(360, 640, "mobile-360"),
];

console.log(JSON.stringify(results, null, 2));
await browser.close();
