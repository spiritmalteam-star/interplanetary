/* THE GLASS VOICE — synthesized, no files, no dependency.
   A struck crystal is a few inharmonic sine partials that fall away
   quickly; that is all this makes. Hover is a whisper of it, a click
   is the full strike. Off by one switch (remembered), silent until the
   visitor's own first touch (browsers demand it), silent for anyone
   who asked for reduced motion's quieter cousin: the switch itself. */

const KEY = "mirror:fragments-sound";
/* a pentatonic ladder (Hz) — any two neighbours sound well together */
const LADDER = [523.25, 587.33, 659.25, 783.99, 880.0, 1046.5, 1174.66, 1318.51];
/* the inharmonic ratios of struck glass */
const PARTIALS: [number, number, number][] = [
  [1, 1, 1.0],
  [2.76, 0.35, 0.6],
  [5.4, 0.16, 0.35],
];

export function noteFor(index: number): number {
  const i = ((Math.floor(index) % LADDER.length) + LADDER.length) % LADDER.length;
  return LADDER[i];
}

export function readSoundPref(stored: string | null): boolean {
  return stored !== "off";
}

let ctx: AudioContext | null = null;
let on = false;
let lastHover = 0;

export function soundEnabled(): boolean {
  return on;
}

/* THE GLASS IS QUIET (founder, 2026-12-20: "remove glass sound" from the settings): the soft glass notes no longer play, whatever
   was kept before */
export function bootSound(): boolean {
  on = false;
  return on;
}

export function setSoundEnabled(next: boolean) {
  on = next;
  try {
    window.localStorage.setItem(KEY, next ? "on" : "off");
  } catch {
    /* nothing to keep */
  }
}

function context(): AudioContext | null {
  if (typeof window === "undefined") return null;
  if (!ctx) {
    const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AC) return null;
    try {
      ctx = new AC();
    } catch {
      return null;
    }
  }
  if (ctx.state === "suspended") void ctx.resume().catch(() => {});
  return ctx;
}

function strike(freq: number, peak: number, decay: number, partials: readonly [number, number, number][] = PARTIALS) {
  const c = context();
  if (!c || c.state === "closed") return;
  const t0 = c.currentTime;
  const master = c.createGain();
  master.gain.value = 1;
  master.connect(c.destination);
  for (const [ratio, amp, dur] of partials) {
    const o = c.createOscillator();
    const g = c.createGain();
    o.type = "sine";
    o.frequency.value = freq * ratio;
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(peak * amp, t0 + 0.006);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + decay * dur);
    o.connect(g).connect(master);
    o.start(t0);
    o.stop(t0 + decay * dur + 0.05);
  }
}

/* the whisper when a finger or pointer passes over a piece */
export function glassHover(index: number) {
  if (!on) return;
  const now = performance.now();
  if (now - lastHover < 90) return;
  lastHover = now;
  strike(noteFor(index), 0.05, 0.55);
}

/* the full strike when a piece is chosen (with its fifth above) */
export function glassClick(index: number) {
  if (!on) return;
  strike(noteFor(index), 0.14, 1.1);
  strike(noteFor(index + 2) * 1.0, 0.07, 1.3);
}

/* the soft closing note of the way back */
export function glassBack() {
  if (!on) return;
  strike(noteFor(0) / 2, 0.1, 1.0);
}

/* THE ACOUSTIC OF EACH WORKPLACE — a quiet signature, not music.
   Each kit has a voice: a root, a scale (semitone steps), the timbre of its
   partials and how long a note rings. It sounds only after the visitor's own
   tap (entering the workplace, choosing a piece), only when the sound switch is
   on, never loops, never plays on its own. Pure data below so it can be tested. */
