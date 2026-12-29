/* The standby machines alone, on trial copies: how soon each wakes, how long it takes, and whether the words are right. */
import { askHouse, askEither } from "../../src/lib/server/house-line.ts";
import { voiceAsk } from "../../src/lib/server/house-voice-core.ts";

const EAR = process.env.EAR_APP, VOICE = process.env.VOICE_APP;
if (!EAR?.endsWith("-trial") || !VOICE?.endsWith("-trial")) throw new Error("trial copies only");
const s = (t) => ((Date.now() - t) / 1000).toFixed(1);
const EN = "What is one small step I can take today?";
const SQ = "Çfarë mund të bëj sot për veten time dhe për njerëzit që dua?";
const PARA = "You already carry the answer you came here to find. Rest for a moment, and listen to what grows quiet when you stop asking. The river does not argue with the stone; it simply goes on, and the stone becomes smooth.";
let bad = 0;
async function timed(label, run, look = () => "") {
  const t = Date.now();
  try { const v = await run(); console.log(`[near] ${label}: ${s(t)} s ${look(v)}`); return v; }
  catch (err) { bad++; console.log(`[near] ${label}: FAILED ${s(t)} s ${err.name} ${String(err.message).slice(0, 400)}`); }
}
const say = (text) => askHouse(VOICE, "VoicesNear", "say", voiceAsk(text, 1, "mirror"), 600_000);
const hear = (sound, language) => askHouse(EAR, "EarsNear", "hear", { sound, language }, 600_000);
const long = (v) => `(${((v.length - 44) / 48000).toFixed(1)} s of sound)`;
const en = await timed("voice, first wake", () => say(EN), long);
await timed("voice, a paragraph", () => say(PARA), long);
const sq = await timed("voice, Albanian", () => say(SQ), long);
await timed("ear, first wake", () => hear(en, "en"), (v) => `"${v.text}"`);
await timed("ear, English", () => hear(en, "en"), (v) => `"${v.text}"`);
await timed("ear, Albanian", () => hear(sq, "sq"), (v) => `"${v.text}"`);
for (let i = 1; i <= 2; i++) {
  await new Promise((r) => setTimeout(r, 100_000));
  await timed(`voice from sleep ${i}`, () => say(PARA), long);
  await timed(`ear from sleep ${i}`, () => hear(en, "en"), (v) => `"${v.text}"`);
}
/* the real way: the card's machine has never been woken here, so the standby must answer */
await timed("both together, card asleep: ear", () => askEither({ app: EAR, quick: "Ears", near: "EarsNear", method: "hear", words: { sound: en, language: "en" }, headStart: 2500, patience: 60_000 }), (v) => `"${v.value.text}" standby ${v.nearSeconds.toFixed(1)} s`);
await timed("both together, card asleep: voice", () => askEither({ app: VOICE, quick: "Voices", near: "VoicesNear", method: "say", words: voiceAsk(PARA, 1, "mirror"), headStart: 2800, patience: 90_000 }), (v) => `${long(v.value)} standby ${v.nearSeconds.toFixed(1)} s`);
process.exit(bad ? 1 : 0);
