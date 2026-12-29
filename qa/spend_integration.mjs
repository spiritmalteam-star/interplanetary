// THE DAILY LIMIT, PROVED against a real Postgres and a provider that counts what it is asked.
// Run: DATABASE_URL=postgres://… node --experimental-transform-types --no-warnings --import ./qa/alias.mjs qa/spend_integration.mjs
import http from "node:http";
import assert from "node:assert/strict";

/* ---- a provider that answers, refuses, hangs up or streams, and counts ---- */
const seen = [];
let act = () => ({ status: 200 });
const usage = { prompt_tokens: 1000, completion_tokens: 500 };
const server = http.createServer((req, res) => {
  let raw = "";
  req.on("data", (d) => (raw += d)).on("end", async () => {
    const body = JSON.parse(raw || "{}");
    const sky = req.url.startsWith("/g/") ? "gemini" : "zai";
    seen.push({ sky, model: body.model, stream: !!body.stream, usage: !!body.stream_options });
    const a = act(sky, body) ?? { status: 200 };
    if (a.wait) await new Promise((r) => setTimeout(r, a.wait));
    if (a.cut) return req.socket.destroy();
    if (a.status !== 200) return res.writeHead(a.status, { "content-type": "application/json" }).end(JSON.stringify({ error: { message: a.say ?? "no" } }));
    const text = a.text ?? `words from ${body.model}`;
    if (!body.stream) return res.writeHead(200, { "content-type": "application/json" }).end(JSON.stringify({ model: body.model, choices: [{ message: { content: text }, finish_reason: a.finish ?? "stop" }], ...(a.silent ? {} : { usage }) }));
    res.writeHead(200, { "content-type": "text/event-stream" });
    for (const w of text.split(" ")) { res.write(`data: ${JSON.stringify({ choices: [{ delta: { content: w + " " } }] })}\n\n`); if (a.slow) await new Promise((r) => setTimeout(r, a.slow)); }
    if (body.stream_options && !a.silent) res.write(`data: ${JSON.stringify({ choices: [], usage })}\n\n`);
    res.end("data: [DONE]\n\n");
  });
});
await new Promise((r) => server.listen(0, "127.0.0.1", r));
const at = `http://127.0.0.1:${server.address().port}`;
Object.assign(process.env, { GEMINI_API_KEY: "test", GEMINI_BASE_URL: `${at}/g`, ZAI_API_KEY: "test", ZAI_BASE_URL: `${at}/z`, LLM_PROVIDER: "zai-cloud" });

const { db } = await import("@/lib/db");
const { openSpend, spend, spendLedger, spendRules, forgetSpendRules } = await import("@/lib/server/spend/guard");
const { runSpending } = await import("@/lib/server/spend/context");
const { sumsBy, perPerson, billsBeside } = await import("@/lib/server/spend/report");
const { closeLiveCall } = await import("@/lib/server/spend/live");
const { dayIn } = await import("@/lib/server/exchange-rules");
const ZAI = (await import("@/lib/zai-client")).default;

