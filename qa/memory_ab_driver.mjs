// Controlled memory A/B driver. Calls the deployment's guarded internal door; no provider key is ever
// seen here. Usage: node qa/memory_ab_driver.mjs <baseUrl> <outDir>   env: AB_TOKEN, AB_BUDGET_MICRO, AB_TRIALS
import fs from "node:fs";
const [base, out = "ab-out"] = [process.argv[2]?.replace(/\/$/, ""), process.argv[3]];
const token = process.env.AB_TOKEN, budget = Number(process.env.AB_BUDGET_MICRO || 400000), trials = Number(process.env.AB_TRIALS || 2);
if (!base || !token) throw new Error("baseUrl and AB_TOKEN required");
fs.mkdirSync(out, { recursive: true });
const pagesAll = fs.readFileSync(new URL("./fixtures/ledger-of-waking-stones.txt", import.meta.url), "utf8").split("\f").map((s) => s.trim()).filter(Boolean);
const pages = pagesAll.slice(0, 100); // the story so far; its own early facts sit ~90 pages outside the verbatim window
const intention = "A book of recipes, for things that cannot be eaten — a quiet fantasy about Kael, Thistle and the listening stones.";
const probes = [
  { q: "What is unusual about the grandfather's watch?", re: "early|yesterday|ahead|before" },
  { q: "What was Thistle in her past?", re: "thief" },
  { q: "What did Kael taste on his tongue after he spoke the name?", re: "ash" },
  { q: "What kind of light does Thistle's lantern give?", re: "memory|paper|sun" },
  { q: "What object does Kael carry in his pocket from the river?", re: "stone|pebble" },
];
let spent = 0, calls = 0; const log = [];
async function call(b) {
  if (spent > budget) throw new Error("budget reached");
  const r = await fetch(base + "/api/internal/memory-ab", { method: "POST", headers: { "content-type": "application/json", "x-ab-token": token }, body: JSON.stringify(b) });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(`HTTP ${r.status} ${JSON.stringify(j).slice(0, 160)}`);
  spent += j.providerCostMicroUsd ?? 0; calls++;
  log.push({ rawLen: j.rawLen, finish: j.finish, words: j.metrics?.words, task: j.task, arm: j.arm, provider: j.provider, model: j.model, latencyMs: j.latencyMs, inputChars: j.inputChars, usage: j.usage, providerCostMicroUsd: j.providerCostMicroUsd, shadowPriceMicroUsd: j.shadowPriceMicroUsd, shadowMicroCredits: j.shadowMicroCredits });
  return j;
}
const arms = ["A", "B", "C"]; const gens = {};
// STEP 0 — the model writes its own bible entries and thread (as the Mirror writes its ledger); both arms use them
const per = 6, units = []; let thread = "";
try {
  for (let i = 0; i < pages.length; i += per) {
    const j = await call({ task: "summarize", chunk: pages.slice(i, i + per).join(" ").slice(0, 7000) });
    units.push({ title: `Pages ${i + 1}–${Math.min(pages.length, i + per)}`, summary: (j.text || "").slice(0, 420), ref: `pp.${i + 1}-${Math.min(pages.length, i + per)}` });
  }
  thread = ((await call({ task: "thread", summaries: units.map((u) => u.summary) })).text || "").slice(0, 900);
} catch (e) { log.push({ stopped: "summarize: " + String(e.message || e) }); }
const shared = { pages, intention, units, thread, thinking: "off" }; const recall = {}; const judged = []; let judgeFails = 0;
try {
  for (let t = 0; t < trials; t++) for (const arm of arms) gens[`${arm}${t}`] = await call({ task: "gen", arm, ...shared, maxTokens: 1100 });
  for (const arm of arms) { recall[arm] = []; for (const p of probes) recall[arm].push((await call({ task: "recall", arm, ...shared, question: p.q })).text ?? ""); }
  const prior = pages.slice(-2).join("\n\n");
  for (const other of ["B", "C"]) for (let t = 0; t < trials; t++) {
    const flip = (t + other.charCodeAt(0)) % 2 === 0; // randomised position, deterministic
    const a = gens[`A${t}`].text, o = gens[`${other}${t}`].text;
    const j = await call({ task: "judge", prior, first: flip ? o : a, second: flip ? a : o });
    if (!j.judge) judgeFails++;
    if (j.judge) judged.push({ pair: `A-vs-${other}`, trial: t, A: flip ? j.judge.Y : j.judge.X, [other]: flip ? j.judge.X : j.judge.Y });
  }
} catch (e) { log.push({ stopped: String(e.message || e) }); }
const probesRe = probes.map((p) => p.re);
const recallScore = Object.fromEntries(Object.entries(recall).map(([arm, ans]) => [arm, { correct: ans.filter((a, i) => !/\bUNKNOWN\b/.test(a) && new RegExp(probesRe[i], "i").test(a)).length, unknown: ans.filter((a) => /\bUNKNOWN\b/.test(a)).length, total: probes.length }]));
const sum = (xs) => xs.reduce((a, b) => a + b, 0);
const byArm = Object.fromEntries(arms.map((arm) => {
  const gs = Object.entries(gens).filter(([k]) => k[0] === arm).map(([, v]) => v);
  const rows = log.filter((l) => l.arm === arm);
  return [arm, {
    avgInputTokens: Math.round(sum(rows.filter((r) => r.task === "gen").map((r) => r.usage?.input ?? 0)) / Math.max(1, gs.length)),
    avgOutputTokens: Math.round(sum(gs.map((g) => g.usage?.output ?? 0)) / Math.max(1, gs.length)),
    avgGenLatencyMs: Math.round(sum(gs.map((g) => g.latencyMs)) / Math.max(1, gs.length)),
    genCostMicroUsd: sum(rows.filter((r) => r.task === "gen").map((r) => r.providerCostMicroUsd ?? 0)),
    allCostMicroUsd: sum(rows.map((r) => r.providerCostMicroUsd ?? 0)),
    avgTicsPer1k: +(sum(gs.map((g) => g.metrics?.ticsPer1k ?? 0)) / Math.max(1, gs.length)).toFixed(2),
    avgFreshVocab: +(sum(gs.map((g) => g.metrics?.freshVocab ?? 0)) / Math.max(1, gs.length)).toFixed(3),
    avgLoopRate: +(sum(gs.map((g) => g.metrics?.loopRate ?? 0)) / Math.max(1, gs.length)).toFixed(3),
    recall: recallScore[arm],
    avgWords: Math.round(sum(gs.map((g) => g.metrics?.words ?? 0)) / Math.max(1, gs.length)),
    finishReasons: gs.map((g) => log.find((l) => l.task === "gen" && l.arm === arm)?.finish).filter(Boolean),
    projectedGeminiFlashMicroUsd: Math.round((sum(rows.map((r) => (r.usage?.input ?? 0))) * 1.5 + sum(rows.map((r) => (r.usage?.output ?? 0))) * 9.0) / 1) ,
    recallAnswers: (recall[arm] ?? []).map((a) => String(a).slice(0, 70)),
  }];
}));
const dims = ["continuity", "freshness", "voice", "progression"];
const judgeSummary = {};
for (const j of judged) for (const side of ["A", j.pair.split("-").pop()]) {
  const k = `${j.pair}:${side}`; judgeSummary[k] ??= { n: 0, ...Object.fromEntries(dims.map((d) => [d, 0])) };
  judgeSummary[k].n++; for (const d of dims) judgeSummary[k][d] += j[side][d];
}
for (const v of Object.values(judgeSummary)) for (const d of dims) v[d] = +(v[d] / v.n).toFixed(2);
const servedBy = [...new Set(log.filter((l) => l.provider).map((l) => `${l.provider}/${l.model}`))];
const result = { servedBy, calls, totalProviderCostMicroUsd: spent, budgetMicroUsd: budget, byArm, judgeSummary, note: "Quality is a model-judged proxy (blind, position-randomised) from the same provider; recall uses regex on answers; summaries/thread are extractive stand-ins for the Mirror's own model-written ones. TTFT is not measured by this door.", log };
fs.writeFileSync(`${out}/result.json`, JSON.stringify(result, null, 1));
fs.writeFileSync(`${out}/samples.json`, JSON.stringify(Object.fromEntries(Object.entries(gens).map(([k, v]) => [k, v.text])), null, 1));
console.log(JSON.stringify({ unitsBuilt: units.length, threadWords: thread.split(/\s+/).length, servedBy, calls, totalProviderCostMicroUsd: spent, judgeFails, stopped: log.find((l) => l.stopped)?.stopped ?? null, byArm, judgeSummary, firstCalls: log.slice(0, 3) }, null, 1));
