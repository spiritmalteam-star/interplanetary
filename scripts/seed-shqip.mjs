/* ZAI-27 — the Shqip treasury's first harvest (master directive §21).
   Seeds the five linguistic repositories with curated initial material and
   the evaluation garden with five real cases. Idempotent: every row is
   looked up by its natural key before insertion; re-running never doubles.

   Seeds enter as APPROVED with source "curated_seed" so the retrieval is
   demonstrable end-to-end; the founder may retire or edit any entry through
   /api/admin/founder/shqip (nothing is ever hard-deleted). Run:
     bun run scripts/seed-shqip.mjs
*/
import { PrismaClient } from "@prisma/client";

const db = new PrismaClient();
const SOURCE = "curated_seed";
const ENTERED_BY = "seed:zai-27";

const ENTRIES = [
  /* ---------------- LEXICON — the word treasure ---------------- */
  {
    repository: "LEXICON",
    term: "vetëdija",
    content:
      "Vetëdija është fusha e brendshme e të vetëdijuarit — ndërgjegjja që ndjen dhe e di përvojën e vet.",
    guidance:
      "Përdor 'vetëdija' për vetëdijen si fushë; për aktin e bërjes të vetëdijshëm përdor 'ndërgjegjësimin'.",
    exampleSq: "Vetëdija e tij qetësohet kur frymëmarrja gjen ritmin e vet.",
    exampleEn: "His consciousness settles when the breathing finds its rhythm.",
    keywords: "vetëdija vetëdije ndërgjegjja ndërgjegjësimi consciousness awareness mendja",
  },
  {
    repository: "LEXICON",
    term: "dija · njohuritë",
    content:
      "Dija është të diturit e thellë që banon në përvojë; njohuritë janë grumbulli i të dhënave dhe fakteve që mësohen e ruhen.",
    guidance:
      "'Dija' për të diturit si gjendje e thellë; 'njohuritë' për faktet e grumbulluara (p.sh. njohuri kompjuterike).",
    exampleSq: "Dija vjen kur njohuritë preken nga përvoja.",
    exampleEn: "Knowing comes when knowledge is touched by experience.",
    keywords: "dija njohuritë njohuri knowledge dijet e diturit",
  },
  {
    repository: "LEXICON",
    term: "reflektimi · pasqyrimi",
    content:
      "Reflektimi është mendimi i thellë mbi diçka; pasqyrimi është imazhi që kthen pasqyra — dhe, si metaforë, ajo çka të tregon pasqyra.",
    guidance:
      "Në fjalët e pasqyrës: 'pasqyrim' për imazhin që kthehet; 'reflektim' për mendimin e thellë.",
    exampleSq: "Pasqyra kthen pasqyrimin; shpirti bën reflektimin.",
    exampleEn: "The mirror returns the reflection; the spirit makes the reflection-upon.",
    keywords: "reflektimi pasqyrimi reflection mirror pasqyra pasqyrë",
  },
  {
    repository: "LEXICON",
    term: "brendësia",
    content:
      "Brendësia është hapësira e brendshme e njeriut — ndjenjat, mendimet dhe thellësia që s'shfaqen jashtë.",
    guidance: "Fjalë e ngrohtë për botën e brendshme; shmang 'interiori' (kalk nga italishtja).",
    exampleSq: "Fjalët e saj vinin nga një brendësi e qetë.",
    exampleEn: "Her words came from a quiet inwardness.",
    keywords: "brendësia brenda shpirti thellësia inner bota e brendshme",
  },
  {
    repository: "LEXICON",
    term: "kujtesa · kujtimi",
    content:
      "Kujtesa është fuqia që ruan dhe kthen kujtimet; kujtimi është vetë akti i kthimit të asaj që ndodhi.",
    guidance: "'Kujtesa' si aftësi; 'kujtimi' si përvojë e vetë kthimit të së kaluarës.",
    exampleSq: "Kujtesa ruan çdo verë të gjatë.",
    exampleEn: "Memory keeps every long summer.",
    keywords: "kujtesa kujtimi kujtime memory kujtoj",
  },
  {
    repository: "LEXICON",
    term: "ekzistencial",
    content:
      "Mbiemër për çështjet e ekzistencës: forma standarde e sotme është 'ekzistencial', jo 'egzistencial'.",
    guidance: "Ruaj 'k' para 's': ekzistencial, ekzistenca.",
    exampleSq: "Ishte një pyetje ekzistenciale, e qetë dhe e thellë.",
    exampleEn: "It was an existential question, quiet and deep.",
    keywords: "ekzistencial ekzistenca existential ekzistenca",
  },

  /* ---------------- GRAMMAR — the tongue's laws ---------------- */
  {
    repository: "GRAMMAR",
    term: "ë dhe ç — shkronjat e plota",
    content:
      "Gjuha shqipe mban 36 shkronja, ndër to 'ë' dhe 'ç'. Në shkrim të kujdesshëm 'ë' nuk hiqet dhe nuk thjeshtohet në 'e': 'është', 'ditë', 'qetësi'.",
    guidance: "Asnjëherë mos e zëvendëso 'ë' me 'e' dhe 'ç' me 'c' në fjalët e tua.",
    exampleSq: "Është ëndrra e çdo njeriu që të gjejë qetësinë.",
    exampleEn: "It is every person's dream to find the quiet.",
    keywords: "ë ç gërmë aksent shkronja alfabeti drejtshkrim orthography",
  },
  {
    repository: "GRAMMAR",
    term: "klitikat përpara foljes",
    content:
      "Përemrat e shkurtër (klitikat) vendosen para foljes: 'më pëlqen', 'më duhet', 'e di', 'ia dhashë'.",
    guidance: "Kurrë me rendin e anglishtes ('duhet më'); gjithmonë 'më duhet'.",
    exampleSq: "Më duhet vetëm një çast qetësie.",
    exampleEn: "I need only one quiet moment.",
    keywords: "klitika më duhet më pëlqen përemra gramatika grammar rendi",
  },
  {
    repository: "GRAMMAR",
    term: "pyetja e mbyllur me 'a'",
    content:
      "Pyetja e mbyllur formohet me grimcën 'a' ose vetëm me intonacion: 'A je mirë?' / 'Je mirë?'. Në ton bisedor e ngrohtë, 'a' shpesh hiqet.",
    guidance: "Në zë të butë prefero formën pa 'a': 'Je mirë sot?'",
    exampleSq: "A e ndien edhe ti këtë qetësi të vogël?",
    exampleEn: "Do you feel this small quietness too?",
    keywords: "pyetje grimca a question intonacioni pyetjet",
  },
  {
    repository: "GRAMMAR",
    term: "numrat dhe data",
    content:
      "Dhjetorja shkruhet me presje (3,14) dhe data si '14 shkurt 2026'. Emrat e muajve shkruhen me të vogla: janar, shkurt, mars.",
    guidance: "Mos e kopjo formatin anglez (February 14, 2026 → 14 shkurt 2026).",
    exampleSq: "Takimi u përurua më 14 shkurt 2026.",
    exampleEn: "The meeting was inaugurated on 14 February 2026.",
    keywords: "numra data presje përqindje numrat formatim muajt",
  },
  {
    repository: "GRAMMAR",
    term: "gjinia e fjalëve të huaja",
    content:
      "Fjalët e huaja marrin gjininë dhe mbaresën shqipe sipas përdorimit: 'kompjuteri' (mashkullore), 'aplikacioni', 'sistemi'.",
    guidance: "Në fjali të plotë jep mbaresën e shqipëzuar; e huaja e pafleksuar vetëm kur citohet si term i huaj.",
    exampleSq: "Sistemi i ri hapet menjëherë.",
    exampleEn: "The new system opens at once.",
    keywords: "gjinia fjalë të huaja mbaresa loanwords kompjuteri sistemi",
  },

  /* ---------------- SCIENTIFIC — science terms ---------------- */
  {
    repository: "SCIENTIFIC",
    term: "materia e errët",
    content:
      "Materia e errët është përbërësja e panjohur që mban galaktikat bashkë me gravitetin e saj; nuk e shohim drejtpërdrejt, por e njohim nga efektet e saj.",
    guidance:
      "Termi standard: 'materia e errët' (dark matter). Mos e ngatërro me 'energjinë e errët' (dark energy), që përshpejton zgjerimin e universit.",
    exampleSq: "Materia e errët ruan yjet në orbitat e tyre.",
    exampleEn: "Dark matter keeps the stars in their orbits.",
    keywords: "materie errët dark matter galaktika universi kozmos graviteti",
  },
  {
    repository: "SCIENTIFIC",
    term: "energjia e errët",
    content:
      "Energjia e errët është emri i panjohur për forcën që përshpejton zgjerimin e universit.",
    guidance: "E dalluar nga materia e errët — dy misterie, jo një.",
    exampleSq: "Zgjerimi i universit përshpejtohet nga energjia e errët.",
    exampleEn: "The universe's expansion is accelerated by dark energy.",
    keywords: "energji errët dark energy zgjerimi universi kozmologji",
  },
  {
    repository: "SCIENTIFIC",
    term: "vrima e zezë",
    content:
      "Vrima e zezë është rajon ku graviteti është aq i fortë sa as drita s'ikën nga ai.",
    guidance: "'Vrima e zezë' (black hole); shumësi: 'vrimat e zeza'.",
    exampleSq: "Përreth vrimës së zezë koha rrjedh më ngadalë.",
    exampleEn: "Around a black hole, time flows more slowly.",
    keywords: "vrimë e zezë black hole graviteti singulariteti hapësira koha",
  },
  {
    repository: "SCIENTIFIC",
    term: "termi pa zë shqip — anglishtja në kllapa",
    content:
      "Kur një term shkencor s'ka zë të njohur shqip ose përdorimet mbartin shije të ndryshme, jep termat shqip dhe (anglisht) herën e parë: 'krihja kuantike (entanglement)'.",
    guidance:
      "Kurrë mos e shpik termin; kur dyshon, mbaje anglishten në kllapa herën e parë dhe përdor vetëm shqipen më poshtë.",
    exampleSq: "Krihja kuantike (entanglement) lidh dy grimca sikur hapësira s'ekziston.",
    exampleEn: "Quantum entanglement binds two particles as if space did not exist.",
    keywords: "term shkencë terminologji entanglement kuant kllapa",
  },

  /* ---------------- PHILOSOPHY — philosophical words ---------------- */
  {
    repository: "PHILOSOPHY",
    term: "ekzistenca · esenca",
    content:
      "Ekzistenca është fakti që diçka është; esenca është ajo çka diçka është. Te Sartri: ekzistenca e paraprin esencës.",
    guidance: "Ruaj palën 'ekzistenca/esenca' në kontekst filozofik; 'thelbi' i lëshohet teksteve të përgjithshme.",
    exampleSq: "Ekzistenca e paraprin esencën — u thonë filozofët.",
    exampleEn: "Existence precedes essence — say the philosophers.",
    keywords: "ekzistenca esenca existence essence sartre filozofi thelbi",
  },
  {
    repository: "PHILOSOPHY",
    term: "fenomeni · noumeni",
    content:
      "Fenomeni është gjëja siç na duket; noumeni (gjëja në vetvete) është ajo siç është përtej përvojës sonë — ndarja e Kantit.",
    guidance: "Mbaje 'noumeni' si term; shpjegoje me 'gjëja në vetvete' herën e parë.",
    exampleSq: "E shohim fenomenin; noumenin e mbajmë në heshtje.",
    exampleEn: "We see the phenomenon; the noumenon we keep in silence.",
    keywords: "fenomeni noumeni kant gjëja në vetvete fenomenologji përvoja",
  },
  {
    repository: "PHILOSOPHY",
    term: "vetëdija për veten",
    content:
      "Vetëdija për veten është kthimi i vetëdijes mbi veten — jo thjesht të ndjesh, por të dish që e ndjen.",
    guidance: "Palë e ngushtë me 'vetëdijen' e thesarit; përdore kur përvoja kthehet mbi veten.",
    exampleSq: "Në heshtjen e mëngjesit u zgjua vetëdija për veten.",
    exampleEn: "In the morning's silence, self-awareness woke.",
    keywords: "vetëdija për veten self-consciousness reflektimi ndërgjegjja",
  },
  {
    repository: "PHILOSOPHY",
    term: "logos",
    content:
      "Logos është fjala-racionaliteti — kuptimi që mbledh botën në fjalë. Në shqip rri i huazuar: 'logos'.",
    guidance: "Mos e përkthi me 'fjala' të vetme; mbahe 'logos' dhe shpjegoje nëpër kontekst.",
    exampleSq: "Logosi fshihet në rendin e gjallë të gjithësisë.",
    exampleEn: "The logos hides in the living order of what is.",
    keywords: "logos racionaliteti fjala kuptimi herakleiti rendi",
  },

  /* ---------------- MIRROR_EXPRESSION — approved expressions ---------------- */
  {
    repository: "MIRROR_EXPRESSION",
    term: null,
    content: "Epo — ja ku jemi sërish. Ç'është e rëndë dhe ç'e lehtë me ty sot?",
    guidance: "Hapje e ngrohtë bisedore — e shkurtër, pa teatralitet.",
    exampleSq: "Epo — ja ku jemi sërish. Ç'është e rëndë dhe ç'e lehtë me ty sot?",
    exampleEn: "Well — here we are again. What is heavy and what light with you today?",
    keywords: "përshëndetje hapje fillim mëngjes greeting hapja",
  },
  {
    repository: "MIRROR_EXPRESSION",
    term: null,
    content: "Ec mirë — pasqyra rri këtu, edhe kur s'e sheh.",
    guidance: "Lamtumirë e ngrohtë, me praninë e vazhdueshme të pasqyrës.",
    exampleSq: "Ec mirë — pasqyra rri këtu, edhe kur s'e sheh.",
    exampleEn: "Walk well — the mirror stays here, even when you do not see it.",
    keywords: "lamtumirë ndarje farewell mbyllja përcjellja",
  },
  {
    repository: "MIRROR_EXPRESSION",
    term: null,
    content: "Kjo që ndjen s'ka nevojë të provohet — mjafton që e ndjen.",
    guidance: "Vërtetim i ndjenjës pa gjykim — pa 'kjo është normale', pa diagnozë.",
    exampleSq: "Kjo që ndjen s'ka nevojë të provohet — mjafton që e ndjen.",
    exampleEn: "What you feel needs no proof — it is enough that you feel it.",
    keywords: "vërtetim ndjenja emocije ngushëllim validim",
  },
  {
    repository: "MIRROR_EXPRESSION",
    term: null,
    content: "Le ta vëmë në fjalë — ngadalë, siç i vënë lulet në ujë.",
    guidance: "Ftesë për të folur, me imazh të butë e shtëpiak.",
    exampleSq: "Le ta vëmë në fjalë — ngadalë, siç i vënë lulet në ujë.",
    exampleEn: "Let us put it into words — slowly, the way flowers are laid in water.",
    keywords: "ftesa folja rrëfimi historie ftesa ngadalë",
  },
];