type Partials = readonly [number, number, number][];
const GLASS: Partials = PARTIALS;
const HARP: Partials = [[1, 1, 1], [2, 0.42, 0.7], [3, 0.2, 0.5], [4, 0.1, 0.35]]; /* plucked string: true harmonics */
const WARM: Partials = [[1, 1, 1], [2, 0.22, 0.6], [3, 0.08, 0.4]]; /* soft wooden hall */
const METAL: Partials = [[1, 1, 0.8], [2.4, 0.5, 0.6], [4.1, 0.3, 0.4], [6.3, 0.12, 0.3]]; /* copper coil */
const AIR: Partials = [[1, 1, 1], [2.01, 0.18, 0.8], [3.02, 0.06, 0.6]]; /* airy, moon-soft */
const PENT = [0, 2, 4, 7, 9];
const MINOR_PENT = [0, 3, 5, 7, 10];
const LYDIAN = [0, 2, 4, 6, 7, 9, 11];
const WHOLE = [0, 2, 4, 6, 8, 10]; /* the whole-tone scale: no home note, a vast, weightless sky */
export interface KitVoice { root: number; scale: readonly number[]; partials: Partials; decay: number; gain: number }
export const KIT_VOICE: Record<string, KitVoice> = {
  hyperx: { root: 440.0, scale: PENT, partials: GLASS, decay: 1.2, gain: 1 }, /* sapphire observatory */
  quantum: { root: 587.33, scale: LYDIAN, partials: [[1, 1, 0.9], [3.1, 0.3, 0.5], [7.2, 0.1, 0.3]], decay: 0.9, gain: 0.9 }, /* electric sapphire */
  akashic: { root: 261.63, scale: PENT, partials: WARM, decay: 2.0, gain: 0.9 }, /* ivory archive */
  books: { root: 293.66, scale: MINOR_PENT, partials: WARM, decay: 1.6, gain: 0.9 }, /* warm library */
  invent: { root: 329.63, scale: PENT, partials: METAL, decay: 0.8, gain: 0.85 }, /* copper coils */
  indream: { root: 523.25, scale: LYDIAN, partials: AIR, decay: 2.2, gain: 0.8 }, /* moonlit dream */
  "aether-music": { root: 392.0, scale: PENT, partials: HARP, decay: 1.8, gain: 1 }, /* harp palace */
  mirror: { root: 392.0, scale: PENT, partials: GLASS, decay: 1.4, gain: 0.95 }, /* pearl lotus */
  manifest: { root: 349.23, scale: LYDIAN, partials: [[1, 1, 0.9], [1.005, 0.7, 0.9], [2, 0.2, 0.6], [4.02, 0.08, 0.4]], decay: 1.1, gain: 0.85 }, /* immersive simulation-like: a slightly detuned shimmering pair */
  scopes: { root: 466.16, scale: PENT, partials: GLASS, decay: 1.5, gain: 0.9 }, /* observatory lenses */
  interplanetary: { root: 207.65, scale: WHOLE, partials: [[1, 1, 1], [2, 0.34, 0.9], [3.01, 0.12, 0.7], [5.02, 0.05, 0.5]], decay: 2.6, gain: 0.85 }, /* the observatory: low, wide, slow — a note that takes a long time to leave */
  codex: { root: 311.13, scale: MINOR_PENT, partials: GLASS, decay: 1.6, gain: 0.9 }, /* emerald worlds */
  gathering: { root: 293.66, scale: PENT, partials: WARM, decay: 1.5, gain: 0.9 }, /* circular garden */
  /* categories with their own kit art arriving in the Visual Evolution packs (voices ready, gated with their fragments) */
  heal: { root: 349.23, scale: PENT, partials: [[1, 1, 1], [2, 0.12, 0.9], [3, 0.04, 0.6]], decay: 2.0, gain: 0.75 }, /* botanical: soft, natural, near-pure */
  "particle-x": { root: 698.46, scale: MINOR_PENT, partials: [[1, 1, 0.5], [2.99, 0.38, 0.35], [5.01, 0.2, 0.25], [8.3, 0.08, 0.2]], decay: 0.6, gain: 0.8 }, /* electronic, crystalline, short */
  "evolve-med": { root: 659.25, scale: LYDIAN, partials: [[1, 1, 0.8], [2, 0.14, 0.6]], decay: 1.0, gain: 0.8 }, /* clean clinical bell */
  art: { root: 440.0, scale: LYDIAN, partials: [[1, 1, 1], [2, 0.3, 0.8], [2.7, 0.1, 0.5]], decay: 1.6, gain: 0.8 }, /* delicate artistic resonance */
  system: { root: 246.94, scale: PENT, partials: WARM, decay: 1.4, gain: 0.8 }, /* grounded, neutral */
  "my-space": { root: 349.23, scale: PENT, partials: AIR, decay: 1.8, gain: 0.8 }, /* pearl chamber */
};
export function voiceFor(kit: string): KitVoice { return KIT_VOICE[kit] ?? KIT_VOICE.hyperx; }
export function kitNote(kit: string, step: number): number {
  const v = voiceFor(kit);
  const n = v.scale.length;
  const i = Math.max(0, Math.floor(step));
  const oct = Math.floor(i / n);
  return v.root * 2 ** ((v.scale[i % n] + 12 * oct) / 12);
}
/* the opening of a workplace: its root and fifth, a breath apart */
export function kitEnter(kit: string) {
  if (!on) return;
  const v = voiceFor(kit);
  strike(kitNote(kit, 0), 0.1 * v.gain, v.decay, v.partials);
  strike(kitNote(kit, 3), 0.06 * v.gain, v.decay * 1.15, v.partials);
}
/* a piece chosen: its own step of the kit's scale */
export function kitTool(kit: string, index: number) {
  if (!on) return;
  const v = voiceFor(kit);
  strike(kitNote(kit, index + 1), 0.11 * v.gain, v.decay * 0.8, v.partials);
}
/* hovering a fragment inside a workplace: a whisper in THAT workplace's voice (its own scale, timbre and a softer, shorter ring),
   so it sounds a little different from the main mirror's shared glass whisper */
export function kitHover(kit: string, index: number) {
  if (!on) return;
  const now = performance.now();
  if (now - lastHover < 90) return;
  lastHover = now;
  const v = voiceFor(kit);
  strike(kitNote(kit, index + 1), 0.045 * v.gain, v.decay * 0.4, v.partials);
}
