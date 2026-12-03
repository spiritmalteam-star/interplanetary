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
let on = true;
let lastHover = 0;

export function soundEnabled(): boolean {
  return on;
}

export function bootSound(): boolean {
  try {
    on = readSoundPref(window.localStorage.getItem(KEY));
  } catch {
    on = true;
  }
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

function strike(freq: number, peak: number, decay: number) {
  const c = context();
  if (!c || c.state === "closed") return;
  const t0 = c.currentTime;
  const master = c.createGain();
  master.gain.value = 1;
  master.connect(c.destination);
  for (const [ratio, amp, dur] of PARTIALS) {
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
