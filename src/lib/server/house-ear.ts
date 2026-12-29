import { openSpend } from "@/lib/server/spend/guard";
import { askEither, houseOn } from "./house-line";

/* THE HOUSE'S OWN EAR — Whisper large-v3 (services/ear/app.py on Modal). It goes with the house's own voices: one switch, MODAL_VOICE.
   Null means "not me": the switch is off or the machine did not answer, and the older ear is asked. */
const PATIENCE_MS = 60_000;
/** an ear that is awake answers within two seconds */
const HEAD_START_MS = 2_500;
/** about two minutes of plain sound */
const MOST_BYTES = 4_500_000;

export async function hearWithHouse(sound: Uint8Array, language?: string): Promise<string | null> {
  if (!houseOn("MODAL_VOICE") || sound.length > MOST_BYTES) return null;
  const started = Date.now();
  try {
    let near = 0;
    const gate = await openSpend({ kind: "asr", provider: "modal", model: "whisper-large-v3", most: { seconds: 60 } });
    try {
      const { value, nearSeconds } = await askEither({ app: "reflectme-ear", quick: "Ears", near: "EarsNear", method: "hear", words: { sound: new Uint8Array(sound), language }, headStart: HEAD_START_MS, patience: PATIENCE_MS });
      near = nearSeconds;
      const said = value as { text?: unknown } | null;
      return typeof said?.text === "string" ? said.text.trim() : null;
    } finally {
      /* the standby has no card and costs about half as much a second */
      gate.settle({ seconds: (Date.now() - started) / 1000 + near / 2 }, "estimate");
    }
  } catch (err) {
    console.warn("[house-ear]", err instanceof Error ? `${err.name} ${err.message}`.slice(0, 160) : "quiet");
    return null;
  }
}

/** a breath of silence, so the ear is awake before the first phrase ends */
export async function wakeEar(): Promise<void> {
  const wav = Buffer.alloc(44 + 16_000);
  wav.write("RIFF", 0, "ascii");
  wav.writeUInt32LE(wav.length - 8, 4);
  wav.write("WAVEfmt ", 8, "ascii");
  wav.writeUInt32LE(16, 16);
  wav.writeUInt16LE(1, 20);
  wav.writeUInt16LE(1, 22);
  wav.writeUInt32LE(16_000, 24);
  wav.writeUInt32LE(32_000, 28);
  wav.writeUInt16LE(2, 32);
  wav.writeUInt16LE(16, 34);
  wav.write("data", 36, "ascii");
  wav.writeUInt32LE(16_000, 40);
  await hearWithHouse(wav, "en");
}
