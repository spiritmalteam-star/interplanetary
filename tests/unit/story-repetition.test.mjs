import test from "node:test";
import assert from "node:assert/strict";
import { judgeSegment as j, jaccard, cosine, stem } from "../../src/lib/story-repetition.ts";

const P1 = "Elara climbed the terrace stairs while the compass trembled against her palm, and the mountain hummed its low and patient note beneath the evening tide.";
const P2 = "The Old Mother knelt in the dark soil and said that truth was only what the earth remembered after the water had gone back to the sea.";
const base = [P1, P2, "A fisherman named Dov mended nets along the harbour wall, singing a song about his drowned brother and the winter that took him.", "Rain arrived from the east, and the stone steps of the lower terraces shone like the backs of sleeping fish in the lantern light.", "The Heir refused the offered robe, because wearing it would have meant agreeing to be read like a map by the council of old surveyors."];

test("stemming equates inflections", () => { assert.equal(stem("trembled"), stem("trembling")); });
test("exact duplicate paragraph is rejected", () => {
  const r = j(base, [P1]); assert.equal(r.verdict, "reject"); assert.equal(r.findings[0].kind, "exact");
});
test("near-identical paragraph is caught", () => {
  const r = j(base, [P1.replace("evening tide", "evening tides").replace("Elara", "Elara")]); assert.ok(r.findings.some((f) => f.kind === "near-duplicate" || f.kind === "exact"));
});
test("same idea in different words is a semantic repeat", () => {
  const r = j(base, ["Truth, the Old Mother said again, kneeling in the dark soil: truth is only what the earth remembers once the water has gone back to the sea, she said."]);
  assert.ok(r.findings.some((f) => f.kind === "semantic" || f.kind === "near-duplicate"), JSON.stringify(r));
  assert.notEqual(r.verdict, "approve");
});
test("genuinely new content is approved", () => {
  const r = j(base, ["Beneath the observatory floor Elara found a brass ledger recording every tide since the founding, and in its margin a child's handwriting she did not recognise but somehow knew."]);
  assert.equal(r.verdict, "approve"); assert.equal(r.findings.length, 0);
});
test("a quoted callback is not flagged as a duplicate", () => {
  const r = j(base, [`Years later Elara whispered "${P2}" to the empty hall, and for the first time the words meant something else entirely to her.`]);
  assert.equal(r.findings.filter((f) => f.kind === "exact" || f.kind === "near-duplicate").length, 0);
});
test("a recycled beat is flagged unless it is a registered motif", () => {
  const trem = ["the compass trembled in her palm while she waited at the door", "again the compass trembled as the wind came over the ridge tonight", "once more the compass trembled when the bell of the tower rang"];
  const cand = ["Near dawn the compass trembled and Elara walked on across the empty field of wet grass."];
  assert.ok(j(trem, cand).findings.some((f) => f.kind === "beat"));
  assert.equal(j(trem, cand, { allowedMotifs: ["compass"] }).findings.filter((f) => f.kind === "beat").length, 0);
});
test("metrics are sane", () => {
  assert.equal(jaccard(new Set(["a"]), new Set(["a"])), 1); assert.equal(cosine(new Map([["a", 1]]), new Map([["b", 1]])), 0);
});
