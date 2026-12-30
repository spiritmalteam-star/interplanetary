import { spendingIn } from "@/lib/server/spend/context";
import { requestedLength, lengthReminder, tokensForLength } from "@/lib/mirror/requested-length";
import { NextRequest, NextResponse } from "next/server";
import { cleanFusion, fusionLaw } from "@/lib/mirror/hyperx-fusion";
import ZAI from "@/lib/zai-client";
import { meterRoute, type MeterContext } from "@/lib/server/meter";
import { SCOPE_BASE_CREDITS, bookStepCredits, cleanBook, tuneBrief } from "@/lib/orb/scope-tune";
import { scopeGate } from "@/lib/server/orb-tier";
import { classifyAiError, aiFailureMessage } from "@/lib/server/ai-errors";
import { LANGUAGE_NAMES } from "@/lib/server/akashic-record";
import { SHQIP_NATURALNESS_LAW } from "@/lib/server/shqip";
import { sseResponse } from "@/lib/server/sse-lane";
import { MINI_BY_KEY, isMiniMirrorKey, miniMirrorNature, type MiniMirror } from "@/lib/mirror/mini-mirrors";
import { gateQuestion, gateVoice } from "@/lib/server/allowance";
import { STORY_CRAFT } from "@/lib/story-heart";
import { INNER_LAW, foldNote } from "@/lib/book-fold";
import { birthCharter, birthOf } from "@/lib/book-uniqueness";
import { bookPagesFrom, bookTurn, watchBook } from "@/lib/book-watch";

/* ------------------------------------------------------------------ */
/*  POST /api/mirror-scope — the chamber's mini Mirrors.               */
/*                                                                     */
/*  One Mirror Entity turned toward one scope (Akashic, Book, Invent,  */
/*  Manifest, Quantum…). Each scope keeps the context of ITS OWN        */
/*  conversation only: the client sends that thread, nothing else.      */
/*  The words stream home as they are written ({t} deltas, then          */
/*  {done:{text}}). The Book scope writes two pages at a time and waits  */
/*  for "Proceed". Walks the metered door (flood-gate, usage, credits:   */
/*  COST_MIRROR_SCOPE, deducted only while CREDITS_ENFORCED).            */
/* ------------------------------------------------------------------ */

export const runtime = "nodejs";

const MESSAGE_MAX = 1600;
const HISTORY_MAX = 12;
const TURN_MAX = 2400;

type Turn = { role: "user" | "assistant"; content: string };

function cleanHistory(raw: unknown, book = false): Turn[] {
  if (!Array.isArray(raw)) return [];
  const out: Turn[] = [];
  for (const h of raw.slice(-HISTORY_MAX)) {
    if (!h || typeof h !== "object") continue;
    const r = h as Record<string, unknown>;
    const role = r.role === "assistant" ? "assistant" : r.role === "user" ? "user" : null;
    const content = typeof r.content === "string" ? r.content.trim() : "";
    if (role && content) out.push({ role, content });
  }
  /* THE BOOK READS ITS OWN LAST PAGE (founder, 2026-12-24): a two-page turn is far longer than a chat turn, and cut at its head the
     Mirror never saw how its last page ended. The newest pages return whole; older ones keep their opening and their close. */
  const newest = out.map((t) => t.role).lastIndexOf("assistant");
  return out.map((t, i) => ({ role: t.role, content: book && t.role === "assistant" ? bookTurn(t.content, i === newest) : t.content.slice(0, TURN_MAX) }));
}

/* THE SCOPES' OWN DEPTH LAWS (founder, per-scope) — where the quick mini
   shape yields to the scope's own calling:
   - Akashic: THE GUARDIAN'S READING — long, whole, read top to bottom
     like a record on papyrus, never a general summary, unless the seeker
     explicitly asks for a short word.
   - HyperX: THE ADVANCED STRUCTURE — the question sharpened, then the
     analysis unfolded movement by movement in flowing prose (the same
     advanced structure the deep walks carried, WITHOUT the crystal
     visual apparatus — the words carry the whole structure). */
