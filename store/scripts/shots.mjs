// Screenshots of pages at phone and desktop widths: node scripts/shots.mjs [path ...]
import { chromium } from "@playwright/test";
import { mkdirSync } from "node:fs";

const base = process.env.SITE_URL || "http://localhost:3000";
const out = "../screenshots";
mkdirSync(out, { recursive: true });
const paths = process.argv.slice(2).length ? process.argv.slice(2) : ["/"];
const browser = await chromium.launch({ channel: "chromium", args: ["--use-angle=d3d11", "--ignore-gpu-blocklist"] });
for (const [w, h] of [[1440, 900], [390, 844]]) {
  const page = await browser.newPage({ viewport: { width: w, height: h } });
  await page.addInitScript(() => sessionStorage.setItem("ow-intro", "1"));
  const errors = [];
  page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
  page.on("pageerror", (e) => errors.push(e.message));
  for (const path of paths) {
    await page.goto(base + path, { waitUntil: "load", timeout: 180000 });
    await page.waitForTimeout(3500);
    const name = `${path.replace(/[^a-z0-9]+/gi, "-").replace(/^-|-$/g, "") || "home"}-${w}`;
    await page.screenshot({ path: `${out}/${name}-top.png` });
    const total = await page.evaluate(() => document.documentElement.scrollHeight);
    for (let y = 0; y < total; y += h / 2) { await page.evaluate((v) => scrollTo(0, v), y); await page.waitForTimeout(150); }
    await page.waitForTimeout(800);
    const end = await page.evaluate(() => document.documentElement.scrollHeight);
    for (let i = 1; i * h * 0.95 < end && i <= 16; i++) {
      await page.evaluate((v) => scrollTo(0, v), i * h * 0.95);
      await page.waitForTimeout(1300);
      await page.screenshot({ path: `${out}/${name}-${String(i).padStart(2, "0")}.png` });
    }
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    console.log(name, `height ${end}`, overflow > 0 ? `SIDEWAYS SCROLL ${overflow}px` : "no sideways scroll");
  }
  if (errors.length) console.log(`errors at ${w}:`, [...new Set(errors)].slice(0, 8));
  await page.close();
}
await browser.close();
