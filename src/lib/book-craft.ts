/* ------------------------------------------------------------------ */
/*  THE MIRROR'S OWN WORKSHOP (founder, 2026-12-24: "fix what needs to  */
/*  be fixed so we achieve at least 8.5 every time").                   */
/*                                                                      */
/*  What the first test books lacked, and what a good writer does:      */
/*   1. THE DREAM: before the first line the Mirror dreams three        */
/*      stories, keeps the strongest, and lays its PATH, one line a     */
/*      page, so the trouble holds until the last two pages.            */
/*   2. THE LOOKS: what a thing is made of is written once and stays.   */
/*   3. THE SECOND LOOK: it reads its own draft as a stranger would     */
/*      and writes the pages again, better.                             */
/*                                                                      */
/*  One author still: every word of plan, draft and final page is the   */
/*  Mirror's. Code only asks, counts and compares. Pure, no I/O.        */
/* ------------------------------------------------------------------ */

/** a path is laid for a book the Mirror can hold in one thought */
export const carriesPath = (total: number): boolean => total >= 6 && total <= 40;

const line = (v: unknown, max: number) => (typeof v === "string" ? v.replace(/\s+/g, " ").trim().slice(0, max) : "");

/** one line a page, in order ("3: the kitten…"); a path with holes is no path */
export function parsePath(raw: unknown, total?: number): string[] | undefined {
  if (!Array.isArray(raw)) return undefined;
  const out = raw.map((l) => line(l, 320).replace(/^(?:p(?:age)?\.?\s*)?\d+\s*[:.)—–-]\s*/i, "")).filter(Boolean).slice(0, 40);
  if (out.length < 4 || (total !== undefined && out.length !== total)) return undefined;
  return out;
}

/** looks gather, and the first word on a thing is the last: "whistle — tarnished tin" */
export function mergeLooks(base?: string[], fresh?: string[]): string[] | undefined {
  const m = new Map<string, string>();
  for (const l of [...(base ?? []), ...(fresh ?? [])]) {
    const k = l.split(/\s[—–-]\s|:/)[0].toLowerCase().replace(/^(the|a|an|his|her|their)\s+/, "").trim();
    if (k && !m.has(k)) m.set(k, l);
  }
  return m.size ? [...m.values()].slice(0, 20) : undefined;
}

export const MOOD_LAW =
  "THE ASKED MOOD LEADS: if the visitor's words say silly, funny, scary, tender or wild, that is what the reader must FEEL on every page. Silly means the reader laughs: a plan that goes wrong in a way nobody expected, a creature with a serious reason for a ridiculous deed, people who try to stay dignified and cannot. Never answer a playful wish with a solemn, misty book. Whatever else is drawn for this volume bends to the asked mood.";

/** the ask for the dream: spoken before the first line of a short book */
export function dreamAsk(a: { total: number; brief: string; language: string }): string {
  const { total } = a;
  return `BEFORE YOU WRITE, DREAM THE STORY. Nothing here is printed; it is your own thinking.

${a.brief}

The book has exactly ${total} pages. ${MOOD_LAW}

1. Dream THREE different stories for this wish, each in a place and a situation the other two would never have. Give each one line, and one honest line on where it is weak.
2. Choose the one a reader could retell to a friend in one breath, and would want to. Mend its weakness.
3. Lay its PATH: exactly ${total} lines, one for each page. Each line says who DOES what and what it CHANGES. The laws of the path:
   - Page 1: someone wants one thing now, by a certain moment, and we see them act. The one the visitor named (a kitten, a girl, a ship) is on page 1 and moves the story on every page.
   - Page 2 at the latest: an act of theirs sets the trouble going, and we know what will be lost.
   - In the middle: at least two real attempts. Each is clever, each fails for a reason we can see, and each makes the trouble BIGGER or dearer. No page only looks, waits, remembers or enjoys the view.
   - About halfway: one turn that makes us see an earlier page differently.
   - Page ${total - 2}: the worst moment. Everything tried has made it worse and the last way out is gone. The trouble is NOT solved here or before.
   - Page ${total - 1}: the hero does one brave, foolish or generous thing nobody expected, using something planted by page 3 that everyone (the reader too) took for unimportant.
   - Page ${total}: the PRICE is seen and stays paid (no prize, stranger or luck gives it back). What it cost and what it gave, in one scene, with a last small surprise and a last image that answers page 1. No lesson, no summary.
   - REFUSE THE ENDING EVERYONE GUESSES by page 2: the monster that was only friendly, the dream, the magic that puts it right by itself, the enemy who simply smiles, the crowd that claps while all is forgiven. If the wish names a fear, the hero does the feared thing alone and by choice before any help comes. If the hero is a rascal, their rascality is what saves the day AND what it costs.
4. Fix the LOOKS: every person, creature and thing that matters, with its material, colour, size and one mark. They never change.

Return STRICT JSON only:
{"dreams":["<story — its weakness>","<…>","<…>"],"chosen":"<the story in one breath>","heart":{"want":"<…>","trouble":"<…>","cost":"<…>","thing":"<…>","ending":"<the last image>","price":"<what the hero loves or wants and truly gives up on the last pages, never handed back>"},"inner":["belief: <…>","need: <…>","sign: <…>"],"seeds":["<thing> — p.<page> — waiting — <what it quietly promises>"],"path":["1: <…>","2: <…>"],"looks":["<name — material, colour, size, one mark>"]}
Keep every line short. ${a.language === "English" ? "" : `Write the lines in ${a.language}; the JSON keys stay as they are.`}`;
}

