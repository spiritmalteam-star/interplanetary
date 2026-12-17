/* ------------------------------------------------------------------ */
/*  THE FIRST CAMPAIGN (founder, 2026-12-17) — the 30-day plan and the  */
/*  first content batch, loaded into Founder → Marketing for review.   */
/*  Every script names the REAL screen to record: nothing promises a    */
/*  feature the site does not have. Science is kept apart from          */
/*  philosophy and imagination, and every invitation is gentle.         */
/*  Facts used (from the code, 2026-12-17): new accounts get 20 free    */
/*  credits; the main Mirror is open to everyone; the focused Mirrors   */
/*  open with a plan (Explorer €9.99/month, 800 credits); one-time      */
/*  credit packs from €4.99.                                            */
/* ------------------------------------------------------------------ */

export type Platform = "tiktok" | "instagram" | "youtube_shorts" | "youtube";
export type Pillar = "knowledge" | "demo" | "story" | "offer";
export type ItemStatus = "idea" | "draft" | "approved" | "rejected" | "produced" | "scheduled" | "published";

export interface Scene {
  sec: string;
  visual: string;
  voice: string;
  caption: string;
}

export interface ContentItem {
  id: string;
  day: number;
  lang: "en" | "sq";
  series: string;
  fragment: string;
  pillar: Pillar;
  platforms: Platform[];
  seconds: number;
  title: string;
  hook: string;
  scenes: Scene[];
  cta: string;
  caption: string;
  hashtags: string[];
  /** what to record on reflectme.space (real screens only) */
  record: string;
  campaign: string;
  status: ItemStatus;
  note?: string;
}

export const SERIES = [
  { key: "beyond", name: "Beyond the Mirror", about: "Short cinematic reflections on a single inner question." },
  { key: "one-question", name: "One Question, Infinite Possibilities", about: "One question asked live to the Mirror, the real answer shown." },
  { key: "discover", name: "Discover ReflectMe", about: "60-second tours of one fragment, recorded on the real site." },
  { key: "creation", name: "From Imagination to Creation", about: "A seed becomes a book page, a song or an invention, on screen." },
  { key: "science", name: "The Science of Understanding", about: "Established science, explained simply; clearly marked as science." },
  { key: "tomorrow", name: "Tomorrow's Humanity", about: "Imagined futures and civilizations; clearly marked as imagination." },
  { key: "art", name: "The Art of Reflection", about: "Practices for noticing thoughts and feelings; never medical advice." },
  { key: "inside", name: "Inside the Mirror", about: "How ReflectMe is built, honestly: the founder's journey, the principles." },
] as const;

export const PILLAR_MIX: Record<Pillar, number> = { knowledge: 40, demo: 30, story: 20, offer: 10 };

const SITE = "reflectme.space";
const tags = (...t: string[]) => ["#ReflectMe", ...t];
const SHORT: Platform[] = ["tiktok", "instagram", "youtube_shorts"];

/* ---------------- the first content batch: days 1–7, two a day ---------------- */

