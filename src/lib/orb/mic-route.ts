/* THE VOICE GOES WHERE THE MUSIC GOES (founder, 2026-12-29: "it is not going into the Bluetooth speaker") — a phone that opens a microphone may
   think it is in a phone call, and a call's sound does not go to a Bluetooth speaker.
   · Android: Chrome enters the call mode only when echo cancellation is asked for (Chromium, audio_manager_android.cc, MakeAudioInputStream).
     It is not asked for: the line never listens while it speaks, and waits a moment for the speaker's own delay (ECHO_TAIL_MS).
   · iPhone: Safari chooses the way of the sound again when the page names its session after the microphone is open (WebKit bug 282939). */

const android = () => typeof navigator !== "undefined" && /Android/i.test(navigator.userAgent);
type Session = { type: string };
const session = () => (typeof navigator === "undefined" ? undefined : (navigator as Navigator & { audioSession?: Session }).audioSession);
const name = (...types: string[]) => {
  const s = session();
  if (!s) return;
  try {
    for (const t of types) s.type = t;
  } catch {
    /* this browser does not know the word */
  }
};

export const micWishes = (): MediaTrackConstraints => ({ echoCancellation: !android(), noiseSuppression: true, autoGainControl: true });
/** how long after its last word the ear stays closed: a Bluetooth speaker is heard late */
export const echoTailMs = (): number => (android() ? 600 : 0);
export const beforeMic = (): void => name("auto");
export const micOpened = (): void => name("play-and-record");
export const micClosed = (): void => name("playback", "auto");