/** the path, handed back with every stride: what is done, what is now, what must wait */
export function pathBlock(path: readonly string[] | undefined, at: { page: number; span: number }): string {
  if (!path?.length) return "";
  const last = at.page + at.span - 1;
  const rows = path.map((l, i) => {
    const n = i + 1;
    return `  ${n < at.page ? "done " : n <= last ? "NOW  " : "later"} p.${n}: ${l}`;
  });
  const ahead = path.length - last;
  return `- THE PATH (your own, laid before the first line; never printed):\n${rows.join("\n")}\n  Write the pages marked NOW, one path line to each page. Better ideas inside a page are welcome; the turn it makes stays. ${
    ahead > 0
      ? `What is marked later has not happened: do not solve, soften or hint it away. The last of these pages leaves the trouble open and BIGGER than it was${ahead <= 2 ? ", at its very worst" : ""}, and stops in the middle of something.`
      : "Now it may be settled, by the hero's own act, and only on these pages."
  }`;
}

export function looksBlock(looks: readonly string[] | undefined): string {
  return looks?.length ? `- THE LOOKS (fixed; a thing never changes its material, colour or size without a cause on the page): ${looks.join(" | ")}` : "";
}

/* ------------------------- things that change ---------------------- */

const STUFF = "tin|brass|copper|iron|steel|silver|golden|gold|wooden|oak|pine|glass|stone|leather|wool|woollen|felt|velvet|paper|clay|bone";
const SAME: Record<string, string> = { golden: "gold", woollen: "wool", oak: "wood", pine: "wood", wooden: "wood", steel: "iron" };
/* light and weather are painted, not made */
const PAINTED = /^(?:light|mist|fog|glow|sky|sun|moon|moonlight|sunlight|hills?|leaves|leaf|eyes?|fur|hair|voice|rain|dust|sound|hour|hours|thread|paint|tail|ears?|paws?|afternoon|morning|evening|haze|warmth|and|or|of|in|on|with|that|like)$/;

/** "whistle — tarnished tin, thumb-long" read as "tin whistle", so the looks can be compared like any page */
export function looksAsText(looks: readonly string[] | undefined): string {
  return (looks ?? [])
    .map((l) => {
      const [name, ...rest] = l.split(/\s[—–-]\s|:/);
      const noun = (name.toLowerCase().match(/[a-z]{3,}/g) ?? []).at(-1);
      const stuff = new RegExp(`\\b(${STUFF})\\b`).exec(rest.join(" ").toLowerCase())?.[1];
      return noun && stuff ? `${stuff} ${noun}.` : "";
    })
    .filter(Boolean)
    .join(" ");
}

const CLOTH = "wool|silk|cotton|linen|hemp|velvet";
/* tools that quietly become one another in the same hand */
const TWINS: readonly (readonly string[])[] = [["pen", "pencil", "quill"], ["spectacles", "monocle"], ["lantern", "torch"], ["clipboard", "ledger", "notebook"]];