const day = dayIn("Europe/Tirane");
const viaPrisma = !process.env.QA_DB;
const set = async (mode, dailyUsd, more = {}) => {
  const cfg = { spend_policy: { mode, ...more }, exchange: { dailyProviderBudget: dailyUsd } };
  globalThis.__cfg = cfg;
  if (viaPrisma) for (const [key, value] of Object.entries(cfg)) await db.platformConfig.upsert({ where: { key }, create: { key, value }, update: { value } });
  forgetSpendRules();
  await spendRules(true);
};
const clean = async () => { await db.$queryRawUnsafe('DELETE FROM "SpendEntry" RETURNING "id"'); await db.$queryRawUnsafe('DELETE FROM "SpendDay" RETURNING "day"'); seen.length = 0; act = () => ({ status: 200 }); };
const rows = (w = "true") => db.$queryRawUnsafe(`SELECT * FROM "SpendEntry" WHERE ${w} ORDER BY "createdAt"`);
const calm = () => new Promise((r) => setTimeout(r, 250)); // the notes are written beside the answers
const today = async () => (await spendLedger()).day(day);
/* the day's one row must always equal the sum of its entries */
const balanced = async () => {
  const [s] = await db.$queryRawUnsafe(`SELECT COALESCE(SUM(CASE WHEN "status"='held' THEN "estimateMicro" ELSE "costMicro" END),0)::bigint AS "c", COALESCE(SUM("estimateMicro") FILTER (WHERE "status"='held'),0)::bigint AS "h" FROM "SpendEntry" WHERE "day"=$1::text`, day);
  const d = await today();
  assert.equal(d.committed, Number(s.c), "the day's total equals its entries");
  assert.equal(d.held, Number(s.h), "the day's holds equal its open entries");
  assert.equal(Object.values(d.kinds).reduce((a, b) => a + b, 0), d.committed, "the kinds add up to the total");
  return d;
};
let passed = 0;
const test = async (name, fn) => { await clean(); try { await fn(); passed++; console.log(`PASS ${name}`); } catch (e) { process.exitCode = 1; console.log(`FAIL ${name}\n     ${String(e.message).slice(0, 400)}`); } };
const picture = (extra = {}) => spend({ kind: "image", provider: "gemini", model: "gemini-2.5-flash-image", most: { pieces: 1 }, ...extra }, async () => { seen.push({ sky: "picture" }); await new Promise((r) => setTimeout(r, 30)); return { value: "ok", units: { pieces: 1 }, basis: "estimate" }; });
const ask = async (text = "hello", opts = {}) => { const sky = await ZAI.create(); return sky.chat.completions.create({ messages: [{ role: "user", content: text }], max_tokens: 500, tier: "flash", ...opts }); };
const readAll = async (res) => { let t = ""; const d = new TextDecoder(); for await (const c of res.body) t += d.decode(c, { stream: true }); return t; };

