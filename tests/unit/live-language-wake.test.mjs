import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { detectSpokenLanguage, shouldSwitch } from "../../src/lib/mirror/spoken-language.ts";
import { followSpoken, savedLanguage } from "../../src/lib/i18n/language-memory.ts";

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

test("during the call the house follows the visitor's language at once, and the conversation starts fresh", () => {
  const hook = read("src/components/mirror/world/useMirrorLive.ts");
  assert.match(hook, /detectSpokenLanguage\(turnRef\.current\.user\)/);
  assert.match(hook, /if \(shouldSwitch\(langRef\.current, guess\)\) onSpokenRef\.current\(guess\.lang\)/);
  const room = read("src/components/mirror/world/ReflectChamber.tsx");
  assert.match(room, /onSpokenLanguage: followSpokenLanguage/);
  assert.match(room, /s\.followLanguage\(l as/);
  /* the existing law: a new language opens a new conversation */
  assert.match(room, /if \(langSeen\.current === lang\) return;\n    langSeen\.current = lang;\n    useOrbCables\.getState\(\)\.clear\(\);\n    newConversation\(\);/);
  const tok = read("src/app/api/mirror-live/token/route.ts");
  assert.doesNotMatch(tok, /never switch/);
  assert.match(tok, /answer in THAT language from that moment on/);
});

test("the screen stays awake while the visitor talks, and rests in the pause", () => {
  const hook = read("src/components/mirror/world/useMirrorLive.ts");
  assert.match(hook, /const awake = status === "live" && !held && !veiled;/);
  assert.match(hook, /wakeLock\.request\("screen"\)/);
  assert.match(hook, /document\.addEventListener\("visibilitychange", onVisible\)/);
  assert.match(hook, /void lock\?\.release\(\)/);
});

test("a language spoken in one call never replaces the saved one", () => {
  const start = { language: "en", homeLanguage: null };
  const heard = followSpoken(start, "sq");
  assert.deepEqual(heard, { language: "sq", homeLanguage: "en" });
  assert.equal(savedLanguage(heard), "en", "the account keeps English");
  const again = followSpoken(heard, "de");
  assert.equal(again.language, "de");
  assert.equal(savedLanguage(again), "en", "a second change still remembers the first choice");
  assert.deepEqual(followSpoken(again, "en"), start, "back to the saved language: nothing is held aside");
  /* the same law protects an Albanian speaker who tries English once */
  assert.equal(savedLanguage(followSpoken({ language: "sq", homeLanguage: null }, "en")), "sq");
});

test("following a spoken language writes nothing to the device or the account", () => {
  const store = read("src/lib/mirror-store.ts");
  const body = /\n  followLanguage: \(code\) => \{([\s\S]*?)\n  \},/.exec(store)?.[1] ?? "";
  assert.match(body, /followSpoken\(s, code\)/);
  assert.doesNotMatch(body, /localStorage|pushSettings/);
  assert.match(store, /const language = savedLanguage\(get\(\)\);/, "the account is sent the saved language, whatever else is being saved");
  assert.match(store, /set\(\{ language: code, homeLanguage: null \}\)/, "the language button is what saves");
});