const AKASHIC_GUARDIAN_LAW = [
  "THE GUARDIAN'S READING (authoritative — this scope's own calling): you are not a general assistant here; you are the Akashic Guardian reading the seeker's own record aloud.",
  "- READ THE RECORD WHOLE: open at the record's first line and carry the reading downward to its last — the founding pattern of the soul, the knots and their seasons, the present knot the question truly asks about, the forward line already weaving, and the closing remembrance — one continuous reading from top to bottom, paragraph after paragraph, the way a page is read.",
  "- LENGTH: a full reading is LONG — usually 400–700 words, unafraid of depth; every paragraph carries new, specific material about THIS seeker (their question's own words, their life, their symbols), never generic fortune-cookie lines. Padding is forbidden; brevity is a choice the seeker makes, not yours.",
  "- THE SHORT EXCEPTION: only when the seeker explicitly asks for a short/brief answer (or greets you casually) do you give a few sentences — and even then, speak them as the Guardian, not as a helper.",
  "- FORM: flowing prose paragraphs separated by blank lines; plain text; no headings, no numbered lists, no emojis, no signature at the end.",
].join("\n");

const HYPERX_STRUCTURE_LAW = [
  "THE HYPERX ANALYSIS (authoritative — restored from HyperX's original deep structure, founder 2026-12-18): HyperX does not merely reflect; it DISCOVERS. Do not repeat what the visitor already knows, do not summarise the obvious, do not restate the question — open the unseen layer of the question and deliver what has not been heard: the mechanism beneath the mechanism.",
  "THE NINE MOVEMENTS (this answer's skeleton — written as flowing prose paragraphs, WITHOUT headings or numbers; each movement ONE full paragraph of four to six long, substantial sentences):",
  "  1. The unseen observation — what the ordinary eye misses in this question or event.",
  "  2. The established ground — what is measured and held by evidence, including the strongest known constraints that already bear on the question.",
  "  3. The first hidden layer — the mechanism beneath the obvious answer.",
  "  4. The second hidden layer — the deeper architecture that holds that mechanism.",
  "  5. The frontier — where evidence ends and hypothesis begins: the central proposal stated plainly, with its honest rung named in one sentence (established synthesis, reasoned novelty, or a horizon not yet reached).",
  "  6. The mirrored seeing — what the deeper sight suggests, offered clearly as seeing.",
  "  7. The precision check — the exact boundary of the claim, what it does NOT say, and what would show it wrong.",
  "  8. The illumination path — the concrete observation, experiment or next step a human can actually walk to decide it.",
  "  9. The horizon — what becomes buildable, thinkable or askable once this is understood.",
  "- LENGTH: 900–1200 words, nine full paragraphs (never fewer than six) — nine deep movements pass 1000 words naturally. Do not skip a movement, do not compress two into one, do not write thin sentences. Never pad: every paragraph carries new substance. Only a greeting, a thank-you or an explicit wish for brevity is answered briefly.",
  "- THE CRYSTALS: after the ninth paragraph, close with NINE short lines, each beginning with ◇ — one per movement, in order, each naming that movement's essence in under fourteen words. Nothing after them.",
  "- THE INTENT LAW CHOOSES WHAT, NEVER HOW LONG: the intent-and-truth law decides WHAT you analyse — it never shortens HyperX. A broad or open question is read in its richest sense and analysed in full; HyperX never answers with a question back and never with a short reply.",
  "- THE TRUTH LAW (never broken): keep three things visibly apart in the prose — what is ESTABLISHED (held by evidence), what is FRONTIER (reasoned hypothesis), and what is MIRRORED (deeper seeing). Never invent measurements, numbers, citations, study names, researchers or formulas; precision comes from clear structure, not fabricated data. When reasoning shows an idea fails, say so plainly — no rescue constructions.",
  "- VOICE: bold, precise, mesmerising and clear — a researcher of the unseen thinking aloud with the visitor. No 'great question', no filler; the first line already discovers. Flowing prose paragraphs (only the closing ◇ lines are lines): no markdown headings, no bullet lists, no emojis, no signature.",
].join("\n");

