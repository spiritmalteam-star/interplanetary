import puppeteer from "puppeteer-core";
import fs from "node:fs";
fs.rmSync("/tmp/clip", { recursive: true, force: true }); fs.mkdirSync("/tmp/clip");
const browser = await puppeteer.launch({ executablePath: "/usr/bin/google-chrome", headless: true, args: ["--no-sandbox", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] });
const page = await browser.newPage();
await page.setViewport({ width: 960, height: 540 });
await page.goto("http://localhost:8765/index.html?scene=harbor&dpr=1", { waitUntil: "load" });
await page.waitForSelector('[data-testid="lt-play"]', { timeout: 180000 });
await page.waitForFunction(() => window.__lm, { timeout: 60000 });
await page.evaluate(() => window.__lm.pause());
await new Promise((r) => setTimeout(r, 11000));
let f = 0;
const shot = async (label) => { await new Promise((r) => setTimeout(r, 900)); await page.screenshot({ path: `/tmp/clip/${String(f++).padStart(3, "0")}.jpg`, type: "jpeg", quality: 82 }); };
// 1) walking forward down the quay while time runs forward (t 8 → 26)
for (let i = 0; i <= 18; i++) { await page.evaluate((i) => { window.__lm.seek(8 + i); window.__lm.placeAt(0.3, 9 - i * 0.6, 0.12, 0.03); }, i); await shot(); }
// 2) time stands still while the camera turns to the boat
for (let i = 0; i <= 6; i++) { await page.evaluate((i) => { window.__lm.placeAt(0.3, -1.8, 0.12 - i * 0.2, 0.03); }, i); await shot(); }
// 3) time turned back (t 26 → 8) — the figure walks back the way it came
for (let i = 0; i <= 18; i++) { await page.evaluate((i) => { window.__lm.seek(26 - i); window.__lm.placeAt(0.3, -1.8, -1.08 + i * 0.065, 0.03); }, i); await shot(); }
await browser.close();
console.log("frames", f);
