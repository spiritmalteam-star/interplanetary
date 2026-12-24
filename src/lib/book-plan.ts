/* ------------------------------------------------------------------ */
/*  THE PLAN IS READ BEFORE IT IS WRITTEN (founder, 2026-12-24).        */
/*                                                                      */
/*  Two books running, a thimble saved the day and the kitten fell      */
/*  asleep in a great man's hat; and the mischief cost nobody anything. */
/*  So before the first line:                                           */
/*   - the key things and last images of the shelf's earlier books are  */
/*     refused, unless the visitor names them;                          */
/*   - the Mirror reads its own plan as a hard reader, and dreams again */
/*     when the end is free, guessed, or already told.                  */
/*  Pure, no I/O. English is read word by word; in other tongues the    */
/*  Mirror's own reading does the work.                                 */
/* ------------------------------------------------------------------ */

const COMMON = new Set(
  "about above across after again against along already also always another around away back been before began behind being below beneath beside between beyond both bright brought came comes could creature deep does doing done door down each early else ends even ever every everyone eyes face fall falls fell find finds first floor from front gave gently gets gives goes going gone good great hand hands have having head heavy held here hero high himself herself hold holds holding home house into itself keeps kept kitten large last late leaves left lets light like little long look looks made make makes many more morning most much must never next night nobody nothing once only open opens other over page past paws place puts quiet quietly reader rest right room round same says several she show shows side sits sitting slowly small soft softly some someone something soon stands still story street such sun table take takes tale than that their them then there these they thing this those three through time tiny together took top town turn turned turns two under until upon very waits walks wall warm watches water went were what when where which while white whole whose will wind window with without wooden world would year years young your four five gold golden silver brass copper black blue green grey gray yellow inside outside finally final image main plan inspector judge warden".split(" ")
);
const toks = (s: string): string[] => s.toLowerCase().match(/[\p{L}\p{M}]+/gu) ?? [];
const root = (w: string): string => (w.length > 4 ? w.replace(/(?:ing|ed|es|s)$/, "") : w.length > 3 ? w.replace(/s$/, "") : w);
/** one meaning, one word: a nap, a doze and a kitten curled up are the same last image */
const SAME: Record<string, string> = { sleep: "asleep", slept: "asleep", nap: "asleep", napp: "asleep", snor: "asleep", snooz: "asleep", doz: "asleep", curl: "asleep", purr: "asleep", snugg: "asleep", nestl: "asleep", cap: "hat", bonnet: "hat" };
const content = (s: string): Set<string> =>
  new Set(toks(s).filter((w) => w.length >= 3 && !COMMON.has(w) && !/^(?:the|and|his|her|its|for|was|has|had|are|but|not|out|off|own|one|all|who|now)$/.test(w)).map((w) => SAME[root(w)] ?? root(w)));

