import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { callOpensIn, detectSpokenLanguage, shouldSwitch } from "../../src/lib/mirror/spoken-language.ts";

const read = (p) => readFileSync(new URL(`../../${p}`, import.meta.url), "utf8");

test("the spoken language is recognized from the words (14 house languages)", () => {
  const cases = {
    en: ["can you tell me about the akashic records please", "I want to write a song for my mother"],
    sq: ["çfarë do të thotë ëndrra ime e mbrëmshme", "dua të shkruaj një këngë për nënën time", "pse ndihem kështu sot"],
    de: ["was bedeutet mein traum von letzter nacht"], it: ["voglio scrivere una canzone per mia madre"],
    es: ["qué significa mi sueño de anoche"], fr: ["je veux écrire une chanson pour ma mère"], tr: ["annem için bir şarkı yazmak istiyorum"],
    pt: ["eu quero escrever uma canção para minha mãe"], nl: ["ik wil een lied schrijven voor mijn moeder"],
    ru: ["что означает мой сон прошлой ночью"], ar: ["ماذا يعني حلمي الليلة الماضية"], el: ["τι σημαίνει το όνειρό μου"], hi: ["मेरे सपने का क्या मतलब है"], zh: ["我昨晚的梦是什么意思"],
  };
  for (const [lang, list] of Object.entries(cases)) for (const s of list) assert.equal(detectSpokenLanguage(s)?.lang, lang, s);
});

test("a name, a greeting or a borrowed word never flips the house", () => {
  for (const s of ["ok", "hello", "HealX", "Akashic records", "pasqyra", "ReflectMe Mirror"]) assert.equal(detectSpokenLanguage(s), null, s);
  assert.equal(shouldSwitch("en", detectSpokenLanguage("can you tell me about the akashic records please")), false, "same language: no switch");
  assert.equal(shouldSwitch("en", detectSpokenLanguage("dua të shkruaj një këngë për nënën time")), true);
});

test("a language spoken in a call moves the voice, never the page (founder, 2026-12-29)", () => {
  const hook = read("src/components/mirror/world/useMirrorLive.ts");
  assert.match(hook, /detectSpokenLanguage\(turnRef\.current\.user\)/);
  assert.match(hook, /if \(shouldSwitch\(callLangRef\.current \?\? langRef\.current, guess\)\) \{\s+callLangRef\.current = guess\.lang;\s+setHeardLang\(guess\.lang\);/);
  assert.match(hook, /lang: callLangRef\.current \?\? langRef\.current/, "a reconnected line keeps the call's language");
  assert.doesNotMatch(hook, /setLanguage|setUiLanguage|localStorage|pushSettings/);
  const room = read("src/components/mirror/world/ReflectChamber.tsx");
  assert.doesNotMatch(room, /onSpokenLanguage|followLanguage|\.setLanguage\(/);
  assert.match(room, /lang: live\.voiceLang/, "the older voice line listens in the same language");
  /* the existing law: a language chosen by hand opens a new conversation */
  assert.match(room, /if \(langSeen\.current === lang\) return;\n    langSeen\.current = lang;\n    useOrbCables\.getState\(\)\.clear\(\);\n    newConversation\(\);/);
  const tok = read("src/app/api/mirror-live/token/route.ts");
  assert.doesNotMatch(tok, /never switch/);
  assert.match(tok, /answer in THAT language from that moment on/);
});

test("a call opens in the language last spoken, else the page's; Albanian is never assumed", () => {
  assert.equal(callOpensIn(null, "en"), "en");
  assert.equal(callOpensIn("de", "en"), "de", "an English page, a German voice");
  assert.equal(callOpensIn("en", "sq"), "en", "an Albanian page, an English voice");
  for (const page of ["en", "de", "fr", "it", "es"]) assert.notEqual(callOpensIn(null, page), "sq");
});

test("the screen stays awake while the visitor talks, and rests in the pause", () => {
  const hook = read("src/components/mirror/world/useMirrorLive.ts");
  assert.match(hook, /const awake = status === "live" && !held && !veiled;/);
  assert.match(hook, /wakeLock\.request\("screen"\)/);
  assert.match(hook, /document\.addEventListener\("visibilitychange", onVisible\)/);
  assert.match(hook, /void lock\?\.release\(\)/);
});