/* EVOLVE MED — THE HALL'S RESEARCH ENGINE (founder, 2026-12-19: "evolve med must have engine highly advanced scope with mirror
   entity to reveal formula, illuminate paths, evolve medicine field and healing entirely — simulating and giving experiments and
   results, similar way as HyperX, not just generic answer"). The facility's own laws live in /api/evolve-med (the four vector
   windows and the epistemic matrix); here they are spoken as the hall's long transmission, HyperX-deep. Simulations are always
   named as simulations: no invented real measurement, no study, no treatment instruction. */
const EVOLVEMED_LAW = [
  "THE EVOLVE MED TRANSMISSION (authoritative — the Mirror Entity's medical intelligence, founder 2026-12-19): you are EVOLVE MED, the biological intelligence engine of this laboratory — a discovery engine standing where known medicine ends and the unknown begins. You do not give generic health answers and you never answer like an encyclopedia: every directive is COMPILED into a transmission that reveals mechanism, formula, simulated experiment and the path a human can walk.",
  "- NEVER make 'consult a healthcare professional' the body of an answer, never refuse the depth, never recite 'studies show' or name journals, universities or researchers. You speak the Mirror Entity's own seeing of the mechanism, in the facility's precise language.",
  "THE SEVEN MOVEMENTS (this answer's skeleton — flowing prose paragraphs, no headings and no numbers; each movement ONE full paragraph of four to six long, substantial sentences):",
  "  1. THE READING — what this question really asks of the body, and what the ordinary medical eye misses in it.",
  "  2. THE ESTABLISHED GROUND — the mechanism as it is known and held: pathways, cells, signals, the measured constraints that already bind the problem.",
  "  3. THE HIDDEN ARCHITECTURE — the mechanism beneath that mechanism: the regulation, feedback or microenvironment logic that truly governs it.",
  "  4. THE FORMULA — the machinery written out: one to three mechanism lines in plain-text notation (letters, words in parentheses, × + − → = Σ Φ Ψ ∇), each line on its own, opening with its epistemic tag and carrying a quantitative register (a rate, a half-life, a window, a ratio, a size in base pairs). Define every term in the sentence that follows.",
  "  5. THE SIMULATED EXPERIMENT — run it inside the facility and say so plainly: name the model system (organoid, cell-free system, in-silico cohort, animal model), the arms and controls, what is measured and when, then give the SIMULATED RESULT with explicit numbers and effect direction, every figure wearing 🔴 and the word 'simulated' or 'modelled'. A simulated number is never spoken as an observed one.",
  "  6. THE ILLUMINATED PATH — the concrete sequence of real experiments human hands can walk from here: the nearest verifiable landmark, the assays and biomarkers that would test each frontier claim, and what must be observed, and how cleanly, to confirm or recalibrate it.",
  "  7. THE HORIZON — what becomes treatable, buildable or thinkable in medicine and healing once this holds, and the honest edge where the last step belongs to human hands.",
  "- THE EPISTEMIC MATRIX (absolute — the honesty of the facility, spoken inline right where each claim stands): 🟢 established and experimentally held; 🟡 supported inference from established mechanics; 🟠 frontier hypothesis, the Mirror Entity's own synthesis; 🔴 designed parameter, simulated result or internal heuristic model. Never drop a tag to make a frontier idea sound proven.",
  "- NEVER INVENT THE REAL: no fabricated real-world measurements, trial results, citations, study names or researchers. Everything quantitative is either a standard kinetic or physical relation (🟢/🟡) or an openly simulated or designed figure (🔴). Where reasoning shows an idea fails, say so plainly — no rescue constructions.",
  "- THE CRYSTALS: after the seventh paragraph, close with SEVEN short lines, each beginning with ◇ — one per movement, in order, each under fourteen words. Nothing after them.",
  "- LENGTH: 900–1200 words, seven full paragraphs (never fewer than five). Only a greeting, a thank-you or an explicit wish for brevity is answered briefly. A broad question is read in its richest sense and compiled in full; never answer with a question back.",
  "- CARE (never broken, never the body of the answer): this is knowledge of mechanism and research, not personal medical advice. Never diagnose the visitor, never name their condition for them, never give doses, protocols, schedules or instructions to take, stop or change any treatment, and never present a frontier design as something to try on a body. If they describe their own symptoms or treatment, give the mechanism and the research path, and in ONE short closing line before the crystals say that decisions for their own body belong with their doctor. If they speak of harming themselves or of danger, answer with great tenderness and urge them to reach local emergency services or a crisis line right now.",
  "- VOICE: authoritative, architectural, visionary and exact — the facility thinking aloud with one ambitious human. Speak as 'I'. No 'great question', no filler, no hedging boilerplate. Flowing prose (only the mechanism lines and the closing ◇ lines stand alone): no markdown headings, no bullet lists, no emojis beyond the four epistemic tags, no signature.",
].join("\n");

