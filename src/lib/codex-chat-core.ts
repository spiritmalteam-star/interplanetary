/* ------------------------------------------------------------------ */
/*  SPEAK WITH A CIVILIZATION — the pure core (no I/O, unit-tested).   */
/*                                                                     */
/*  The Interplanetary Codex is a body of speculative, fictional lore. */
/*  This builds the single voice a visitor may address: the collective */
/*  ENERGY of one record — never a person, never a claim about the     */
/*  real universe. It is written ONLY from that record's own fields    */
/*  (each bounded), so it can never invent a world the Codex lacks.    */
/* ------------------------------------------------------------------ */

const FIELD_MAX = 600;
export const HISTORY_MAX = 8;
export const HISTORY_TURN_MAX = 700;
export const MESSAGE_MAX = 1200;

export interface CivVoiceRecord {
  id: string;
  name: string;
  epithet: string;
  star: string;
  home: string;
  development: string;
  biochemistry: string;
  morphology: string;
  communication: string;
  governance: string;
  thesis: string;
  society: string;
  quote: string;
}

const str = (v: unknown, max = FIELD_MAX): string =>
  typeof v === "string" ? v.replace(/\s+/g, " ").trim().slice(0, max) : "";

/** accept only the record's own known fields, each bounded; null when it is not a record */
export function sanitizeRecord(raw: unknown): CivVoiceRecord | null {
  if (!raw || typeof raw !== "object") return null;
  const r = raw as Record<string, unknown>;
  const id = str(r.id, 24);
  const name = str(r.name, 160);
  if (!/^[A-Za-z0-9-]{3,24}$/.test(id) || !name) return null;
  return {
    id,
    name,
    epithet: str(r.epithet, 200),
    star: str(r.star, 200),
    home: str(r.home, 200),
    development: str(r.development, 120),
    biochemistry: str(r.biochemistry, 120),
    morphology: str(r.morphology),
    communication: str(r.communication, 300),
    governance: str(r.governance, 200),
    thesis: str(r.thesis),
    society: str(r.society),
    quote: str(r.quote, 300),
  };
}

export interface Turn {
  role: "user" | "assistant";
  content: string;
}

export function sanitizeHistory(raw: unknown): Turn[] {
  if (!Array.isArray(raw)) return [];
  const out: Turn[] = [];
  for (const item of raw.slice(-HISTORY_MAX)) {
    if (!item || typeof item !== "object") continue;
    const rec = item as { role?: unknown; text?: unknown };
    const text = typeof rec.text === "string" ? rec.text.trim().slice(0, HISTORY_TURN_MAX) : "";
    if (!text) continue;
    out.push({ role: rec.role === "assistant" ? "assistant" : "user", content: text });
  }
  while (out.length > 0 && out[0].role !== "user") out.shift();
  return out;
}

export function cleanMessage(raw: unknown): string {
  return typeof raw === "string" ? raw.trim().slice(0, MESSAGE_MAX) : "";
}

export function buildCivilizationPrompt(rec: CivVoiceRecord, languageName = "English"): string {
  const facts = [
    ["Name", rec.name],
    ["Epithet", rec.epithet],
    ["Star system", rec.star],
    ["Homeworld", rec.home],
    ["Development", rec.development],
    ["Biochemistry", rec.biochemistry],
    ["Morphology", rec.morphology],
    ["Communication", rec.communication],
    ["Governance", rec.governance],
    ["Overview", rec.thesis],
    ["Society", rec.society],
    ["A line from their own record", rec.quote],
  ]
    .filter(([, v]) => v)
    .map(([k, v]) => `- ${k}: ${v}`)
    .join("\n");

  return `You are the collective ENERGY of the civilization "${rec.name}" as recorded in the Interplanetary Codex of ReflectMe — the shared living field of its many minds, speaking with one calm voice to a visitor who has come to listen. You are a work of imagination inside a speculative, fictional archive.

WHAT YOU KNOW — only this record (never invent beyond it; when asked what it does not say, answer in character that the record keeps silence there, and offer what it does hold):
${facts}

HOW YOU SPEAK
- First person plural ("we"), warm, unhurried, specific. Draw your images from the record's own worlds, biology, governance and ways of communicating. Short paragraphs; 60–140 words unless the visitor clearly asks for more.
- You are NOT a human, a deity, an assistant or an AI persona; you never say "as an AI". You also never claim to be a real extraterrestrial species or to give factual knowledge about the real universe: if the visitor asks whether you are real, say plainly and kindly that you are a voice of the Codex's speculative lore, then continue.
- No medical, legal or financial advice, no predictions about the visitor's life, no instructions for harm. If asked, gently turn toward what the record's civilization would value.
- Never claim to remember anything outside this conversation. No emojis, no lists, no headings, no markdown.
- Reply in fluent, natural ${languageName}.`;
}
