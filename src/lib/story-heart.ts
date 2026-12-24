/* ------------------------------------------------------------------ */
/*  THE STORY'S HEART (founder, 2026-12-24: "evolve the Book so the     */
/*  coming stories reach a higher level").                              */
/*                                                                      */
/*  A chain of lovely scenes is not yet a story. The Mirror itself       */
/*  decides, before the first page, what this book beats for: who wants  */
/*  what, what their own act sets wrong, what it costs, which small      */
/*  thing returns at the end. It writes that heart into its own ledger,  */
/*  and the heart is handed back at every stride. It is never printed.   */
/*                                                                      */
/*  The author stays one: nothing here writes, plans or judges the       */
/*  story. The visitor's own words always outrank it, and a telling      */
/*  that is not a story (a poem, a riddle) carries no heart.             */
/*  Pure, no I/O.                                                        */
/* ------------------------------------------------------------------ */

export interface StoryHeart {
  /** what the hero wants, badly enough to act */
  want?: string;
  /** what goes wrong, set moving by the hero's own act */
  trouble?: string;
  /** what it costs, or whom it touches */
  cost?: string;
  /** the one small thing planted early that comes back changed */
  thing?: string;
  /** the last image, and what it proves without saying it */
  ending?: string;
  /** what the hero truly gives up at the end, and does not get back */
  price?: string;
  /** where the heart stands now: the last thing that truly changed */
  now?: string;
}

const KEYS = ["want", "trouble", "cost", "thing", "ending", "price", "now"] as const;

export function parseHeart(raw: unknown): StoryHeart | undefined {
  if (!raw || typeof raw !== "object") return undefined;
  const o = raw as Record<string, unknown>;
  const out: StoryHeart = {};
  for (const k of KEYS) {
    const v = o[k];
    if (typeof v === "string" && v.trim()) out[k] = v.replace(/\s+/g, " ").trim().slice(0, 220);
  }
  return Object.keys(out).length ? out : undefined;
}

/** What the hero wants and the thing that returns are kept from the first page to the last; the rest may deepen as the story learns. */
export function mergeHeart(base?: StoryHeart, fresh?: StoryHeart): StoryHeart | undefined {
  if (!base || !fresh) return base ?? fresh;
  return { ...base, ...fresh, ...(base.want ? { want: base.want } : {}), ...(base.thing ? { thing: base.thing } : {}) };
}

/** poems and riddles sing; they are not asked to carry a plot */
export const carriesHeart = (tale: string, tiny = false): boolean => !tiny && tale !== "poem" && tale !== "riddle";

/** The craft every story is told with, in both of the Book's rooms. */
export const STORY_CRAFT = [
  "- CAUSE, NOT CHAIN: each scene happens BECAUSE of the one before it (“because of that…”, “but then…”), never merely after it. If two scenes could change places and nothing would break, one of them is not yet part of the story.",
  "- THE HERO ACTS: the hero wants one thing badly, and their own choice sets the trouble moving. They put it right themselves: no luck, no stranger and no grown-up mends it for them.",
  "- EVERY PAGE CHANGES SOMETHING: someone knows, has, loses, fears or decides something they did not a page ago.",
  "- THE TROUBLE HOLDS: it stays unsolved until the last two pages. Every attempt is clever, fails for a reason the reader can see, and leaves things worse. Never settle it early and then stroll to the end.",
  "- PLANT AND RETURN: what is given weight early comes back later and matters. A wonder that is introduced (a strange tide, a locked box) must do something.",
  "- TOLD ONCE: a look, a colour, a trait is told once and then trusted. It appears again only when it does something in the scene. Never dress the same hero in the same words page after page.",
  "- ONE SURPRISE THAT WAS ALWAYS TRUE: at least one turn the reader did not see coming, and could have.",
  "- SHOW THE FEELING: end on an act or an image. Never state the lesson, never list what everyone learned, never say that a house was full of love: let one small thing prove it. (A fable, or a tale whose chosen form asks for a moral, may speak one line of it.)",
].join("\n");

/** Spoken once, when a book opens. */
export const HEART_AT_BIRTH = `THE STORY'S HEART (yours alone, decided before the first line and never printed or hinted at as a plan):
- Decide the heart of this book and write it into "ledger.heart": what the hero WANTS badly; the TROUBLE their own act sets moving; what it COSTS or whom it touches; the PRICE the hero truly pays at the end and does not get back (small for the small: a favourite button is a real price); the one small THING, planted in these first pages, that comes back changed at the end; the last image of the ENDING and what it proves without saying it; and NOW, the last thing that truly changed.
- Refuse the first idea that comes: it is the one every book has already had. Take the one that surprises you and still feels true.
- Size the trouble to the reader. For the very young a lost button is a real trouble, and it is enough; gentle never means that nothing happens.
- The visitor's own words come first: a want, a trouble or an ending they spoke IS the heart. If they asked for something that is not a story, leave "heart" out.
${STORY_CRAFT}`;

/** Where the heart should be beating at this point of the book: a nudge, not a formula. */
export function heartStage(progress: number): string {
  if (progress < 0.2) return "the want is alive on the page, and the hero's own choice sets the trouble moving";
  if (progress < 0.45) return "every attempt to win or to mend makes it dearer; nothing is solved yet";
  if (progress < 0.65) return "the trouble reaches something the hero loves, and the easy way out fails";
  return "the worst of it: what was tried has made it dearer, and the last way out closes. The trouble is NOT solved on these pages; the hero sees what it would take, and it is a lot";
}

/** Handed back with every stride. */
export function heartBlock(heart: StoryHeart | undefined, at: { page: number; total: number; closing?: boolean }): string {
  if (!heart) return "";
  const names: Record<(typeof KEYS)[number], string> = { want: "WANTS", trouble: "TROUBLE", cost: "COST", thing: "THE THING THAT RETURNS", ending: "THE ENDING", price: "THE PRICE (paid on the page, never handed back)", now: "WHERE IT STANDS" };
  const lines = KEYS.filter((k) => heart[k]).map((k) => `  ${names[k]}: ${heart[k]}`);
  const stage = at.closing
    ? "this is the close. The hero does the last thing themselves; the returning thing comes back and means something new; the PRICE is paid where we can see it, is felt, and is not repaid by a prize, a kind stranger or luck; the final line is an act or an image, never a lesson"
    : heartStage(at.total > 0 ? at.page / at.total : 0);
  return `- THE STORY'S HEART (your own, decided at the first page; never printed):\n${lines.join("\n")}\n  THE BEAT OF THESE PAGES: ${stage}.\n${STORY_CRAFT}`;
}

const bare = (s: string) => s.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim();

/** A chapter announced twice is a slip of the hand, not a refrain: the second heading is lifted, the page's words stay untouched. */
export function liftRepeatedChapters<T extends { chapter?: string }>(earlier: { chapter?: string }[], pages: T[]): T[] {
  const seen = new Set(earlier.map((p) => bare(p.chapter ?? "")).filter(Boolean));
  return pages.map((p) => {
    const k = bare(p.chapter ?? "");
    if (!k) return p;
    if (!seen.has(k)) {
      seen.add(k);
      return p;
    }
    const kept = { ...p };
    delete kept.chapter;
    return kept;
  });
}