/** a thing that changes inside the same pages: a wool thread that is silk three lines later, a pen that becomes a pencil. English only. */
export function changedWithin(now: readonly string[], before: readonly string[] = []): string[] {
  const text = now.join("\n").toLowerCase();
  const out: string[] = [];
  const cloth = new Set<string>();
  for (const m of text.matchAll(new RegExp(`\\b(?:yarn|thread|spool|roll|ball|strand|skein|yards?|line)s? of (?:[a-z-]+ ){0,3}?(${CLOTH})\\b|\\b(${CLOTH}) (?:yarn|thread|spool|roll|ball|strand|skein|line)\\b`, "g"))) cloth.add(m[1] ?? m[2]);
  if (cloth.size > 1) out.push(`the thread is ${[...cloth].join(" and ")} on these pages: if it is the same thread, it is one or the other`);
  const all = `${before.join("\n").toLowerCase()}\n${text}`;
  for (const twins of TWINS) {
    const here = twins.filter((t) => new RegExp(`\\b${t}s?\\b`).test(all));
    if (here.length > 1 && here.some((t) => new RegExp(`\\b${t}s?\\b`).test(text))) out.push(`${here.join(" and ")} both appear: if it is the same thing in the same hand, it keeps one name`);
  }
  const made = new Map<string, Set<string>>();
  for (const m of text.matchAll(new RegExp(`\\b(${STUFF}) ([a-z]{3,})\\b`, "g"))) {
    const noun = m[2].replace(/s$/, "");
    if (PAINTED.test(noun) || new RegExp(`^(?:${STUFF})$`).test(noun)) continue;
    made.set(noun, (made.get(noun) ?? new Set()).add(SAME[m[1]] ?? m[1]));
  }
  for (const [noun, s] of made) if (s.size > 1) out.push(`the ${noun} is both ${[...s].join(" and ")} on these pages: if it is the same one, it stays what it was first`);
  return out.slice(0, 4);
}

/** things made of one stuff before and of another now ("tin whistle" → "brass whistle"). English only. */
export function changedStuff(before: readonly string[], now: readonly string[]): string[] {
  const read = (pages: readonly string[]) => {
    const m = new Map<string, Set<string>>();
    for (const x of pages.join("\n").toLowerCase().matchAll(new RegExp(`\\b(${STUFF}) ([a-z]{3,})(?: ([a-z]{3,}))?`, "g"))) {
      const noun = x[2].replace(/s$/, "");
      if (PAINTED.test(noun) || new RegExp(`^(?:${STUFF})$`).test(noun)) continue;
      const stuff = SAME[x[1]] ?? x[1];
      m.set(noun, (m.get(noun) ?? new Set()).add(stuff));
    }
    return m;
  };
  const was = read(before);
  const out: string[] = [];
  for (const [noun, stuffs] of read(now)) {
    const old = was.get(noun);
    /* a thing already of two stuffs is two things */
    if (!old || old.size !== 1) continue;
    for (const s of stuffs) if (!old.has(s)) out.push(`the ${noun} was ${[...old][0]} on an earlier page and is ${s} here: if it is the same one, it stays ${[...old][0]}`);
  }
  return out.slice(0, 4);
}

/* --------------------------- the second look ----------------------- */

export function secondLookAsk(a: { pages: readonly string[]; slips: readonly string[]; closing: boolean; opening: boolean; words: number }): string {
  return `

THE SECOND LOOK. You have written these pages once. This is your draft:
"""${a.pages.join("\n\n———\n\n").slice(0, 14_000)}"""
${a.slips.length ? `\nThese slipped in and must be put right:\n${a.slips.map((s) => `- ${s}`).join("\n")}\n` : ""}
Read it as a stranger who may stop at any line, then write the same pages again in full, better:
- Could they retell what HAPPENED on each page? If a page is mood, looking or remembering, let its path line happen, in deeds.
- Is it the mood the visitor asked for? If they asked for silly, there is a moment on every page that makes one laugh out loud, born from who these people are.
- Cut every comparison that is not the best one on its page: at most one “like” or “as if” a page. Cut mist, silence, light, warmth, hums and “a sense of”. Say the plain, exact, surprising thing instead.
- People talk to each other to get something, in their own voices, and do not explain what they feel.
- Who is where, what is in whose hands, what hour it is: could it be filmed? Mend what could not.
- Verbs carry it. Let short sentences land next to long ones. No sentence tells the reader what it all means.
${a.opening ? "- The first sentence makes one want the second. The first page shows someone wanting something, in trouble or about to be.\n" : ""}${a.closing ? "- The price is paid on the page, in a deed, and nobody hands it back. If a prize or a pardon falls from the sky, take it out.\n- The end is caused by the hero's own act, gives one last small surprise, and answers page 1 in an image. The last sentence is a deed or a thing seen, not a thought.\n" : ""}- Keep what already lives: the best lines stay as they are. Same events, same names, same page numbers, near ${a.words} words a page.
Return the whole JSON as asked above, with these final pages and the memory brought up to date.`;
}

/** the second telling is taken only when it is whole: as many pages, no thinner, and no more slips than the first */
export function betterTelling(first: { pages: readonly string[]; slips: number }, second: { pages: readonly string[]; slips: number }): boolean {
  const n = (p: readonly string[]) => p.join(" ").split(/\s+/).filter(Boolean).length;
  return second.pages.length >= first.pages.length && second.slips <= first.slips && n(second.pages) >= n(first.pages) * 0.7;
}
