/* ------------------------------------------------------------------ */
/*  THE MIRROR WRITES FOR THE SONG MAKER (founder, 2026-12-29: "merge  */
/*  the mirror energy with the song maker so we have high class music, */
/*  all coherence, beats and rhythms").                                */
/*                                                                     */
/*  Our own maker (ACE-Step) does not read letters. It reads a CAPTION:*/
/*  a short line of musical words — genre, era, instruments, timbre,   */
/*  voice, groove, production — and that one line decides more about   */
/*  the sound than anything else we send. So the Mirror itself writes  */
/*  it, from the chamber's direction and the visitor's own words.      */
/*  Tempo and key never belong in it: they travel as their own values. */
/*  If the Mirror rests, the plain direction is used instead.          */
/* ------------------------------------------------------------------ */

/** a caption as the maker wants it: one line of musical words, nothing else */
export function cleanCaption(raw: string): string {
  const line = raw
    .replace(/```[a-z]*\n?|```/g, " ")
    .replace(/^[\s\S]*?(?:caption|CAPTION)\s*[:：]/i, " ")
    .replace(/[\r\n]+/g, ", ")
    .replace(/^["'“”\s,.-]+|["'“”\s,.]+$/g, "")
    /* the maker is told the tempo and the key as values; as words they only muddy the line */
    .replace(/\b\d{2,3}\s*(?:bpm|beats per minute)\b/gi, "")
    .replace(/\bkey of [A-G][#b♯♭]?\s*(?:major|minor|maj|min)?\b/gi, "")
    .replace(/\b(?:in|at)\s+[A-G][#b♯♭]?\s+(?:major|minor)\b/gi, "")
    .replace(/\s*,\s*(?=,)/g, "")
    .replace(/\s{2,}/g, " ")
    .replace(/\s+,/g, ",")
    .replace(/^[,\s]+|[,\s]+$/g, "")
    .trim();
  return line.length > 480 ? line.slice(0, 480).replace(/[\s,]+\S*$/, "") : line;
}

/** what the Mirror is asked — kept pure so it can be read and tested */
export function captionOrders(args: { style: string; intention: string; sung: boolean; take: number; total: number }): { system: string; user: string } {
  const turn =
    args.total > 1
      ? ` This is song ${args.take + 1} of ${args.total} on the same direction: keep the same world, give this one its own colour, groove and arrangement.`
      : "";
  return {
    system: [
      "You are a record producer writing the STYLE CAPTION for a music generation model (ACE-Step).",
      "Answer with ONE line of comma-separated musical words — nothing else. No sentences, no story, no explanation, no quotes, no lyrics.",
      "Cover these dimensions, in this order, as far as the direction supports them: genre and subgenre (with era if it fits), mood, lead and backing instruments, rhythm and groove feel, vocal character, timbre words, production and mix character, one arrangement hint.",
      "Write what the music IS. Never write what it must avoid, and never name an instrument or style that should stay out.",
      "NEVER write a tempo, a BPM number or a musical key — those are sent separately and in the caption they only confuse the model.",
      "Keep the sound clean: words such as vinyl, tape, lo-fi, dusty, crackle, distorted, saturated, rain or wind make the model add real noise. Use them only if the visitor asked for that sound.",
      "Keep every word musical: no visitor's story, no feelings in prose, no chamber names, no marketing words.",
      "Keep it under 60 words. Do not contradict yourself: one coherent world, so the beat, the harmony and the mix hold together.",
      "Good: warm 90s neo-soul, mid-tempo head-nod groove, rhodes, upright bass, brushed drums, breathy female lead, airy backing stacks, clean detailed studio mix, chorus opens wide.",
    ].join(" "),
    user: [
      `The chamber's direction: ${args.style.slice(0, 900)}`,
      args.intention.trim() ? `What the visitor asked for (their feeling — translate it into sound, never into words of the song): ${args.intention.trim().slice(0, 400)}` : "",
      args.sung ? "The song is sung: name the voice and how it sits in the mix." : "The piece is instrumental: no voice, so let the lead be an instrument.",
      turn,
    ]
      .filter(Boolean)
      .join("\n"),
  };
}

/** the Mirror's caption for one song, or null when it rests (then the plain direction is used) */
export async function writeCaption(args: { style: string; intention: string; sung: boolean; take: number; total: number }): Promise<string | null> {
  if (!args.style.trim()) return null;
  const orders = captionOrders(args);
  try {
    const { default: ZAI } = await import("@/lib/zai-client");
    const zai = await ZAI.create();
    const done = await Promise.race([
      zai.chat.completions.create({
        messages: [
          { role: "system", content: orders.system },
          { role: "user", content: orders.user },
        ],
        thinking: { type: "disabled" },
        max_tokens: 220,
        temperature: 0.7,
      }),
      new Promise<null>((resolve) => setTimeout(() => resolve(null), 20_000)),
    ]);
    const caption = cleanCaption(done?.choices?.[0]?.message?.content ?? "");
    return caption.length >= 25 ? caption : null;
  } catch {
    return null;
  }
}
