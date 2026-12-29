import type { VoiceId } from "@/lib/i18n/core";
import { openSpend } from "@/lib/server/spend/guard";
import { askHouse, houseOn } from "./house-line";
import { voiceAsk, type Persona } from "./house-voice-core";

/* THE HOUSE'S OWN VOICES — Kokoro, and Edon for Albanian (services/voice/app.py on Modal). On when MODAL_VOICE is "on".
   Null means "not me": the switch is off, the language is not spoken, or the machine did not answer. The older voices follow. */
const PATIENCE_MS = 90_000;

export async function speakWithHouse(text: string, pace: number, persona?: Persona, chosen?: VoiceId, more: { spokenIn?: string; googleFailed?: boolean } = {}): Promise<Buffer | null> {
  if (!houseOn("MODAL_VOICE")) return null;
  const ask = voiceAsk(text, pace, persona, chosen, more.spokenIn);
  if (!ask) return null;
  /* Albanian keeps Google's voice wherever a Google key stands (founder, 2026-12-29); Edon reads only when Google could not, so
     Albanian is never left without a voice */
  if (ask.language === "sq" && process.env.GEMINI_API_KEY && !more.googleFailed) return null;
  const started = Date.now();
  try {
    const gate = await openSpend({ kind: "tts", provider: "modal", model: "kokoro-82m", most: { seconds: 90 } });
    try {
      const sound = await askHouse("reflectme-voice", "Voices", "say", ask, PATIENCE_MS, undefined, true);
      if (!(sound instanceof Uint8Array) || sound.length < 1_000) throw new Error("no sound");
      return Buffer.from(sound);
    } finally {
      gate.settle({ seconds: (Date.now() - started) / 1000 }, "estimate");
    }
  } catch (err) {
    console.warn("[house-voice]", err instanceof Error ? `${err.name} ${err.message}`.slice(0, 160) : "quiet");
    return null;
  }
}
