/* The very call ReflectMe makes, against the real machine: the house's own voices speak, its ear writes. */
import { askHouse } from "../../src/lib/server/house-line.ts";
import { voiceAsk } from "../../src/lib/server/house-voice-core.ts";

const LINES = [
  ["en", "What is one small step I can take today?", "en"],
  ["en in an Albanian call", "What is one small step I can take today?", "sq"],
  ["sq", "Çfarë mund të bëj sot për veten time dhe për njerëzit që dua?", "sq"],
  ["es", "¿Qué puedo hacer hoy para estar en paz conmigo y con los demás?", "es"],
  ["fr", "Que puis-je faire aujourd'hui pour être en paix avec moi et avec les autres ?", "fr"],
];
let bad = 0;
for (const [name, line, language] of LINES) {
  const sound = await askHouse("reflectme-voice", "Voices", "say", voiceAsk(line, 1, "mirror"), 240_000);
  const t = Date.now();
  try {
    const said = await askHouse("reflectme-ear", "Ears", "hear", { sound, language }, 600_000);
    if (!said.text) bad++;
    console.log(`[ear] ${name}: ${((Date.now() - t) / 1000).toFixed(1)} s, ${said.language}: ${said.text}`);
  } catch (err) {
    bad++;
    console.log(`[ear] ${name}: FAILED ${err.name} ${String(err.message).slice(0, 600)}`);
  }
}
const quiet = Buffer.alloc(44 + 64_000);
quiet.write("RIFF", 0); quiet.writeUInt32LE(quiet.length - 8, 4); quiet.write("WAVEfmt ", 8); quiet.writeUInt32LE(16, 16); quiet.writeUInt16LE(1, 20); quiet.writeUInt16LE(1, 22);
quiet.writeUInt32LE(16_000, 24); quiet.writeUInt32LE(32_000, 28); quiet.writeUInt16LE(2, 32); quiet.writeUInt16LE(16, 34); quiet.write("data", 36); quiet.writeUInt32LE(64_000, 40);
const none = await askHouse("reflectme-ear", "Ears", "hear", { sound: new Uint8Array(quiet), language: "en" }, 240_000);
console.log(`[ear] silence: "${none.text}"`);
if (none.text) bad++;
const sound = await askHouse("reflectme-voice", "Voices", "say", voiceAsk(LINES[0][1], 1, "mirror"), 240_000);
await new Promise((r) => setTimeout(r, 120_000));
const t = Date.now();
await askHouse("reflectme-ear", "Ears", "hear", { sound, language: "en" }, 600_000);
console.log(`[ear] from sleep: ${((Date.now() - t) / 1000).toFixed(1)} s`);
process.exit(bad ? 1 : 0);