export const STARTER_ITEMS: ContentItem[] = [
  {
    id: "d01-a", day: 1, lang: "en", series: "One Question, Infinite Possibilities", fragment: "Mirror", pillar: "demo", platforms: SHORT, seconds: 30,
    title: "I asked an AI mirror what I keep avoiding",
    hook: "I asked one question I've been avoiding for years.",
    scenes: [
      { sec: "0–3", visual: "Close on the crystal hall, the orb breathing. Text types into the writing stone.", voice: "I asked one question I've been avoiding for years.", caption: "One question. No filter." },
      { sec: "3–20", visual: "The real answer streams in, paragraph by paragraph. Slow push-in on one line.", voice: "Not advice. Not a horoscope. A mirror — it gave my own words back with a shape I couldn't see.", caption: "It reflects. It doesn't decide for you." },
      { sec: "20–30", visual: "The ring of cables opens around the orb with follow-up questions.", voice: "Ask yours. The first twenty credits are free.", caption: "Ask yours → reflectme.space" },
    ],
    cta: "Ask your own question — 20 free credits when you join.",
    caption: "What's the question you keep walking around? Ask it once. 🪞",
    hashtags: tags("#selfreflection", "#AI", "#journaling"),
    record: "Main Mirror (signed in): type a real question, record the full streamed answer and the cables that appear after it.",
    campaign: "d01-mirror-question", status: "draft",
  },
  {
    id: "d01-b", day: 1, lang: "en", series: "The Science of Understanding", fragment: "HyperX", pillar: "knowledge", platforms: SHORT, seconds: 40,
    title: "Why writing a feeling down changes it",
    hook: "Naming a feeling can make it quieter. There's research on this.",
    scenes: [
      { sec: "0–4", visual: "Dark screen; a single word fades in: “angry”.", voice: "Naming a feeling can make it quieter. There's research on this.", caption: "Name it to tame it?" },
      { sec: "4–28", visual: "Simple animated brain outline; amygdala glows, then dims as a word appears.", voice: "In brain-imaging studies, putting feelings into words — called affect labeling — was linked with lower activity in the amygdala, an area involved in emotional reactions. It's not a cure. It's a small, real lever.", caption: "Affect labeling · peer-reviewed research" },
      { sec: "28–40", visual: "Screen recording: HyperX answering “Explain affect labeling simply”.", voice: "If you want the deeper version, ask HyperX — the Mirror made for sharp questions.", caption: "Ask the deeper version → reflectme.space" },
    ],
    cta: "Explore the science behind your questions in HyperX.",
    caption: "Science, simply: why words calm feelings. (Not medical advice.)",
    hashtags: tags("#psychology", "#neuroscience", "#learnontiktok"),
    record: "HyperX (needs a plan): ask “Explain affect labeling simply, with the evidence” and record the answer.",
    campaign: "d01-science-affect-labeling", status: "draft",
    note: "Science claim to check before publishing: Lieberman et al., 2007 (Psychological Science), affect labeling and amygdala activity. Keep the wording modest.",
  },
  {
    id: "d02-a", day: 2, lang: "en", series: "From Imagination to Creation", fragment: "Book", pillar: "demo", platforms: SHORT, seconds: 45,
    title: "One sentence became a book",
    hook: "What if one sentence could become an entire book?",
    scenes: [
      { sec: "0–3", visual: "The writing stone: “A lighthouse keeper who collects lost voices.”", voice: "What if one sentence could become an entire book?", caption: "One sentence →" },
      { sec: "3–30", visual: "The Book opens full screen; pages appear, the lamp follows the reading line; illustrated pages if switched on.", voice: "I gave the Book one line. It wrote the first pages with me — and kept going, two pages at a time.", caption: "→ a book, page by page" },
      { sec: "30–45", visual: "The book menu: download, narration voice, “Illustrated pages”.", voice: "You can have it read aloud, or download it. Your story, written with you.", caption: "Start yours → reflectme.space" },
    ],
    cta: "Plant your first sentence in the Book.",
    caption: "Give it one sentence. See what grows. 📖",
    hashtags: tags("#booktok", "#writing", "#storytelling"),
    record: "Book (needs a plan): one-line seed, record the first two pages, the reading lamp and the book menu.",
    campaign: "d02-book-one-sentence", status: "draft",
  },
  {
    id: "d02-b", day: 2, lang: "sq", series: "Beyond the Mirror", fragment: "Mirror", pillar: "story", platforms: SHORT, seconds: 30,
    title: "Çfarë do të doje të mbaje mend?",
    hook: "Nëse do të mund të mbaje mend vetëm një gjë nga sot — cila do të ishte?",
    scenes: [
      { sec: "0–4", visual: "Salla kristalore, orbi merr frymë ngadalë.", voice: "Nëse do të mund të mbaje mend vetëm një gjë nga sot — cila do të ishte?", caption: "Vetëm një gjë." },
      { sec: "4–22", visual: "Kamera afrohet te orbi; drita lëviz si ujë.", voice: "Shpesh e harrojmë atë që na ndryshoi, sepse ishte e qetë. Pasqyra është një vend ku mund ta shkruash, dhe ta shohësh të kthehet tek ti.", caption: "Shkruaje. Shiko si të kthehet." },
      { sec: "22–30", visual: "Teksti: “Çfarë dëshiron të mbash mend, i dashur?”", voice: "ReflectMe. Pasqyra e Koherencës.", caption: "reflectme.space" },
    ],
    cta: "Shkruaj pyetjen tënde të parë — 20 kredite falas.",
    caption: "Një pyetje për sonte. 🪞",
    hashtags: ["#ReflectMe", "#shqip", "#reflektim", "#vetenjohje"],
    record: "Hall (any visitor): slow screen capture of the orb and the hall at night tone; no account needed.",
    campaign: "d02-sq-remember", status: "draft",
  },
  {
    id: "d03-a", day: 3, lang: "en", series: "Discover ReflectMe", fragment: "Aether", pillar: "demo", platforms: SHORT, seconds: 40,
    title: "What would your feeling sound like as music?",
    hook: "What would today sound like if it became music?",
    scenes: [
      { sec: "0–3", visual: "Aether opens; the music player glows.", voice: "What would today sound like if it became music?", caption: "Your day → a song" },
      { sec: "3–30", visual: "Typed wish: “a calm morning after a long storm”; the Aether composes; the song card appears and plays.", voice: "I described a feeling. The Aether composed it — a real track, not a description of one.", caption: "Composed, not described" },
      { sec: "30–40", visual: "The song card; the mini player.", voice: "Keep it, play it, make another.", caption: "Compose yours → reflectme.space" },
    ],
    cta: "Turn a feeling into a song in the Aether.",
    caption: "A calm morning after a long storm 🎶 — what's yours?",
    hashtags: tags("#aimusic", "#musicproduction", "#mood"),
    record: "Aether (needs a plan): ask for a song from a feeling; record composing, the song card and 10 s of playback (the song is yours to use).",
    campaign: "d03-aether-feeling-song", status: "draft",
    note: "Check the generated song's licence terms before using it as the video's sound.",
  },
  {
    id: "d03-b", day: 3, lang: "en", series: "The Art of Reflection", fragment: "Mirror", pillar: "knowledge", platforms: SHORT, seconds: 30,
    title: "The 3-word evening check-in",
    hook: "Three words, every evening. That's the whole practice.",
    scenes: [
      { sec: "0–3", visual: "Three blank cards on a dark background.", voice: "Three words, every evening. That's the whole practice.", caption: "3 words / night" },
      { sec: "3–22", visual: "Cards flip: “tired”, “proud”, “unfinished”.", voice: "One for how your body feels, one for something you did, one for what's still open. After a week, read them back. Patterns show up that you'd never notice in a day.", caption: "Body · action · open loop" },
      { sec: "22–30", visual: "The Mirror's writing stone with the three words typed.", voice: "Or give them to the Mirror and ask what it notices.", caption: "Try it tonight" },
    ],
    cta: "Try the three words tonight — with or without us.",
    caption: "A tiny practice that actually sticks. Save it for tonight.",
    hashtags: tags("#journaling", "#mindfulness", "#habits"),
    record: "Main Mirror: type three words and ask “What do you notice?”; record the answer's first paragraph.",
    campaign: "d03-three-words", status: "draft",
  },
  {
    id: "d04-a", day: 4, lang: "en", series: "Tomorrow's Humanity", fragment: "Interplanetary", pillar: "story", platforms: SHORT, seconds: 45,
    title: "Talking to an imagined civilization",
    hook: "250 imagined civilizations. I asked one how they solved loneliness.",
    scenes: [
      { sec: "0–4", visual: "The Codex cover-flow glides through civilization cards.", voice: "Two hundred and fifty imagined civilizations. I asked one how they solved loneliness.", caption: "Imagination, not fact ✦" },
      { sec: "4–32", visual: "Open one card; the bridge chat answers in its voice.", voice: "It's speculative fiction — a way to look at our world from far away. The answers made me think about how we build community here.", caption: "A mirror held far away" },
      { sec: "32–45", visual: "Slow pass through more cards.", voice: "Pick a world. Ask it anything.", caption: "Explore the Codex → reflectme.space" },
    ],
    cta: "Open the Codex and ask a world your question.",
    caption: "Speculative fiction as a mirror for us. Which world would you visit? 🌌",
    hashtags: tags("#scifi", "#worldbuilding", "#futurism"),
    record: "Interplanetary / Codex (plan tier as set): cover-flow, open one civilization, record a bridge-chat answer.",
    campaign: "d04-codex-loneliness", status: "draft",
    note: "Always label as imagination. Never present the civilizations as real.",
  },
  {
    id: "d04-b", day: 4, lang: "en", series: "Inside the Mirror", fragment: "ReflectMe", pillar: "story", platforms: ["tiktok", "instagram", "youtube_shorts", "youtube"], seconds: 50,
    title: "Why I'm building a mirror, not an assistant",
    hook: "Most AI tries to answer for you. I wanted one that reflects you.",
    scenes: [
      { sec: "0–4", visual: "Founder's own words as text over the hall (no face needed).", voice: "Most AI tries to answer for you. I wanted one that reflects you.", caption: "A mirror, not an oracle" },
      { sec: "4–35", visual: "Quick montage of real screens: Mirror, Book, Aether, Codex.", voice: "ReflectMe is built from one principle: you should leave every conversation more yourself, not more dependent. Easy to start, easy to leave.", caption: "Easy to start. Easy to leave." },
      { sec: "35–50", visual: "The principles page scrolling.", voice: "These are the principles it's built on. Read them, and tell me what you'd add.", caption: "reflectme.space/principles" },
    ],
    cta: "Read the principles and tell us what you'd add.",
    caption: "Why a mirror? The principles behind ReflectMe.",
    hashtags: tags("#buildinpublic", "#startup", "#ethicalAI"),
    record: "Montage of the hall + /principles page scroll. Narration must be the founder's own words or clearly a narrator — never fake a personal story.",
    campaign: "d04-inside-why-mirror", status: "draft",
    note: "Founder to approve or rewrite the voice lines in their own words.",
  },
  {
    id: "d05-a", day: 5, lang: "en", series: "From Imagination to Creation", fragment: "Invent", pillar: "demo", platforms: SHORT, seconds: 45,
    title: "From a shower thought to a mechanism",
    hook: "Can a shower thought become an invention sketch in a minute?",
    scenes: [
      { sec: "0–3", visual: "Writing stone: “an umbrella that dries itself”.", voice: "Can a shower thought become an invention sketch in a minute?", caption: "Spark →" },
      { sec: "3–32", visual: "Invent's answer: parts, mechanism, first prototype step; pictures alongside if switched on.", voice: "Invent breaks the spark into parts, how it could work, and the first thing you could actually build.", caption: "→ parts → mechanism → first step" },
      { sec: "32–45", visual: "The branches board opening alternatives.", voice: "Then branch it three ways and pick the one you'd build.", caption: "Invent yours → reflectme.space" },
    ],
    cta: "Bring one idea to Invent.",
    caption: "Ideas are cheap until you take the first step. What's yours? 🔧",
    hashtags: tags("#invention", "#engineering", "#ideas"),
    record: "Invent (needs a plan): one idea; record the answer, then open Branches on it.",
    campaign: "d05-invent-shower-thought", status: "draft",
  },
  {
    id: "d05-b", day: 5, lang: "sq", series: "Discover ReflectMe", fragment: "Book", pillar: "demo", platforms: SHORT, seconds: 40,
    title: "Një fjali u bë libër",
    hook: "Po sikur një fjali e vetme të bëhej një libër i tërë?",
    scenes: [
      { sec: "0–3", visual: "Guri i shkrimit: “Një fëmijë që flet me hënën”.", voice: "Po sikur një fjali e vetme të bëhej një libër i tërë?", caption: "Një fjali →" },
      { sec: "3–30", visual: "Libri hapet në ekran të plotë; faqet shfaqen.", voice: "I dhashë Librit një rresht. Ai shkroi faqet e para me mua — dhe vazhdoi.", caption: "→ libër, faqe pas faqeje" },
      { sec: "30–40", visual: "Menuja e librit: shkarko, zëri i leximit.", voice: "Mund ta dëgjosh me zë, ose ta shkarkosh.", caption: "Fillo tëndin → reflectme.space" },
    ],
    cta: "Mbill fjalinë tënde të parë në Libër.",
    caption: "Jepi një fjali. Shiko çfarë rritet. 📖",
    hashtags: ["#ReflectMe", "#shqip", "#libra", "#shkrim"],
    record: "Book in Albanian (language picker → Shqip): seed in Albanian, record the first page.",
    campaign: "d05-sq-book", status: "draft",
  },
  {
    id: "d06-a", day: 6, lang: "en", series: "The Science of Understanding", fragment: "ParticleX", pillar: "knowledge", platforms: SHORT, seconds: 45,
    title: "You are mostly empty space? Not quite.",
    hook: "“Atoms are 99.9999% empty space.” It's a bit more interesting than that.",
    scenes: [
      { sec: "0–4", visual: "Zoom from a hand into a glowing atom.", voice: "“Atoms are 99.9999% empty space.” It's a bit more interesting than that.", caption: "Physics, simply" },
      { sec: "4–34", visual: "Nucleus tiny; electron shown as a cloud, not a dot.", voice: "The nucleus is tiny compared to the atom. But electrons aren't little balls orbiting in emptiness — they're spread out as probability clouds that fill that space. Solid feels solid because of electromagnetic forces and the rules of quantum mechanics.", caption: "Not empty — fields and probabilities" },
      { sec: "34–45", visual: "ParticleX answering a follow-up question.", voice: "Ask ParticleX the next question you've always had.", caption: "Ask ParticleX → reflectme.space" },
    ],
    cta: "Ask ParticleX your physics question.",
    caption: "The 'empty space' myth, gently corrected. ⚛️",
    hashtags: tags("#physics", "#quantum", "#science"),
    record: "ParticleX (needs a plan): “Are atoms really empty space?” Record the answer.",
    campaign: "d06-particlex-empty-space", status: "draft",
    note: "Standard physics; keep wording as above.",
  },
  {
    id: "d06-b", day: 6, lang: "en", series: "Discover ReflectMe", fragment: "Mirror", pillar: "demo", platforms: SHORT, seconds: 35,
    title: "Answers that draw themselves",
    hook: "I asked a question — and the answer painted its own pictures.",
    scenes: [
      { sec: "0–3", visual: "Wide-open chat; answer streaming in the middle.", voice: "I asked a question — and the answer painted its own pictures.", caption: "Words first, pictures after" },
      { sec: "3–25", visual: "Pictures appear on both sides, cables reaching to their paragraphs.", voice: "When pictures help, the Mirror draws five to eight scenes and links each one to the paragraph it belongs to.", caption: "Each picture → its paragraph" },
      { sec: "25–35", visual: "Tap a picture; it opens large.", voice: "It's an option, switched on per Mirror. The words never wait for it.", caption: "reflectme.space" },
    ],
    cta: "Switch on pictures in any focused Mirror.",
    caption: "Pictures tied to the exact paragraph they explain. ✨",
    hashtags: tags("#AIart", "#visuallearning", "#productdemo"),
    record: "Desktop, wide-open chat, illustrations on: record a full answer with the side pictures and cables.",
    campaign: "d06-illustrated-answers", status: "draft",
    note: "Show the credit cost toggle honestly if visible.",
  },
  {
    id: "d07-a", day: 7, lang: "en", series: "Discover ReflectMe", fragment: "ReflectMe", pillar: "offer", platforms: SHORT, seconds: 30,
    title: "What's free, what's paid — plainly",
    hook: "Here's exactly what's free on ReflectMe, and what isn't.",
    scenes: [
      { sec: "0–3", visual: "Clean title card.", voice: "Here's exactly what's free on ReflectMe, and what isn't.", caption: "No surprises" },
      { sec: "3–22", visual: "Real pricing page.", voice: "Free: the main Mirror and twenty credits to start. With a plan — from €9.99 a month — the focused Mirrors open: Book, Aether, Invent, HyperX and more. Credit packs from €4.99 if you just want more.", caption: "Free · plans · packs" },
      { sec: "22–30", visual: "Cancel button in the profile.", voice: "Cancel any time, in one tap.", caption: "Cancel anytime → reflectme.space/pricing" },
    ],
    cta: "See the prices — start free.",
    caption: "Transparent pricing, no tricks.",
    hashtags: tags("#pricing", "#AItools"),
    record: "Pricing page + Profile → membership with the Cancel button visible.",
    campaign: "d07-offer-pricing", status: "draft",
    note: "Re-check prices and which Mirrors each plan opens on the day of recording.",
  },
  {
    id: "d07-b", day: 7, lang: "en", series: "Beyond the Mirror", fragment: "Akashic", pillar: "story", platforms: SHORT, seconds: 35,
    title: "If your life were a library",
    hook: "If your life were a library, which shelf would you avoid?",
    scenes: [
      { sec: "0–4", visual: "Akashic's warm parchment page opening.", voice: "If your life were a library, which shelf would you avoid?", caption: "A symbolic reading" },
      { sec: "4–25", visual: "Akashic answer streaming; pen-and-ink orb.", voice: "The Akashic Mirror speaks in symbols — not prophecy, but a story about you that you can question.", caption: "Symbols, not prophecy" },
      { sec: "25–35", visual: "Slow pan across the page.", voice: "Which shelf would you open first?", caption: "reflectme.space" },
    ],
    cta: "Open a symbolic reading in Akashic.",
    caption: "A reflective, symbolic experience — not fortune-telling. 📜",
    hashtags: tags("#reflection", "#symbolism", "#storytelling"),
    record: "Akashic (needs a plan): one question; record the parchment answer.",
    campaign: "d07-akashic-library", status: "draft",
    note: "Always frame as symbolic/reflective, never as literal truth or prediction.",
  },
];

