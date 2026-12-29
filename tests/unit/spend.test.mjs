import { test } from "node:test";
import assert from "node:assert/strict";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { listPrice, priceOf, isFree, tokensAtMost, tokensAbout, textUnitsAtMost } from "../../src/lib/server/spend/prices.ts";
import { cleanPolicy, limitsOf, BUDGET_MARK, SpendRefusedError, isSpendRefusal, nothingWasBought } from "../../src/lib/server/spend/policy.ts";
import { runSpending, spendingAs, spendingIn, whoSpends } from "../../src/lib/server/spend/context.ts";
import { weighStream } from "../../src/lib/server/spend/stream.ts";
import { signalFrom } from "../../src/lib/server/house-signals-core.ts";
import { isLimitRefusal } from "../../src/lib/sky-fallback.ts";

const root = new URL("../../", import.meta.url);
const read = (p) => readFileSync(new URL(p, root), "utf8");
const files = (dir) => readdirSync(new URL(dir, root)).flatMap((f) => (statSync(new URL(`${dir}/${f}`, root)).isDirectory() ? files(`${dir}/${f}`) : /\.tsx?$/.test(f) ? [`${dir}/${f}`] : []));

test("prices: a known model has one, an unknown one has none, the free ones cost nothing", () => {
  const flash = listPrice("text", "gemini", "gemini-3.5-flash");
  assert.equal(priceOf(flash, { in: 1_000_000, out: 0 }), 1_500_000);
  assert.equal(priceOf(flash, { in: 0, out: 1_000_000 }), 9_000_000);
  assert.equal(listPrice("text", "gemini", "gemini-99-ultra"), null);
  for (const m of ["glm-4.5-flash", "glm-4.7-flash"]) assert.ok(isFree(listPrice("text", "zai", m)));
});

test("a guess before the call is never smaller than the guess after it", () => {
  for (const t of ["hello world", "Çfarë do të thotë ëndrra ime?", "夢の意味は何ですか", "", "a".repeat(5000)]) assert.ok(tokensAtMost(t) >= tokensAbout(t), t.slice(0, 20));
  assert.equal(textUnitsAtMost([{ role: "user", content: "hi" }], 700).out, 700);
});

test("the switch is off until the founder turns it, and nonsense never becomes a limit", () => {
  for (const raw of [undefined, null, "enforce", { mode: "yes" }, []]) assert.equal(cleanPolicy(raw).mode, "off");
  const p = cleanPolicy({ mode: "enforce", external: -3, kinds: { music: "4", image: 2 } });
  assert.equal(p.mode, "enforce"); assert.equal(p.external, null); assert.equal(p.kinds.image, 2); assert.equal(p.kinds.text, null);
  assert.ok(limitsOf(p, 5));
});

test("our own refusal is not a provider's: nobody is marked as resting or out of credit", () => {
  const e = new SpendRefusedError("Gemini", "total");
  assert.ok(isSpendRefusal(e)); assert.match(e.message, /402/);
  assert.equal(signalFrom("gemini", e.message), null); assert.equal(isLimitRefusal(e), false);
  assert.equal(isLimitRefusal(new Error("Gemini 429: quota")), true); assert.equal(signalFrom("gemini", "Gemini 402"), "spent");
  assert.match(read("src/lib/zai-client.ts"), /if \(!msg\.includes\(BUDGET_MARK\)\) CloudBackend\.resting/); assert.equal(BUDGET_MARK, "house budget reached");
});

test("a refusal costs nothing; silence may have been billed", () => {
  for (const s of [400, 401, 429, 500, 503]) assert.equal(nothingWasBought({ status: s }), true, String(s));
  for (const e of [{ status: 504 }, { status: 408 }, new Error("The operation was aborted"), new Error("socket hang up"), null]) assert.equal(nothingWasBought(e), false);
});

test("two requests at once never write under each other's name", async () => {
  const who = await Promise.all(["transmission", "light_codes"].map((operation, i) => runSpending({ operation, userId: `u${i}` }, async () => { await new Promise((r) => setTimeout(r, 5 - i * 4)); return whoSpends(); })));
  assert.deepEqual(who.map((w) => [w.operation, w.userId]), [["transmission", "u0"], ["light_codes", "u1"]]);
  await runSpending({ operation: "transmission", channel: "api" }, async () => { spendingAs("mirror_scope"); spendingIn("healx"); assert.equal(whoSpends().channel, "api"); });
});

test("a stream passes untouched and is weighed once", async () => {
  const src = 'data: {"choices":[{"delta":{"content":"Mirë"}}]}\n\ndata: {"choices":[],"usage":{"prompt_tokens":7,"completion_tokens":3}}\n\ndata: [DONE]\n\n';
  const bytes = new TextEncoder().encode(src);
  const ends = [];
  const out = await new Response(weighStream(new Response(new ReadableStream({ start(c) { for (let i = 0; i < bytes.length; i += 5) c.enqueue(bytes.slice(i, i + 5)); c.close(); } })).body, (e) => ends.push(e))).text();
  assert.equal(out, src); assert.equal(ends.length, 1); assert.equal(ends[0].text, "Mirë"); assert.equal(ends[0].usage.outputTokens, 3);
});

/* THE DOOR EVERY PAID CALL GOES THROUGH. A new file that speaks to a provider must hold money first (openSpend / spend / onePicture),
   or stand here with its reason. */
const EXCUSED = {
  "src/app/api/mirror-live/diag/route.ts": "the founder's own check of the live line",
  "src/components/mirror/world/useMirrorLive.ts": "the browser's end of a call whose token route holds the money",
  "src/components/mirror/bridgex/BridgeX.tsx": "sample code shown to developers",
  "src/app/api/light-codes/status/route.ts": "says which engine is set, calls nothing",
  "src/lib/server/music-provider.ts": "the Suno helper, which nothing calls",
  "src/lib/server/music/house-maker.ts": "started only by music/job.ts, which holds the money",
};
test("every file that speaks to an AI provider holds money first", () => {
  const speaks = /generativelanguage\.googleapis|new GoogleGenAI|\/(?:chat\/completions|images\/generations|audio\/speech|audio\/transcriptions)`|z-ai-web-dev-sdk"|MODAL_SONGS/;
  const found = files("src").filter((f) => speaks.test(read(f)) && !f.startsWith("src/lib/server/spend/"));
  assert.ok(found.length >= 8, "the search still finds them");
  const open = found.filter((f) => !EXCUSED[f] && !/\b(?:openSpend|spend|onePicture)\(/.test(read(f)));
  assert.deepEqual(open, []);
  assert.match(read("src/lib/server/music/job.ts"), /openSpend\(|spend\(/);
  assert.ok(!files("src").some((f) => /server\/music-provider"/.test(read(f)) && /generateSuno|sunoGenerate/.test(read(f)) && f !== "src/lib/server/music-provider.ts"));
});

test("the founder's page is closed to everyone else and moves no customer credit", () => {
  const r = read("src/app/api/admin/founder/spend/route.ts");
  assert.equal((r.match(/if \(!\(await isAdminRequest\(req\)\)\) return gone\(\);/g) ?? []).length, 3);
  for (const f of files("src/lib/server/spend").concat("src/app/api/admin/founder/spend/route.ts")) assert.doesNotMatch(read(f), /creditLedger|creditWallet|\bwallet\b|subscription\./i, f);
  assert.match(read("src/app/api/account/delete/route.ts"), /spendEntry\.updateMany\(\{ where: \{ userId: u\.id \}, data: \{ userId: null \} \}\)/);
});
