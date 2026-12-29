/* The very call ReflectMe makes, against the real maker. Run by songs-deploy.yml after the samples; no words are printed. */
import { askFrom } from "../../src/lib/server/music/house-maker-core.ts";
import { houseMakerOn, houseSong } from "../../src/lib/server/music/house-maker.ts";

process.env.MODAL_SONGS = "on";
if (!houseMakerOn()) throw new Error("the keys are missing");
const ask = askFrom({ style: "calm ambient piano; length about 1 minutes", lyrics: null, sung: false, language: "en" });
const start = Date.now();
const song = await houseSong(ask);
const mp3 = song.subarray(0, 3).toString("latin1") === "ID3" || song[0] === 0xff;
console.log(`[sample] the call from ReflectMe: ${song.length} bytes, mp3 ${mp3}, ${Math.round((Date.now() - start) / 1000)} s`);
process.exit(mp3 ? 0 : 1);