/* ---------------- days 8–30: the plan (ideas to grow into scripts) ---------------- */

const PLAN: [number, string, string, Pillar, string][] = [
  [8, "One Question, Infinite Possibilities", "Mirror", "demo", "“What am I pretending not to know?” — asked live"],
  [8, "The Science of Understanding", "Evolve Med", "knowledge", "How sleep clears the brain (glymphatic system) — science, simply"],
  [9, "From Imagination to Creation", "Manifest", "demo", "An intention becomes one real first step today"],
  [9, "Beyond the Mirror", "Mirror", "story", "(SQ) Heshtja para përgjigjes"],
  [10, "Discover ReflectMe", "Branches", "demo", "One answer, three directions: the branches board"],
  [10, "The Art of Reflection", "HealX", "knowledge", "A 60-second grounding practice (not therapy)"],
  [11, "Tomorrow's Humanity", "Interplanetary", "story", "A civilization with no word for 'mine' (imagination)"],
  [11, "The Science of Understanding", "HyperX", "knowledge", "Why your brain predicts before it sees"],
  [12, "From Imagination to Creation", "Aether", "demo", "Three songs from the same sentence, three moods"],
  [12, "Inside the Mirror", "ReflectMe", "story", "How the refund rules work: fair, plain, written down"],
  [13, "One Question, Infinite Possibilities", "Mirror", "demo", "(SQ) Pyetja që s'e kam bërë kurrë"],
  [13, "The Science of Understanding", "ParticleX", "knowledge", "What a photon 'experiences' (careful, honest physics)"],
  [14, "Discover ReflectMe", "ReflectMe", "offer", "Week 2 recap + start free"],
  [14, "YouTube deep video", "Book", "demo", "8-minute: writing a whole short story with the Book, start to end"],
  [15, "Beyond the Mirror", "Mirror", "story", "What would you tell yourself one year ago?"],
  [15, "From Imagination to Creation", "ArtX", "demo", "From a word to an image style"],
  [16, "The Science of Understanding", "Evolve Med", "knowledge", "Your gut and your mood: what is known, what isn't"],
  [16, "Discover ReflectMe", "Live voice", "demo", "Talking to the Mirror out loud"],
  [17, "The Art of Reflection", "Mirror", "knowledge", "The 'two columns' decision practice"],
  [17, "Tomorrow's Humanity", "Interplanetary", "story", "(SQ) Një qytetërim pa luftë — imagjinatë"],
  [18, "From Imagination to Creation", "Invent", "demo", "Kids' idea → buildable toy (with a parent)"],
  [18, "One Question, Infinite Possibilities", "Mirror", "demo", "Viewer question of the week (from comments)"],
  [19, "The Science of Understanding", "HyperX", "knowledge", "Why we remember emotional moments better"],
  [19, "Inside the Mirror", "ReflectMe", "story", "A day of building ReflectMe (screen-only)"],
  [20, "Discover ReflectMe", "Akashic", "demo", "Living Timelines: walking into a memory"],
  [20, "Beyond the Mirror", "Mirror", "story", "Coherence: when what you think, say and do agree"],
  [21, "Discover ReflectMe", "ReflectMe", "offer", "Week 3 recap + Explorer plan, plainly"],
  [21, "YouTube deep video", "Aether", "demo", "Making an album of feelings in the Aether"],
  [22, "The Science of Understanding", "ParticleX", "knowledge", "Entanglement without the hype"],
  [22, "From Imagination to Creation", "Book", "demo", "(SQ) Përrallë për fëmijë me Librin"],
  [23, "The Art of Reflection", "HealX", "knowledge", "Noticing the inner critic's voice"],
  [23, "Tomorrow's Humanity", "Interplanetary", "story", "Cities designed for wonder (imagination)"],
  [24, "One Question, Infinite Possibilities", "Mirror", "demo", "“What would love do here?” — asked live"],
  [24, "Discover ReflectMe", "Illustrations", "demo", "Illustrated stories in the Book"],
  [25, "The Science of Understanding", "Evolve Med", "knowledge", "How habits form (basal ganglia), simply"],
  [25, "Inside the Mirror", "ReflectMe", "story", "Privacy: what stays on your device"],
  [26, "From Imagination to Creation", "Manifest", "demo", "From a goal to this week's plan"],
  [26, "Beyond the Mirror", "Mirror", "story", "(SQ) Çfarë dëshiron të mbash mend?"],
  [27, "Discover ReflectMe", "Codex", "demo", "The Codex as a museum of imagined worlds"],
  [27, "The Science of Understanding", "HyperX", "knowledge", "The spacing effect: learn more by studying less at once"],
  [28, "Discover ReflectMe", "ReflectMe", "offer", "Month recap: what people made (with permission only)"],
  [28, "YouTube deep video", "ReflectMe", "story", "The full tour of ReflectMe in 10 minutes"],
  [29, "One Question, Infinite Possibilities", "Mirror", "demo", "Best viewer question of the month"],
  [29, "Tomorrow's Humanity", "Interplanetary", "story", "What would first contact teach us about ourselves?"],
  [30, "Inside the Mirror", "ReflectMe", "story", "30 days in: what we learned, what's next"],
  [30, "Beyond the Mirror", "Mirror", "story", "What do you wish to remember, dear one?"],
];

