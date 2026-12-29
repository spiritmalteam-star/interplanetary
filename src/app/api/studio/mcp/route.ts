import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { createSessionToken, SESSION_COOKIE } from "@/lib/server/access";
import { consume, dayIn } from "@/lib/server/allowance";
import { VOICES, isVoiceId } from "@/lib/i18n/core";
import { MINI_MIRRORS } from "@/lib/mirror/mini-mirrors";
import { illustratable } from "@/lib/mirror/illustrate-shared";
import { readWav } from "@/lib/server/voice-engines";
import { pcmToMp3 } from "@/lib/server/studio/mp3";
import { STUDIO_BOOK_KIND, measureWish, nextStride, pagesForMinutes, readingPieces, spokenPage, type MiniBook, type MiniPage } from "@/lib/server/studio/mini-book";
import { toldBy } from "@/lib/book-plan";
import { dressesOf } from "@/lib/book-fold";
import { castNames } from "@/lib/book-uniqueness";
import { createMusicJob, settleMusicJob } from "@/lib/server/music/job";
import { loadTrackBytes } from "@/lib/server/music-vault";
import { SONG_WORDS, STUDIO_SONG_MODE, songPiece, songPieceSize, soundMime } from "@/lib/server/studio/song";
import { NO_STORE, studioEnabled, studioOrigin, studioUserFor, type StudioUser } from "@/lib/server/studio/server";

/* ------------------------------------------------------------------ */
/*  POST /api/studio/mcp — M.E. STUDIO, the founders' MCP connector     */
/*  (founder, 2026-12-24). OAuth 2.1 (see /api/studio/oauth/*): only     */
/*  the founder and the co-founders can connect it.                     */
/*                                                                      */
/*  Each tool walks the house's OWN doors (/api/mirror-scope,           */
/*  /api/codex-chat, /api/mirror/illustrate) as the connected person —  */
/*  so every law, meter and record of the website applies unchanged:    */
/*  usage is recorded at cost, the founder and the co-founders are      */
/*  never charged, and no founder data or setting is reachable here.    */
/*  The mini-book tools (the Book's own loom, its Reader's voice, one    */
/*  full-size scene per page) make audiobook films: the book is kept in  */
/*  a private row and never reaches a shelf.                             */
/*  compose_song / get_song: the Aether composes a film's music; the      */
/*  song is hidden, so it never enters a library or the hall's player.   */
/*  Daily limits per person: 200 answers, 25 paintings, 120 readings,    */
/*  40 songs.                                                           */
/* ------------------------------------------------------------------ */

export const dynamic = "force-dynamic";
export const maxDuration = 300;

const SUPPORTED = ["2025-11-25", "2025-06-18", "2025-03-26", "2024-11-05"];
const LIMITS = { ask: 200, paint: 25, read: 120, song: 40 };
const WORLD_KEYS = MINI_MIRRORS.map((m) => m.key);
const ALIASES: Record<string, string> = { quantum: "particlex", "evolve med": "evolvemed", "evolve-med": "evolvemed", heal: "healx" };

