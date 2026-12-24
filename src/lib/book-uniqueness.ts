/* ------------------------------------------------------------------ */
/*  ONE OF ONE (founder, 2026-12-24: "limitless names and techniques    */
/*  for books, so every story is unique").                              */
/*                                                                      */
/*  Every book is born with names nobody has worn and a way of telling  */
/*  drawn for it alone:                                                 */
/*   - NAMES are minted from sound, letter by letter, so they never run */
/*     out; each book has its own music and its own reason for names.   */
/*   - TECHNIQUES are crossed: two ways of telling, the way they are    */
/*     used, what sets the story moving, and how it turns.              */
/*  Names already given to earlier books, and the ones every storybook  */
/*  reaches for, are refused. A name the visitor spoke is always kept.  */
/*                                                                      */
/*  Nothing is read about anyone: chance alone draws, and whoever keeps */
/*  a shelf of their own books may hand back what to refuse. Pure.      */
/* ------------------------------------------------------------------ */

import { toldLines } from "./book-plan.ts";

type Rnd = () => number;
const pick = <T,>(pool: readonly T[], r: Rnd): T => pool[Math.floor(r() * pool.length)];
function draw<T>(pool: readonly T[], n: number, r: Rnd, refuse: ReadonlySet<unknown> = new Set()): T[] {
  const left = pool.filter((x) => !refuse.has(x));
  const from = left.length >= n ? left : [...pool];
  const out: T[] = [];
  while (out.length < n && from.length) out.push(from.splice(Math.floor(r() * from.length), 1)[0]);
  return out;
}

/* ------------------------------ names ------------------------------ */

/** each music: how a name may begin, sing, turn and close */
const MUSICS: readonly { feel: string; on: string; vo: string; mid: string; end: string }[] = [
  { feel: "round and warm, like bread", on: "b br d g m p pr r t", vo: "a o u oa oo", mid: "b bb dd l ll m nd r rr", end: "a o em um en el ock" },
  { feel: "light and quick, like small feet", on: "f fl k l p pl t tr v", vo: "i e ee ia", mid: "f k l nk p pp t tt x", end: "a i in it et ek ico" },
  { feel: "salt and rope, a harbour's names", on: "c cr d h k m s sk st", vo: "a e o au ei", mid: "d g ld lm rg rl rn st", end: "an ar en er ick ow und" },
  { feel: "soft and river-long", on: "l m n r s v w y", vo: "a e i ae ia io", mid: "l ll m n nn r s v", end: "a ae ei iel ine ora une" },
  { feel: "dry and bright, like sun on stone", on: "c j q r s t z", vo: "a i u ai", mid: "b d f h l m r z", end: "a ad im ir iya ul un" },
  { feel: "old and wooden, like a drawer that sticks", on: "br dr g gr h t th w wh", vo: "e i o y u", mid: "bl ck dg g mb ng rth st", end: "by en ick le ow ry well" },
  { feel: "clear as a struck glass", on: "c cl e i k s sh", vo: "e i y ea", mid: "l lv n nn r s th", end: "a el en eth is on yn" },
  { feel: "tumbling and comic", on: "b bl g gl m p sn sp t w", vo: "i o u oo ou", mid: "bb ffl gg mbl nk pp zz", end: "a ert in le o op us" },
  { feel: "northern and spare", on: "a b e f h i k sv t", vo: "a e i o ei", mid: "g k l ld ls nd r rn", end: "a ar e i ik un ve" },
  { feel: "slow and golden, an afternoon's names", on: "a c f l m o p s", vo: "a e i o io ia", mid: "l m n nt r rl v z", end: "a ano eo etta iro o olo" },
  { feel: "leaf-green and whispering", on: "f h l r s sh v w", vo: "a e i ue ai", mid: "h l m n r sh v", end: "a an en iro ko mi u" },
  { feel: "drum-like, built on the beat", on: "a b d k m n o t", vo: "a e i o u", mid: "b d k l m mb nd t", end: "a e eki i ola u wa" },
];

/** why people are called what they are called in this book */
const NAME_REASONS = [
  "named after the weather on the day they arrived", "named by a mistake on a form that nobody corrected", "named for the thing they were found beside",
  "named for a trade the family no longer follows", "carrying the name of a boat that never came back", "named by a younger child who could not say the real name",
  "named after the street, the hill or the bend in the river", "named for the first word they said", "given a new name by every person who loves them",
  "named after a day of the year that matters here", "named for a sound the house makes", "named backwards, for luck",
  "named for something that is no longer there", "using a surname as a first name, and nobody remembers why", "named after a debt that was forgiven",
  "named for a plant that will not grow here", "named after two grandparents who could not agree", "named for what they did in their first hour",
  "keeping a grand name they have not grown into", "keeping a tiny name they have long outgrown", "named for the light at a certain hour",
  "named after a dish, a cloth or a tool", "named in the language of a place nobody in the story has seen", "known by a name they chose themselves, late",
] as const;

