/* A STORY IS TOLD, NOT RECITED (founder, 2026-12-29: "slower, and more like to match the story, not just talking") — the page is cut
   where a storyteller would breathe, and every piece is given its own pace, loudness and silence after it, read from the writing itself:
   speech in quotes is quicker, a hushed or sorrowful line slower and softer, a dangerous one quicker and stronger; the first line opens
   slowly and the last one settles. Pure: no network. The machine (services/voice/app.py) reads the pieces one after another. */

export interface StoryPart { text: string; pace: number; rest: number; gain: number }

const words = (list: string) => new RegExp(`(?<!\\p{L})(?:${list.trim().split(/\s+/).join("|")})(?!\\p{L})`, "giu");
/** hushed: English, then Albanian. The other tongues are read by their punctuation. */
const HUSH = words(`whisper\\w* silen\\w+ quiet\\w* hush\\w* softly gently slowly asleep sleep\\w* dream\\w* alone lonely grief sorrow\\w* tears wept weep\\w* died dying grave farewell goodbye
  pëshpëri\\p{L}* hesht\\p{L}* qet\\p{L}* ngadalë butësisht gjum\\p{L}* ëndër\\p{L}* vetmi\\p{L}* pikëllim\\p{L}* lot lotë\\p{L}* qau vdiq vdekj\\p{L}* lamtumir\\p{L}*`);
const RUSH = words(`suddenly ran running fled chase\\w* scream\\w* shout\\w* cried roar\\w* crash\\w* burst thunder\\w* storm\\w* fire flames fight fought danger\\w* hurry quick quickly
  papritur vrapo\\p{L}* iku ulëri\\p{L}* bërt\\p{L}* britm\\p{L}* shpërthe\\p{L}* bubullim\\p{L}* stuhi\\p{L}* zjarr\\p{L}* rrezik\\p{L}* shpejt`);
const BREAK = /^\s*(?:[*•·⁂◇✦~=_—–-]\s*){1,}$/u;
const SENTENCE = /[^.!?…。！？।]+[.!?…。！？।]*["'”’»)\]]*\s*/gu;
const count = (s: string, r: RegExp) => s.match(r)?.length ?? 0;

type Mood = "told" | "spoken" | "hush" | "rush";
const MOODS: Record<Mood, { pace: number; gain: number }> = {
  told: { pace: 0.93, gain: 1 },
  spoken: { pace: 0.99, gain: 1.03 },
  hush: { pace: 0.86, gain: 0.82 },
  rush: { pace: 1.04, gain: 1.1 },
};

function mood(s: string): Mood {
  const hush = count(s, HUSH) + (/…|\.\.\./.test(s) ? 1 : 0);
  const rush = count(s, RUSH) + (/!/.test(s) ? 1 : 0);
  if (hush > rush) return "hush";
  if (rush > hush) return "rush";
  return /^\s*["“”«„]/u.test(s) ? "spoken" : "told";
}

function restAfter(s: string): number {
  if (/(?:…|\.\.\.)["'”’»)\]]*\s*$/u.test(s)) return 0.75;
  return /[!?！？]["'”’»)\]]*\s*$/u.test(s) ? 0.45 : 0.35;
}

/** `clean` takes the marks of writing away from one paragraph. A piece is at least a full breath long: the voices are poor at two words alone. */
export function storyParts(text: string, clean: (s: string) => string, most = 2400): StoryPart[] {
  const out: StoryPart[] = [];
  let left = most;
  let carried = "";
  for (const raw of text.split(/\n+/)) {
    if (BREAK.test(raw)) {
      if (out.length) out[out.length - 1].rest = 1.6;
      continue;
    }
    const para = `${carried} ${clean(raw)}`.trim().slice(0, left);
    if (!/\p{L}/u.test(para)) continue;
    if (para.length < 24) {
      carried = para;
      continue;
    }
    carried = "";
    left -= para.length;
    let cur = "";
    let feel: Mood = "told";
    const push = () => {
      if (cur.trim()) out.push({ text: cur.trim(), pace: MOODS[feel].pace, gain: MOODS[feel].gain, rest: restAfter(cur) });
      cur = "";
    };
    for (const s of para.match(SENTENCE) ?? [para]) {
      const m = mood(s);
      if (cur && (cur.length >= 150 || (m !== feel && cur.length >= 30))) push();
      feel = !cur || (feel === "told" && m !== "told") ? m : feel;
      cur += s;
    }
    push();
    if (out.length) out[out.length - 1].rest = Math.max(0.95, out[out.length - 1].rest);
    if (left <= 0) break;
  }
  if (carried) out.push({ text: carried, ...MOODS.told, rest: 0.95 });
  if (out.length > 1) {
    out[0].pace = Math.min(out[0].pace, 0.9);
    out[out.length - 1].pace = Math.min(out[out.length - 1].pace, 0.88);
  }
  return out;
}