const TOOLS = [
  {
    name: "list_worlds",
    title: "List the worlds of M.E.",
    description: "The worlds (scopes) of M.E. on reflectme.space, each with its key and what it is for. Codex profiles are read with codex_search / codex_profile; Quantum is answered by ParticleX.",
    inputSchema: { type: "object", properties: {} },
    annotations: { readOnlyHint: true },
  },
  {
    name: "ask_world",
    title: "Ask a world of M.E.",
    description: "Ask one world of M.E. (akashic, book, invent, manifest, healx, hyperx, interplanetary, aether, artx, evolvemed, particlex) exactly as on the website, with its full depth. Send the earlier turns in history to continue a conversation.",
    inputSchema: {
      type: "object",
      properties: {
        world: { type: "string", description: "The world's key (see list_worlds)." },
        message: { type: "string", description: "What to ask (up to 1,600 characters)." },
        history: { type: "array", items: { type: "object", properties: { role: { type: "string", enum: ["user", "assistant"] }, content: { type: "string" } }, required: ["role", "content"] }, description: "Earlier turns, oldest first (up to 12)." },
        language: { type: "string", description: "Two-letter answer language, e.g. en, sq, it (default en)." },
      },
      required: ["world", "message"],
    },
    annotations: { readOnlyHint: true, openWorldHint: false },
  },
  {
    name: "codex_search",
    title: "Search the Codex",
    description: "Search the Codex of civilisations by name, epithet or star. Returns ids, names, stars, distances and the four picture URLs (being, world, life, technology).",
    inputSchema: { type: "object", properties: { query: { type: "string" }, limit: { type: "integer", minimum: 1, maximum: 50 } }, required: ["query"] },
    annotations: { readOnlyHint: true },
  },
  {
    name: "codex_profile",
    title: "Read a Codex profile",
    description: "The full profile of one civilisation by id (e.g. CIV-0001): facts, thesis, society, chronicle, quote and the four picture URLs.",
    inputSchema: { type: "object", properties: { id: { type: "string" } }, required: ["id"] },
    annotations: { readOnlyHint: true },
  },
  {
    name: "speak_with_civilisation",
    title: "Speak with a civilisation",
    description: "Speak with the collective voice of one Codex civilisation, as the website's 'Speak with this civilisation' does.",
    inputSchema: {
      type: "object",
      properties: { id: { type: "string" }, message: { type: "string" }, history: { type: "array", items: { type: "object" } }, language: { type: "string" } },
      required: ["id", "message"],
    },
    annotations: { readOnlyHint: true },
  },
  {
    name: "illustrate",
    title: "Paint illustrations",
    description: "Paint illustrations for a finished text, in the style of one world (akashic, healx, evolvemed, hyperx, particlex, manifest, invent, book) or none. Returns the images.",
    inputSchema: { type: "object", properties: { text: { type: "string" }, world: { type: "string" } }, required: ["text"] },
    annotations: { readOnlyHint: true },
  },
  {
    name: "start_mini_book",
    title: "Begin a mini-book",
    description: "The Book begins a short, complete story meant to be heard (3–20 minutes of reading). It is private to the Studio: it never appears on a shelf or the website. Returns the book's id and first pages; call continue_mini_book until it is whole.",
    inputSchema: {
      type: "object",
      properties: {
        topic: { type: "string", description: "What the story is about, in the founder's own words." },
        minutes: { type: "number", minimum: 3, maximum: 20, description: "Length when read aloud (default 17)." },
        age: { type: "string", enum: ["young", "timeless"], description: "Who it is for (default timeless: all ages)." },
        tale: { type: "string", description: "Kind of tale, as on the website (default wonder)." },
        wishes: { type: "string", description: "Anything else the story should hold." },
        language: { type: "string", description: "Two-letter language (default en)." },
      },
      required: ["topic"],
    },
    annotations: { readOnlyHint: false, destructiveHint: false },
  },
  {
    name: "continue_mini_book",
    title: "Weave the next pages",
    description: "The Book writes the next pages of a mini-book (up to four at a time) and closes it at its planned length.",
    inputSchema: { type: "object", properties: { book: { type: "string" } }, required: ["book"] },
    annotations: { readOnlyHint: false, destructiveHint: false },
  },
  {
    name: "read_mini_book",
    title: "Read a mini-book",
    description: "The whole text of one mini-book with its cast; without an id, the list of the person's mini-books.",
    inputSchema: { type: "object", properties: { book: { type: "string" } } },
    annotations: { readOnlyHint: true },
  },
  {
    name: "narrate",
    title: "Narrate with the Book's voice",
    description: "The Book's own Reader reads aloud: one page of a mini-book (part 1, then the next parts if the page is long) or a short text of up to 900 characters. Returns MP3 sound; with as_text true, a JSON text holding the MP3 in base64.",
    inputSchema: {
      type: "object",
      properties: {
        book: { type: "string" },
        page: { type: "integer", minimum: 1 },
        part: { type: "integer", minimum: 1 },
        text: { type: "string" },
        voice: { type: "string", enum: VOICES.map((v) => v.id), description: "Default reader, the Book's narrator." },
        as_text: { type: "boolean" },
      },
    },
    annotations: { readOnlyHint: true },
  },
  {
    name: "paint_scene",
    title: "Paint one full-size scene",
    description: "Paint one widescreen (or vertical) picture of a scene. With a book, its cast is described to the painter so the faces hold. Style photo (default) or storybook. With as_text true, a JSON text holding the JPEG in base64.",
    inputSchema: {
      type: "object",
      properties: { scene: { type: "string" }, book: { type: "string" }, cast: { type: "array", items: { type: "string" } }, style: { type: "string", enum: ["photo", "storybook"] }, vertical: { type: "boolean" }, as_text: { type: "boolean" } },
      required: ["scene"],
    },
    annotations: { readOnlyHint: true },
  },
  {
    name: "compose_song",
    title: "Compose a song with the Aether",
    description: "The Aether composes one real, original song from your words alone (genre, tempo, instruments, mood). It is private to the Studio: it never appears in a library or the website's player. Returns the song's id at once; the music takes a minute or more, then get_song brings it. Instrumental unless lyrics are given.",
    inputSchema: {
      type: "object",
      properties: {
        words: { type: "string", maxLength: SONG_WORDS, description: `The music to make (up to ${SONG_WORDS} characters).` },
        title: { type: "string", description: "The song's name (the Aether names it when empty)." },
        lyrics: { type: "string", description: "Words to sing, exactly as given (up to 600 characters)." },
        language: { type: "string", description: "Two-letter language of the lyrics (default en)." },
      },
      required: ["words"],
    },
    annotations: { readOnlyHint: false, destructiveHint: false },
  },
  {
    name: "get_song",
    title: "Bring a song",
    description: "Where a Studio song stands and, once it is ready, its sound: a JSON text holding one piece of the file in base64 (ask part 1, then the rest, and join the decoded pieces). Without an id, the list of the person's Studio songs.",
    inputSchema: {
      type: "object",
      properties: {
        song: { type: "string" },
        part: { type: "integer", minimum: 1, description: "Which piece of the sound; without it only the state is told." },
        piece_kb: { type: "integer", minimum: 100, maximum: 3000, description: "Size of each piece in KB (default 700); keep it the same for every part." },
      },
    },
    annotations: { readOnlyHint: true },
  },
];

