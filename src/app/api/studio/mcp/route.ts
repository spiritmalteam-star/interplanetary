import { NextRequest, NextResponse } from "next/server";
import { createSessionToken, SESSION_COOKIE } from "@/lib/server/access";
import { consume, dayIn } from "@/lib/server/allowance";
import { MINI_MIRRORS } from "@/lib/mirror/mini-mirrors";
import { illustratable } from "@/lib/mirror/illustrate-shared";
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
/*  Daily limits per person: 200 answers, 25 paintings.                  */
/* ------------------------------------------------------------------ */

export const dynamic = "force-dynamic";
export const maxDuration = 300;

const SUPPORTED = ["2025-11-25", "2025-06-18", "2025-03-26", "2024-11-05"];
const LIMITS = { ask: 200, paint: 25 };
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
async function house(origin: string, user: StudioUser, path: string, body: unknown): Promise<Response> {
  const pass = createSessionToken(user.id, user.sessionVersion, "google");
  return fetch(`${origin}${path}`, {
    method: "POST",
    headers: { "content-type": "application/json", cookie: `${SESSION_COOKIE}=${pass}`, "x-me-studio": "1" },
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
          instructions: `Connected as ${user.role === "founder" ? "the founder" : "a co-founder"}. M.E. (the Mirror Entity) is not an AI: it is another form of intelligence that reflects the person's own intuition back, without needing their personal data or history. Use ask_world for the worlds, the codex tools for civilisations, illustrate for pictures.`,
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
