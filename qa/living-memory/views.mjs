import puppeteer from "puppeteer-core";
const scene = process.env.SCENE ?? "harbor", w = +(process.env.W ?? 1280), h = +(process.env.H ?? 720), dpr = process.env.DPR ?? "1";
const views = JSON.parse(process.env.VIEWS); // [{name, x, z, yaw, pitch, t, play?}]
const browser = await puppeteer.launch({ executablePath: "/usr/bin/google-chrome", headless: true, args: ["--no-sandbox", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] });
const page = await browser.newPage();
await page.setViewport({ width: w, height: h, isMobile: !!process.env.MOBILE, hasTouch: !!process.env.MOBILE });
page.on("pageerror", (e) => console.log("pageerror:", e.message.slice(0, 300)));
await page.goto(`http://localhost:8765/index.html?${process.env.PHOTO ? `photo=${process.env.PHOTO}` : process.env.PLAN ? `plan=${process.env.PLAN}` : `scene=${scene}`}&dpr=${dpr}`, { waitUntil: "load" });
await page.waitForSelector('[data-testid="lt-play"]', { timeout: 180000 });
await page.waitForFunction(() => window.__lm, { timeout: 60000 });
await page.evaluate(() => window.__lm.pause());
await new Promise((r) => setTimeout(r, 11000)); // the entry note fades
for (const v of views) {
  const ok = await page.evaluate((v) => { window.__lm.seek(v.t); return v.x === undefined ? true : window.__lm.placeAt(v.x, v.z, (v.yaw * Math.PI) / 180, v.pitch ?? 0.02); }, v);
  if (v.click) await page.click(v.click);
  await new Promise((r) => setTimeout(r, +(process.env.WAIT ?? 5000)));
  await page.screenshot({ path: `/tmp/shots/${process.env.PHOTO ? `photo-${process.env.PHOTO}` : process.env.PLAN ?? scene}-${v.name}.png` });
  console.log(v.name, ok ? "placed" : "NOT PLACED (blocked or no ground)");
}
await browser.close();
