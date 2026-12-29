import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { houseCast, houseSpeaks, spokenLanguage, spokenWords, voiceAsk } from "../../src/lib/server/house-voice-core.ts";
import { askHouse, houseOn } from "../../src/lib/server/house-line.ts";
import { VOICES } from "../../src/lib/i18n/core.ts";
import { listPrice } from "../../src/lib/server/spend/prices.ts";

const read = (p) => readFileSync(new URL(`../../${p}`, import.meta.url), "utf8");
const EN = "The river does not argue with the stone; it simply goes on.";

test("the language is read from the words", () => {
  for (const [code, line] of Object.entries({
    en: EN,
    sq: "Ti e mban tashmë përgjigjen që erdhe të gjesh, dhe nuk është vonë.",
    es: "Ya llevas contigo la respuesta que viniste a buscar en el silencio.",
    fr: "Tu portes déjà la réponse que tu es venu chercher dans le silence.",
    pt: "Você já carrega a resposta que veio buscar, e não está só.",
    it: "Porti già con te la risposta che sei venuto a cercare, non è lontana.",
    de: "Du trägst die Antwort schon in dir, und sie ist nicht weit.",
    nl: "Je draagt het antwoord al in je, en het is niet ver van hier.",
    tr: "Aradığın cevap senin içinde ve bu çok uzak değil.",
    ru: "Ответ уже внутри тебя.", ar: "الجواب في داخلك", el: "Η απάντηση είναι μέσα σου", hi: "उत्तर तुम्हारे भीतर है", zh: "答案在你心中",
  })) assert.equal(spokenLanguage(line), code, line);
  assert.equal(spokenLanguage("Rest now."), "en");
  /* the machine's own sample lines: each must be read by a voice of its language */
  const lines = [...read("services/voice/check.mjs").matchAll(/^  \["(albanian|spanish|french|portuguese|italian|hindi|chinese)", "([^"]+)"/gm)];
  assert.equal(lines.length, 7);
  const code = { albanian: "sq", spanish: "es", french: "fr", portuguese: "pt", italian: "it", hindi: "hi", chinese: "zh" };
  for (const [, name, line] of lines) assert.equal(voiceAsk(line, 1, "mirror")?.language, code[name], name);
  for (const [want, line] of [["fr", "Tu es la lumière."], ["es", "Tú eres la luz que buscas."], ["pt", "Tu és a luz que procuras."], ["it", "Sei la luce che cerchi."], ["sq", "Ti je drita që kërkon."], ["en", "You are the light you seek."], ["de", "Du bist das Licht."], ["fr", "L'eau n'oublie pas la pierre."]])
    assert.equal(spokenLanguage(line), want, line);
  assert.equal(spokenLanguage("Përshëndetje shpirt"), "sq", "a short greeting too");
  assert.equal(spokenLanguage("Mirëmbrëma xyz über"), "sq");
  assert.equal(spokenLanguage("Żółć gęślą jaźń"), null, "an unknown tongue is never guessed as English");
  assert.equal(spokenLanguage("123"), null);
});

test("each room keeps its own voice, and every voice of the settings sounds different", () => {
  const of = (p, c) => voiceAsk(EN, 0.9, p, c);
  const rooms = ["mirror", "healx", "hyperx", "akashic"].map((p) => JSON.stringify([of(p).voice, of(p).deep]));
  assert.equal(new Set(rooms).size, 4);
  const ids = VOICES.map((v) => v.id);
  assert.equal(new Set(ids.map((v) => of(undefined, v).voice)).size, ids.length);
  assert.equal(of("healx", "aurora").voice, of("healx").voice, "HealX always speaks as herself");
  assert.equal(of("mirror", "regent").voice, "bm_george", "a chosen voice is honoured by the Mirror");
  assert.ok(of("akashic").deep < 1);
});

test("a language the machine does not speak is never read in the wrong one", () => {
  assert.equal(voiceAsk("Ответ уже внутри тебя.", 1, "mirror"), null);
  assert.equal(houseSpeaks("de"), false);
  assert.equal(voiceAsk("Ti e mban përgjigjen dhe nuk është vonë për të.", 1, "mirror").voice, "edon");
});

test("the machine has every voice that is asked for, and no others", () => {
  const app = read("services/voice/app.py");
  const cast = [...app.slice(app.indexOf("CAST = ["), app.indexOf("def fetch")).matchAll(/"([a-z]{2}_[a-z]+)"/g)].map((m) => m[1]);
  assert.deepEqual([...houseCast()].sort(), [...cast].sort());
});

test("marks of writing are not read aloud", () => {
  assert.equal(spokenWords("## The **river**\n\n[goes](https://x.y) _on_"), "The river goes on");
  assert.ok(spokenWords("a ".repeat(5000)).length <= 2400);
});

test("off without the switch and both keys", () => {
  const keep = { ...process.env };
  try {
    delete process.env.MODAL_VOICE;
    process.env.MODAL_TOKEN_ID = "a";
    process.env.MODAL_TOKEN_SECRET = "b";
    assert.equal(houseOn("MODAL_VOICE"), false);
    process.env.MODAL_VOICE = "on";
    assert.equal(houseOn("MODAL_VOICE"), true);
    assert.equal(houseOn("MODAL_PICTURES"), false);
    delete process.env.MODAL_TOKEN_SECRET;
    assert.equal(houseOn("MODAL_VOICE"), false);
  } finally {
    process.env = keep;
  }
});

test("a machine nobody waits for is stopped", async () => {
  let stopped = 0;
  const line = { start: async () => ({ wait: async () => { throw new Error("late"); }, stop: async () => { stopped++; } }) };
  await assert.rejects(askHouse("a", "b", "c", {}, 100, line), /late/);
  assert.equal(stopped, 1);
  await assert.rejects(askHouse("a", "b", "c", {}, 100, line, true), /late/);
  assert.equal(stopped, 1, "a waking machine is left to finish waking");
});

test("both are behind the budget with a price, asked first, and the pictures are looked at before they leave", () => {
  assert.equal(listPrice("tts", "modal", "kokoro-82m").per, "second");
  assert.equal(listPrice("image", "modal", "z-image-turbo").per, "second");
  const tts = read("src/app/api/tts/route.ts");
  assert.ok(tts.indexOf("await speakWithHouse(") < tts.indexOf("await speakWithOpenAI("));
  const ill = read("src/lib/server/illustrate.ts");
  assert.ok(ill.indexOf("await housePictures(scenes") < ill.indexOf("await paintGrid(scenes"));
  assert.match(read("src/lib/server/meter.ts"), /!\(operation === "illustrate" && housePicturesOn\(\)\) && \(await makersResting\(\)\)/, "Google resting does not close the house's own painter");
  assert.match(read("services/pictures/app.py"), /seen\.get\("nsfw", 1\.0\) > 0\.5/, "no verdict means held back");
  for (const f of ["voice", "pictures"]) assert.doesNotMatch(read(`services/${f}/app.py`), /fastapi_endpoint|web_server|asgi_app/, "no public address");
});

test("Albanian falls to Edon when Google refuses, and a slow planner is not 'nothing to paint'", () => {
  const tts = read("src/app/api/tts/route.ts");
  assert.ok(tts.indexOf("houseChosen, true)") > tts.lastIndexOf("await speakWithGoogle("), "asked again after Google");
  assert.match(read("src/lib/server/house-voice.ts"), /GEMINI_API_KEY && !googleRests\) return null/);
  const ill = read("src/lib/server/illustrate.ts");
  assert.match(ill, /the planner took too long/);
  assert.match(ill, /planner rested[^\n]*\n\s*throw err;/);
});