/** the names every storybook reaches for first (lower case) */
const WORN = new Set(
  "barnaby elara lyra kael luna milo pip thistle willow finn aria orion elias thorne elian lila aurora oliver whiskers bartholomew clementine juniper hazel jasper felix leo mia lily rosie theo atlas nova seraphina isolde evelyn eleanor arthur silas elowen kai zara marlow marlowe penelope beatrix barnabas percival mira maren tobias eldrin alaric rowan ember sage wren iris violet daisy poppy max bella oscar charlie sophie emma jack lucy sam ben maya zephyr nyx caspian soren amara elena marcus sarah chen".split(" ")
);

const nameKey = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^\p{L} ]+/gu, " ").replace(/\s+/g, " ").trim();
/** the single words of a name that could be worn twice ("Old William" → william) */
const nameWords = (s: string) => nameKey(s).split(" ").filter((w) => w.length > 2 && !/^(the|old|little|big|aunt|uncle|captain|miss|mister|mrs|lady|king|queen|grandmother|grandfather|mother|father|narrator|cat|kitten|dog)$/.test(w));

/** sounds a newly made name must never carry, in the house's main languages */
const UNKIND = /poo|pee|puk|puss|piss|shit|sh[iy]t|fuk|fuck|fag|fig[ae]$|tit|tet[ta]|bum|boob|coc?k|dik|dick|dild|cunt|kunt|kur[vw]|nig|neg[re]|slut|twat|wank|cul[oi]?$|cac?ca|kak|kar[ie]$|pidh|byth|muti?$|mut[ie]|merd|puta|puto|rap[eiy]|nazi|hitl|satan|snot|vomi|moron|gook|goon|spaz|coon|spic|chink|arse|anus|anal|sex|porn|tard/;

function mint(m: (typeof MUSICS)[number], r: Rnd): string {
  const g = (k: "on" | "vo" | "mid" | "end") => pick(m[k].split(" "), r);
  let s = g("on");
  if (!/[aeiouy]$/.test(s)) s += g("vo");
  s += g("mid");
  if (r() < 0.28) s += pick(["a", "e", "i", "o"], r) + pick(["l", "n", "r", "s", "v"], r);
  s += g("end");
  s = s.replace(/([aeiouy])\1\1+/g, "$1$1").replace(/([bcdfghjklmnpqrstvwxz])\1\1+/g, "$1$1").replace(/[aeiouy]{4,}/g, (v) => v.slice(0, 2)).replace(/q(?!u)/g, "k");
  return s[0].toUpperCase() + s.slice(1);
}

/** fresh names, as many as asked: none worn, none refused, none alike, each with its own first letter where it can */
export function mintNames(n: number, r: Rnd = Math.random, refuse: ReadonlySet<string> = new Set(), music = pick(MUSICS, r)): string[] {
  const out: string[] = [];
  for (let i = 0; i < 400 && out.length < n; i++) {
    const s = mint(music, r);
    const k = nameKey(s);
    if (s.length < 3 || s.length > 9 || WORN.has(k) || refuse.has(k) || UNKIND.test(k) || /(..)\1/.test(k)) continue;
    if (out.some((o) => nameKey(o) === k || (i < 200 && o[0] === s[0]))) continue;
    out.push(s);
  }
  return out;
}

/* ---------------------------- techniques --------------------------- */

