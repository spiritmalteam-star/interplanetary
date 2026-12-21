/* ------------------------------------------------------------------ */
/*  THE LYRICIST (founder, 2026-12-21: "do not use the prompt we send  */
/*  as lyrics literally — just to get the context"). A sung song       */
/*  receives its own original lyrics, written from the visitor's theme */
/*  — a story told in images, verse / chorus / bridge, one memorable   */
/*  hook — in the visitor's language. Never a sentence of the prompt   */
/*  copied. Each take of a set gets its own words. If the writer rests */
/*  the song is woven without words of ours (the engine writes them).  */
/* ------------------------------------------------------------------ */

/** pure: true when the lyrics copy a run of the visitor's own words (six words in a row) — such lyrics are not used */
export function copiesPrompt(lyrics: string, prompt: string): boolean {
  const norm = (s: string) => s.toLowerCase().replace(/[^\p{L}\p{N}\s]/gu, " ").split(/\s+/).filter(Boolean);
  const p = norm(prompt);
  const l = ` ${norm(lyrics).join(" ")} `;
  for (let i = 0; i + 6 <= p.length; i++) {
    if (l.includes(` ${p.slice(i, i + 6).join(" ")} `)) return true;
  }
  return false;
}

/** pure: keeps only the song (section labels and lines), never an explanation around it */
export function cleanLyrics(raw: string): string {
  let s = raw.replace(/```[a-z]*\n?|```/g, "").trim();
  const firstSection = s.search(/^\s*\[(?:intro|verse|pre-chorus|chorus|bridge|outro|hook)[^\]]*\]/im);
  if (firstSection > 0) s = s.slice(firstSection);
  return s
    .split("\n")
    .map((x) => x.trimEnd())
    .join("\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim()
    .slice(0, 1800);
}

export async function writeLyrics(args: { theme: string; style: string; language: string; take: number; total: number }): Promise<string | null> {
  const theme = args.theme.trim();
  if (!theme) return null;
  try {
    const { default: ZAI } = await import("@/lib/zai-client");
    const zai = await ZAI.create();
    const turn = args.total > 1 ? ` This is song ${args.take + 1} of ${args.total} on the same theme: give it its own angle, its own images and its own hook, different from the others.` : "";
    const done = await Promise.race([
      zai.chat.completions.create({
        messages: [
          {
            role: "system",
            content: [
              "You are a gifted songwriter. Write ORIGINAL song lyrics from the listener's theme.",
              `Write them in the language with code "${args.language || "en"}".`,
              "The theme is context only: NEVER copy, quote or paraphrase its sentences line by line — tell the story through fresh, concrete images and feelings.",
              "Shape: [Verse 1], [Pre-Chorus], [Chorus], [Verse 2], [Pre-Chorus], [Chorus], [Bridge], [Final Chorus]. Short singable lines, natural rhymes, a clear emotional arc.",
              "The chorus carries ONE memorable hook line, repeated. Fit the genre and mood described.",
              "If the theme names singers (for example a mother and a daughter), mark who sings each part, like [Verse 1 — Mother], [Chorus — Both].",
              "Return ONLY the lyrics with their section labels. No title, no notes, no explanation.",
            ].join(" "),
          },
          { role: "user", content: `Theme: ${theme.slice(0, 700)}\nThe sound: ${args.style.slice(0, 500)}${turn}` },
        ],
        thinking: { type: "disabled" },
        max_tokens: 900,
        temperature: 0.85,
      }),
      new Promise<null>((resolve) => setTimeout(() => resolve(null), 25_000)),
    ]);
    const raw = done?.choices?.[0]?.message?.content ?? "";
    const lyrics = cleanLyrics(raw);
    if (lyrics.length < 80 || copiesPrompt(lyrics, theme)) return null;
    return lyrics;
  } catch {
    return null;
  }
}
