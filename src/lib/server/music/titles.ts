/* SONGS NAMED FOR THEIR VIBE (founder, 2026-12-13) — every song of a set gets its own title, drawn from what the visitor asked for
   and the character of its turn in the set, in the visitor's own language. One short, quick ask names the whole set; if it is slow
   or unclear, the visitor's own words name the songs instead. Never a generic "Song II". */

import { looseJson } from "../../orb/cables.ts";

/** each song's character in a set (the same order as the set's turns in interpreter.ts) */
export const TURN_WORDS = ["Opening", "Pulse", "Flow", "Roots", "Rising", "Stillness"];

const STOP = new Set(
  "a an the of for to and or with in on at by my me your our about make create compose write song songs music melody track please some me i want".split(" ")
);

/** the visitor's own words, as a title: the heart of the request, capitalised (any language) */
export function titleFromWords(intention: string): string {
  const words = intention
    .replace(/[^\p{L}\p{N}\s'-]/gu, " ")
    .split(/\s+/)
    .filter((w) => w && !STOP.has(w.toLowerCase()));
  const pick = (words.length ? words : intention.split(/\s+/)).slice(0, 4).join(" ").trim();
  return pick ? pick.charAt(0).toUpperCase() + pick.slice(1) : "Aether";
}

/** a title per song without asking anyone: the request's heart, and (in a set) each song's own character */
export function fallbackTitles(intention: string, count: number): string[] {
  const heart = titleFromWords(intention).slice(0, 48);
  if (count <= 1) return [heart];
  return Array.from({ length: count }, (_, i) => `${heart} · ${TURN_WORDS[i % TURN_WORDS.length]}`);
}

/** clean, unique titles from a model's answer, or null when it is not usable */
export function titlesFrom(raw: string, count: number): string[] | null {
  const v = looseJson(raw);
  const list = Array.isArray(v) ? v : v && typeof v === "object" && Array.isArray((v as { titles?: unknown }).titles) ? (v as { titles: unknown[] }).titles : null;
  if (!list) return null;
  const out: string[] = [];
  for (const x of list) {
    if (typeof x !== "string") continue;
    const tt = x.replace(/^["'“”\s\d.)-]+|["'“”\s]+$/g, "").replace(/\s+/g, " ").trim().slice(0, 60);
    if (tt.length >= 2 && !out.some((o) => o.toLowerCase() === tt.toLowerCase())) out.push(tt);
  }
  return out.length >= count ? out.slice(0, count) : null;
}

/** ask once, quickly, for one evocative title per song; fall back to the visitor's own words */
export async function nameSongs(intention: string, style: string, count: number, language: string): Promise<string[]> {
  const fallback = fallbackTitles(intention, count);
  try {
    const { default: ZAI } = await import("@/lib/zai-client");
    const zai = await ZAI.create();
    const turns = count > 1 ? ` The songs differ in character, in this order: ${TURN_WORDS.slice(0, count).join(", ")}.` : "";
    const done = await Promise.race([
      zai.chat.completions.create({
        messages: [
          {
            role: "system",
            content: `You name songs. Return ONLY a JSON array of ${count} short, evocative song titles (2–5 words each), all different, that match the mood and subject asked for. Write them in the language with code "${language}". No quotes inside titles, no numbering, no explanation.`,
          },
          { role: "user", content: `What the listener asked for: ${intention.slice(0, 300)}\nThe sound: ${style.slice(0, 300)}${turns}` },
        ],
        thinking: { type: "disabled" },
        max_tokens: 120,
        temperature: 0.9,
      }),
      new Promise<null>((resolve) => setTimeout(() => resolve(null), 4000)),
    ]);
    return titlesFrom(done?.choices?.[0]?.message?.content ?? "", count) ?? fallback;
  } catch {
    return fallback;
  }
}
