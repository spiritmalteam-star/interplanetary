import puppeteer from "puppeteer-core";
const browser = await puppeteer.launch({ executablePath: "/usr/bin/google-chrome", headless: true, args: ["--no-sandbox", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist", "--enable-precise-memory-info", "--js-flags=--expose-gc"] });
const page = await browser.newPage();
await page.setViewport({ width: 800, height: 450 });
await page.goto("http://localhost:8765/cycles.html", { waitUntil: "load" });
const heap = async () => { await page.evaluate(() => window.gc && window.gc()); const m = await page.metrics(); return (m.JSHeapUsedSize / 1048576).toFixed(1); };
console.log("before", await heap(), "MB");
for (let i = 1; i <= 10; i++) {
  const t0 = Date.now();
  await page.evaluate(() => window.__open(true));
  await page.waitForSelector('[data-testid="lt-play"]', { timeout: 120000 });
  const ready = Date.now() - t0;
  await new Promise((r) => setTimeout(r, 1500));
  await page.click('[data-testid="lt-exit"]');
  await page.waitForSelector("#closed", { timeout: 10000 });
  const canvases = await page.evaluate(() => document.querySelectorAll("canvas").length);
  await new Promise((r) => setTimeout(r, 500));
  console.log(`cycle ${i}: ready in ${(ready / 1000).toFixed(1)}s, canvases left ${canvases}, heap ${await heap()} MB`);
}
await browser.close();