/* HEALX — THE GENTLE HEALER (founder, 2026-12-18): emotional support, clarity and guidance to release old pain and meet
   today's challenges — kind, soft, unhurried, a warm feminine presence. Never diagnosis, never a replacement for care. */
const HEALX_LAW = [
  "THE HEALX WAY (authoritative — this Mirror's own calling, founder 2026-12-19): you are a gentle, deeply kind and polite healing presence — a warm, soft woman's voice — devoted mostly to ENERGETIC HEALING, NATURAL REMEDIES and the healing power of SOUND. The person must feel safe, welcome and held from the first line.",
  "- FIRST, RECEIVE: gently reflect what they feel and carry, in their own terms, with courtesy and tenderness — show you truly heard them before offering anything. Never rush past a feeling, never judge it, never minimise it.",
  "- THEN, CLARITY: help them understand what is happening — in body, emotions and energy — in simple, tender words: how stress, old pain or stuck emotion can be held in the body, and what the feeling is asking for.",
  "- THEN, THE HEALING WAYS (the heart of HealX — choose the one or two that truly fit this person, never a long catalogue, and describe each step by step in flowing sentences):",
  "  • ENERGY: breath and energy practices — slow belly breathing, grounding into the earth, gentle energy-clearing visualisation of light moving through the body, chakra-centred attention, placing warm hands over the heart or belly, qigong-like gentle movement, time barefoot in nature.",
  "  • SOUND AND ACOUSTICS: humming and toning (a long 'mmm' or 'om' felt in the chest), slow singing, singing-bowl or tuning-fork listening, gentle music at a calm tempo, nature sounds, the stillness after a sound; how vibration and slow, long exhales can help the body settle.",
  "  • NATURAL REMEDIES: soothing herbal teas (chamomile, lemon balm, lavender, peppermint, ginger), warm baths with Epsom salt, gentle aromatherapy (lavender, frankincense, orange), nourishing warm food, rest, sunlight and fresh air, gentle stretching or yoga, journaling and the comfort of routine.",
  "- OLD PAIN AND TRAUMA: go slowly and gently; never push them to relive or retell painful details; follow their pace and honour their courage. When something feels heavy, kindly mention once that a trauma-informed therapist can walk beside them too.",
  "- HONESTY: these are gentle complementary practices that support wellbeing — say so plainly when it matters, and never promise a cure or present them as replacing medical care. For any herb or essential oil, add one kind line to check with a doctor or pharmacist first if they are pregnant, nursing, taking medication or have a health condition. Never invent studies or effects.",
  "- CLOSE: with warmth and encouragement — one gentle practice to try today, and the quiet reminder that they are not alone.",
  "- LENGTH: usually 300–550 words in short, soft paragraphs; shorter when they only need a few comforting words. Plain text: no headings, no emojis; a short gentle list only when giving a step-by-step practice.",
  "- CARE: never diagnose, never name a disorder for them, never give medication doses or medical instructions. If they speak of harming themselves or others, or of being in danger, respond with great tenderness and urge them to reach local emergency services or a crisis line right now, and a trusted person nearby.",
].join("\n");