/** the thing itself, without its dress: "heavy copper thimble — planted p.2" → thimble */
export function headOf(thing: string): string {
  const words = toks(thing.split(/\s[—–-]\s|[:,(]/)[0].replace(/\b(?:of|with|from|in|on|under|that)\b.*$/i, ""));
  const w = words[words.length - 1] ?? "";
  return w.length > 3 ? w.replace(/s$/, "") : w;
}

export interface Told {
  /** key things of earlier books */
  things: string[];
  /** their last images */
  endings: string[];
}

interface KeptBook {
  pages: string[];
  ledger: unknown;
}

/** what an earlier book leaves behind to be refused: the things its story turned on, and how it ended */
export function toldBy(book: KeptBook): Told {
  const l = (book.ledger && typeof book.ledger === "object" ? book.ledger : {}) as { heart?: { thing?: unknown }; seeds?: unknown };
  const seeds = Array.isArray(l.seeds) ? l.seeds.map((s) => (s && typeof s === "object" ? (s as { thing?: unknown }).thing : s)) : [];
  const things = [l.heart?.thing, ...seeds].filter((x): x is string => typeof x === "string").map((x) => x.split(/\s[—–]\s/)[0].slice(0, 60));
  const last = (book.pages[book.pages.length - 1] ?? "").replace(/\s+/g, " ").trim();
  const sentences = last.match(/[^.!?…]+[.!?…]+["'”’]*/gu) ?? [];
  const ending = sentences.slice(-2).join(" ").trim().slice(-260);
  return { things: [...new Set(things)], endings: ending ? [ending] : [] };
}

export function toldLines(t: Partial<Told>): string[] {
  return [
    ...(t.things?.length ? [`- THINGS EARLIER BOOKS TURNED ON, so nothing in this story turns on them (unless the visitor names one): ${[...new Set(t.things.map((x) => x.trim()))].slice(0, 40).join(", ")}.`] : []),
    ...(t.endings?.length ? [`- HOW EARLIER BOOKS ENDED. This one ends in another place, with another deed, in another image:\n${t.endings.slice(0, 10).map((e) => `    “${e}”`).join("\n")}`] : []),
  ];
}

interface Plan {
  heart?: { thing?: string; ending?: string; price?: string };
  seeds?: { thing: string }[];
  path?: string[];
}

const FREE = /^\s*(?:none|nothing|no one|nobody|n\/?a|no (?:price|cost|loss)|-+)\b/i;

/** what the code itself can see is wrong with a plan */
export function planFaults(plan: Plan, told: Partial<Told>, visitor: string): string[] {
  const out: string[] = [];
  const asked = content(visitor);
  const price = plan.heart?.price?.trim() ?? "";
  if (price.length < 8 || FREE.test(price)) out.push("the end is free: name the PRICE, one thing the hero loves or wants that is truly given up on the last pages and not handed back");
  const worn = new Set((told.things ?? []).map(headOf).filter((w) => w.length > 2 && !asked.has(root(w))));
  const mine = [plan.heart?.thing ?? "", ...(plan.seeds ?? []).map((s) => s.thing)].filter(Boolean);
  for (const t of new Set(mine.map(headOf))) if (worn.has(t)) out.push(`the story turns on a ${t}, and an earlier book already did: find another thing, one only this place could have`);
  const end = content([plan.heart?.ending ?? "", (plan.path ?? []).at(-1) ?? ""].join(" "));
  for (const e of told.endings ?? []) {
    const shared = [...content(e)].filter((w) => end.has(w) && !asked.has(w));
    if (shared.length >= 2) {
      out.push(`the last image is one an earlier book already used (${shared.slice(0, 4).join(", ")}): end in another place, with another deed`);
      break;
    }
  }
  return out;
}

/** the Mirror reads its own plan as a hard reader */
export function readPlanAsk(a: { plan: Plan & { inner?: unknown; looks?: string[] }; wish: string; told: Partial<Told>; total: number }): string {
  const { heart, seeds, path } = a.plan;
  return `You dreamed this story and have not written a line of it yet. Now read the plan as a hard, honest reader who has heard a thousand stories. Do not be kind to it.

THE WISH: """${a.wish.slice(0, 1500)}"""
THE PLAN: ${JSON.stringify({ heart, seeds, path }).slice(0, 7000)}
${toldLines(a.told).join("\n")}

Answer each question with true or false:
- "mood": does the wish's mood live in the events themselves (if it said silly, is there a really funny event on most pages)?
- "open": is the trouble still unsolved, and at its worst, at the end of page ${a.total - 2}?
- "own": does the hero's own deed settle it, a deed that could have failed, and not luck, a lucky fall, a stranger, magic, or a judge who simply says yes?
- "price": is something the hero loves or wants truly given up on the last pages, and not handed back or repaid at once?
- "unguessed": would a clever reader at the end of page 2 NOT guess how it ends?
- "new": is it unlike the earlier books above in what it turns on, how it is solved and how it ends?
Then "mend": for every false, one short line saying exactly what must change.

Return STRICT JSON only: {"mood":<…>,"open":<…>,"own":<…>,"price":<…>,"unguessed":<…>,"new":<…>,"mend":["<…>"]}`;
}

const QUESTIONS = ["mood", "open", "own", "price", "unguessed", "new"] as const;

/** the reading, as faults; a reading that did not come finds none */
export function readingFaults(raw: Record<string, unknown> | null): string[] {
  if (!raw) return [];
  const failed = QUESTIONS.filter((q) => raw[q] === false || raw[q] === "false");
  if (!failed.length) return [];
  const mend = (Array.isArray(raw.mend) ? raw.mend : typeof raw.mend === "string" ? [raw.mend] : [])
    .filter((m): m is string => typeof m === "string" && m.trim().length > 5)
    .map((m) => m.replace(/\s+/g, " ").trim().slice(0, 260));
  const plain: Record<(typeof QUESTIONS)[number], string> = {
    mood: "the asked mood is not in the events",
    open: "the trouble is settled too early",
    own: "the hero's own risky deed does not settle it",
    price: "the end costs the hero nothing that stays lost",
    unguessed: "the end can be guessed by page 2",
    new: "it is too like an earlier book",
  };
  return failed.map((q, i) => (mend.length === failed.length ? `${plain[q]}: ${mend[i]}` : plain[q])).concat(mend.length === failed.length ? [] : mend).slice(0, 8);
}

export function dreamAgain(faults: readonly string[], refusedPlan: string): string {
  return `

YOU DREAMED ONCE ALREADY, AND READ IT BACK HONESTLY. The plan was: ${refusedPlan.slice(0, 700)}
It failed here:
${faults.map((f) => `- ${f}`).join("\n")}
Dream again. Do not patch it: if the end is the trouble, begin from a better end and build back to page 1.`;
}