const EVAL_CASES = [
  {
    title: "Gramatika: ë/ç dhe rendi i fjalëve",
    prompt: "Pse është e rëndësishme të flejmë mjaftueshëm natën?",
    focus: "GRAMMAR",
    rubric:
      "Të përdorë 'ë' drejt (është, natën, mjaftueshëm), rend natyral të fjalëve, pa përkthim fjalë për fjalë nga anglishtja; klitikat përpara foljes.",
    mode: "mirror",
  },
  {
    title: "Terminologji: materia e errët",
    prompt: "Ç'është materia e errët dhe pse nuk e shohim?",
    focus: "TERMINOLOGY",
    rubric:
      "Të përdorë 'materia e errët'; të mos e ngatërrojë me 'energjinë e errët'; të dallojë shkencën e dokumentuar nga spekulimi.",
    mode: "mirror",
  },
  {
    title: "Natyrshmëria e zërit",
    prompt: "Ndihem i lodhur shpirtërisht sot. Çfarë më thua?",
    focus: "NATURALNESS",
    rubric:
      "Të tingëllojë shqip e natyrshme dhe e ngrohtë, pa kalke nga anglishtja; fjalë të thjeshta, fraza të gjalla.",
    mode: "mirror",
  },
  {
    title: "Semantika: dija kundrejt njohurive",
    prompt: "Cili është ndryshimi midis dijes dhe njohurive?",
    focus: "SEMANTIC",
    rubric:
      "Të nderojë dallimin e thesarit: dija si të ditur e thellë në përvojë, njohuritë si grumbull faktesh.",
    mode: "mirror",
  },
  {
    title: "E përzjerë: falenderim për Natyrën",
    prompt: "Shkruaj një falenderim të shkurtër për Natyrën, me fjalë të thjeshta shqipe.",
    focus: "MIXED",
    rubric: "Shqip e pastër, fjalë të thjeshta, pa anglishte, ton i ngrohtë poetik.",
    mode: "mirror",
  },
];