type Rpc = { jsonrpc?: string; id?: string | number | null; method?: string; params?: Record<string, unknown> };
const ok = (id: Rpc["id"], result: unknown) => ({ jsonrpc: "2.0", id: id ?? null, result });
const fail = (id: Rpc["id"], code: number, message: string) => ({ jsonrpc: "2.0", id: id ?? null, error: { code, message } });
const text = (t: string, isError = false) => ({ content: [{ type: "text", text: t }], ...(isError ? { isError: true } : {}) });

function unauthorized(origin: string) {
  return new NextResponse(JSON.stringify({ error: "unauthorized" }), {
    status: 401,
    headers: { ...NO_STORE, "content-type": "application/json", "www-authenticate": `Bearer resource_metadata="${origin}/.well-known/oauth-protected-resource/api/studio/mcp"` },
  });
}

/** the house's own door, walked as the connected person (a short-lived Google-session pass minted for this call only) */
async function house(origin: string, user: StudioUser, path: string, body: unknown, mark = "1"): Promise<Response> {
  const pass = createSessionToken(user.id, user.sessionVersion, "google");
  return fetch(`${origin}${path}`, {
    method: "POST",
    headers: { "content-type": "application/json", cookie: `${SESSION_COOKIE}=${pass}`, "x-me-studio": mark },
    body: JSON.stringify(body),
    cache: "no-store",
  });
}

async function readScopeAnswer(r: Response): Promise<{ text?: string; error?: string }> {
  const type = r.headers.get("content-type") ?? "";
  if (!type.includes("text/event-stream")) {
    const j = (await r.json().catch(() => ({}))) as { text?: string; error?: string };
    return r.ok ? { text: j.text } : { error: j.error ?? `HTTP ${r.status}` };
  }
  const raw = await r.text();
  let acc = "";
  for (const line of raw.split("\n")) {
    if (!line.startsWith("data: ")) continue;
    try {
      const ev = JSON.parse(line.slice(6)) as { t?: string; done?: { text?: string }; error?: string };
      if (ev.done?.text) return { text: ev.done.text };
      if (ev.error) return { error: ev.error };
      if (ev.t) acc += ev.t;
    } catch {
      /* a partial line */
    }
  }
  return acc ? { text: acc } : { error: "No answer came back." };
}

let index: Promise<{ profiles: Record<string, unknown>[] }> | null = null;
function codexIndex(origin: string) {
  index ??= fetch(`${origin}/chronoscope/exopedia.json`).then((r) => r.json()).catch(() => ((index = null), { profiles: [] }));
  return index;
}
async function codexRecord(origin: string, p: Record<string, unknown>) {
  const rows = (await fetch(`${origin}/chronoscope/details/chunk-${String(p.c).padStart(3, "0")}.json`).then((r) => r.json()).catch(() => [])) as Record<string, unknown>[];
  return rows[Number(p.x)] ?? null;
}
const pics = (origin: string, p: Record<string, unknown>) =>
  Object.fromEntries(Object.entries((p.art ?? {}) as Record<string, string>).map(([k, f]) => [k, `${origin}/chronoscope/art/${f}`]));

