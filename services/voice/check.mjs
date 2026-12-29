/* The very call ReflectMe makes, against the real machine: every persona and tongue, with its time. */
import { mkdirSync, writeFileSync } from "node:fs";
import { askHouse } from "../../src/lib/server/house-line.ts";
import { voiceAsk } from "../../src/lib/server/house-voice-core.ts";

const EN = "You already carry the answer you came here to find. Rest for a moment, and listen to what grows quiet when you stop asking. The river does not argue with the stone; it simply goes on, and the stone becomes smooth.";
const STORY = "The old house stood at the end of the lane, and nobody had opened its door for forty years.\n\n“Who is there?” asked the girl. “I only came for my grandmother's key.”\n\nSuddenly the storm burst over the hill, and she ran, shouting into the dark!\n\n***\n\nThen everything was quiet… She sat alone by the fire, and slowly, very softly, the house began to tell her its name.";
const LINES = [
  ["mirror", EN, 0.92, "mirror"], ["healx", EN, 0.88, "healx"], ["hyperx", EN, 0.97, "hyperx"], ["akashic", EN, 0.84, "akashic"],
  ...["aurora", "sage", "regent", "harbor", "nova", "pixie", "lumen", "reader", "grandmother", "grandfather"].map((v) => [`voice-${v}`, EN, 0.95, undefined, v]),
  ...["reader", "grandmother", "grandfather"].map((v) => [`story-${v}`, STORY, 0.95, undefined, v, true]),
  ["story-albanian", "Na ishte njëherë një plak që jetonte vetëm buzë lumit.\n\n“Kush je ti?” pyeti ai ngadalë.\n\nPapritur stuhia shpërtheu mbi mal, dhe zjarri u shua…", 0.95, undefined, "grandfather", true],
  ["albanian", "Ti e mban tashmë përgjigjen që erdhe të gjesh këtu. Prehu një çast dhe dëgjo atë që hesht kur ti nuk pyet më. Lumi nuk grindet me gurin; ai thjesht vazhdon rrugën e tij.", 0.92, "mirror"],
  ["spanish", "Ya llevas contigo la respuesta que viniste a buscar. Descansa un momento y escucha.", 0.92, "mirror"],
  ["french", "Tu portes déjà la réponse que tu es venu chercher. Repose-toi un instant et écoute.", 0.92, "mirror"],
  ["portuguese", "Você já carrega a resposta que veio buscar. Descanse um momento e escute.", 0.92, "mirror"],
  ["italian", "Porti già con te la risposta che sei venuto a cercare. Riposa un momento e ascolta.", 0.92, "mirror"],
  ["hindi", "जो उत्तर तुम खोजने आए हो, वह पहले से तुम्हारे भीतर है। एक पल रुको और सुनो।", 0.92, "mirror"],
  ["chinese", "你来寻找的答案，早已在你心中。休息片刻，静静聆听。", 0.92, "mirror"],
  ["long-spanish", Array(8).fill("Ya llevas contigo la respuesta que viniste a buscar, y el río no discute con la piedra. Descansa un momento y escucha.").join(" "), 0.92, "mirror"],
  ["long-answer", Array(8).fill(EN).join(" "), 0.92, "mirror"],
];
mkdirSync("samples", { recursive: true });
let bad = 0;
for (const [name, text, pace, persona, chosen, story] of LINES) {
  const t = Date.now();
  try {
    const wav = Buffer.from(await askHouse(process.env.VOICE_APP || "reflectme-voice", "Voices", "say", voiceAsk(text, pace, persona, chosen, undefined, story), 240_000));
    writeFileSync(`samples/${name}.wav`, wav);
    const secs = (wav.length - 44) / 48_000;
    let loud = 0;
    for (let i = 44; i + 1 < wav.length; i += 2) loud = Math.max(loud, Math.abs(wav.readInt16LE(i)));
    if (secs < 2 || loud < 2_000) bad++;
    console.log(`[voice] ${name}: ${secs.toFixed(1)} s of sound in ${((Date.now() - t) / 1000).toFixed(1)} s, peak ${loud}`);
  } catch (err) {
    bad++;
    console.log(`[voice] ${name}: FAILED ${err.name} ${String(err.message).slice(0, 600)}`);
  }
}
/* asleep, then called again: what the first visitor of a quiet hour waits */
await new Promise((r) => setTimeout(r, 120_000));
const t = Date.now();
await askHouse(process.env.VOICE_APP || "reflectme-voice", "Voices", "say", voiceAsk(EN, 0.92, "mirror"), 240_000);
console.log(`[voice] from sleep: ${((Date.now() - t) / 1000).toFixed(1)} s`);
process.exit(bad ? 1 : 0);
