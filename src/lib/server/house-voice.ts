import type { VoiceId } from "@/lib/i18n/core";
import { openSpend } from "@/lib/server/spend/guard";
import { askEither, houseOn } from "./house-line";
import { closedDoors } from "./house-signals";
import { voiceAsk, type Persona } from "./house-voice-core";

/* THE HOUSE'S OWN VOICES — Kokoro, and Edon for Albanian (services/voice/app.py on Modal). On when MODAL_VOICE is "on".
   Null means "not me": the switch is off, the language is not spoken, or the machine did not answer. The older voices follow. */
const PATIENCE_MS = 90_000;

export async function speakWithHouse(text: string, pace: number, persona?: Persona, chosen?: VoiceId, more: { spokenIn?: string; googleFailed?: boolean; story?: boolean } = {}): Promise<Buffer | null> {
  if (!houseOn("MODAL_VOICE")) return null;
  const ask = voiceAsk(text, pace, persona, chosen, more.spokenIn, more.story);
  if (!ask) return null;
  /* Albanian keeps Google's voice wherever a Google key stands (founder, 2026-12-29); Edon reads only when Google could not, so
     Albanian is never left without a voice; while Google's credit is known to be spent, Edon reads at once */
  if (ask.language === "sq" && process.env.GEMINI_API_KEY && !more.googleFailed && !(await closedDoors()).gemini) return null;
  const started = Date.now();
  let near = 0;
  try {
    const gate = await openSpend({ kind: "tts", provider: "modal", model: "kokoro-82m", most: { seconds: 90 } });
    try {
      /* a voice that is awake needs about a second, and a little more for a long passage */
      const { value: sound, nearSeconds } = await askEither({ app: "reflectme-voice", quick: "Voices", near: "VoicesNear", method: "say", words: ask, headStart: 2_500 + ask.text.length * 1.5, patience: PATIENCE_MS });
      near = nearSeconds;
      if (!(sound instanceof Uint8Array) || sound.length < 1_000) throw new Error("no sound");
      return Buffer.from(sound);
    } finally {
      gate.settle({ seconds: (Date.now() - started) / 1000 + near / 2 }, "estimate");
    }
  } catch (err) {
    console.warn("[house-voice]", err instanceof Error ? `${err.name} ${err.message}`.slice(0, 160) : "quiet");
    return null;
  }
}
