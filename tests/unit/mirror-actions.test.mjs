import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { readAction, actionScope } from "../../src/lib/orb/mirror-actions.ts";

const kind = (s) => readAction(s)?.kind ?? null;

test("a request to make a song opens the Aether, in many languages", () => {
  for (const s of [
    "Make me a song about the sea",
    "please compose a relaxing meditation music",
    "Can you write a lullaby for my daughter?",
    "Bëj një këngë për detin",
    "Të lutem krijo një muzikë qetësuese",
    "Mach mir ein Lied über den Regen",
    "Fais-moi une chanson douce",
    "Haz una canción para dormir",
    "Cria uma música sobre o mar",
    "Сочини песню о море",
    "मेरे लिए एक सुंदर गाना बनाओ",
    "اكتب أغنية عن البحر",
    "帮我写一首歌",
  ]) assert.equal(kind(s), "music", s);
  assert.equal(actionScope(readAction("Make me a song")), "aether");
});

test("a request to write a book opens the Book Mirror", () => {
  for (const s of ["Write a book about courage", "Krijo një libër për guximin", "Schreib ein Buch über Mut", "Écris un livre sur le courage", "Escribe un libro sobre el valor", "Напиши книгу о смелости", "اكتب كتابا عن الشجاعة"])
    assert.equal(kind(s), "book", s);
});

test("a learning tree grows about the topic named", () => {
  const a = readAction("Grow branches about lucid dreams");
  assert.equal(a.kind, "tree"); assert.equal(a.prompt, "lucid dreams");
  assert.equal(readAction("Hap degë rreth ëndrrave").prompt, "ëndrrave");
  assert.equal(kind("Open a mind map on the chakras"), "tree");
  assert.equal(kind("Öffne einen Baum über Meditation"), "tree");
});

test("taking the visitor to a named Mirror, and asking there what follows", () => {
  const a = readAction("Take me to HealX and ask about better sleep");
  assert.deepEqual(a, { kind: "scope", scope: "healx", prompt: "ask about better sleep" });
  assert.deepEqual(readAction("open akashic"), { kind: "scope", scope: "akashic", prompt: "" });
  assert.equal(readAction("Shko te Aether").scope, "aether");
  assert.equal(readAction("Открой эфир").scope, "aether");
});

test("talking ABOUT things never acts", () => {
  for (const s of [
    "I love this song",
    "I read a happy book yesterday",
    "How do I make a song?",
    "What is a learning tree?",
    "Tell me about books on healing",
    "My favourite writer's book changed me",
    "This song is so beautiful",
    "这首歌是谁唱的？",
    "A creative book about trees",
    "Si mund të bëj një këngë?",
    "Why does music heal?",
  ]) assert.equal(readAction(s), null, s);
});

test("the hall routes an action to its Mirror without clicks, and keeps each Mirror's own voice", () => {
  const rc = readFileSync("src/components/mirror/world/ReflectChamber.tsx", "utf8");
  assert.match(rc, /const action = readAction\(/);
  assert.match(rc, /treeNext\.current = true/);
  assert.match(rc, /if \(scope !== treeFor\.current\) treeNext\.current = false/, "turning to the central Mirror for a tree does not cancel it");
  assert.match(rc, /last\.at >= treeSince\.current/, "branches grow only on the new answer, never an older one");
  assert.doesNotMatch(readFileSync("src/lib/orb/mirror-actions.ts", "utf8"), /fetch\(/, "the router never calls a model or costs a credit");
});

test("direct asks in plain words shift to the right Mirror (founder, 2026-12-16); talk stays talk", () => {
  for (const q of ["dua një këngë të qetë", "luaj muzikë", "i want music", "banni nje kenge"]) assert.equal(readAction(q)?.kind, "music", q);
  for (const q of ["më shkruaj një tregim", "write me a story about a dragon", "tell me a story about a fox", "më trego një përrallë"]) assert.equal(readAction(q)?.kind, "book", q);
  for (const q of ["tell me about the story of Rome", "I love this song", "another one", "I want to talk about my book", "play a game"]) assert.equal(readAction(q), null, q);
});
