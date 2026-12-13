import { isVoiceId, type VoiceId } from "@/lib/i18n/core";

/* THE VISITOR'S CHOSEN VOICE — present only once a voice was picked in Settings (or synced from their account).
   Speaking doors send it with `chosen: true`; without it, every Mirror keeps its own default voice. */
export function chosenVoice(): VoiceId | undefined {
  try {
    const v = localStorage.getItem("mirror-entity-voice");
    return isVoiceId(v) ? v : undefined;
  } catch {
    return undefined;
  }
}

/** the fields a /api/tts body adds for the chosen voice (nothing when none was chosen) */
export function chosenVoiceFields(): { voice?: VoiceId; chosen?: true } {
  const v = chosenVoice();
  return v ? { voice: v, chosen: true } : {};
}
