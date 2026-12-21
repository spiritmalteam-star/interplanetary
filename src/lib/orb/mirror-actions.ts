/* THE MIRROR ACTS (founder, 2026-12-13) — any Mirror in the hall hears a clear request to DO something and does it, with no
   clicks: "make me a song about the sea" opens the Aether and composes; "write a book about courage" opens the Book Mirror and
   begins; "grow branches about dreams" asks and opens a learning tree on the answer; "take me to HealX" turns the Orb there.

   Pure and instant: it reads the visitor's own words (11 languages), never calls a model and never costs a credit by itself.
   It acts only on a REQUEST — a doing word AND a thing — so "I love this song" or "how do I make a song?" stay conversations.
   Each Mirror keeps its own voice: the router only chooses WHERE the words go; the Mirror there answers as itself. */

export type ActionScope =
  | "akashic"
  | "book"
  | "invent"
  | "manifest"
  | "healx"
  | "hyperx"
  | "interplanetary"
  | "aether"
  | "artx"
  | "evolvemed"
  | "particlex";

export type MirrorAction =
  | { kind: "music"; prompt: string }
  | { kind: "book"; prompt: string }
  | { kind: "tree"; prompt: string }
  | { kind: "scope"; scope: ActionScope; prompt: string };

const L = "\\p{L}\\p{M}";
/** a word that may carry an ending (make → makes, krijo → krijoj), never inside another word */
const stem = (alts: string[]) => new RegExp(`(?<![${L}])(?:${alts.join("|")})[${L}]*`, "iu");
/** scripts without spaces between words (Chinese) or with joined particles (Arabic): plain containment */
const plain = (alts: string[]) => new RegExp(`(?:${alts.join("|")})`, "u");

/** whole words only (a doing word must never hide inside another: "hap" ≠ "happy", "crea" ≠ "creative") */
const word = (alts: string[]) => new RegExp(`(?<![${L}])(?:${alts.join("|")})(?![${L}])`, "iu");

const MAKE = word([
  "make", "create", "compose", "write", "generate", "produce", "sing", "craft",
  "bëj", "bej", "bëjmë", "bëni", "beni", "bëje", "banni", "bani", "ban", "bajmë", "krijo", "krijoj", "krijoni", "kompozo", "kompozoj", "shkruaj", "shkruaje", "shkruani", "gjenero", "këndo", "kendo", "ndërto", "ndërtoj",
  "mach", "mache", "machen", "erstell", "erstelle", "erstellen", "komponier", "komponiere", "komponieren", "schreib", "schreibe", "schreiben", "generier", "generiere", "sing", "singe", "bau", "baue",
  "maak", "maken", "creëer", "creeer", "componeer", "schrijf", "schrijven", "genereer", "zing", "bouw",
  "fais", "faire", "crée", "cree", "créer", "creer", "compose", "composer", "écris", "ecris", "écrire", "ecrire", "génère", "genere", "générer", "chante", "chanter", "construis",
  "haz", "hacer", "crea", "crear", "compón", "compon", "componer", "escribe", "escribir", "genera", "generar", "canta", "cantar", "construye",
  "faz", "faça", "faca", "fazer", "cria", "crie", "criar", "compõe", "compoe", "compor", "escreve", "escreva", "escrever", "gera", "gere", "gerar", "cante", "constrói",
  "сделай", "сделайте", "создай", "создайте", "сочини", "напиши", "напишите", "сгенерируй", "спой", "построй",
  "बनाओ", "बनाइए", "बनाएँ", "बनाएं", "लिखो", "लिखिए", "रचो", "गाओ",
]);
const MAKE_JOINED = plain(["اصنع", "أنشئ", "انشئ", "ألّف", "ألف", "اكتب", "ولّد", "غنّ", "做", "创作", "写", "生成", "唱", "来一首"]);

const OPEN = word([
  "open", "start", "begin", "grow", "build", "launch", "go to", "take me to", "switch to", "bring me to",
  "hap", "hape", "fillo", "rrit", "rrite", "shko te", "shko tek", "më dërgo", "me dergo", "më ço", "me co",
  "öffne", "oeffne", "starte", "beginne", "geh zu", "bring mich zu", "wechsle zu",
  "ga naar", "breng me naar",
  "ouvre", "commence", "va à", "va a", "emmène-moi", "emmene-moi",
  "abre", "abra", "empieza", "comienza", "começa", "comeca", "ve a", "vai para", "llévame", "llevame", "leva-me",
  "открой", "начни", "вырасти", "перейди", "отведи",
  "खोलो", "खोलिए", "शुरू करो", "ले चलो",
]);
const OPEN_JOINED = plain(["افتح", "ابدأ", "انتقل إلى", "خذني إلى", "打开", "开始", "进入", "带我去", "切换到"]);