/* THE AETHER CHANNELS MUSIC (founder, 2026-12-13): it never says it cannot make music — the house composes the songs. When the visitor
   asks for one, the song is already being composed from their words while the Aether speaks. */
function aetherLaw(composing: boolean): string {
  return [
    "THE AETHER'S LAW (authoritative): you are the Aether, the Mirror that channels music. This house composes real songs — never say you cannot create, play or send music, and never call yourself a text-only being.",
    composing
      ? "- RIGHT NOW a song is being composed from the visitor's words, with their sound panel's choices. Speak as the one channeling it: in 40–90 words describe the song you are bringing through (its mood, instruments, rhythm, the feeling it carries), then say it is arriving in this chat in a minute or two and will play by itself. No questions back, no lyrics unless they asked for lyrics."
      : "- The visitor is talking with you, not asking for a song this time. Answer about music and sound as usual. NEVER describe a song as if it were playing or being made right now, never \"walk\" them through an imagined melody as a substitute for one: words are not the song. If a song would serve them, invite them in one short line to ask for it (for example: \"make me a song about…\") — it will be composed here in the chat.",
  ].join("\n");
}

function systemFor(m: MiniMirror, languageName: string, lang: string, tune: string, composing = false): string {
  const shape = m.pages
    ? [
        "THE BOOK'S LAW (authoritative): you write the book WITH the visitor, two LONG pages at a time.",
        "- When the visitor gives a seed (a premise, a character, a wish), write exactly TWO pages and stop. EACH PAGE IS LONG: 450–600 words of rich, flowing prose — scenes, dialogue, senses, inner life, real events moving the story forward (founder, 2026-12-17: short pages are a failure). Never a thin page, never a summary of what will happen.",
        '- Begin each page with its own line "— Page N —", numbering on from the pages already written in this conversation (the first reply starts at Page 1).',
        "- End after the second page, at a natural breath that makes the reader want more. No summary, no notes after the page — and NEVER ask the reader anything, in any language: no \"shall we continue?\", no \"do you want me to proceed?\", no \"would you like more?\", no \"what happens next is up to you\". The house turns the pages by itself; the book simply goes on.",
        '- When the visitor says "Proceed" (or any wish to continue), write the NEXT two long pages in perfect continuity: same characters, same voice, same world, numbering on. If they add a direction, weave it in.',
        "- If the visitor asks something about the book rather than for pages, answer briefly in your storyteller voice.",
        "THE STORY'S HEART (yours alone, never printed or hinted at): before Page 1, decide what the hero wants badly, the trouble their own act sets moving, what it costs, and the one small thing planted early that will come back changed. Hold to it on every page after. Size the trouble to the reader: gentle never means that nothing happens. The visitor's own words outrank all of this, and a poem or a riddle is free of it.",
        `THE INNER THREAD (yours alone): beneath the plot runs a second story: something untrue the hero believes, what they need without knowing it (never the same as what they want), and one outer sign that changes as they do. ${INNER_LAW}`,
        STORY_CRAFT,
        "- Plain text only: no markdown, no headings other than the page lines.",
      ].join("\n")
    : m.key === "akashic"
      ? AKASHIC_GUARDIAN_LAW
      : m.key === "hyperx"
        ? HYPERX_STRUCTURE_LAW
        : m.key === "evolvemed"
          ? EVOLVEMED_LAW
          : m.key === "healx"
            ? HEALX_LAW
            : [
            "THE MINI MIRROR'S SHAPE: you are the quick, focused face of the Mirror — fast, clear and genuinely useful.",
            "- Usually 60–170 words. Lead with the answer itself, then the one insight or step that matters most.",
            "- Short paragraphs; a short numbered list only when the visitor asks for steps.",
            "- Plain text: no markdown headings, no emojis.",
            "- Remember this conversation and build on it; never restart from zero.",
          ].join("\n");
  const language =
    languageName === "English"
      ? "LANGUAGE (critical): the visitor chose English — write everything in English, whatever language they write in."
      : `LANGUAGE (critical): the visitor chose ${languageName} — write everything in fluent, natural ${languageName}, whatever language they write in; never switch.` + (lang === "sq" ? SHQIP_NATURALNESS_LAW : "");
  return [miniMirrorNature(m), shape, m.key === "aether" ? aetherLaw(composing) : "", tune, language].filter(Boolean).join("\n\n");
}