const TECHNIQUES = [
  "the ring: the last scene stands exactly where the first one stood, and everything about it is different", "the witness who is wrong: the narrator misreads what the reader can plainly see",
  "the reader knows first: we are told the danger before the hero is", "the three tries, and the third breaks the pattern", "the frame: someone is telling this to someone else, and the listener changes the tale",
  "the object's life: we follow a thing from hand to hand, and the people pass through it", "the same hour twice: one event seen again from the other side of the door",
  "the running joke that turns serious", "the missing piece: one hour of the story is left out, and everybody avoids saying so", "the countdown that everyone can see but one",
  "the letter that arrives too late, or too early", "two threads that never touch until the page they must", "the false ending, and what the morning after shows",
  "the promise in the first line, kept in the last in a way nobody expected", "the list that grows, and whose last item is the story", "the small lie that has to be fed",
  "the silent character whose acts carry the plot", "the rule of the house, broken once", "the swap: two things change places and nobody notices for a long time",
  "the story told by rooms: each door opens on another part of the truth", "the map that is wrong in one place", "the chorus: a street, a kitchen or a flock that comments and is sometimes mistaken",
  "the word nobody will explain until it is needed", "the day told in reverse at its most important hour", "the rival who turns out to want the same thing",
  "the gift given to the wrong person", "the question asked at the start and answered by a gesture", "the storm seen only by what it moves indoors",
  "the borrowed identity that begins to fit", "the hero who is only seen through what they leave behind, until the middle", "the experiment: try, fail, note, try again",
  "the bargain with a hidden clause", "the visitor who must leave by a certain hour", "the thing said in anger that comes true", "the secret kept for a kind reason",
  "the footnotes of a second voice that slowly takes sides", "the lesson learned wrong, then used right", "the search for one thing that keeps finding another",
  "the echo: a sentence spoken three times by three different people", "the scene of pure waiting, in which everything is decided", "the trial, held somewhere absurd, about something that matters",
  "the inheritance nobody wants", "the machine, the recipe or the song that only works when done together", "the night that is longer than it should be",
] as const;

const USES = [
  "played lightly the first time and in earnest the last", "hidden in plain sight from the first page", "used only once, at the moment it hurts", "broken on purpose just before the end",
  "carried by a minor character, not the hero", "turned upside down halfway", "never named or explained", "set against a perfectly ordinary day", "felt through one sense only",
  "used by the hero as a trick, then turned on them", "doubled: it happens to two people who do not know", "slowed until every small step counts", "carried entirely by dialogue once",
  "shown through what is NOT there", "begun as a game", "tied to the weather or the light", "kept so quiet that only a second reading sees it", "let loose at the worst possible time",
] as const;

const SPARKS = [
  "something is delivered to the wrong door", "a kindness is mistaken for a theft", "a thing that never moves has moved", "the hero breaks what they were asked to guard", "someone important is one day early",
  "a boast must now be made good", "a noise stops that has never stopped before", "two promises cannot both be kept", "the hero hides something and then cannot find it", "a stranger already knows the hero's name for something",
  "a small theft with a good reason", "an invitation meant for someone else", "the last one of something is used up", "a door is left open for one minute", "a bet nobody meant",
  "the hero says yes before hearing the question", "something lost years ago is returned, wet", "a rule changes overnight", "the hero is blamed for what they nearly did", "an animal refuses to go home",
  "a repair makes it worse", "somebody stops speaking and will not say why", "a gift must be given back", "the hero is the only one who saw it", "a shortcut", "a name is crossed off a list",
  "the river, the snow or the road brings something in", "a secret is told to the wrong listener", "the hero wants to be left out of it, and is not", "something begins to grow where nothing was planted",
] as const;

const TURNS = [
  "the helper is the cause", "what was wanted is already in the house", "the enemy was guarding, not threatening", "the hero must lose the game to win the friend", "the thing works only when it is given away",
  "the wrong answer opens the right door", "the smallest one was in charge all along", "the danger was an apology", "what was broken was better so", "the hero has been the stranger in somebody else's story",
  "the clue was the hero's own mistake", "staying is braver than going", "the truth is funnier than the secret", "both sides were right about different days", "the treasure is a job that needs doing",
  "the ending happened earlier, and nobody noticed", "the person being rescued does the rescuing", "the price was paid long ago by someone unthanked", "the hero keeps the secret after all", "the thing returns, but not to the one who lost it",
] as const;

/* ------------------------------ birth ------------------------------ */

export interface BookBirth {
  names: string[];
  music: string;
  reason: string;
  techniques: string[];
  use: string;
  spark: string;
  turn: string;
}
export interface BookRefusals {
  names?: string[];
  titles?: string[];
  /** small dresses earlier books wore ("ink-stained") */
  details?: string[];
  /** the things earlier books turned on, and their last images */
  things?: string[];
  endings?: string[];
  /** techniques, sparks and turns that earlier books of the same shelf were told with */
  ways?: string[];
}