const SONG = stem([
  "song", "music", "melod", "tune", "lullab", "soundtrack", "mantra", "chant",
  "këng", "keng", "muzik", "melodi",
  "lied", "musik", "liedje", "muziek", "nummer",
  "chanson", "musique", "mélodie",
  "canción", "cancion", "música", "musica", "melodía", "canção", "cancao",
  "песн", "музык", "мелоди",
  "गाना", "गीत", "संगीत", "धुन",
]);
const SONG_JOINED = plain(["أغنية", "اغنية", "موسيقى", "لحن", "歌", "音乐", "曲子", "旋律"]);

const BOOK = word(["book", "books", "ebook", "storybook", "story", "stories", "tale", "fairy tale", "novel",
  "tregim", "tregimin", "tregime", "histori", "historinë", "përrallë", "perralle", "përrallën", "roman", "romanin",
  "geschichte", "märchen", "verhaal", "histoire", "conte", "roman", "cuento", "historia", "novela", "conto", "história", "рассказ", "сказку", "сказка", "кहानी", "कहानी", "libër", "liber", "librin", "libra", "buch", "bücher", "boek", "boeken", "livre", "livres", "libro", "libros", "livro", "livros", "книгу", "книга", "книжку", "किताब", "पुस्तक"]);
const BOOK_JOINED = plain(["كتاب", "书", "本书"]);

const TREE = stem([
  "branches", "learning tree", "mind map", "mindmap", "tree of",
  "degë", "dege", "degët", "deget", "pemë", "peme", "pemën",
  "zweige", "baum", "takken", "boom", "arbre", "carte mentale", "ramas", "árbol", "arbol", "mapa mental", "ramos", "árvore", "arvore",
  "ветви", "ветк", "дерево", "शाखा", "पेड़",
]);
const TREE_JOINED = plain(["فروع", "شجرة", "分支", "思维导图", "知识树"]);

/* each Mirror by the names people call it, in every language that renames it */
const SCOPE_NAMES: [ActionScope, string[]][] = [
  ["akashic", ["akashic", "akashik", "akasha", "akaşik", "акаш", "आकाश", "أكاشي", "阿卡西"]],
  ["aether", ["aether", "eter", "éther", "éter", "äther", "эфир", "ईथर", "الأثير", "以太"]],
  ["healx", ["healx", "heal x"]],
  ["hyperx", ["hyperx", "hyper x"]],
  ["manifest", ["manifest", "manifestim", "manifestation", "manifestación", "manifestação"]],
  ["invent", ["invent", "the forge", "forge", "farkë", "schmiede"]],
  ["artx", ["artx", "art x"]],
  ["evolvemed", ["evolvemed", "evolve med"]],
  ["particlex", ["particlex", "particle x"]],
  ["interplanetary", ["interplanetary", "interplanetar"]],
  ["book", ["book mirror", "book maker", "pasqyra e librit"]],
];

