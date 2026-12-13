import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { growthFrom } from "../../src/lib/orb/cables.ts";

const read = (f) => readFileSync(f, "utf8");

test("a growth is an answer with up to three new questions; anything thinner is refused", () => {
  const g = growthFrom({ title: "Dream symbols", answer: "Dreams speak in pictures that carry feeling and memory together.", questions: ["What does water mean?", "Why do I fly?", "x", "Who is the guide?"] });
  assert.ok(g);
  assert.equal(g.questions.length, 3);
  assert.equal(growthFrom({ answer: "short", questions: ["a b c"] }), null);
  assert.equal(growthFrom({ answer: "A long enough answer to stand on its own.", questions: [] }), null);
});

test("the learning tree: a touched question grows inside the board, priced and kept", () => {
  const board = read("src/components/mirror/world/orb/OrbBranches.tsx");
  assert.match(board, /fetch\("\/api\/orb\/grow"/);
  assert.match(board, /const touch = \(parent: string, q: string\)/);
  assert.match(board, /saveShelf\("trees"/, "every growth is kept");
  assert.match(board, /className="ob-credits"/, "the credits bar");
  assert.match(board, /setMode\("plant"\)/, "New tree asks for a root question");
  assert.match(board, /<TreeHistory/);
  const costs = read("src/lib/server/costs.ts");
  assert.match(costs, /orb_grow: cost\("orb_grow", 4\)/);
  assert.match(read("src/app/api/orb/grow/route.ts"), /meterRoute\("orb_grow", postImpl\)/);
});

test("the shelf is owner-bound; a guest's shelf stays on the device", () => {
  const route = read("src/app/api/hall/shelf/route.ts");
  for (const m of route.matchAll(/db\.(hallChat|branchTree)\.(findFirst|findMany|deleteMany)\(\{ where: \{([^}]*)\}/g)) assert.match(m[3], /userId/, m[0]);
  assert.match(route, /u\.anon \|\| u\.provider === "anon"/, "guests are never written to the database");
  const shelf = read("src/lib/orb/hall-shelf.ts");
  assert.match(shelf, /if \(!signedIn\(\)\)[\s\S]*writeLocal/);
  assert.ok(!existsSync("src/components/mirror/ChatHistoryPanel.tsx"), "the old history is gone");
  assert.match(read("src/components/mirror/world/ReflectChamber.tsx"), /<HallHistoryButton/);
});

test("leaving whole: deletion removes personal content, keeps only anonymous financial records, and asks for confirmation", () => {
  const del = read("src/app/api/account/delete/route.ts");
  assert.match(del, /body\?\.confirm !== "DELETE"/);
  for (const m of ["hallChat", "branchTree", "memoryItem", "musicTrack", "libraryEntry"]) assert.match(del, new RegExp(`\\["${m}", "userId"\\]`), m);
  for (const keep of ["userWallet", "creditLedger", "payment\"", "paymentLedger"]) assert.doesNotMatch(del, new RegExp(`\\["${keep}`), `${keep} is kept`);
  assert.match(del, /email: `deleted\+\$\{u\.id\}@/);
  assert.match(del, /code: "membership_active"/);
  assert.match(read("src/components/mirror/ProfilePage.tsx"), /function DeleteAccount\(\)/);
  assert.ok(existsSync("src/app/account-deletion/page.tsx"), "the web link the stores require");
});

test("every reply can be reported from inside the app (the stores' AI-content law)", () => {
  assert.match(read("src/components/mirror/world/orb/TurnActions.tsx"), /<ReportButton text=\{text\} scope=\{scope\} \/>/);
  assert.match(read("src/app/api/report/route.ts"), /db\.contentReport\.create/);
});

test("the new Privacy and Terms say what the stores ask, in the house's own truth", () => {
  const privacy = read("src/app/privacy/page.tsx");
  for (const s of ["/account-deletion", "We never sell", "Z.ai, Google", "16 and over", "support@reflectme.space", "ask your permission before your messages are sent"])
    assert.ok(privacy.includes(s), s);
  const terms = read("src/app/terms/page.tsx");
  for (const s of ["is not a doctor", "Reporting a reply", "App Store", "Google Play", "Credits have no cash value", "/account-deletion"]) assert.ok(terms.includes(s), s);
  for (const page of [privacy, terms]) assert.doesNotMatch(page, /speculative/i);
});