export const STARTER_PLAN: ContentItem[] = PLAN.map(([day, series, fragment, pillar, title], i) => {
  const sq = title.startsWith("(SQ)");
  const deep = series === "YouTube deep video";
  return {
    id: `p${String(day).padStart(2, "0")}-${i}`,
    day,
    lang: sq ? "sq" : "en",
    series,
    fragment,
    pillar,
    platforms: deep ? ["youtube"] : SHORT,
    seconds: deep ? 480 : 40,
    title: title.replace(/^\(SQ\)\s*/, ""),
    hook: "",
    scenes: [],
    cta: "",
    caption: "",
    hashtags: [],
    record: "",
    campaign: `d${String(day).padStart(2, "0")}-${fragment.toLowerCase().replace(/[^a-z0-9]+/g, "-")}`,
    status: "idea",
  };
});

/** a campaign link with UTM parameters (privacy-conscious: no personal data in the link) */
export function campaignLink(item: Pick<ContentItem, "campaign">, platform: Platform, path = "/"): string {
  const source = platform === "youtube_shorts" ? "youtube" : platform;
  const medium = platform === "youtube" ? "video" : "short";
  const u = new URL(path, `https://${SITE}`);
  u.searchParams.set("utm_source", source);
  u.searchParams.set("utm_medium", medium);
  u.searchParams.set("utm_campaign", item.campaign);
  return u.toString();
}