await test("200 pictures asked at the same moment on a $1 budget: exactly 25 are bought (25 x $0.039 = $0.975)", async () => {
  await set("enforce", 1);
  const r = await Promise.allSettled(Array.from({ length: 200 }, () => picture()));
  await calm();
  assert.equal(r.filter((x) => x.status === "fulfilled").length, 25);
  assert.equal(seen.length, 25, "the provider was asked 25 times, not once more");
  const d = await balanced();
  assert.equal(d.committed, 975_000); assert.equal(d.held, 0); assert.equal(d.refused, 175);
});
await test("a limit of $0 stops the very first paid call of a day", async () => {
  await set("enforce", 0);
  await assert.rejects(picture(), /house budget reached \(total\)/); assert.equal(seen.length, 0);
});
await test("music has its own limit: music stops, pictures go on", async () => {
  await set("enforce", 10, { kinds: { music: 0.1 } });
  const song = () => spend({ kind: "music", provider: "gemini", model: "lyria-3.5", most: { pieces: 1 } }, async () => ({ value: 1, units: { pieces: 1 }, basis: "estimate" }));
  await song(); await assert.rejects(song(), /\(music\)/); await picture(); await calm(); await balanced();
});
await test("API and MCP callers have their own limit; the website goes on", async () => {
  await set("enforce", 10, { external: 0.05 });
  const out = (c) => runSpending({ operation: "v1_chat", channel: c }, () => picture());
  await out("api"); await assert.rejects(out("mcp"), /\(external\)/); await picture(); await calm();
  assert.equal((await balanced()).external, 39_000);
});
await test("a real answer: held before, the provider's own count after", async () => {
  await set("enforce", 5);
  const a = await runSpending({ operation: "transmission", userId: "u1" }, () => ask()); await calm();
  assert.match(a.choices[0].message.content, /gemini-3\.5-flash/);
  const [e] = await rows();
  assert.equal(e.status, "settled"); assert.equal(e.basis, "reported"); assert.equal(Number(e.costMicro), 1000 * 1.5 + 500 * 9);
  assert.ok(Number(e.estimateMicro) >= 500 * 9 && e.category === "mirror" && e.userId === "u1"); await balanced();
});
await test("budget spent: Gemini and paid Z.ai are not asked, the free model still answers", async () => {
  await set("enforce", 0.000001);
  const a = await ask(); await calm();
  assert.match(a.choices[0].message.content, /glm-4\.5-flash/);
  assert.deepEqual(seen.map((s) => s.model), ["glm-4.5-flash"]);
  assert.equal((await today()).committed, 0);
  assert.equal((globalThis.__signals ?? []).length, 0, "Google is not marked as out of credit");
});
await test("budget spent: a streamed answer comes from the free model too", async () => {
  await set("enforce", 0.000001);
  const sky = await ZAI.create();
  const t = await readAll(await sky.chat.completions.createStream({ messages: [{ role: "user", content: "hi" }], max_tokens: 400, tier: "flash" })); await calm();
  assert.match(t, /glm-4\.5-flash/); assert.ok(seen.every((s) => s.model === "glm-4.5-flash"));
  await set("enforce", 5);
  assert.match(await readAll(await sky.chat.completions.createStream({ messages: [{ role: "user", content: "hi" }], max_tokens: 400, tier: "flash" })), /gemini-3\.5-flash/, "a higher limit opens Google at once"); await calm();
});
await test("a stream already flowing is never cut when the budget runs out behind it", async () => {
  await set("enforce", 5); act = () => ({ status: 200, text: Array(20).fill("word").join(" "), slow: 15 });
  const sky = await ZAI.create();
  const res = await sky.chat.completions.createStream({ messages: [{ role: "user", content: "hi" }], max_tokens: 400, tier: "flash" });
  await set("enforce", 0);
  const t = await readAll(res); await calm();
  assert.equal((t.match(/word /g) ?? []).length, 20, "every word arrived"); assert.match(t, /\[DONE\]/);
  const [e] = await rows(); assert.equal(e.status, "settled"); assert.equal(e.basis, "reported"); assert.equal(Number(e.costMicro), 6000); await balanced();
});
await test("an answer cut by its length limit is finished even after the budget ran out, and written down", async () => {
  await set("enforce", 0.02); let n = 0; act = () => (n++ === 0 ? { status: 200, text: "first half", finish: "length" } : { status: 200, text: " second half" });
  const a = await ask("x", { max_tokens: 1800 }); await calm();
  assert.equal(a.choices[0].message.content, "first half second half"); assert.equal((await rows()).length, 2); await balanced();
});
await test("a visitor who leaves in the middle: the words that passed are counted, the hold is closed", async () => {
  await set("enforce", 5); act = () => ({ status: 200, text: Array(200).fill("word").join(" "), slow: 5 });
  const sky = await ZAI.create();
  const res = await sky.chat.completions.createStream({ messages: [{ role: "user", content: "hi" }], max_tokens: 400, tier: "flash" });
  const r = res.body.getReader(); await r.read(); await r.cancel(); await calm();
  const [e] = await rows(); assert.equal(e.status, "settled"); assert.equal(e.basis, "estimate"); assert.equal((await balanced()).held, 0);
});
await test("a provider that refuses costs nothing", async () => {
  await set("enforce", 5); act = (sky) => (sky === "gemini" ? { status: 400, say: "bad" } : { status: 200 });
  await ask(); await calm();
  const g = await rows(`"provider"='gemini'`); assert.ok(g.length >= 1 && g.every((e) => e.status === "released" && Number(e.costMicro) === 0)); await balanced();
});
await test("a line cut in the middle: nobody knows, so the whole hold is counted as unknown", async () => {
  await set("enforce", 5);
  await assert.rejects(spend({ kind: "image", provider: "gemini", model: "gemini-2.5-flash-image", most: { pieces: 1 } }, async () => { throw Object.assign(new Error("The operation was aborted"), { name: "AbortError" }); })); await calm();
  const [e] = await rows(); assert.equal(e.status, "assumed"); assert.equal(e.basis, "assumed"); assert.equal(Number(e.costMicro), 39_000); await balanced();
});
await test("a server that dies holding money: after its time the hold counts as spent, once", async () => {
  await set("enforce", 5);
  await openSpend({ kind: "music", provider: "gemini", model: "lyria-3.5", most: { pieces: 1 }, ttlMs: 1 }); await calm();
  const L = await spendLedger(); assert.equal(await L.sweep(), 1); assert.equal(await L.sweep(), 0);
  const d = await balanced(); assert.equal(d.committed, 80_000); assert.equal(d.held, 0);
});
await test("closing twice changes nothing", async () => {
  await set("enforce", 5); const L = await spendLedger();
  const g = await openSpend({ kind: "image", provider: "gemini", model: "gemini-2.5-flash-image", most: { pieces: 1 } });
  const r = await Promise.all(Array.from({ length: 10 }, () => L.close(g.id, "settled", 39_000, "estimate")));
  assert.equal(r.filter(Boolean).length, 1); assert.equal((await balanced()).committed, 39_000);
});
await test("a model without a known price may not be called", async () => {
  await set("enforce", 5);
  await assert.rejects(spend({ kind: "music", provider: "gemini", model: "lyria-002", most: { pieces: 1 } }, async () => ({ value: 1, units: {}, basis: "estimate" })), /no_price/);
});
await test("a live call holds its longest time and is closed by the server's clock", async () => {
  await set("enforce", 5);
  const g = await openSpend({ kind: "live", provider: "gemini", model: "gemini-3.8-live", most: { seconds: 1800 }, operation: "live_voice" });
  assert.equal((await today()).held, 691_200);
  assert.equal(await closeLiveCall(g.id), true); assert.equal(await closeLiveCall(g.id), false);
  const d = await balanced(); assert.equal(d.committed, 3_840, "ten seconds, the least a call counts");
});
await test("Watch writes everything down and stops nothing", async () => {
  await set("watch", 0); await picture(); await picture(); await calm();
  assert.equal((await balanced()).committed, 78_000); assert.equal(seen.length, 2);
});
await test("Off writes nothing and asks nothing", async () => {
  await set("off", 0); await picture(); await ask(); await calm();
  assert.equal((await rows()).length, 0); assert.ok(seen.every((s) => !s.usage));
});
await test("reports: provider, category and person add up; a bill stands beside them", async () => {
  await set("enforce", 5);
  await runSpending({ operation: "light_codes", userId: "a" }, () => picture()); await runSpending({ operation: "transmission", userId: "b" }, () => ask()); await calm();
  const c = await sumsBy(db, "category", day, day); assert.deepEqual(c.map((x) => [x.key, x.total]).sort(), [["aether", 39_000], ["mirror", 6_000]]);
  const [p] = await sumsBy(db, "provider", day, day); assert.deepEqual([p.key, p.reported, p.estimate, p.calls], ["gemini", 6_000, 39_000, 2]);
  assert.deepEqual(await perPerson(db, day, day), { people: 2, average: 22_500, most: 39_000 });
  await db.$queryRawUnsafe(`INSERT INTO "ProviderBill" ("id","provider","periodStart","periodEnd","amountMicro","enteredBy") VALUES ('b1','gemini',$1::text,$1::text,50000,'t') ON CONFLICT ("id") DO NOTHING RETURNING "id"`, day);
  const [b] = await billsBeside(db); assert.deepEqual([b.bill, b.counted], [50_000, 45_000]);
});
if (!viaPrisma) await test("the database is gone: paid calls are refused, the free model answers", async () => {
  await set("enforce", 5); globalThis.__dbDown = true;
  try { const a = await ask(); assert.match(a.choices[0].message.content, /glm-4\.5-flash/); assert.ok(seen.every((s) => s.model === "glm-4.5-flash")); } finally { await calm(); globalThis.__dbDown = false; }
});
console.log(`${passed} passed`);
server.close();
await db.$disconnect?.();
process.exit(process.exitCode ?? 0);
