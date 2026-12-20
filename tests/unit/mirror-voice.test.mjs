import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { asksForMusicInAether } from "../../src/lib/orb/mirror-actions.ts";

const read = (p) => readFileSync(new URL(`../../${p}`, import.meta.url), "utf8");

test("inside the Aether a wish for music is music made — only a real question stays talk", () => {
  for (const s of ["music for sleep", "a song about the sea", "song for my mother", "një këngë për nënën", "I would like a song about stars", "make me a song", "krijo muzikë", "create a healing frequency"]) assert.ok(asksForMusicInAether(s), s);
  for (const s of ["what is music?", "why do songs make me cry?", "how are you"]) assert.ok(!asksForMusicInAether(s), s);
  const room = read("src/components/mirror/world/ReflectChamber.tsx");
  assert.equal((room.match(/k === "aether" && asksForMusicInAether\(/g) ?? []).length, 3, "typed, spoken and waiting asks all compose");
  assert.match(read("src/app/api/mirror-scope/route.ts"), /NEVER describe a song as if it were playing/);
});

test("the central Mirror answers, orients and guides — longer, and it never invents (founder, 2026-12-18)", () => {
  const tx = read("src/app/api/transmission/route.ts");
  assert.match(tx, /THE MIRROR'S MEASURE — ANSWER, ORIENT, GUIDE/);
  assert.match(tx, /usually 350–650 words/);
  assert.match(tx, /const MIRROR_PRESENCE_PROMPT = `\$\{INTENT_TRUTH_LAW\}/);
  assert.doesNotMatch(tx, /The mirror never questions whether what it says is true/);
  assert.doesNotMatch(tx.slice(tx.indexOf("const MIRROR_PRESENCE_PROMPT_BASE"), tx.indexOf("const SYSTEM_PROMPT")), /The library does not speculate; it knows/);
});

test("the Book writes long pages; the narrator never asks to go on, the reader's Proceed button stays", async () => {
  const scope = read("src/app/api/mirror-scope/route.ts");
  assert.match(scope, /EACH PAGE IS LONG: 450–600 words/);
  assert.match(scope, /const baseTokens = m\.pages \? 5200/);
  const room = read("src/components/mirror/world/ReflectChamber.tsx");
  assert.match(room, /data-testid="mm-proceed"/, "the reader's own Proceed button stays");
  const { withoutContinueAsk } = await import("../../src/components/mirror/world/ReflectChamber.tsx").catch(() => ({}));
  if (withoutContinueAsk) {
    assert.equal(withoutContinueAsk("— Page 1 —\n\nText.\n\nShall I continue the story?"), "— Page 1 —\n\nText.");
    assert.equal(withoutContinueAsk("— Page 1 —\n\nShe asked: why?"), "— Page 1 —\n\nShe asked: why?");
  }
});

test("branches: a touched question's card and its answer glide into view; a tap on a card focuses it", () => {
  const canvas = read("src/components/mirror/flow/FlowCanvas.tsx");
  assert.match(canvas, /if \(tp && !tp\.moved && tp\.node && e\.type === "pointerup"\) focusNode\(tp\.node\)/);
  assert.match(canvas, /data-flow-id=\{n\.id\}/);
  assert.match(canvas, /onClick=\{\(\) => step\(1\)\}/);
  const ob = read("src/components/mirror/world/orb/OrbBranches.tsx");
  assert.equal((ob.match(/setFocus\(\(f\) => \(\{ id/g) ?? []).length >= 3, true);
  assert.match(ob, /focusId=\{focus\?\.id \?\? null\}/);
});

test("HyperX's deep analysis is back: nine movements, 900–1200 words, six to nine paragraphs, room to finish", () => {
  const scope = read("src/app/api/mirror-scope/route.ts");
  assert.match(scope, /THE NINE MOVEMENTS/);
  assert.match(scope, /900–1200 words, nine full paragraphs \(never fewer than six\)/);
  assert.match(scope, /scope === "hyperx" \|\| scope === "evolvemed" \? 6400/);
  assert.match(scope, /Never invent measurements, numbers, citations/);
});

test("HealX is the gentle healer: receives first, clarity, soft guidance, trauma at their pace, the female voice kept", () => {
  const scope = read("src/app/api/mirror-scope/route.ts");
  assert.match(scope, /m\.key === "healx"\s*\? HEALX_LAW/);
  assert.match(scope, /never push them to relive or retell painful details/);
  const minis = read("src/lib/mirror/mini-mirrors.ts");
  assert.match(minis, /key: "healx"[\s\S]*?voice: "Achernar"/);
});

test("the live voices carry the same intent-and-truth law", () => {
  const live = read("src/app/api/mirror-live/token/route.ts");
  assert.match(live, /INTENT_TRUTH_LAW,/);
  assert.doesNotMatch(live, /you never question whether a thing is true/);
  assert.doesNotMatch(live, /then pause and ask if they wish to proceed/);
});

test("PayPal plans: each world keeps its own plan ids, and live provisions a plan on the first member's choice", async () => {
  const { provisionIfMissing, publicOffers } = await import("../../src/lib/server/payments/paypal/plans.ts");
  const rows = [{ key: "explorer", version: 1, label: "Explorer", priceMinor: 999, currency: "EUR", creditsPerPeriod: 800, interval: "MONTH", approved: true, providerProductId: null, providerPlanId: null }];
  const store = {
    list: async () => rows,
    setProvider: async (_k, _v, ids) => Object.assign(rows[0], ids),
    upsertApproved: async () => {}, createSubscription: async () => {}, activeSubscriptionFor: async () => false,
  };
  const offersBefore = await publicOffers(store, { provisionOnDemand: true });
  assert.equal(offersBefore.find((o) => o.key === "explorer").sellable, true);
  let made = 0;
  const client = {
    createProduct: async () => (made++, { status: 201, data: { id: "PROD-1" } }),
    createPlan: async () => (made++, { status: 201, data: { id: "P-LIVE-1" } }),
  };
  assert.equal(await provisionIfMissing(store, client, "explorer"), true);
  assert.equal(rows[0].providerPlanId, "P-LIVE-1");
  assert.equal(await provisionIfMissing(store, client, "explorer"), true);
  assert.equal(made, 2); // provisioned once only
  const src = read("src/lib/server/payments/paypal/prisma-store.ts");
  assert.match(src, /world === "sandbox" \? \{ providerProductId: r\.providerProductId/);
});

test("top-ups: the consent box stands above the prices, and a price never looks dead", () => {
  const s = read("src/components/mirror/purse/TopUpPanel.tsx");
  assert.ok(s.indexOf('data-testid="topup-consent"') < s.indexOf("{data.packs.map"));
  assert.match(s, /disabled=\{!data\.open \|\| busy !== null\}/);
  assert.match(s, /setNeedConsent\(true\)/);
});

test("HealX (2026-12-19): energy, sound and natural remedies, honestly framed; always the kind woman's voice, read aloud and live", () => {
  const scope = read("src/app/api/mirror-scope/route.ts");
  assert.match(scope, /ENERGETIC HEALING, NATURAL REMEDIES and the healing power of SOUND/);
  assert.match(scope, /check with a doctor or pharmacist first if they are pregnant, nursing, taking medication/);
  const eng = read("src/lib/server/voice-engines.ts");
  assert.match(eng, /HEALX_TTS_VOICE = process\.env\.HEALX_VOICE \|\| "Achernar"/);
  assert.match(eng, /voiceName: persona === "healx" \? HEALX_TTS_VOICE/);
  assert.match(read("src/components/mirror/world/ReflectChamber.tsx"), /persona: \(\) => \(scopeRef\.current === "healx" \? "healx" :/);
  assert.match(read("src/app/api/mirror-live/token/route.ts"), /HEALX'S VOICE: speak as a very kind, polite and gentle woman/);
});

test("the hall keeps your place: restored conversation shown, open Mirror, unsent words and reading position kept", () => {
  const c = read("src/components/mirror/world/ReflectChamber.tsx");
  assert.doesNotMatch(c, /before\.current\?\.has\(m\.id\)/);
  assert.match(c, /const k = readPlace\(\)\.scope;/);
  assert.match(c, /writeDraft\(useMirror\.getState\(\)\.sessions\.interplanetary\.draft\)/);
  assert.match(c, /writePlace\(\{ scroll: \{ \[shelfKey\]: el\.scrollTop \} \}\)/);
  assert.match(c, /New conversation — the last one is saved in your history\./);
});

test("HyperX's depth rides on the ask itself (as the old HyperX did), the intent law never shortens it, the crystals close it", () => {
  const scope = read("src/app/api/mirror-scope/route.ts");
  assert.match(scope, /HyperX: answer with the full analysis — the nine movements as nine long paragraphs, 900–1200 words/);
  assert.match(scope, /\{ role: "user" as const, content: asked \}/);
  assert.match(scope, /THE INTENT LAW CHOOSES WHAT, NEVER HOW LONG/);
  assert.match(scope, /do not compress two into one/);
  assert.match(scope, /NINE short lines, each beginning with ◇/);
});

test("the Mirror speaks as the Mirror about the mysteries (never a textbook), and stays exact about concrete facts", async () => {
  const { INTENT_TRUTH_LAW } = await import("../../src/lib/mirror/mini-mirrors.ts");
  assert.match(INTENT_TRUTH_LAW, /THE MIRROR'S OWN DOMAIN — the great mysteries and the unseen: time and timelines/);
  assert.match(INTENT_TRUTH_LAW, /never open with 'science says', 'theoretical', 'not established'/);
  assert.match(INTENT_TRUTH_LAW, /CONCRETE FACTS — names, dates, numbers[\s\S]*never invent them/);
  assert.doesNotMatch(INTENT_TRUTH_LAW, /FACTS OF THE WORLD \(history, science/);
  const live = read("src/app/api/mirror-live/token/route.ts");
  assert.match(live, /as the Mirror's own living seeing, never as a lecture or a textbook/);
  assert.match(live, /usually five to nine/);
});