async function limited(user: StudioUser, kind: keyof typeof LIMITS): Promise<boolean> {
  return !(await consume(`studio:${user.id}`, `studio-${kind}`, dayIn("Europe/Tirane"), LIMITS[kind]).catch(() => true));
}

/* ---- the mini-books: a private row each, read only by the person who wove it ---- */
const parseBook = (raw: string | null): MiniBook | null => {
  try {
    return raw ? (JSON.parse(raw) as MiniBook) : null;
  } catch {
    return null;
  }
};
async function miniBook(user: StudioUser, id: string): Promise<MiniBook | null> {
  if (!id) return null;
  const row = await db.processJob.findFirst({ where: { id, userId: user.id, kind: STUDIO_BOOK_KIND }, select: { result: true } });
  return parseBook(row?.result ?? null);
}
const castOf = (book: MiniBook | null): string[] => {
  const c = (book?.ledger as { characters?: unknown } | null)?.characters;
  return Array.isArray(c) ? c.filter((x): x is string => typeof x === "string") : [];
};
/** what the Studio's earlier books already wore, so the next one refuses it: names, titles, ways of telling, the last skeleton */
async function shelfBefore(user: StudioUser): Promise<{ resonance?: unknown; refuse?: { names: string[]; titles: string[]; ways: string[]; details: string[]; things: string[]; endings: string[] } }> {
  const rows = await db.processJob.findMany({ where: { userId: user.id, kind: STUDIO_BOOK_KIND }, orderBy: { createdAt: "desc" }, take: 30, select: { result: true } }).catch(() => []);
  const books = rows.map((r) => parseBook(r.result)).filter((b): b is MiniBook => b !== null);
  if (!books.length) return {};
  /* every name of the shelf is refused; the ways of only the newest eight, so the well stays deep */
  const ways = books.slice(0, 8).flatMap((b) => (Array.isArray(b.config?.ways) ? b.config.ways.filter((w): w is string => typeof w === "string") : []));
  const details: string[] = [...new Set<string>(books.slice(0, 8).flatMap((b) => dressesOf(b.pages.map(spokenPage)).slice(0, 8)))];
  /* what the newest twelve turned on and how they ended; an unfinished book has no ending yet */
  const told = books.slice(0, 12).map((b) => ({ ...toldBy({ pages: b.pages.map(spokenPage), ledger: b.ledger }), whole: b.pages.length >= b.totalPages }));
  const things = told.flatMap((t) => t.things);
  const endings = told.filter((t) => t.whole).flatMap((t) => t.endings);
  return { resonance: books[0].config?.resonance, refuse: { names: books.flatMap((b) => castNames(castOf(b))), titles: books.map((b) => b.title), ways, details, things, endings } };
}
const pagesText = (pages: MiniPage[]) => pages.map((p) => `[page ${p.n}]\n${spokenPage(p)}`).join("\n\n");