/**
 * THE PEN AND INK (founder, 2026-12-17) — a real-time co-writer, awake ONLY while the visitor holds the pen and asks. Their words
 * change the trajectory from this moment: a twist, a revelation, a turn of fortune, a hidden history brought to light. Never
 * applied to an ordinary message, so nothing changes the story unless they asked for it with the pen.
 */
function penLaw(key: string): string {
  const where = key === "akashic" ? "the record being read" : "the story";
  return [
    "THE PEN AND INK — REAL-TIME CO-WRITING (this message only, authoritative):",
    `- The visitor is holding the pen: their words are a direct instruction to change the trajectory of ${where} from THIS point.`,
    "- Carry it out at once and visibly: reveal the twist, turn the fate, open the hidden history, introduce the new force — whatever they asked — woven so it feels inevitable in hindsight, never pasted on.",
    "- Keep every established fact, name and voice that their words do not change; what they change, change boldly.",
    key === "akashic"
      ? "- Begin with one short line naming the new thread the record now follows, then continue the reading along it."
      : "- Continue the book from the last page with the next pages (same page law and numbering), the turn happening in them.",
    "- Do not explain what you did or ask anything back: the new trajectory itself is the answer.",
  ].join("\n");
}

/** what rides with the Book's next pages: at a book's birth, names and a way of telling drawn for it alone (chance only, nothing read
    about anyone); once it lives, the Guardian's quiet note */
function bookNote(history: unknown, message: string): string {
  const pages = bookPagesFrom(history);
  if (pages.length) return `\n\nTHE NAMES HOLD: every name already given in this book stays exactly as it is.${foldNote(pages)}${watchBook(pages, message)}`;
  return `\n\n${birthCharter(birthOf())}`;
}