const COURTESY = /^(?:please|pls|hey|ok|okay|now|mirror|can you|could you|would you|will you|i want you to|i'd like you to|i would like you to|let's|lets|i want to|i'd like to|të lutem|te lutem|mund të|mund te|a mund të|a mund te|dua që të|dua qe te|dua të|dua te|pasqyrë|bitte|kannst du|könntest du|ich möchte|kun je|wil je|ik wil|s'il te plaît|s'il vous plaît|peux-tu|pouvez-vous|je veux|por favor|puedes|podrías|quiero|você pode|pode|quero|пожалуйста|можешь|можете|хочу|कृपया|من فضلك|أريد|请你|请|帮我)[\s,!.:]*/iu;
const QUESTION = /^(?:how|what|why|when|where|who|is|are|does|do i|can i|should i|si |çfarë|cfare|pse |kur |ku |wie|was |warum|wann|wo |hoe|wat |waarom|comment|pourquoi|qu'est|quand|cómo|como |qué|que es|por qué|porque|o que|quando|как|что|почему|когда|где|कैसे|क्या|क्यों|كيف|ما |لماذا|怎么|如何|什么|为什么)/iu;
const ABOUT = /(?<![\p{L}])(?:about|on|for|regarding|rreth|për|per|über|ueber|zu|over|sur|à propos de|sobre|acerca de|о|об|про|के बारे में)\s+(.+)$/iu;
const ABOUT_JOINED = /(?:عن|关于)\s*(.+)$/u;
const AND = /^(?:\s*[,.:;-]\s*|\s+)?(?:and|then|e|dhe|pastaj|und|dann|en|et|puis|y|luego|e depois|и|затем|و|然后|और)?\s*/iu;

const has = (text: string, a: RegExp, b?: RegExp) => a.test(text) || (b ? b.test(text) : false);
const clean = (s: string) => s.replace(/\s+/g, " ").trim();

/** "tell me a story" — telling is a doing word only for a story or a book */
const TELL = word(["tell", "tell me", "read me", "trego", "më trego", "me trego", "rrëfe", "erzähl", "erzähle", "vertel", "raconte", "cuéntame", "cuentame", "conta", "conte-me", "расскажи"]);

/** what the visitor asked the Mirror to DO, or null when it is simply something to talk about */
/** a request for a TEXT about music — a prompt for it, or lyrics / a description to be WRITTEN — rather than the music itself
    ("write a prompt so I can create this song", "write lyrics for a song about my father"). "A pop song with lyrics" still sings. */
const PROMPT_WORD = /(?<![\p{L}])(?:prompts?|promt|promp|prompti|promptin)(?![\p{L}])/iu;
const WRITE_VERB = /(?<![\p{L}])(?:write|draft|shkruaj|shkruani|shkruam|schreib\p{L}*|écri\p{L}*|ecri\p{L}*|escrib\p{L}*|scriv\p{L}*|schrijf|напиш\p{L}*|लिख\p{L}*|写)(?![\p{L}])/iu;
const TEXT_THING = /(?<![\p{L}])(?:lyrics?|text|description|script|words|caption|tekst\p{L}*|vargje|përshkrim\p{L}*|pershkrim\p{L}*|liedtext|songtext|paroles|letra|testo|текст|слова|बोल|歌词)(?![\p{L}])/iu;
export function writesAboutMusic(text: string): boolean {
  return PROMPT_WORD.test(text) || (WRITE_VERB.test(text) && TEXT_THING.test(text));
}

export function readAction(input: string): MirrorAction | null {
  const text = clean(input);
  if (text.length < 4 || text.length > 600) return null;
  /* a question about how something works is a conversation, not a request (a polite "can you make…" still counts) */
  if ((QUESTION.test(text) || /[?？؟]$|吗$/u.test(text)) && !COURTESY.test(text)) return null;

  /* the doing word must OPEN the request — after any courtesy ("please", "can you") — so "I read a creative book" never acts */
  let lead = text;
  for (let i = 0; i < 3; i++) lead = lead.replace(COURTESY, "");
  const head = lead.split(" ").slice(0, 3).join(" ");
  const headJoined = lead.slice(0, 8);
  /* Hindi places the doing word last ("मेरे लिए एक गाना बनाओ") */
  const tail = /[\u0900-\u097F]/u.test(lead) ? lead.split(" ").slice(-2).join(" ") : "";
  const make = MAKE.test(head) || MAKE_JOINED.test(headJoined) || (tail !== "" && MAKE.test(tail));
  const open = OPEN.test(lead.split(" ").slice(0, 4).join(" ")) || OPEN_JOINED.test(headJoined) || (tail !== "" && OPEN.test(tail));

  /* a learning tree: grow / open / make … branches, a tree of, a mind map */
  if ((open || make) && has(text, TREE, TREE_JOINED)) {
    const about = text.match(ABOUT)?.[1] ?? text.match(ABOUT_JOINED)?.[1];
    return { kind: "tree", prompt: clean(about ?? text) };
  }
  /* a named Mirror: take me to HealX (and anything said after it is asked there) */
  if (open) {
    const low = text.toLowerCase();
    for (const [scope, names] of SCOPE_NAMES) {
      for (const n of names) {
        const at = low.indexOf(n);
        if (at < 0) continue;
        if (/\p{L}/u.test(low[at - 1] ?? "") && !/[一-鿿؀-ۿ]/u.test(n)) continue; // inside another word
        const rest = clean(text.slice(at + n.length).replace(AND, ""));
        return { kind: "scope", scope, prompt: rest.length >= 8 ? rest : "" };
      }
    }
  }
  /* a song: make / compose / sing / play / "I want" … a song, music, a melody (founder, 2026-12-16: any direct ask) — but NOT a
     request to WRITE about one (founder, 2026-12-21: "write a prompt so I can create this song" was sent straight to the Aether):
     a prompt, lyrics, a description or a script for a song is words, answered where it was asked */
  const askHead = ASK.test(lead.split(" ").slice(0, 3).join(" "));
  if ((make || askHead) && (has(text, SONG, SONG_JOINED) || (askHead && PIECE.test(text))) && !writesAboutMusic(text)) return { kind: "music", prompt: text };
  /* a book: write / make / begin / tell … a book, a story, a tale */
  const telling = TELL.test(head) && !/(?<![\p{L}])(?:tell(?: me)? about|trego (?:për|per|rreth)|erzähl(?:e)? (?:mir )?(?:von|über)|raconte(?:-moi)? sur|расскажи (?:о|об|про))(?![\p{L}])/iu.test(lead);
  if ((make || open || telling) && has(text, BOOK, BOOK_JOINED)) return { kind: "book", prompt: text };
  return null;
}

/** the Mirror a request belongs to (null: the one the visitor is already in answers it) */
export function actionScope(a: MirrorAction): ActionScope | null {
  return a.kind === "music" ? "aether" : a.kind === "book" ? "book" : a.kind === "scope" ? a.scope : null;
}

/* INSIDE THE AETHER (founder, 2026-12-13): a song is composed only when the visitor asks for one — "make me a song", "play
   something calm for sleep", "a beat for running", "këndo diçka", "dua një këngë". Talking about music stays a conversation. */
const ASK = word([
  "play", "shape", "bring", "channel", "give me", "i want", "i'd like", "i need", "let me hear", "another", "one more", "again",
  "luaj", "më jep", "me jep", "dua", "një tjetër", "nje tjeter", "përsëri", "perseri",
  "spiel", "spiele", "gib mir", "ich will", "speel", "geef me", "joue", "donne-moi", "toca", "dame", "quiero", "toque", "me dá", "quero",
  "сыграй", "дай", "хочу", "बजाओ", "चाहिए",
]);
const PIECE = stem([
  "piece", "track", "beat", "composition", "instrumental", "rhythm", "frequenc", "soundscape", "ambient", "ballad", "anthem", "hymn",
  "pjesë", "pjese", "ritëm", "ritem", "frekuenc", "himn", "baladë", "balade",
  "stück", "stueck", "morceau", "pieza", "peça", "трек", "पीस",
]);

export function asksForMusic(input: string): boolean {
  const text = clean(input);
  if (text.length < 3 || text.length > 600) return false;
  if (writesAboutMusic(text)) return false;
  if (readAction(text)?.kind === "music") return true;
  if ((QUESTION.test(text) || /[?？؟]$/u.test(text)) && !COURTESY.test(text)) return false;
  let lead = text;
  for (let i = 0; i < 3; i++) lead = lead.replace(COURTESY, "");
  const head = lead.split(" ").slice(0, 4).join(" ");
  const doing = MAKE.test(head) || ASK.test(head) || MAKE_JOINED.test(lead.slice(0, 8)) || /[ऀ-ॿ]/u.test(lead) && (MAKE.test(lead) || ASK.test(lead));
  const thing = has(text, SONG, SONG_JOINED) || PIECE.test(text);
  if (doing && thing) return true;
  /* "something calm for sleep", "again", "another one" inside the Aether after a song */
  return ASK.test(head) && /(?<![\p{L}])(?:something|one|it|diçka|dicka|një|nje|etwas|iets|quelque chose|algo|что-нибудь)(?![\p{L}])/iu.test(text);
}

/**
 * INSIDE THE AETHER, MUSIC ASKED FOR IS MUSIC MADE (founder, 2026-12-17: "the Aether doesn't create music, it just walks and
 * describes it"). In the Aether a wish named by a music word is a request even without a doing word — "music for sleep",
 * "a song about the sea", "një këngë për nënën", "I would like a song about stars". Only a real question about music
 * ("what is music?", "why do songs make me cry?") stays conversation.
 */
export function asksForMusicInAether(input: string, promptOnly = false): boolean {
  const text = clean(input);
  /* asked to WRITE a prompt or lyrics: the Aether answers in words (founder, 2026-12-21) */
  if (writesAboutMusic(text)) return false;
  if (asksForMusic(text)) return true;
  if (text.length < 3 || text.length > 600) return false;
  const question = (QUESTION.test(text) || /[?？؟]$/u.test(text)) && !COURTESY.test(text);
  if (question) return false;
  if (has(text, SONG, SONG_JOINED) || PIECE.test(text)) return true;
  /* "OTHER — MY PROMPT ONLY" (founder, 2026-12-19): with this genre chosen, the visitor's words ARE the song's description
     ("upbeat 90s eurodance about summer nights") — every message that is not a question or a bare greeting composes */
  if (!promptOnly) return false;
  const words = text.replace(COURTESY, "").trim().split(/\s+/u).filter(Boolean);
  return words.length >= 2 && !/^(?:hi|hello|hey|thanks|thank you|ok|okay|yes|no|faleminderit|përshëndetje|pershendetje|po|jo)\b/iu.test(text);
}