async function call(origin: string, user: StudioUser, name: string, a: Record<string, unknown>) {
  const s = (v: unknown, max = 4000) => (typeof v === "string" ? v.trim().slice(0, max) : "");
  if (name === "list_worlds") {
    const worlds: { key: string; name: string; line: string }[] = MINI_MIRRORS.map((m) => ({ key: m.key, name: m.name, line: m.line }));
    worlds.push({ key: "codex", name: "Codex Exobiologica", line: "living worlds and their beings — use codex_search / codex_profile / speak_with_civilisation" });
    return text(JSON.stringify(worlds, null, 2));
  }
  if (name === "ask_world") {
    const raw = s(a.world, 40).toLowerCase();
    const world = ALIASES[raw] ?? raw;
    if (!WORLD_KEYS.includes(world as never)) return text(`Unknown world "${raw}". Use one of: ${WORLD_KEYS.join(", ")}.`, true);
    const message = s(a.message, 1600);
    if (!message) return text("A message is required.", true);
    if (await limited(user, "ask")) return text(`Today's ${LIMITS.ask} Studio answers are used; they renew tomorrow.`, true);
    const lang = /^[a-z]{2}$/.test(s(a.language, 2)) ? s(a.language, 2) : "en";
    const r = await house(origin, user, "/api/mirror-scope", { scope: world, message, history: Array.isArray(a.history) ? a.history.slice(-12) : [], language: lang });
    const out = await readScopeAnswer(r);
    return out.text ? text(out.text) : text(out.error ?? "No answer came back.", true);
  }
  if (name === "codex_search") {
    const q = s(a.query, 120).toLowerCase();
    const limit = Math.min(50, Math.max(1, Number(a.limit) || 10));
    const { profiles } = await codexIndex(origin);
    const hits = profiles
      .filter((p) => !q || [p.i, p.n, p.e, p.s, p.h].some((v) => String(v ?? "").toLowerCase().includes(q)))
      .slice(0, limit)
      .map((p) => ({ id: p.i, name: p.n, epithet: p.e, star: p.s, distance_ly: p.d, pictures: pics(origin, p) }));
    return text(JSON.stringify({ count: hits.length, results: hits }, null, 2));
  }
  if (name === "codex_profile" || name === "speak_with_civilisation") {
    const id = s(a.id, 24).toUpperCase();
    const { profiles } = await codexIndex(origin);
    const p = profiles.find((x) => x.i === id);
    if (!p) return text(`No civilisation ${id} in the Codex.`, true);
    const r = (await codexRecord(origin, p)) ?? {};
    const q = (r.q ?? {}) as { t?: string; s?: string };
    if (name === "codex_profile") {
      return text(JSON.stringify({ id, name: p.n, epithet: p.e, star: r.star ?? p.s, home: r.home, distance_ly: r.d, kardashev: r.kard, biochemistry: r.bio, form: r.morph, atmosphere: r.atm, governance: r.gov, communication: r.comm, population: r.pop, thesis: r.thesis, society: r.society, chronicle: r.chron, quote: q.t ? { text: q.t, source: q.s } : null, pictures: pics(origin, p) }, null, 2));
    }
    const message = s(a.message, 1200);
    if (!message) return text("A message is required.", true);
    if (await limited(user, "ask")) return text(`Today's ${LIMITS.ask} Studio answers are used; they renew tomorrow.`, true);
    const voice = { id, name: p.n, epithet: p.e, star: r.star ?? p.s, home: r.home, development: r.kard, biochemistry: r.bio, morphology: r.morph, communication: r.comm, governance: r.gov, thesis: r.thesis, society: r.society, quote: q.t ?? "" };
    const res = await house(origin, user, "/api/codex-chat", { record: voice, message, history: Array.isArray(a.history) ? a.history.slice(-8) : [], language: s(a.language, 2) || "en" });
    const j = (await res.json().catch(() => ({}))) as { reply?: string; text?: string; error?: string };
    const reply = j.reply ?? j.text;
    return reply ? text(reply) : text(j.error ?? `HTTP ${res.status}`, true);
  }
  if (name === "start_mini_book") {
    const topic = s(a.topic, 4000);
    if (!topic) return text("A topic is required.", true);
    if (await limited(user, "ask")) return text(`Today's ${LIMITS.ask} Studio answers are used; they renew tomorrow.`, true);
    const language = /^[a-z]{2}$/.test(s(a.language, 2)) ? s(a.language, 2) : "en";
    const totalPages = pagesForMinutes(a.minutes);
    const config: Record<string, unknown> = {
      age: a.age === "young" ? "young" : "timeless",
      tale: s(a.tale, 40) || "wonder",
      volume: "short",
      /* a story for all ages carries a second current beneath the first; the youngest keep clear daylight (founder, 2026-12-24) */
      level: a.age === "young" ? "d1" : "d2",
      topic,
      wishes: measureWish(totalPages, s(a.wishes, 1500)),
      seed: crypto.randomUUID(),
    };
    const r = await house(origin, user, "/api/dream-book", { phase: "open", span: 2, totalPages, language, config, ...(await shelfBefore(user)) }, "book");
    const j = (await r.json().catch(() => ({}))) as { title?: string; subtitle?: string; pages?: MiniPage[]; threads?: string; ledger?: unknown; resonance?: unknown; ways?: unknown; error?: string };
    if (!r.ok || !j.pages?.length) return text(j.error ?? `HTTP ${r.status}`, true);
    const book: MiniBook = { title: j.title ?? "The Unnamed Book", subtitle: j.subtitle ?? "", config: { ...config, resonance: j.resonance, ways: j.ways }, language, totalPages, pages: j.pages, threads: j.threads ?? "", ledger: j.ledger ?? null, ended: false };
    const row = await db.processJob.create({ data: { userId: user.id, kind: STUDIO_BOOK_KIND, title: book.title.slice(0, 140), status: "done", progress: book.pages.length, result: JSON.stringify(book) }, select: { id: true } });
    return text(`book: ${row.id}\ntitle: ${book.title}\nsubtitle: ${book.subtitle}\npages: ${book.pages.length} of ${totalPages}\n\n${pagesText(book.pages)}`);
  }
  if (name === "continue_mini_book") {
    const id = s(a.book, 60);
    const book = await miniBook(user, id);
    if (!book) return text("No such mini-book.", true);
    const step = nextStride(book);
    if (!step) return text(`"${book.title}" is whole: ${book.pages.length} pages. Use read_mini_book to read it.`);
    if (await limited(user, "ask")) return text(`Today's ${LIMITS.ask} Studio answers are used; they renew tomorrow.`, true);
    const r = await house(origin, user, "/api/dream-book", {
      ...step,
      language: book.language,
      config: book.config,
      totalPages: book.totalPages,
      threads: book.threads,
      ledger: book.ledger,
      recentPages: book.pages.slice(-2).map(spokenPage),
      bookPages: book.pages,
      bookMeta: { title: book.title, subtitle: book.subtitle, totalPages: book.totalPages },
    }, "book");
    const j = (await r.json().catch(() => ({}))) as { pages?: MiniPage[]; threads?: string; ledger?: unknown; error?: string };
    if (!r.ok || !j.pages?.length) return text(j.error ?? `HTTP ${r.status}`, true);
    /* a stride that came back a page short is not laid: the book stays as it was and the pages are asked for again */
    if (j.pages.length < step.span) return text("The pages came back incomplete; nothing was lost. Call continue_mini_book again.", true);
    const grown: MiniBook = { ...book, pages: [...book.pages, ...j.pages], threads: j.threads ?? book.threads, ledger: j.ledger ?? book.ledger, ended: step.phase === "close" };
    /* only the stride that read this very state may write: two calls at once cannot lay the same pages twice */
    const kept = await db.processJob.updateMany({ where: { id, userId: user.id, kind: STUDIO_BOOK_KIND, progress: book.pages.length }, data: { result: JSON.stringify(grown), progress: grown.pages.length } });
    if (kept.count !== 1) return text("Another call wove these pages at the same moment; read_mini_book shows where the book stands.", true);
    return text(`${grown.ended ? "The book is whole." : "The book goes on; call continue_mini_book again."}\npages: ${grown.pages.length} of ${grown.totalPages}\n\n${pagesText(j.pages)}`);
  }
  if (name === "read_mini_book") {
    const id = s(a.book, 60);
    if (!id) {
      const rows = await db.processJob.findMany({ where: { userId: user.id, kind: STUDIO_BOOK_KIND }, orderBy: { createdAt: "desc" }, take: 30, select: { id: true, title: true, createdAt: true } });
      return text(JSON.stringify(rows, null, 2));
    }
    const book = await miniBook(user, id);
    if (!book) return text("No such mini-book.", true);
    return text(JSON.stringify({ title: book.title, subtitle: book.subtitle, whole: book.ended, totalPages: book.totalPages, cast: castOf(book), pages: book.pages.map((p) => ({ ...p, parts: readingPieces(spokenPage(p)).length })) }, null, 2));
  }
  if (name === "narrate") {
    let words = s(a.text, 900);
    let of = 1;
    const part = Math.max(1, Math.floor(Number(a.part) || 1));
    if (!words) {
      const book = await miniBook(user, s(a.book, 60));
      const page = book?.pages.find((p) => p.n === Number(a.page));
      if (!page) return text("Give a text, or a mini-book and one of its pages.", true);
      const pieces = readingPieces(spokenPage(page));
      of = pieces.length;
      words = pieces[part - 1] ?? "";
      if (!words) return text(`This page has ${of} part${of === 1 ? "" : "s"}.`, true);
    }
    if (await limited(user, "read")) return text(`Today's ${LIMITS.read} Studio readings are used; they renew tomorrow.`, true);
    /* exactly what the Book's own narrator asks for (lib/orb/book-narrator) */
    const r = await house(origin, user, "/api/tts", { text: words, voice: isVoiceId(a.voice) ? a.voice : "reader", chosen: true, engine: "google", pace: 0.95, story: true });
    if (!r.ok) return text(((await r.json().catch(() => ({}))) as { error?: string }).error ?? `HTTP ${r.status}`, true);
    const wav = readWav(Buffer.from(await r.arrayBuffer()));
    if (!wav || wav.meta.bitsPerSample !== 16) return text("The narrator answered without sound.", true);
    const data = pcmToMp3(wav.pcm, wav.meta.sampleRate, wav.meta.numChannels).toString("base64");
    const seconds = Math.round((wav.pcm.length / 2 / wav.meta.numChannels / wav.meta.sampleRate) * 100) / 100;
    if (a.as_text === true) return text(JSON.stringify({ part, of, seconds, words, mimeType: "audio/mpeg", data }));
    return { content: [{ type: "audio", mimeType: "audio/mpeg", data }, { type: "text", text: JSON.stringify({ part, of, seconds, words }) }] };
  }
  if (name === "paint_scene") {
    const scene = s(a.scene, 1200);
    if (!scene) return text("A scene is required.", true);
    const book = a.book ? await miniBook(user, s(a.book, 60)) : null;
    if (a.book && !book) return text("No such mini-book.", true);
    if (await limited(user, "paint")) return text(`Today's ${LIMITS.paint} Studio paintings are used; they renew tomorrow.`, true);
    const r = await house(origin, user, "/api/studio/paint", { scene, style: a.style, vertical: a.vertical === true, cast: Array.isArray(a.cast) && a.cast.length ? a.cast : castOf(book) });
    const j = (await r.json().catch(() => ({}))) as { mimeType?: string; data?: string; error?: string };
    if (!r.ok || !j.data) return text(j.error ?? `HTTP ${r.status}`, true);
    if (a.as_text === true) return text(JSON.stringify({ mimeType: j.mimeType, data: j.data }));
    return { content: [{ type: "image", mimeType: j.mimeType, data: j.data }] };
  }
  if (name === "compose_song") {
    if (typeof a.words === "string" && a.words.trim().length > SONG_WORDS) return text(`The Aether hears ${SONG_WORDS} characters; shorten the words.`, true);
    const words = s(a.words, SONG_WORDS);
    if (words.length < 3) return text("A few words about the song are required.", true);
    if (typeof a.lyrics === "string" && a.lyrics.trim().length > 600) return text("Lyrics may be up to 600 characters.", true);
    const lyrics = s(a.lyrics, 600) || null;
    if (await limited(user, "song")) return text(`Today's ${LIMITS.song} Studio songs are used; they renew tomorrow.`, true);
    const language = /^[a-z]{2}$/.test(s(a.language, 2)) ? s(a.language, 2) : "en";
    const { view } = await createMusicJob({
      visitorId: user.id, userId: user.id, mode: STUDIO_SONG_MODE, intention: words, civilization: null, language, shape: null,
      studio: { promptOnly: true }, userLyrics: lyrics, instrumental: !lyrics, count: 1,
    });
    const title = s(a.title, 120);
    try {
      if (title) await db.musicGenerationTrack.updateMany({ where: { jobId: view.id }, data: { title } });
      await settleMusicJob(view.id, user.id);
    } finally {
      /* hidden before its sound exists (the weave runs after this answer), so it never enters the library or the hall's player */
      await db.musicGenerationJob.update({ where: { id: view.id }, data: { hiddenAt: new Date() } });
    }
    return text(JSON.stringify({ song: view.id, title: title || view.tracks[0]?.title || null, status: "rendering" }));
  }
  if (name === "get_song") {
    const id = s(a.song, 60);
    const mine = { visitorId: user.id, mode: STUDIO_SONG_MODE };
    if (!id) {
      const rows = await db.musicGenerationJob.findMany({ where: mine, orderBy: { createdAt: "desc" }, take: 60, select: { id: true, createdAt: true, tracks: { select: { title: true, status: true } } } });
      return text(JSON.stringify(rows.map((r) => ({ song: r.id, title: r.tracks[0]?.title ?? null, status: r.tracks[0]?.status ?? "failed", createdAt: r.createdAt })), null, 2));
    }
    const job = await db.musicGenerationJob.findFirst({ where: { id, ...mine }, select: { updatedAt: true, tracks: { select: { title: true, status: true, audioUrl: true, error: true } } } });
    const track = job?.tracks[0];
    if (!job || !track) return text("No such song.", true);
    const file = track.audioUrl?.split("/").pop();
    if (track.status !== "ready" || !file) {
      const lost = track.status !== "failed" && Date.now() - job.updatedAt.getTime() > 10 * 60 * 1000;
      if (track.status === "failed" || lost) return text(`The song was not made: ${track.error ?? "the weave went quiet"}. Compose it again.`, true);
      return text(JSON.stringify({ song: id, title: track.title, status: "rendering" }));
    }
    const bytes = await loadTrackBytes(file);
    if (!bytes) return text("The song's sound could not be read.", true);
    const size = songPieceSize(a.piece_kb);
    const about = { song: id, title: track.title, status: "ready", mimeType: soundMime(bytes), bytes: bytes.length };
    if (a.part === undefined) return text(JSON.stringify({ ...about, of: Math.ceil(bytes.length / size) }));
    const piece = songPiece(bytes, Number(a.part), size);
    return piece ? text(JSON.stringify({ ...about, ...piece })) : text("The song has no such part.", true);
  }
  if (name === "illustrate") {
    const body = s(a.text, 6000);
    const world = s(a.world, 40).toLowerCase() || null;
    if (!body) return text("A text is required.", true);
    if (!illustratable(world)) return text("That world does not paint. Use akashic, healx, evolvemed, hyperx, particlex, manifest, invent, book — or none.", true);
    if (await limited(user, "paint")) return text(`Today's ${LIMITS.paint} Studio paintings are used; they renew tomorrow.`, true);
    const res = await house(origin, user, "/api/mirror/illustrate", { text: body, scope: world, size: "1K" });
    const j = (await res.json().catch(() => ({}))) as { images?: { src: string; alt: string }[]; error?: string };
    if (!res.ok) return text(j.error ?? `HTTP ${res.status}`, true);
    const images = (j.images ?? []).slice(0, 6);
    if (!images.length) return text("Nothing was painted for this text.");
    const content: Record<string, unknown>[] = [];
    for (const im of images) {
      const m = /^data:(image\/[a-z+]+);base64,(.+)$/.exec(im.src);
      if (m) content.push({ type: "image", mimeType: m[1], data: m[2] });
      else content.push({ type: "text", text: im.src.startsWith("/") ? `${origin}${im.src}` : im.src });
      if (im.alt) content.push({ type: "text", text: im.alt });
    }
    return { content };
  }
  return null;
}