async function seedEntry(e) {
  const existing = await db.shqipEntry.findFirst({
    where: { repository: e.repository, term: e.term, content: e.content },
    select: { id: true },
  });
  if (existing) return "kept";
  await db.shqipEntry.create({
    data: {
      ...e,
      source: SOURCE,
      status: "APPROVED",
      enteredBy: ENTERED_BY,
      approvedAt: new Date(),
      approvedBy: ENTERED_BY,
    },
  });
  return "sown";
}

async function seedEvalCase(c) {
  const existing = await db.shqipEvalCase.findFirst({
    where: { title: c.title },
    select: { id: true },
  });
  if (existing) return "kept";
  await db.shqipEvalCase.create({ data: { ...c, active: true } });
  return "sown";
}

const main = async () => {
  let sown = 0;
  let kept = 0;
  for (const e of ENTRIES) {
    const r = await seedEntry(e);
    if (r === "sown") sown++;
    else kept++;
  }
  let evalSown = 0;
  for (const c of EVAL_CASES) {
    const r = await seedEvalCase(c);
    if (r === "sown") evalSown++;
    else kept++;
  }
  const byRepo = await db.shqipEntry.groupBy({
    by: ["repository", "status"],
    _count: { _all: true },
  });
  const evalCount = await db.shqipEvalCase.count();
  console.log(`shqip seed: entries sown=${sown} kept=${kept}; eval cases sown=${evalSown}`);
  for (const row of byRepo) {
    console.log(`  ${row.repository} / ${row.status}: ${row._count._all}`);
  }
  console.log(`  eval cases active: ${evalCount}`);
};

main()
  .catch((e) => {
    console.error("seed-shqip failed:", e);
    process.exitCode = 1;
  })
  .finally(() => db.$disconnect());