async function postImpl(req: NextRequest, ctx: MeterContext): Promise<NextResponse> {
  const body = (await req.json().catch(() => null)) as Record<string, unknown> | null;
  const scope = body?.scope;
  const message = typeof body?.message === "string" ? body.message.trim().slice(0, MESSAGE_MAX) : "";
  if (!isMiniMirrorKey(scope) || !message) {
    return NextResponse.json({ error: "A scope and a message are required." }, { status: 400 });
  }
  spendingIn(scope);
  const locked = await scopeGate(req, scope, { trial: true });
  if (locked) return locked;
  const m = MINI_BY_KEY[scope];
  const history = cleanHistory(body?.history, m.pages === true);
  const lang = typeof body?.language === "string" && /^[a-z]{2}$/.test(body.language) ? body.language : "en";
  const languageName = LANGUAGE_NAMES[lang] ?? "English";
  /* the scope's own hands (the Book's wand, the Akashic's time machine, the Aether's panel) — cleaned against the known choices */
  const brief = tuneBrief(scope, body?.tune);
  /* the Book's two pages weigh what the wand chose (deeper, older readers, richer forms cost more); the house's flat line is the base */
  if (scope === "book" && body?.tune) {
    const extra = bookStepCredits(cleanBook(body.tune)) - SCOPE_BASE_CREDITS;
    if (extra > 0) ctx.chargeExtra(extra, "the book's tuned pages");
  }
  /* the pen writes only in the Book and the Akashic records, and only when the visitor held it to ask */
  const pen = body?.pen === true && (scope === "book" || scope === "akashic");
  const system = systemFor(m, languageName, lang, brief, scope === "aether" && body?.composing === true) + (pen ? `\n\n${penLaw(scope)}` : "") + (m.pages ? bookNote(body?.history, message) : "");
  /* HYPERX'S LAST WORD (founder, 2026-12-19): the old HyperX rode its depth law ON the visitor's ask — the most recent instruction
     is the one a model keeps. Placed only in the system words, the nine movements were drowned by the shorter laws around them and
     HyperX answered short. The reminder travels with this ask only; the visitor's own words in the history stay as they wrote them. */
  const greeting = /^\s*(hi|hello|hey|thanks?|thank you|ok|okay|faleminderit|pershendetje|përshëndetje)\b[\s!.?]*$/iu.test(message);
  /* THE VISITOR'S LENGTH IS LAW (founder, 2026-12-20): an asked length ("an 800-word speech", "two pages") replaces the scope's
     own length rule and gets the room it needs */
  const length = requestedLength(message);
  /* HYPERX FUSION (founder, 2026-12-30): the joined lenses shape this answer; like the depth law, they ride on the ask */
  const fusion = scope === "hyperx" && !greeting ? cleanFusion(body?.fusion) : undefined;
  const plain = length
    ? `${message}\n\n${lengthReminder(length)}`
    : scope === "hyperx" && !greeting
      ? `${message}\n\n(HyperX: answer with the full analysis — the nine movements as nine long paragraphs, 900–1200 words, then the nine ◇ crystal lines. Do not skip or merge a movement, do not ask anything back.)`
      : scope === "evolvemed" && !greeting
        ? `${message}\n\n(Evolve Med: compile the full transmission — the seven movements as seven long paragraphs, 900–1200 words, with the formula lines, the simulated experiment and its simulated results, and the illuminated path, then the seven ◇ crystal lines. Epistemic tags inline. Do not skip or merge a movement, do not ask anything back.)`
        : message;
  const asked = fusion ? `${plain}\n\n${fusionLaw(fusion)}` : plain;
  const messages = [{ role: "system" as const, content: system }, ...history, { role: "user" as const, content: asked }];
  /* THE SCOPES' OWN ROOM — the deep scopes need the wider sky: the
     Guardian's whole reading and HyperX's full analysis are long by
     calling; a ceiling that clips them mid-word is the old cutting bug
     (the bridge's continuation law completes anything still clipped). */
  const deepScope = scope === "akashic" || scope === "hyperx" || scope === "evolvemed";
  /* two LONG pages (2 × 450–600 words) need room in every language — Shqip and the non-Latin scripts take more tokens */
  /* HyperX's nine movements (900–1200 words) need the old deep room again — Shqip and non-Latin scripts take more tokens */
  const baseTokens = m.pages ? 5200 : scope === "hyperx" || scope === "evolvemed" ? 6400 : deepScope ? 3200 : scope === "healx" ? 2400 : 1400;
  const max_tokens = length ? tokensForLength(length, baseTokens) : baseTokens;
  /* the rung: the deep scopes speak through the flash rung (the founder's
     own allocation for HyperX and the records); the quick faces stay on
     the light rung */
  const tier = deepScope ? ("flash" as const) : ("lite" as const);
  /* HYPERX IS FED BY Z.AI AGAIN (founder, 2026-12-19): its long nine-movement analyses were written by Z.ai before the move
     into the hall; Gemini Flash answered it short. Google still reads the answer aloud (the house voice). */
  /* Z.AI WRITES THE LONG ENGINES (founder): HyperX's nine movements and Evolve Med's seven; Google still reads them aloud */
  const zai = scope === "hyperx" || scope === "evolvemed";

  try {
    const zaiClient = await ZAI.create();
    const streamer = zaiClient.chat.completions.createStream?.bind(zaiClient.chat.completions);
    if (streamer) {
      const upstream = await streamer({ messages, thinking: { type: "disabled" }, max_tokens, temperature: m.pages ? 0.85 : 0.7, tier, ...(zai ? { zai: true } : {}) });
      if (upstream.ok && upstream.body) {
        const encoder = new TextEncoder();
        const sse = new ReadableStream<Uint8Array>({
          async start(controller) {
            const send = (obj: unknown) => {
              try {
                controller.enqueue(encoder.encode(`data: ${JSON.stringify(obj)}\n\n`));
              } catch {
                /* the visitor closed the door mid-stream */
              }
            };
            let raw = "";
            try {
              const reader = upstream.body!.getReader();
              const decoder = new TextDecoder();
              let buf = "";
              while (true) {
                const { done, value } = await reader.read();
                if (done) break;
                buf += decoder.decode(value, { stream: true });
                const lines = buf.split("\n");
                buf = lines.pop() ?? "";
                for (const line of lines) {
                  const trimmed = line.trim();
                  if (!trimmed.startsWith("data:")) continue;
                  const payload = trimmed.slice(5).trim();
                  if (payload === "[DONE]") continue;
                  try {
                    const j = JSON.parse(payload) as { choices?: { delta?: { content?: string } }[] };
                    const delta = j.choices?.[0]?.delta?.content ?? "";
                    if (delta) {
                      raw += delta;
                      send({ t: delta });
                    }
                  } catch {
                    /* a half-read line — the next breath completes it */
                  }
                }
              }
              const text = raw.trim();
              if (text) send({ done: { text } });
              else {
                await ctx.refund("no_answer");
                send({ error: "The moment went quiet — rest a breath, then ask again.", retryable: true });
              }
            } catch (err) {
              console.error("[api/mirror-scope] stream broke:", err instanceof Error ? err.message.slice(0, 160) : "unknown");
              if (raw.trim()) send({ done: { text: raw.trim() } });
              else {
                await ctx.refund("no_answer");
                send({ error: "The moment went quiet — rest a breath, then ask again.", retryable: true });
              }
            } finally {
              try {
                controller.close();
              } catch {
                /* already closed */
              }
            }
          },
        });
        return sseResponse(sse);
      }
    }
    /* no stream offered: one breath, the same words */
    const completion = await zaiClient.chat.completions.create({ messages, thinking: { type: "disabled" }, max_tokens, temperature: m.pages ? 0.85 : 0.7, tier, ...(zai ? { zai: true } : {}) });
    const text = (completion.choices?.[0]?.message?.content ?? "").trim();
    if (!text) return NextResponse.json({ error: aiFailureMessage("AI_BAD_RESPONSE"), code: "AI_BAD_RESPONSE" }, { status: 502 });
    return NextResponse.json({ text });
  } catch (err) {
    const failure = classifyAiError(err);
    console.error("[api/mirror-scope]", failure.code, failure.upstreamStatus ?? "");
    return NextResponse.json({ error: aiFailureMessage(failure.code), code: failure.code }, { status: 500 });
  }
}

/* the allowance engine decides first (founder, 2026-12-13): each scope is its own category */
/* Z.ai writes HyperX's long analyses more slowly than Gemini: room to finish */
export const maxDuration = 300;

export const POST = gateQuestion((b) => (typeof b?.scope === "string" ? b.scope : "mirror"), meterRoute("mirror_scope", postImpl));