export function birthOf(refuse: BookRefusals = {}, r: Rnd = Math.random): BookBirth {
  const ways = new Set<unknown>(refuse.ways ?? []);
  const music = pick(MUSICS, r);
  return {
    names: mintNames(7, r, new Set((refuse.names ?? []).flatMap(nameWords)), music),
    music: music.feel,
    reason: pick(NAME_REASONS, r),
    techniques: draw(TECHNIQUES, 2, r, ways),
    use: pick(USES, r),
    spark: draw(SPARKS, 1, r, ways)[0],
    turn: draw(TURNS, 1, r, ways)[0],
  };
}

export const birthWays = (b: BookBirth): string[] => [...b.techniques, b.spark, b.turn];

/** Spoken once, when a book is born. The visitor's words stand above every line of it. */
export function birthCharter(b: BookBirth, refuse: BookRefusals = {}): string {
  const used = [...new Set((refuse.names ?? []).map((n) => n.trim()).filter(Boolean))].slice(0, 60);
  const titles = (refuse.titles ?? []).filter(Boolean).slice(0, 30);
  return [
    "ONE OF ONE (drawn by chance for this book alone; never printed. Whatever the visitor's own words name or ask for stands above every line here):",
    `- NAMES: a name the visitor spoke is kept exactly. Every other name is newly made for this book. Its music is ${b.music}; people here are ${b.reason}. Names minted for it, to use, to bend to the story's own land and language, or to answer with others of the same music: ${b.names.join(", ")}. In a real country, choose uncommon names that truly belong there.`,
    "- NEVER the first name that comes: not Barnaby, Elara, Lyra, Kael, Luna, Milo, Pip, Finn, Willow, Thistle, Oliver, Aria, Elias, Theo, Hazel or their cousins. No two names in the cast begin alike. No ink-stained or ink-smudged fingers: every book has had them.",
    ...(used.length ? [`- ALREADY WORN by earlier books, so never here (unless the visitor names them): ${used.join(", ")}.`] : []),
    ...(titles.length ? [`- TITLES ALREADY GIVEN, so this one shares neither their words nor their shape: ${titles.map((t) => `“${t}”`).join(", ")}.`] : []),
    ...(refuse.details?.length ? [`- DETAILS EARLIER BOOKS ALREADY WORE, so find this book's own: ${refuse.details.slice(0, 40).join(", ")}.`] : []),
    ...toldLines(refuse),
    `- HOW IT IS TOLD: cross these two ways of telling: (1) ${b.techniques[0]}; (2) ${b.techniques[1]}. They are ${b.use}.`,
    `- WHAT SETS IT MOVING: ${b.spark}. HOW IT TURNS: ${b.turn}. Bend both until they could only happen in this story.`,
    "- If any of this fights the visitor's wish, the form they chose or the reader's age, let it go without a word.",
  ].join("\n");
}

/** the cast's names out of the ledger's lines ("Name — who they are") */
export const castNames = (lines: readonly string[] | undefined): string[] => (lines ?? []).map((l) => l.split(/\s[—–-]\s|[:,(]/)[0].trim())
  /* "the baker" and "a gull" are callings, not names: any book may have a baker */
  .filter((n) => n !== "" && !/^(the|an?|her|his|their|our|my)\s/i.test(n));

/** names in a new cast that were worn before and that the visitor did not ask for */
export function wornNames(cast: readonly string[], refuse: readonly string[], visitorWords: string): string[] {
  const asked = new Set(nameWords(visitorWords));
  const used = new Set(refuse.flatMap(nameWords));
  return cast.filter((c) => nameWords(c).some((w) => !asked.has(w) && (WORN.has(w) || used.has(w))));
}

/** what a room hands back to be refused: names, titles and ways only, short and plain */
export function sanitizeRefusals(raw: unknown): BookRefusals {
  const o = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
  const list = (v: unknown, n: number, max: number) =>
    Array.isArray(v) ? v.filter((x): x is string => typeof x === "string").map((x) => x.replace(/[\r\n"“”{}<>`]/g, " ").replace(/\s+/g, " ").trim().slice(0, max)).filter(Boolean).slice(0, n) : [];
  const known = new Set<string>([...TECHNIQUES, ...SPARKS, ...TURNS]);
  return { names: list(o.names, 150, 40), titles: list(o.titles, 30, 80), details: list(o.details, 40, 32), things: list(o.things, 60, 60), endings: list(o.endings, 12, 260), ways: list(o.ways, 60, 200).filter((w) => known.has(w)) };
}

/** how many ways of telling exist before a single name is chosen */
export const WAYS_OF_TELLING = ((TECHNIQUES.length * (TECHNIQUES.length - 1)) / 2) * USES.length * SPARKS.length * TURNS.length * MUSICS.length * NAME_REASONS.length;