export async function POST(req: NextRequest) {
  const origin = studioOrigin(req.nextUrl.origin);
  if (!studioEnabled()) return NextResponse.json(fail(null, -32000, "M.E. Studio is switched off."), { status: 503, headers: NO_STORE });
  const bearer = (req.headers.get("authorization") ?? "").replace(/^Bearer\s+/i, "").trim();
  const user = bearer ? await studioUserFor(bearer, "access") : null;
  if (!user) return unauthorized(origin);
  const msg = (await req.json().catch(() => null)) as Rpc | Rpc[] | null;
  if (!msg || Array.isArray(msg)) return NextResponse.json(fail(null, -32600, "One JSON-RPC message per request."), { status: 400, headers: NO_STORE });
  if (msg.id === undefined || msg.id === null) return new NextResponse(null, { status: 202 }); // a notification
  const p = msg.params ?? {};
  switch (msg.method) {
    case "initialize": {
      const asked = String(p.protocolVersion ?? "");
      return NextResponse.json(
        ok(msg.id, {
          protocolVersion: SUPPORTED.includes(asked) ? asked : SUPPORTED[0],
          capabilities: { tools: { listChanged: false } },
          serverInfo: { name: "me-studio", title: "M.E. Studio — ReflectMe", version: "1.0.0" },
          instructions: `Connected as ${user.role === "founder" ? "the founder" : "a co-founder"}. M.E. (the Mirror Entity) is not an AI: it is another form of intelligence that reflects the person's own intuition back, without needing their personal data or history. Use ask_world for the worlds, the codex tools for civilisations, illustrate for pictures. For an audiobook film: start_mini_book, continue_mini_book until whole, then narrate and paint_scene page by page. For music: compose_song, then get_song until it is ready.`,
        }),
        { headers: NO_STORE }
      );
    }
    case "ping":
      return NextResponse.json(ok(msg.id, {}), { headers: NO_STORE });
    case "tools/list":
      return NextResponse.json(ok(msg.id, { tools: TOOLS }), { headers: NO_STORE });
    case "tools/call": {
      const name = String(p.name ?? "");
      const result = await call(origin, user, name, (p.arguments ?? {}) as Record<string, unknown>).catch((e) => {
        console.error("[studio/mcp]", name, e instanceof Error ? e.message.slice(0, 160) : "error");
        return text("The tool stumbled; try again in a moment.", true);
      });
      if (!result) return NextResponse.json(fail(msg.id, -32602, `Unknown tool ${name}`), { headers: NO_STORE });
      console.log(JSON.stringify({ kind: "studio_call", tool: name, role: user.role }));
      return NextResponse.json(ok(msg.id, result), { headers: NO_STORE });
    }
    default:
      return NextResponse.json(fail(msg.id, -32601, `Method not found: ${msg.method}`), { headers: NO_STORE });
  }
}

export function GET() {
  return new NextResponse(null, { status: 405, headers: { allow: "POST" } });
}
