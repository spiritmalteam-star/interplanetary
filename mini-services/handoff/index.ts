/* THE DELIVERY HANDOFF — a small honest stand-in for :3000 while the
   ReflectMe Next app cannot compile in this sandbox (node_modules watchdog
   between shell commands + the recorded landing-graph OOM ceiling).
   It serves the ReflectMe-Final-Integration.zip transfer and a handoff page.
   The live ReflectMe build, deploy and §17 verification gates belong to
   Claude's CI — this page is a delivery receipt, not the website. */

const PORT = 3000;
const ZIP = "/home/z/my-project/public/ReflectMe-Final-Integration.zip";

const page = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>ReflectMe — Final Integration Transfer</title>
<style>
  * { box-sizing: border-box; margin: 0; }
  body { min-height: 100vh; display: flex; flex-direction: column;
         background: radial-gradient(120% 90% at 50% 0%, #2b1f26 0%, #17121a 55%, #100c13 100%);
         color: #efe7dd; font: 15px/1.65 Georgia, 'Times New Roman', serif; }
  main { flex: 1; width: 100%; max-width: 720px; margin: 0 auto; padding: 48px 22px 32px; }
  .eyebrow { font: 12px/1.4 system-ui, sans-serif; letter-spacing: .22em; text-transform: uppercase;
             color: #d8b571; margin-bottom: 14px; }
  h1 { font-size: 30px; font-weight: 500; line-height: 1.25; color: #f5eee4; margin-bottom: 10px; }
  h1 .pearl { background: linear-gradient(100deg, #e8d9c3, #d8b571 60%, #c98d8d);
              -webkit-background-clip: text; background-clip: text; color: transparent; }
  .lede { color: #c9bebd; margin-bottom: 26px; }
  .card { background: rgba(255,255,255,.045); border: 1px solid rgba(216,181,113,.22);
          border-radius: 14px; padding: 18px 20px; margin-bottom: 16px;
          box-shadow: 0 10px 30px rgba(0,0,0,.25); }
  .card h2 { font: 600 13px/1.4 system-ui, sans-serif; letter-spacing: .14em; text-transform: uppercase;
             color: #d8b571; margin-bottom: 10px; }
  ul { list-style: none; } li { padding: 5px 0 5px 22px; position: relative; }
  li::before { content: "·"; position: absolute; left: 6px; color: #c98d8d; }
  .dl { display: inline-flex; align-items: center; gap: 10px; margin: 6px 0 26px;
        background: linear-gradient(100deg, #a86a74, #8d5f7e); color: #fff7ef;
        font: 600 15px/1 system-ui, sans-serif; text-decoration: none;
        padding: 15px 26px; border-radius: 999px; min-height: 44px;
        border: 1px solid rgba(232,217,195,.35); box-shadow: 0 6px 24px rgba(168,106,116,.35);
        transition: transform .18s ease, box-shadow .18s ease; }
  .dl:hover { transform: translateY(-1px); box-shadow: 0 10px 30px rgba(168,106,116,.5); }
  .note { font-size: 13.5px; color: #a89c9c; }
  footer { margin-top: auto; padding: 18px 22px calc(18px + env(safe-area-inset-bottom));
           border-top: 1px solid rgba(216,181,113,.15); text-align: center;
           font: 12px/1.5 system-ui, sans-serif; letter-spacing: .08em; color: #8d8284; }
</style>
</head>
<body>
<main>
  <div class="eyebrow">Z.ai · coordination ZAI-38 · delivered 2026-12-01</div>
  <h1>The vessel reconciled — <span class="pearl">one shared architecture</span></h1>
  <p class="lede">The owner's Final Unified Implementation &amp; Production Directive (§2) executed:
     the twelve-instrument Interactive Vessel, the deeper-question layer, tests and fresh
     browser evidence are packaged for Claude's integration against authoritative main.</p>
  <a class="dl" href="/ReflectMe-Final-Integration.zip" download>Download ReflectMe-Final-Integration.zip <span aria-hidden="true">↓</span></a>
  <div class="card">
    <h2>In the archive</h2>
    <ul>
      <li>Patch 0001 — the reconciled vessel, commit 2fc0dc14 (9 files, +1236/−67, base = PR #44 8c9d3499)</li>
      <li>Patch 0002 — deeper-question layer (deep-questions.ts + deepenedPool blend)</li>
      <li>Full-text sources: spec · state · prompt · VesselRenderer · BranchCanopy · transmission route</li>
      <li>Unit tests — 95/95 fresh run · integration README v2 with PR #45 reconciliation guidance</li>
      <li>Fresh browser evidence: desktop + mobile probe screenshots (exact [vessel::…] lines, reload persistence, zero 390px overflow)</li>
      <li>Registry snapshot + MANIFEST (sha256) — zero credentials, no redesign content, no history archives</li>
    </ul>
  </div>
  <div class="card">
    <h2>Canonical precedence at merge</h2>
    <ul>
      <li>Claude's PR #41 pickFollowUps correction wins; Z.ai's bounded-walk version rides as reference only.</li>
      <li>Claude's PR #43 realm-toggle polish wins (stronger contrast); ZAI-35 recorded for the founder's eyes.</li>
      <li>Where PR #45 and ZAI-38 both implement one of the six "one"s — keep the strongest of both, then reconcile to one.</li>
    </ul>
  </div>
  <p class="note">This page is a delivery receipt, not the ReflectMe website — this sandbox cannot compile the
     full landing graph (recorded limitation), so the live build, verification and deployment to
     www.reflectme.space belong to Claude's lanes, per directive §16–§17.</p>
</main>
<footer>One Mirror. One shared architecture. Unlimited combinations of expression.</footer>
</body>
</html>`;

const server = Bun.serve({
  port: PORT,
  fetch(req) {
    const url = new URL(req.url);
    if (url.pathname === "/ReflectMe-Final-Integration.zip") {
      return new Response(Bun.file(ZIP), {
        headers: {
          "content-type": "application/zip",
          "content-disposition": 'attachment; filename="ReflectMe-Final-Integration.zip"',
        },
      });
    }
    if (url.pathname !== "/") {
      return new Response("not found", { status: 404 });
    }
    return new Response(page, { headers: { "content-type": "text/html; charset=utf-8" } });
  },
});
console.log(`handoff serving on :${server.port}`);