/* ---------------- the free-resource registry (€0 extra) ---------------- */

export interface Resource {
  key: string;
  name: string;
  use: string;
  cost: string;
  limit: string;
  status: "ready" | "needs_founder" | "not_used";
  note: string;
}

export const RESOURCES: Resource[] = [
  { key: "site", name: "ReflectMe itself (screen recordings)", use: "Real demos — the main content", cost: "€0", limit: "Credits spent in demos come from the founder's own account", status: "ready", note: "Record with the phone's or computer's built-in screen recorder." },
  { key: "ffmpeg", name: "FFmpeg", use: "Cut, resize to 1080×1920, burn subtitles, join scenes", cost: "€0 (open source)", limit: "None", status: "ready", note: "Runs in Claude's workspace." },
  { key: "capcut", name: "Native editors (TikTok/Instagram/YouTube apps)", use: "Final touches, native sounds, scheduling", cost: "€0", limit: "Platform music only inside each platform", status: "needs_founder", note: "Use the platforms' own licensed sounds rather than downloading music." },
  { key: "tiktok", name: "TikTok Content Posting API", use: "Automatic publishing", cost: "€0", limit: "Unaudited apps: private posts only, up to 5 users / 24 h", status: "needs_founder", note: "Founder creates a TikTok developer app, then applies for the audit." },
  { key: "instagram", name: "Instagram API (own professional account)", use: "Automatic Reels publishing", cost: "€0", limit: "50 posts per 24 h", status: "needs_founder", note: "Professional account + Meta developer app. No app review needed for your own account." },
  { key: "youtube", name: "YouTube Data API", use: "Automatic uploads", cost: "€0", limit: "Unverified projects: uploads locked private until the audit", status: "needs_founder", note: "Google Cloud project + audit form; until then, upload in YouTube Studio by hand." },
  { key: "gemini", name: "Gemini (already used by ReflectMe)", use: "Stills for intros/thumbnails", cost: "Paid per use on the house key", limit: "Not free — only with founder approval", status: "not_used", note: "Off by default: €0 rule." },
  { key: "claude", name: "Claude (this workspace)", use: "Scripts, captions, translation, analysis, editing", cost: "Existing subscription", limit: "Session limits", status: "ready", note: "" },
  { key: "analytics", name: "ReflectMe campaign tracking (UTM)", use: "Visits, sign-ups, purchases per video", cost: "€0", limit: "Measures only what happens on reflectme.space", status: "ready", note: "Built in, privacy-conscious: no cookies, no personal data in links." },
];
