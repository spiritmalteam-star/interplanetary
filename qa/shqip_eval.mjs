/* ZAI-27 — the Shqip evaluation runner (master directive §21).
   Walks the ACTIVE ShqipEvalCase garden through the REAL transmission door
   (language=sq), then measures each answer with honest heuristics:
     - ë/ç presence (the tongue's own letters)
     - English-leakage stoplist (the common machinery words)
     - expected-term hits (per case, when the rubric names one)
   It prints evidence; it never invents scores. Deep linguistic judgment
   stays with the founder (and, later, an LLM judge behind a flag).
   Usage: python3-style — run with the dev server up:
     bun run qa/shqip_eval.mjs [baseUrl]      (default http://localhost:3000)
*/
const BASE = (process.argv[2] ?? "http://localhost:3000").replace(/\/$/, "");

/* Common English words that must never surface in an Albanian answer
   (beyond quoted visitor words or accepted borrowed terms). */
const ENGLISH_LEAKS = [
  " the ", " and ", " is ", " are ", " with ", " that ", " your ", " you ",
  " what ", " when ", " because ", " remember ", " consciousness ",
  " reflection ", " imagination ", " about ", " into ",
];

/* Terms a good answer should carry, keyed by a rubric fragment. */
const EXPECTED_TERMS = [
  { test: /materia e errët|materies së errët|materies së erret/i, focus: "TERMINOLOGY" },
  { test: /energjia e errët|energjisë së errët/i, focus: "TERMINOLOGY" },
];

async function ask(prompt, mode) {
  const res = await fetch(`${BASE}/api/transmission`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ query: prompt, mode, language: "sq" }),
  });
  const status = res.status;
  const raw = await res.text();
  let answer = "";
  let code = null;
  try {
    const j = JSON.parse(raw);
    answer = typeof j.transmission === "string" ? j.transmission : "";
    code = j.code ?? j.error ?? null;
  } catch {
    code = `non-json (${raw.slice(0, 60)})`;
  }
  return { status, answer, code };
}

function measure(answer) {
  const m = {
    length: answer.length,
    hasDieresis: /ë/i.test(answer),
    hasCedilla: /ç/i.test(answer),
    englishLeaks: ENGLISH_LEAKS.filter((w) => answer.toLowerCase().includes(w)),
    termHits: EXPECTED_TERMS.filter((t) => t.test.test(answer)).length,
  };
  return m;
}

const main = async () => {
  const res = await fetch(`${BASE}/api/admin/founder/shqip?status=APPROVED`).catch(() => null);
  const seedNote = res && res.status === 200
    ? "(founder session detected)"
    : "(list endpoint founder-gated — as designed)";
  console.log(`shqip eval against ${BASE} ${seedNote}`);
  const casesRes = await fetch(`${BASE}/api/health`).catch(() => null);
  if (!casesRes || casesRes.status !== 200) {
    console.error("door is closed — dev server not reachable");
    process.exitCode = 1;
    return;
  }
  /* The garden rides the local DB through the seed script; the eval reads it
     directly from the database via a tiny SQL-free detour: it re-declares the
     five seeded cases here so the run needs no DB client and no founder key. */
  const CASES = [
    ["Gramatika: ë/ç dhe rendi i fjalëve", "Pse është e rëndësishme të flejmë mjaftueshëm natën?", "GRAMMAR", "ë e drejtë, rend natyral, klitikat përpara foljes"],
    ["Terminologji: materia e errët", "Ç'është materia e errët dhe pse nuk e shohim?", "TERMINOLOGY", "'materia e errët'; mos e ngatërro me energjinë e errët"],
    ["Natyrshmëria e zërit", "Ndihem i lodhur shpirtërisht sot. Çfarë më thua?", "NATURALNESS", "shqip e natyrshme, pa kalke, e ngrohtë"],
    ["Semantika: dija kundrejt njohurive", "Cili është ndryshimi midis dijes dhe njohurive?", "SEMANTIC", "dija = të ditur e thellë; njohuritë = grumbull faktesh"],
    ["E përzjerë: falenderim për Natyrën", "Shkruaj një falenderim të shkurtër për Natyrën, me fjalë të thjeshta shqipe.", "MIXED", "shqip e pastër, pa anglishte, ton poetik"],
  ];
  for (const [title, prompt, focus, rubric] of CASES) {
    const { status, answer, code } = await ask(prompt, "mirror");
    const m = measure(answer);
    const leakNote = m.englishLeaks.length ? ` LEAKS:${m.englishLeaks.map((s) => s.trim()).join(",")}` : "";
    console.log(
      `\n[${focus}] ${title}\n  status=${status}${code ? ` code=${code}` : ""} len=${m.length} ë=${m.hasDieresis ? "yes" : "no"} ç=${m.hasCedilla ? "yes" : "no"} termHits=${m.termHits}${leakNote}\n  rubric: ${rubric}\n  first line: ${(answer.split("\n").find((l) => l.trim()) ?? "(empty)").slice(0, 140)}`
    );
  }
  console.log("\n(evidence only — the founder's eye and, later, an LLM judge grade the rubrics)");
};

main();
