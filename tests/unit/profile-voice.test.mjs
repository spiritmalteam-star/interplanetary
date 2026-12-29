import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { BOOK_VOICES, VOICES, voiceEngine, voiceMeta } from "../../src/lib/i18n/core.ts";

const read = (f) => readFileSync(f, "utf8");

test("every voice sounds different: its own voice in each engine", () => {
  const spoken = VOICES.filter((v) => !BOOK_VOICES.includes(v.id));
  for (const field of ["openai", "google", "engine"]) {
    const set = new Set(spoken.map((v) => v[field]));
    assert.equal(set.size, spoken.length, `${field}: no two voices share one`);
  }
  for (const v of VOICES) assert.doesNotMatch(v.character, /^A man/, `${v.id} no longer claims a gender it may not have`);
  assert.equal(voiceEngine("aurora"), "xiaochen", "the house default is unchanged");
  assert.equal(voiceMeta("nova").openai, "nova");
});

test("the chosen voice is sent by the Mirror chamber and every live call, and honoured by the server", () => {
  assert.match(read("src/components/mirror/world/useChamberVoice.ts"), /\.\.\.chosenVoiceFields\(\)/);
  assert.equal((read("src/components/mirror/LiveCall.tsx").match(/\.\.\.chosenVoiceFields\(\)/g) ?? []).length, 2);
  const route = read("src/app/api/tts/route.ts");
  assert.match(route, /body\?\.chosen === true && isVoiceId\(body\?\.voice\)/);
  assert.match(route, /speakWithOpenAI\(spoken, speed, chosen\)/);
  assert.match(route, /const engineVoice = chosen \? voiceEngine\(chosen\)/, "without a choice every register keeps its old voice");
  assert.match(read("src/lib/mirror/chosen-voice.ts"), /localStorage\.getItem\("mirror-entity-voice"\)/);
});

test("hearing a voice is free but cannot read anything else, and is limited", () => {
  const p = read("src/app/api/tts/preview/route.ts");
  assert.match(p, /const LINE = "Hello\. I am the voice of the Mirror\./);
  assert.doesNotMatch(p, /searchParams\.get\("text"\)|req\.json/, "the words are fixed");
  assert.match(p, /rateLimitShared\(`tts-preview:/);
  assert.doesNotMatch(p, /meterRoute/);
});

test("new accounts start with 20 credits", () => {
  assert.match(read("src/lib/server/wallet.ts"), /intEnvGift\("WALLET_BIRTH_GIFT", 20\)/);
});

test("the player repeats one song or the whole list, and songs can be downloaded", () => {
  const s = read("src/lib/orb/music-player-store.ts");
  assert.match(s, /if \(st\.repeat === "one" && audio\)/);
  assert.match(s, /get\(\)\.repeat === "all" && queue\.length > 0 && !composing/);
  assert.match(s, /export async function downloadTrack/);
  const ui = read("src/components/mirror/world/orb/AetherMusic.tsx");
  assert.match(ui, /data-testid="ap-repeat"/);
  assert.match(ui, /data-testid="ap-download"/);
});

test("the profile: five places, no duplicate sound switch, a library by kind", () => {
  const p = read("src/components/mirror/ProfilePage.tsx");
  for (const id of ["home", "credits", "library", "settings", "account"]) assert.match(p, new RegExp(`\\{ id: "${id}", label:`));
  assert.doesNotMatch(p, /profile-sound|setSoundEnabled/, "sounds live in the hall's own settings only");
  for (const k of ["chats", "songs", "books", "trees", "saved"]) assert.match(p, new RegExp(`\\{ id: "${k}", label:`));
  assert.match(p, /window\.dispatchEvent\(new CustomEvent\("rm-open-chat"/);
  assert.match(read("src/components/mirror/world/ReflectChamber.tsx"), /window\.addEventListener\("rm-open-chat", onOpen\)/);
  assert.match(p, /data-making="true"/, "work still being made sits inside its own kind");
});
