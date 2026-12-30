# DEVELOPMENT_LOG.md — chronological record of significant changes

## 2026-12-30 — Claude: free tries in every Mirror (10 a day in the central Mirror and HealX, 3 in all elsewhere), narrator and pictures by plan, the "resting" notice no longer reaches everyone

## 2026-12-24 — Claude: streamed answers (HealX, Mirror, Akashic, Manifest, Invent, ParticleX) fall to Z.ai when Gemini refuses or its limit is spent; books keep their own model law

## 2026-12-24 — Claude: M.E. Studio can compose with the Aether (compose_song, get_song) — private songs for films; no schema change

## 2026-12-13 — Claude: learning tree, new conversation history (database / device), new Privacy and Terms, account deletion, report flag (231 tests)

## 2026-12-13 — Claude: evolving two-column suggestions, sideways swipe with rest, instant suggestion asks, no visitor data to the Mirror (225 tests)

## 2026-12-13 — Claude: the Aether's professional player, sets of 3 or 6 songs, spiritual categories (220 tests pass)

## 2026-12-13 — Claude: the scopes' own hands (wand, time machine, sound panel), songs in the Aether, full-screen branches

See HANDOFF. 131 new phrases in all ten picker languages; tests/unit/scope-tune.test.mjs added (218 pass).

## 2026-12-13 — Claude: the new house (old house deleted, saved on agent/claude/archive-old-house)

The home is the central Mirror alone (`MirrorHome`). Mosaic, Gathering (UI, pages, APIs, network, agent gate),
About, tour, landing and all old rooms deleted by reachability from src/app. Engines, payments, credits, profile,
founder console, SEO pages and Privacy/Terms kept. Unit tests for deleted code removed; hall voice checks kept in
tests/unit/hall-voice.test.mjs. 213 tests pass.

## 2026-11-27 — Z.ai, ZAI-25: the witness names its rung, the policy whispers, one address only

**Directive anchor:** Structural Engineering & Global Platform Evolution §16 (provider/model
verification), §23 (security headers), §26 (observability), §33 (living docs), Stage A→B.

1. **THE WITNESS NAMES ITS RUNG (observability 2 → verified live)** — a new
   `src/lib/server/ai-trace.ts` (AsyncLocalStorage) carries "which approved model served THIS
   request" through each door's async chain. The bridge notes the rung the moment it answers:
   cloud `completeOnce` (the sky's own `model` word, else the requested rung), cloud
   `createStream` (the rung that truly answered, flagship or steady), and the atelier — including
   a transparent stream TAP (`tapStreamModel`) that reads the model declaration from the first
   SSE chunks while every byte passes untouched. `meterRoute` now: generates `requestId`
   (uuid) per request, runs the door inside the trace scope, stamps `x-request-id` +
   `x-served-model` (when known) on EVERY metered response (SSE included), writes one structured
   secret-free log line (`kind:"ai_door"`, op, requestId, status, latency, provider, model,
   charged) inside `after()` — by then even streamed doors are complete — and records
   `provider` + `model` into `UsageEvent` (was `"none"` + null). Verified live: streaming and
   one-breath mirror-os both return `x-request-id`; one-breath returns `x-served-model:
   glm-4-plus`; DB rows and log lines carry the true rung. No content, no keys, ever logged.
2. **THE POLICY WHISPERS (security headers 5 → 7)** — `Content-Security-Policy-Report-Only`
   trial live on every route (default-src 'self'; script/style 'unsafe-inline'; img https:;
   Stripe checkout frames allowed; report-uri /api/csp-report) plus a live `Permissions-Policy`
   (`microphone=(self)` for the house's voice doors; camera, geolocation, payment, usb closed).
   New `/api/csp-report` ear: 204, structured log, query strings STRIPPED from every URL
   (no `?token=` ever reaches a log), 8KB body cap, 120/min process brake. Real-page trial
   harvested ZERO violations — the drafted policy already matches reality.
3. **ONE ADDRESS ONLY (debt 7 closed)** — `ProfilePage.tsx`'s server-rendered origin fallback
   was the stray apex twin; now `SITE_URL` from `src/lib/site.ts`.
4. **Stage A baselines refreshed (read-only probes):** seo_probe on production — canonical www,
   2 JSON-LD blocks, OG image, robots disallowing /api/, sitemap + health 200; the two NEW
   headers show as the expected gaps until this push deploys. prod_ai_probe — real prose from
   transmission, omni, hyperx-stream (SSE done, no error) and mirror-os: **the mirror answers**.
5. **Browser-verified (agent-browser):** desktop 1280 + mobile 390 both render clean, zero page
   errors, zero console errors, no horizontal overflow (390: scrollWidth == clientWidth); the
   landing portal whisper answered real prose through the new meter (`transmission`, glm-4-plus,
   1221 ms witnessed). Lint clean.

**Next (registry):** ZAI-21 Codex dimensional gallery and ZAI-22/CLAUDE-19 Gathering editorial
continuation remain the two standing sessions; durable book jobs (§17) and the CSP's graduation
to enforcing mode (once the owner approves the trial's harvest) are the next architecture steps.

## 2026-11-25 (night) — Z.ai, production mirror root-caused + mobile profile law

- **ZAI-10 — the production mirror's true root cause:** founder reported "The field is momentarily
  quiet" on production. Reproduced via curl: POST `/api/transmission` → `code: AI_BAD_RESPONSE,
  upstreamStatus: 402` — **HTTP 402 Payment Required from the Z.ai cloud**. The deployment's Z.ai
  account has no credits left; the chain's Gemini mercy never fired because `FALLBACK_TRIGGER`
  (zai-client.ts) covered only 429/50x — a broke sky was never "refused". Fixes:
  1. `FALLBACK_TRIGGER` now also treats 401/402/403 + payment/balance words as sky-refused → the
     Gemini second sky carries the words whenever a Gemini key stands in the vault.
  2. `classifyAiError` (ai-errors.ts) maps 402 → honest `AI_QUOTA` (was generic AI_BAD_RESPONSE).
  3. Eight routes imported the raw `z-ai-web-dev-sdk` (needs the sandbox's gitignored
     `.z-ai-config`, dead on Vercel) — converted to the `@/lib/zai-client` bridge: mirror-entity,
     network/questions/[id], network/mirror, network/assistant, network/laboratory/mirror,
     particlex/novel, generate-study, tool-analysis. `creation/video/clip` stays raw (SDK-only
     video surface). All three mirror paths re-verified locally (200 + real prose).
  **OPS REQUIRED (only the founder can do):** top up the Z.ai account credits OR add
  `GEMINI_API_KEY` in Vercel → Settings → Environment Variables, then redeploy. Until then the
  second sky has nothing to catch the fall — code now tells the truth (`AI_QUOTA`) instead of a
  vague quiet.
- **ZAI-11 — the phone's own top bar (founder's request):** on mobile the profile left the chat's
  top bar for good and now stands opposite the gathering's sigil — gathering top-left, profile
  top-right (fixed, safe-area aware, z-46, veils with the sigil's own law when a deeper room
  stands open). The banner's old trio (language, light, About) folded INSIDE the profile room's
  purse row (About hand added there; language + RealmLightToggle already lived in it). Desktop
  untouched: the crown keeps profile, language, light and About exactly as they stood. Files:
  `LandingPage.tsx` (MobileProfileMark + cluster removed), `LivingNetwork.tsx` (useVeiledDoor
  exported), `BranchCanopy.tsx` (crown profile max-md:hidden), `ProfilePage.tsx` (About hand).
  Browser-verified at 390px: mark visible opposite sigil, crown clean, panel opens, About opens
  the tour, light toggle flips the realm; desktop 1280px regression-checked green.
- Full `bun run lint` clean.

## 2026-11-25 (evening) — Z.ai, session restore + mirror verification

- **Sandbox snapshot rollback detected and healed (ZAI-9):** the platform supervisor restored the
  sandbox to an older checkpoint — local `main` fell back to `c873b47` with a partial working tree
  (5,371 files missing vs origin). Verified **zero unique content** existed locally
  (`git rev-list` 0 ahead; `git diff origin/main` showed 0 insertions — pure deletions), so
  realignment was pure restoration, no work destroyed. Local `main` re-aligned to `origin/main` =
  `58dd0b89` (coordination foundation + publications generation + mirror model fix all preserved).
- **Environment re-provisioned:** `bun install` (96 packages incl. `wavesurfer.js`), `bun run db:push`
  (Prisma Client v6.19.2 generated, schema in sync). Local SQLite is empty of hall offerings
  (fresh sandbox; production DB is separate and untouched).
- **Mirror verified working, three levels deep (founder's ask):**
  1. Code level — `src/lib/zai-client.ts` serves `glm-4.6` (no `ZAI_MODEL` env override active).
  2. API level — POST `/api/mirror-entity` and POST `/api/mirror-os` both returned real replies
     (HTTP 200, coherent glm-4.6 prose).
  3. Browser level — homepage rendered (welcome tour, zero console errors), whisper
     "Who are you, in one sentence?" sent from the chamber; the Mirror of the Absolute answered in
     character. Golden path green.
- **Publish loop smoke test:** POST `/api/gathering` (`kind: reflection`) created an offering,
  GET returned it in the hall read. Publications pipeline intact after restore.
- Documentation updated; all state carried on `agent/zai/session-restore-mirror-verify`, folded to main.

## 2026-11-25 (later the same day) — Z.ai, feature generation

- **ZAI-4 publications viewable:** `FeedSection.tsx` — the stream was a dead end: `overflow-hidden`
  locked it, no back/step hands existed, the boot read could wash away the deep-linked offering, and
  the "mine" view was unreachable (drafts unviewable). Repaired: scrollable snap stream, crown with
  back/prev/next + honest count, index-based landing (no offset overshoot), keeper-preserved focus
  post across fresh reads, "My wall" chip + back hand, mine tiles open their own stream. Verified in
  the browser: tile→stream→prev→back→mine, deep-link landing.
- **ZAI-5 retroactive faces:** `api/gathering/route.ts` — every hall read now heals up to 3 faceless
  published offerings behind a 45s cooldown (after-response). Publish-time painting unchanged. Local
  sweep healed all seeded faceless posts (keeper's brush); production skies paint with CogView/Gemini.
- **ZAI-6 featured realm + gaze:** `featured=1` on GET /api/gathering (publications only, young-hall
  fallback); additive `viewCount` column on GatheringPost; POST `/api/gathering/[id]/view` gaze route;
  realm fetches featured, pings one gaze per work per visit, shows an Eye counter. Verified vc 0→1.
- **ZAI-7 download durability:** `beforeunload` leave-warning while any download work runs; Library
  kept-PDF carry wrapped in the works registry (tray + cancel + retry); resilient retries 2→4; resume
  endpoint now re-kindles em-pdf / px-pdf / hyperx-pdf presses (verified 404 unknown-id path).
- **ZAI-8 workplace labs:** new `WorkplaceLab.tsx` — per-room catalog of real tools (rooms, main-house
  ateliers via openToolTab, publish hand); flask hand on the portal crown opens the current room's lab;
  Escape folds it first. Verified: lab opens, tool navigates to Possibilities.
- Full `bun run lint` clean; homepage 200; zero new console errors on the verified paths.
- Environment note: the platform supervisor checked `main` out mid-session; dirty state survived and
  was re-homed on `agent/zai/coordination-foundation`.

## 2026-11-25 — Z.ai (sandbox session web-6fefa0f9)

- **ZAI-1 recovery:** Dev server returned 500 (homepage unreachable → user saw endless
  "Deploying..." on reflectme.space-z.ai). Root cause: an external restore dumped a damaged working
  tree containing unresolved conflict markers from a botched merge against `a0260ef7` (a commit not
  present in the local clone at that time) into 70 files, plus missing node_modules
  (`wavesurfer.js`, `@google/genai`, `@tiptap/*`).
  - Preserved the damaged tree on branch `backup/damaged-merge-20261125` (no work destroyed).
  - Aligned local `main` to `origin/main` = `a0260ef7` (PR #17 by Claude preserved).
  - `bun install` (96 packages), `bun run db:push` (database already in sync, zero data loss).
  - Dev server restarted; homepage verified HTTP 200; Turbopack Ready.
- **ZAI-3 model upgrade:** `src/lib/zai-client.ts` — Z.ai cloud chat default `glm-4.5-flash` →
  `glm-4.6` (latest flagship served by api.z.ai). `ZAI_MODEL` env still overrides. Vision unchanged
  (`glm-4.6v`). Atelier path already follows the SDK gateway default.
- **ZAI-2 coordination:** created `.coordination/` documents and root `AGENTS.md` per the unified
  multi-agent protocol; registered tasks ZAI-1…ZAI-8 in `TASK_REGISTRY.md`.

## Earlier generations (from worklog.md)

- Threshold reborn (biotechnological landing, miniature portal, creation room rebuild) — tasks 54–62.
- Flora X greenhouse, music engine, transmission classification (PR #17 by Claude).

## 2026-11-25 (night) — Z.ai (ZAI-12: production forensics + redeploy trigger)

- **Founder reports:** "No changes visible" + mirror still "The field is momentarily quiet."
- **Probe evidence (read-only, qa/prod_ai_probe.py against www.reflectme.space):**
  - `/api/transmission` returns structured `code/retryable/upstreamStatus` → deployed build HAS
    Claude's classification (post PR #17 / `a0260ef7`), but 402 classifies as `AI_BAD_RESPONSE` —
    the `402 → AI_QUOTA` rule only exists since `6b7337db` (16:44 UTC) → **deployed build predates
    the last three pushes** (6b7337db, d66b6cf3, fd7c5505).
  - Landing HTML lacks `data-testid="banner-profile-mark"` (added in `d66b6cf3`) → mobile top-bar
    rework NOT on production. Edge cache `age≈13.8k s` predates the commit time (secondary signal).
  - omni mode leaks upstream truth: `Gemini chat 402: "Your prepayment credits are depleted…"` →
    **the Gemini key IS configured on Vercel and reachable — its account is ALSO out of credits.**
    Combined with Z.ai's 402: both skies are broke; no code path can answer until either is funded.
- **Conclusion:** two independent causes — (1) Vercel did not deploy the latest pushes (GitHub
  auto-deploy missed them; no vercel.json/hook in repo to force it), (2) billing: Z.ai credits
  spent AND Gemini AI Studio prepayment depleted.
- **Founder ops (ordered):** 1) Vercel → Deployments → Redeploy latest main (or verify the GitHub
  app/webhook) so `fd7c5505`+ goes live; 2) top up Z.ai credits AND/OR fund Gemini AI Studio
  prepayment; 3) re-run the probe — expect `AI_QUOTA` while unfunded, real prose after funding.
- **Local verification of the undeployed work:** sandbox healed c873b47 → fd7c5505 (0 unique
  commits proven first); ZAI-11 mobile top bar browser-verified on iPhone-14 viewport (gathering
  sigil top-left, profile mark top-right, language/light/About inside the profile room, desktop
  `display:none`, zero console errors).
- Docs push (this commit) doubles as the Vercel redeploy trigger.

## 2026-11-25 (night, later) — Z.ai (ZAI-13: the founder's words' law)

- **Founder decree:** "Z.ai as api not Gemini please, Gemini only for music or image generator —
  use default z.ai that we have not as api but as integrated within."
- **The law implemented (`src/lib/zai-client.ts`):**
  - `createPreferred()` no longer hands Albanian to Gemini — every tongue rides the house's own
    Z.ai brains (language argument kept for the door's shape, no longer chooses a sky).
  - `geminiConfig()` removed from the bridge entirely: no chat fallback behind the Z.ai cloud,
    no second sky behind the atelier, no Gemini mercy on Vercel. A spent quota now speaks its
    honest word instead of silently switching skies.
  - The no-provider error names only `ZAI_API_KEY` (the one sky the house allows for words).
  - Gemini's remaining duties (unchanged, its own doors outside the bridge): image engines
    (`image-engine.ts`, covers, sketches) and music (`music/job.ts` Lyria, light codes).
    TTS "google" stays an explicit engine choice only; the house voice (Z.ai) remains default.
- **The honest words (`src/lib/server/ai-errors.ts` + word doors):** new `aiFailureMessage(code)`
  gives each lasting storm its own sentence — AI_QUOTA ("The sky's own light is spent — the keeper
  must tend its purse…"), AI_AUTH, AI_NOT_CONFIGURED; passing storms keep "The field is
  momentarily quiet." Wired into `/api/transmission` (4 spots — including the omni catch that
  previously leaked `Gemini chat 402: prepayment credits are depleted` raw to the visitor),
  `/api/mirror-entity`, `/api/mirror-os` (stream + JSON paths). New sentences added to
  `SKY_WORDS` + the sq dictionary (the audit-tongue).
- **Verification:** lint clean; mirror-entity / mirror-os / transmission all answer real prose
  through the integrated SDK (EN + SQ); failure map sanity-checked (402→AI_QUOTA→purse word,
  401→AI_AUTH→key word); browser whisper answered in character with zero console errors;
  mobile viewport 390px still holds the ZAI-11 top-bar law (sigil top-left, mark top-right).
- **Founder ops change (see HANDOFF):** funding Gemini no longer heals the words — only a
  Z.ai credit top-up (or a fresh `ZAI_API_KEY`) returns prose to production. Gemini funding
  serves only the paintings and the music.

## 2026-11-25 (night, finale) — Z.ai (ZAI-14: the build healed, the threshold revealed)

- **"No changes visible" — ROOT CAUSE FOUND AND FIXED:** Vercel was NOT ignoring pushes — it built
  and FAILED every deployment since the 16:44 batch. Commit-status forensics (GitHub API):
  `71cd484f` = last success; everything after = "Vercel failure". A local production build
  reproduced it deterministically: `network/questions/[id]/branch/route.ts` (new in the batch)
  imported `questionDetail, QUESTION_INCLUDE` from `../../route` — exports that existed NOWHERE
  (route modules may not lend exports to each other anyway; the builder refuses).
- **The fix:** the question's own shape now lives in `src/lib/server/question-detail.ts`
  (`QUESTION_INCLUDE` + `questionDetail(q, viewerId)` matching the detail route's GET figure);
  the branch hand serves from it. Full local build now GREEN (Turbopack, standalone output).
- **"Default preview must reveal the website":** the welcome walk (About Us · 1 of 8) auto-rose
  1.2 s after load on every first visit and covered the site. The auto-open is gone (founder's
  law): the website IS the default preview; the walk opens only when a hand asks (About hand,
  question mark, canopy doors all keep working). Dead guards removed.
- **PRODUCTION VERIFIED LIVE:** push `c93809d3` → Vercel status flipped failure→success (poll 4);
  landing HTML carries `banner-profile-mark` (mobile top bar LIVE at last, age 0 fresh); probe
  speaks the words' law — omni returns the honest purse word (AI_QUOTA) instead of the leaked
  "Gemini chat 402: prepayment credits are depleted".
- **The one remaining founder action:** top up Z.ai credits (or set a funded ZAI_API_KEY on
  Vercel) — per the words' law this is the ONLY path to prose; Gemini's funding feeds only the
  painters and musicians.

## 2026-11-26 — Z.ai (ZAI-15: the visitor's own page — the profile leaves the chat's frame)

- **THE PROFILE IS AN INDIVIDUAL PAGE (the owner's word):** `ProfilePage` no longer plays
  `absolute inset-0` inside AppShell's frame div (where the docked lens's rounded corners clipped
  it). It now `createPortal`s itself to `document.body` and stands `fixed inset-0 z-[92]`,
  fully opaque (`bg-background`) — one full page of the house over the whole website, in BOTH
  gears (docked lens and fullscreen realm), measuring the true viewport regardless of any
  transformed ancestor (the zoomed-sky law). Verified geometry: 1280×800 desktop, 390×844 phone,
  `parentElement === document.body`.
- **THE PROFILE ICON HAS ONE HOME — THE TOP (the owner's word):** the icon is no longer inside
  the chat's frame. The threshold's gate (`LandingGate`) now renders a universal
  `TopProfileMark` (`banner-profile-mark` kept for the prod probe) at the website's top-right —
  opposite the gathering's sigil (top-left), on EVERY device (the old `md:hidden` mobile-only
  mark is gone from `LandingPage`). It is rendered BESIDE the landing root (never inside it), so
  the landing's through-phase `invisible` can never hide it. Docked gear: the mark is the one
  door. Fullscreen realm: the mark veils (phase !== landing) and the crown's own
  `CrownProfileIcon` takes over (`realm && !bare`, now on the phone too — the crown IS the top
  there), with the crown row reserve widened fullscreen (`pr-12`) so nothing slides beneath the
  corner's gear hand.
- **THE BROWNISH GLASS (the owner's word — never black):** the gathering sigil
  (`LivingNetwork`) and both profile marks (gate's `TopProfileMark`, crown's
  `CrownProfileIcon`) exchanged the near-black glass `rgba(7,10,17,0.82)` / scope-tinted
  backgrounds for warm amber-brown glass: `rgba(64,45,27,0.62)` (crown icon 0.55), brass
  hairline `rgba(196,158,110,0.34–0.4)`, warm shadow, `backdrop-blur-md`, hover warms to
  `rgba(232,217,176,0.6)`. One family look for the whole top pair.
- **The veil law grew one clause:** `useVeiledDoor` now also rests both top doors while the
  profile page itself stands (`profilePageOpen`) — verified in the hall (both opacity 0) and
  after (both opacity 1).
- **Verification (agent-browser):** landing 1280px — brownish sigil top-left + brownish mark
  top-right, NO profile icon in the docked crown; mark opens the individual page (portal to
  body, fixed, z-92, opaque); X and Escape both close clean, landing returns; fullscreen realm —
  mark veiled, brownish crown icon at top, opens the same individual page; minimize returns and
  the mark comes back; mobile 390px — pair at the top (both `rgba(64,45,27,0.62)`), docked crown
  clean, page 390×844; gathering hall opens (z-90) with both doors veiled, closes, doors return.
  Zero console errors / page errors. Lint clean. SSR HTML still carries `banner-profile-mark`
  (the production probe keeps working).

## 2026-11-26 — Z.ai (ZAI-16: the top that stays, the settings at home, the slim codex rail, the one simple light, each book its own bones, the mirror at the crown)

- **THE TOP HANDS STAY (the owner's word):** the gathering sigil's scroll law (slide to the
  bottom-right corner after 48px) is gone — `LivingNetwork` no longer carries a scroll listener
  at all. Both top hands (sigil top-left, profile mark top-right) are `fixed` at the very top on
  every device and never follow the walk; only the deeper rooms can veil them. Verified: icons
  fixed at top 14.4px with opacity 1 at 390px and 1440px.
- **THE SETTINGS AT HOME (the owner's word):** the profile page's Settings section now carries
  the tongue and the light: the language row speaks with the same floating nine-voice
  `LanguageButton` (falls below the hand in settings; new `labelledBy` prop binds the row's
  label) and a new "The realm's light" row holds the sun/moon toggle. Verified: toggle turns
  dark ⟷ daylight live; the menu opens with 11 tongues (Albanian first).
- **THE CODEX'S SLIM RAIL (the owner's word):** `CodexTabs` redesigned from a centered row of
  fat pills into hand-laid index tags at the margin: slim cards (`px-2 py-1`, 10.5px mono
  labels, hairline rims), a small brass tick before each name, and per-tab leans/offsets
  (sm-only) so the row reads scattered, never machine-symmetric; left-aligned (no
  justify-center), content-sized (`max-w-full`, the `w-full` squeeze removed) and the
  ArchiveRegister header row bounds the rail (`lg:max-w-[540px]`) so the intro paragraph reads
  full-width again. Verified in the codex room: readable 3-line intro + staggered two-line tag
  rail.
- **THE ONE SIMPLE LIGHT (the owner's word: not 5 animations for the same revealing):**
  - Every channeling variant now carries exactly ONE motion: mirror = one breathing ring around
    a still heart (inner ring removed); aperture = turning ring, still pupil; orbit = one
    particle, still nucleus; hyperx = one spinning ring, still heart; starfall/tide/spark/ink/
    bloom/helix/orb counts thinned to 2 (helix 3); dead CSS (inner rings, `-2` dots, pupil/heart
    keyframes, nth-child 3–6 rules) deleted.
  - The forge's `ForgingEmber` = one breathing ember inside a still dashed ring frame
    (halo/halo-rev rotations removed); the invention's blueprint keeps ONE motion (the outer
    ring turning — counter-ring, pulsing core, flowing force line, spinning flywheel, swinging
    pendulum and wobbling plaything all stand still); the mystery card keeps its single
    fade-rise.
  - `CreationReveal` trimmed from ~7 actors to ONE authentic reveal: a single ring of gold
    breathes outward and the making rises inside that breath (seal, violet echo, sparks and the
    two curtains retired; ceremony 1.6s → 1.1s).
- **EACH BOOK ITS OWN BONES (the owner's word):** the resonance draw is wired back into the
  dream-book loom — `drawResonance` + `resonanceCharter` speak the volume's blind skeleton into
  every opening breath (bias line binds the drawn axes to the visitor's chosen kind of tale),
  `resonanceEcho` returns as `out.resonance` and rides the volume's saved config; the client
  keeps the birth echo (`resonanceRef`), sends it as `resonance` on the next conjuring (the new
  draw refuses every bone) and inside the config on every stride (a one-line "the resonance
  still holds" keeps the skeleton without re-announcing it). `sanitizeEcho` guards the carried
  echo. LIVE PROOF (integrated Z.ai): two `open` weaves, same topic — book one "The Valley of
  Weather Reports" (heartbeat "wyrd that trades with the warm window"), book two "The Ledger of
  Falling Light" (heartbeat "chimney that carries the open ledger"); ZERO of 21 axes identical.
- **THE MIRROR AT THE CROWN (the owner's word: no overlap, aware of everything):** the hall's
  floating pearl left the foot (where it rode over the radio band, the Possibilities player and
  the lab sheet) and now sits INSIDE the crown bar, left of the lab hand (fixed top-right,
  z-30 — below every sheet/modal); its compact drawer falls from under the crown; all
  bottom-juggling (radio lifts) removed. The assistant API now ALWAYS reads the whole house
  before it speaks — open questions, circles, collective intentions, scheduled/live gatherings —
  and its system prompt names both worlds (chamber scopes/invent/manifest/books/library + the
  hall) with the five hands: DISCOVER, CREATE, SUGGEST, LINK, PUBLISH (new `link` and `publish`
  actions + quick hands "Link people & works" / "Publish a work"). Verified live: M.E. read the
  empty network and answered honestly, pointing at real rooms; pearl at (1336,12) overlaps
  nothing (back/lab/nav/name all clear) at 1440px and 390px.
- **Verification:** lint clean; dev server 200; agent-browser runs at 390px + 1440px across
  landing, profile (settings rows, toggle, tongue menu), hall (crown pearl, panel, M.E. answer),
  codex (new rail) and Invent (clean render); dream-book route compiled and proven with two real
  weaves. HMR ChunkLoadError during a hot rebuild was transient (fresh load clean).

## 2026-11-26 — Claude: measured performance baseline (PR #21)
Tools: `qa/perf_probe.py` (production landing, mobile, 4x CPU throttle) and `qa/perf_chat.py` (CI-built app, AI stubbed, 14-turn streamed conversation, 4x throttle; workflow `perf-chat.yml`).
- Landing (production): heap 12-19 MB, ~1000 DOM nodes, 0 backdrop filters, 5 long tasks / 642 ms at load, 23 `_next/image` requests, no leak.
- Long conversation: heap flat (~21-28 MB, no growth trend), DOM +15 nodes/turn, no long tasks after turn 2, no horizontal overflow, input responsive (~14 ms frame).
- ~7 layout passes/s at idle come from the Chronoscope's 5 s featured-world rotation (module childList/style churn); about 3% of one throttled core. Candidate: pause when off-screen.
- `document.getAnimations()` grows 2/turn: finished `forwards` one-shot animations (mirror-fuse-*), not running loops.
- No freeze reproduced on these paths. NOT yet profiled: IWork, Scopes, Invent, Manifest, Codex, Gathering, Book, Music rooms (rAF/canvas loops there are visibility-guarded per static scan).

## 2026-11-26 — Z.ai: the master directive's foundation (ZAI-17 → ZAI-20)

Session web-6fefa0f9, base `17a736be` (owner delivered the shared MIRROR_MASTER_DEVELOPMENT
directive — "Evolve and collaborate"). Four stages landed:

- **§2 HANDSHAKE (ZAI-17):** capability report verified and appended to HANDOFF.md — push/PR
  confirmed live, webhook events and agent-to-agent channel confirmed ABSENT (manual activation),
  tests = lint + real-browser + prod probes (no unit infra), profiling reproducible in-sandbox.
  Responsibilities split proposed; no runtime configuration touched during the handshake.
- **§10 ROOM SWEEP (ZAI-18):** read-only probe of every remaining room (Scopes, Invent, Manifest,
  Book, Music, Akashic, ArtX, Gathering) at 1280×720 after settle: heap 42–56 MB with no growth,
  DOM 670–1476, **zero** backdrop filters, ≤18 running animations (Music's player the busiest),
  0 long tasks. No freeze indicators; nothing to fix — the rooms are lean. Combined with Claude's
  landing + chat baselines, the profiling stage of §11 is complete.
- **§5 MIRROR GLASS (ZAI-19):** the shared liquid-glass vocabulary — `--mg-*` tokens for both skies
  (milky vanilla + lit crystal), `.mg-material` (one composited blur layer, conic-gradient silver
  rim, inset depth), the restrained hover sweep (transform-only), the tactile press, focus law,
  solid `@supports` fallback, reduced-motion rest. Compact primitives in `src/components/ui/glass.tsx`
  (button sm/default/lg/icon, input, textarea, card, tabs+tab, panel) — additive, nothing retrofitted,
  real elements only (never a styled div). Computed-style verified in both skies.
- **§7 THE INTELLIGENCE ORB (ZAI-20):** `src/components/ui/intelligence-orb.tsx` — one canvas, dots
  seeded on a Fibonacci lattice by the golden angle (cached per size, capped 96), depth-lit, wearing
  four room flavors (pearl/silver mirror, worn scope accent, champagne/amber invent, opalescent
  banded manifest) and SEVEN honest states. The laws held: IntersectionObserver + visibilitychange
  stop the loop offscreen/hidden, frame gap capped 100 ms, dpr ≤ 2, reduced-motion paints one frame
  and never loops, unmount cancels everything. Accent resolution via the canvas fillStyle sentinel —
  any CSS color accepted, invalid falls back to the flavor. Wired ONLY to real events:
  - BranchCanopy main chat: the three per-turn tells (full-size, thread compact, painting) —
    the orb replaces the compact channeling light, labels kept (HyperX ladder + making sigils untouched);
  - SimpleMirrorRoom: its two tells now wear the orb (WornAccentOrb reading the inherited --scope-a);
  - MirrorOSChat OsThinking: primary 44 px orb replaces ManifestLoading + inline 20 px error orb;
  - InventView: 44 px forge orb + inline error (ForgeLoading retired from the chat path);
  - TransmissionView (Manifest forming): inline 22 px opalescent orb beside the cryptic phrases —
    the little visitor preserved (the room's soul is protected by the non-destructive law).
- **Verification:** lint clean; dev server 200; orb CAUGHT LIVE in the docked mirror chat
  (state=working, 18 px) and in the Quantum scope (violet accent); mobile 390 px caught it too
  (visible, correct size); after the answer the canvas count returns to 0 (no lingering loops);
  heap 49 MB / DOM 705 / 0 long tasks after the sweep. Glass probe verified: milky veil + blur(14px)
  saturate(1.15) light, crystal veil dark, warm/icy hairlines, inset depth.

**Next (proposed in the registry):** ZAI-21 Codex dimensional gallery and ZAI-22 Gathering editorial —
each needs its own dedicated session; both claimed with scope notes so Claude can pick either up.

## ZAI-23 — 30626e99 — the gathering keeps the top's own law, the plain question, the grown globes, the straight thread (owner's four words)

**Owner's words:** gathering stays at top same as icon · remove the flashy flicker at the question
we send to the mirror · make the globe animations a bit bigger · remove the horizontal scroll from
chats · push to git.

**What was done (all four, one commit):**
1. **The gathering's scroll law** — the sigil left `fixed` for `absolute`: it now lives in the
   threshold's own flow exactly like the visitor's mark (top-left opposite top-right, both 14 px
   at rest), carried away by the page's native scroll. Verified: scrollTop 900 → sigil & mark both
   at -886 px (desktop) / -686 px (mobile 390 px). The old "TOP LAW" comment rewritten to record
   the owner's newer word (the scroll law supersedes the fixed law).
2. **THE MIRROR'S FUSION RETIRED** — `.mirror-fused::before` (the silver-gold sweep) and
   `::after` (the delayed ◈ glyph) removed with both keyframes. The question the visitor sends
   now stands plain. CRITICAL FINDING: the sweep's transformed pseudo-layer was stretching the
   paragraph's scrollable overflow (706 px paragraph reported 1219 px scrollWidth) — the sweep
   WAS the horizontal scroll in every chat wearing the class (zoom header, sv-question ×2,
   room-turn). One removal cured two complaints.
3. **The globes grow a breath** — WornAccentOrb default 18→22; every explicit site bumped:
   SimpleMirrorRoom 18→22 ×2, BranchCanopy 18→22 ×3 + 24→28, MirrorOSChat OsThinking 44→52 +
   error 20→24, InventView 44→52 + 20→24, TransmissionView 22→26. Caught live: working orb at
   22 px during Reflecting.
4. **No chat scrolls sideways** — `overflow-x-hidden` on every chat thread container
   (BranchCanopy `.chat-reading`, MirrorOSChat direct line, SimpleMirrorRoom room thread,
   Gathering MessagesSection thread) + `break-words` on the OS's own paragraphs and the
   visitor's direct-line bubble. Verified with a deliberately unbreakable 100-char word:
   desktop 854==854, mobile 356==356, page-level h-scroll false on both.

**Verification:** lint clean; dev 200; console clean; desktop 1280 + mobile 390 both exercised
(two sends each, long-word stress included); screenshots archived under /tmp/verify-*.
**Pushed:** `30626e99` → origin/main (Vercel auto-deploy picks it up).

**Next (still in the registry):** ZAI-21 Codex dimensional gallery and ZAI-22 Gathering editorial —
each needs its own dedicated session.

## ZAI-24 — b970713d — the veil's own word, the mirror verified, the codex reborn (owner's four wishes)

**Owner's words:** the profile and gathering icon show when we zoom the chat · make sure the
mirror responds · recreate the outer codex (stylish, less button, bigger image, slidable and
clickable, opening the respective profile, swipe across profiles) · the interior codex more
stylish, better button arrangements, better layout of information.

1. **THE VEIL'S OWN WORD** — the top pair leaned on the landing root's `invisible` class alone;
   a stale bundle (or the crossing's opening breath) could show them. Now the store carries
   `portalFullscreen`: expandPortal writes true at the first breath, minimize lifts it when the
   landing stands, useVeiledDoor reads it — opacity 0 + pointer-events none, explicit.
2. **THE MIRROR VERIFIED** — the one-breath door answered in ~1s (/api/mirror-os), the
   fullscreen field streamed its HyperX truth-synthesis whole (~13-60s sky latency, honest).
   No bug found in the doors; the patience is the sky's own.
3. **THE OUTER CODEX REBORN** — the artwork IS the card: full-bleed cinema plate (4/3 phone,
   16/9 small desk, 21/9 grand), words riding the image's lower veil, the four-button console
   retired. Real drag-follow swipe (translate + spring home, pan-y safe), a still touch opens
   the record's own profile in the instrument. THE HIDDEN PRISON FOUND: `.lp-late`'s
   content-visibility paint containment was clipping the full-bleed stage at the 900px column —
   the wider stage had NEVER truly breathed; the codex section now wears `.lp-late-wide`.
   (Debug trail: rects 40..1240 vs paint 190..1090 → elementFromPoint + red-paint probe →
   content-visibility containment.)
4. **THE INTERIOR CODEX REBORN** — crown hands = three icon-only circular seals (search /
   saved with count badge / minimise, tooltip-worded); the walk lives on the artwork's own
   edges (carousel arrows, stopPropagation so travel never zooms); the four faces = a vertical
   chapter rail with one accent spine (phone keeps the four-across row + under-dot); the
   record's desk reads narrative first (society), facts single-column on one line (FieldGrid
   cols=1, dt 104px), memory last (quote); the console slimmed to one Discover pill + address.
5. The ground clips its own 1px sideways drift (overflow-x-hidden).

**Verification:** lint clean; desktop 1280 + mobile 390; outer card drag-traveled (real CDP
mouse, after un-polluting the open instrument), click opened the respective profile; interior
steps through records to the audited artwork; fullscreen chat veil tripled-verified; mirror
answered in the realm; mobile codex + interior screenshots clean; no console errors.
**Pushed:** `b970713d` → origin/main (Vercel auto-deploy picks it up).

**Next (still in the registry):** ZAI-21 Codex dimensional gallery and ZAI-22 Gathering editorial.

## ZAI-26 — realigned to 1598a265 — the rollback healed again, the new master directive adopted, the state of truth re-proven

**What happened:** the platform supervisor restored an older checkpoint once more (local `main` at
`c873b47`; the working tree was missing ~7,600 files origin carries; dev server 500). The recorded
protocol ran verbatim, in order: `git fetch origin` first; file-level collision computation
(2,051 untracked files that origin now tracks); preservation BEFORE any reset (ledgers +
`docs/` copied to `/tmp/zai26-preserve/`, all colliding files tarred, the tracked dirty state
archived on stash `ZAI-26 archive: rollback checkpoint tracked state`); proof that the dirty tree
held ZERO content newer than origin (all 11 differing files were stale old variants — e.g.
`zai-client.ts` without the model ladder, `ProfileModal.tsx` long gone from origin's design);
then `git reset --hard origin/main`. Pure restoration, nothing destroyed. Ledger reconciliation
afterwards: DEVELOPMENT_LOG 0 unique lines, HANDOFF 0 unique lines, TASK_REGISTRY 1 line
superseded by origin's newer CLAUDE-19 row. Stash and tar remain as archives.

**New master directive adopted** ("REFLECTME — GLOBAL INTELLIGENCE ECOSYSTEM", sections 01–40,
execution Phases A–L): synchronization with latest repo done first (§03); Z.ai's lane claimed per
§31 as ZAI-27 (Shqip Mirror intelligence foundation). Founder action register refreshed in
HANDOFF (§38): PRODUCTION_DATABASE_URL + BACKUP_PASSPHRASE secrets, ghost-model TS baseline
decision, payment sandbox credentials when Phase E begins.

**Local re-proof (browser, real):** threshold renders desktop 1280 + mobile 390, zero console
errors, zero page errors; the mirror answered a real whisper ("what is the difference between
memory and imagination?") with real in-character prose (~1.2s door latency); the CLAUDE-25/27
witness captured the request live — structured `ai_door` line (requestId, provider zai, served
model glm-4-plus, inputTokens 2288, outputTokens 42) plus the UsageEvent INSERT. Phase D's
accounting chain works end-to-end in the realigned sandbox.

**Production re-proof (read-only):** `/api/health` reports `commit: 1598a265` — production serves
exactly origin/main's HEAD (deployment current, no redeploy needed). `qa/prod_ai_probe.py` full
pass: mirror 200 (122-char prose), absolute 200, hyperx 200 (4157-char synthesis), omni 200,
hyperx-stream 200 (SSE done, no error), mirror-os 200 (reply + vision). Wallet 200. The Z.ai
account is funded; the words' law holds in production.

**Then ZAI-27 began** (see its own entry): Shqip linguistic repositories foundation.

## ZAI-27 — 2ad57073 — the shqip treasury (directive §21: the Mirror's Albanian grows its own memory)

**Claimed per §31:** Mirror Albanian intelligence is Z.ai's lane. Migration 5 (additive only —
Claude's `4_credit_reservations` took 4 mid-session; renumbered, flagged in HANDOFF before push).

**Schema (additive):** `ShqipEntry` — five permanent repositories told apart by `repository`
(LEXICON · GRAMMAR · SCIENTIFIC · PHILOSOPHY · MIRROR_EXPRESSION), `status` lifecycle
PROPOSED→APPROVED→RETIRED (never hard-deleted — the correction trail survives), `source`
(curated_seed | correction | founder_entered), keywords column for retrieval. `ShqipEvalCase` —
the evaluation garden. Indexes on (repository,status) and (status,updatedAt).

**Server lib** (`src/lib/server/shqip.ts`): tokenizer keeping ë/ç; retrieval scores APPROVED
entries by keyword overlap (keys ×3, body ×1, cap 6, 60s in-memory cache with founder-write
invalidation); `renderShqipBlock` groups by repository into a compact system block; the
treasury's law: silent in every other tongue, silent when nothing matches, silent on failure —
the door never breaks because of the treasury.

**Founder doors** (all 404 to strangers, admin guard reused): `/api/admin/founder/shqip`
(GET list+counts / POST create — a correction of a weak answer arrives as source="correction"),
`/api/admin/founder/shqip/[id]` (PATCH approve/retire/edit, stamps approvedAt/By),
`/api/admin/founder/shqip/retrieve-preview?q=` (the exact block the doors would ride).

**Wired:** `src/app/api/transmission/route.ts` — when `language=sq`, `shqipGuidanceBlock(query)`
rides the system law in ALL THREE branches (absolute / mirror / shared) right after
systemLanguageLaw, before the live-call block.

**Seed** (`scripts/seed-shqip.mjs`, force-added per repo convention): 23 curated entries (6
lexicon incl. vetëdija/ndërgjegjësimi and dija/njohuritë distinctions; 5 grammar laws incl. the
ë/ç law and clitic order; 4 science terms incl. materia e errët ≠ energjia e errët and the
"English in parentheses on first use" rule; 4 philosophy words; 4 approved Mirror expressions)
+ 5 eval cases. Idempotent by natural key; seeds enter APPROVED as source="curated_seed" — the
founder may retire any of them.

**Verification (real, not assumed):**
- Seed idempotent: re-run sown=0 kept=28. Lint: 0 errors (one pre-existing warning elsewhere).
- Founder guard: all three routes 404 without a session (verified by curl).
- RETRIEVAL WITNESSED: sq ask about dark matter → `ai_door` inputTokens **3037**; the same door
  in English → **1950**. The +~1087 tokens IS the treasury block riding the prompt, and the
  gate held (English got nothing).
- The Albanian answer carried the treasury's term ("materia e errët") and wove its example
  imagery ("yjet … nga orbitat e tyre") without quoting it.
- Eval garden (`qa/shqip_eval.mjs`): 5 real cases through the real door, all 200, all Albanian.
  Two honest findings recorded for the correction workflow: the mirror INVERTED the dija/
  njohuritë distinction against the treasury's guidance (its prior won), and wrote "Fleja"
  (standard: "Fjetja"). These are the founder's first correction targets — the mechanism exists
  precisely so such weaknesses can be repaired by approved examples, not silently forgotten.
- The memory reaper killed next-server during the first big-route compile (known trap); dev
  restarted via the known-good command and everything re-verified.

**Not done (honest):** no founder UI yet — the correction desk belongs near Claude's Founder
Control Center and AdminConsole is Claude's ground; next session needs a registry coordination
(ZAI-28 proposal: a small founder-only Shqip desk surface). mirror-os/omni/akashic doors do not
read the treasury yet (transmission carries mirror/absolute/hyperx/omni modes — the four probed
doors). No claim of production verification: this commit is local-verified; production picks it
up on deploy.

## ZAI-29 — 15677508 — the frontier workspace: the profile speaks plainly, the codex sheds its bridge, the reader never rests blank

**Owner's words:** remove the bridge from the codex · make the codex section taller so the image
slideshow stands taller and better displayed · the text inside must be readable (contrast too low,
brief description invisible on the landing codex) · plus the FRONTIER PROFILE & PERSONAL WORKSPACE
REDESIGN directive (§1–17), full reconstruction, not a restyle.

**Session opened with the healing protocol (fourth platform rollback):** local `main` at `c873b47`
(339 commits behind origin), working tree a stale mixture of 7,620 differing files. Ran the recorded
protocol: fetch first, proven zero unique content, `git reset --hard origin/main` → `b2965f1b`
(carries Claude's CLAUDE-27..32: intelligence accounting, credit reservations, refunds/fees, schema
witness, founder desk), bun install, db:push (sqlite twin), dev restarted. Migration numbering note:
Claude took 4–7; Z.ai's next additive migration is 8+. ZAI-28 stays reserved for the Shqip desk
proposal — this session took ZAI-29.

### 1. THE CODEX TRIO (landing, section 02)
1. **The bridge retired** — `codex-bridge-open` button, `bridgeOpen` state, `bridgeStations`,
   `firstArtOf`, the `InterplanetaryBridge` overlay render and its import all lifted from
   `Chronoscope.tsx`; the header now carries only the instrument's name and the archive's honest
   counts. (The component file `InterplanetaryBridge.tsx` rests untouched and unimported — nothing
   shipped depends on it.)
2. **The stage taller** — aspect law 4/3·16/9·21/9 → **4/5 phone · 16/10 small desk · 16/9 grand
   desk**: desktop plate 515px → **675px** tall at 1198w, phone 445px at 356w.
3. **The words readable** — the old veil wore theme tokens (light-sky `--lp-deep` ivory over dark
   starfields, accent-colored counter invisible over bright plates). Now a true cinema scrim
   (rgba(9,6,16) 0.94→0 by steps) pinned to the plate's lower breath with FIXED ivory words:
   counter `rgba(242,233,216,.88)`, name `#f6f1e4`, epithet `#f3dfae` (line-clamp-2 now, was
   truncate), chips `#f0e9d9` on rgba(9,6,16,.68). Theme tokens never ride the image — readable on
   bright and dark artwork in both skies. Browser-verified: title computed rgb(246,241,228), no
   overflow, desktop + mobile screenshots clean. (Turbopack dev once served stale CSS after a
   restart; a clean `.next` regen proved the classes — noted as a dev-only trap, not a bug.)

### 2. THE FRONTIER WORKSPACE (ProfilePage.tsx rebuilt, 2,621 → 3,180 lines)
- **One responsive architecture (§4):** desktop compact sidebar (Workspace / Account / ReflectMe
  groups, Sign out separated at the bottom, discreet Administration for admins); mobile = the
  Profile section IS the menu, each destination a dedicated full-screen view with ONE back action;
  the horizontal chip strip is gone (`overflow-x-auto` strip verified absent). Content column is
  the only scroll container. Kit primitives (`src/components/mirror/profile/kit.tsx`): PageBody,
  SectionTitle, GroupLabel, Hairline, NavRow, SettingsRow, StatusPill, EmptyState, SummaryTile,
  ActivityRow, CreditStrip — all on --mg-* tokens, 4–8px rhythm, ≈44px targets.
- **Terminology (§2):** every mandated string replaced in ProfilePage + TransactionsPanel ("The
  newest fifty movements…" → "Recent transactions"); sweeps also caught "the purse's own book of
  movements", "The soil rests empty — plant the first field", "Let the walk decide",
  "Retire this field", the experience-level options ("First light/The deepening/The canopy/The deep
  roots" → New to the Mirror / Exploring / Experienced / Very experienced / Expert). Product
  identities (Mirror Entity, Forge, Dream Books, Codex, HyperX) kept.
- **History (§5):** search + whole-row interaction, discreet tool marks, empty state honest.
- **Ongoing work (§6):** real statuses via StatusPill (running→processing, done→completed,
  failed→failed), indeterminate where no real progress exists, 3s poll only while work runs; empty
  state exactly "No ongoing work / Your active creations and research will appear here."
- **Credits & billing (§8):** tiles Available/Free/Purchased/Plan from /api/account/summary, ONE
  Add credits action revealing packages on request, plan rows, ledger as compact rows
  (TransactionsPanel). No new prices, no simulated data.
- **Usage (§9):** Credits consumed + Operations tiles, by-operation rows with human labels
  (CHAT→Mirror conversation, ACCOUNT_SETTINGS→Account settings, …), credits vs operations
  distinguished (singular/plural fixed), honest "Last 30 days" window only, light bars.
- **Settings (§10):** General / Personalization / Voice and narration groups, label-left
  control-right rows, Narration speed now a shadcn Slider (browser-default blue gone, keyboard
  witnessed: 0.95→1.1 via arrow keys). Persistence witnessed: voice aurora→sage survived full
  reload (localStorage + pushSettings PUT).
- **Security & Developer API (§11):** password form (POST /api/account/password), email status
  row; keys: create → secret shown ONCE ("…never be shown again") → password-confirmed revoke —
  witnessed server-side via /api/account/keys (revoked: true).
- **Library (§7):** compact rows + sector chips with counts, "Open the full Library" hand,
  Kept volumes subsection. **THE BLANK READER CURED:** LibraryView's reader now speaks
  `kind:"conversation"` records (the store's autosave shape — `exchanges[{q,a}]`) and a generic
  body for any unknown record (string fields as labeled prose, last resort the record's own JSON).
  PROVEN with a real saved conversation: reader rendered both exchanges fully.
- **Identity preserved:** portal z-[92], exitTo Layering Law, Escape-close, testids
  (profile-page/back/close/identity-card, banner-profile-mark), admin gating, sign-in for guests.

**Verification (real, browser, not assumed):** lint 0 errors (3 pre-existing warnings elsewhere);
1440/1280/390/320 no horizontal overflow; every section opened on desktop AND mobile with
screenshots; a throwaway account (frontier-verify@example.com, local dev DB only) exercised the
signed-in panels end-to-end; **mirror answered** POST /api/mirror-os 200 in 833ms with real
in-character prose (the words' law holds). A library probe entry ("A conversation kept whole")
remains on the test account as evidence.

**Honest gaps (recorded, not hidden):** History context-menu Rename/Delete omitted — the tool
shelf carries no such verbs (nothing faked); no session list (no API); server-side idempotent
saving for non-conversation library records deferred (client conversations already deduped by
surface; legacy duplicate rows preserved — nothing auto-deleted); SettingsModal (legacy lab
settings) left untouched; full Library-room visual rebuild (banner/artwork removal) deferred to
its own session under this directive's §7.

**Not done (honest):** production probe of www.reflectme.space after Vercel picks the commit —
the push below triggers it; /api/health will report the commit once deployed.
**Pushed:** `15677508` → origin/main (Vercel auto-deploy picks it up).

---

## ZAI-38 — THE VESSEL RECONCILED (owner directive: Joint Interactive Vessel Integration)

**Date:** 2026-12-01 · **Owner:** Z.ai · **Base:** origin/main `8c9d3499` (Claude's PR #44) · **Branch:** `agent/zai/vessel-reconciliation`

The owner ordered the two vessel implementations unified into one functional system before
any independent work proceeds. Done. What exists now:

- **One canonical, versioned specification** — `src/lib/vessel/spec.ts` (`VESSEL_SPEC_VERSION`
  1.0.0): Claude's validated eight kinds + Z.ai's four (diagram, field, meter, canvas) validated
  in the same style, same bounds law, same never-throws honesty. Z.ai's zod grammar
  (`src/lib/me/vessel-*`, commit f2a6bf53) is retired — preserved in history, never merged; there
  is no competing implementation. The tree's flat-with-parent form folds into the canonical
  nested root; 3-digit hex expands; actions carry Z.ai's `manner`, timeline its `when`.
- **One rendering engine** — `VesselRenderer` (Claude's file, same architecture, same glass):
  four instruments added following the existing component patterns; interactive instruments
  hydrate from persistent state and emit both Claude's `onChange` sentences and the structured
  `VesselEvent` (the old contract is untouched — additive `onEvent`).
- **One extraction mechanism** — Claude's `extractVessel` stays the only door; it now also
  refuses an unclosed vessel fence at completion (the founder's §4/§9 law: no raw protocol text
  ever visible), and `elideFormingFence` hides a fence still streaming. Claude's unit test
  asserting the old visible-while-forming behavior was updated to assert the honest law —
  flagged in the registry for approval.
- **One interaction event contract** — `[vessel::kind specId] action componentId k=v` lines,
  generator + bounded parser, round-tripped in tests; drained touches ride the visitor's next
  words through `speakFromRoom` (the conversation remains the one transport — no new socket).
- **One persistent interaction state** — `src/lib/vessel/state.ts`: per-conversation instrument
  memory (survives branch in/out, remount, reload), pending-touch queue (cap 6), all
  never-throwing with in-memory fallback.
- **Intelligence side (Z.ai's lane)** — `src/lib/vessel/prompt.ts`: the additive end-of-prompt
  law (selection, placement, return, manners + THE CONTINUATION LAW — contextual actions worded
  from this conversation, never a generic pool). The catalog is GENERATED from the registry via
  `Record<VesselKind, …>` — the compiler refuses a catalog promising an unimplemented
  instrument. Wired into `/api/transmission` only on the shared-lab arm; the Pure Floor and the
  live miniature keep their own standing laws (no apparatus, by design). M.E.'s foundational
  formulation untouched.

**Verified:** tsc — zero new errors (one pre-existing error lives in `skills/`, untouched by this
branch); eslint — 0 errors; unit tests 95/95, vessel suite 19/19; real-browser round trip through
a static mini-service probe (all twelve instruments, events emitted/queued/drained as exact
lines, persistence across reload, streaming fence invisible, mobile 390px no overflow; desktop
1280px clean). Evidence: `/home/z/vessel-evidence/probe-{desktop,mobile}.png`.

**Honest limitations (recorded, not hidden):**
1. The sandbox's 4GB ceiling OOM-kills the first full Turbopack compile of the landing graph
   (next-server repeatedly killed at ~1.85GB RSS; webpack dev also unusable — the tree is
   turbopack-tuned). The BranchCanopy wiring is therefore type-verified (tsc) and its displayed
   paths verified through the probe, but the full landing page was NOT compiled in this sandbox.
   Claude should re-verify in CI/production (the machine that builds ReflectMe).
2. The Z.ai sky returned 502 AI_BAD_RESPONSE on a live transmission ask (unfunded in this
   sandbox) — the route executes and fails honestly, but M.E. herself was not heard raising an
   instrument here. The prompt law is unit-verified; the live behavior awaits a funded sky.
3. Production build, deploy and the no-freeze regression run belong to Claude's verification
   gates (directive §9) — not claimed from here.

**Transfer:** the branch is one focused commit on origin/main (no Quiet Intelligence content, no
bundle history). Push attempted; if write auth is absent, the focused patch + integration notes
rest beside the house for Claude to apply against authoritative main.

---

## ZAI-38-DELIVERY — ReflectMe-Final-Integration.zip (owner directive: Final Unified Implementation & Production)

**Date:** 2026-12-01 · **Owner:** Z.ai

The transfer the owner ordered in §2 is assembled: **ReflectMe-Final-Integration.zip** —
patch 0001 (`2fc0dc14`, the reconciled twelve-instrument vessel) + patch 0002 (deep-layer
deeper questions, `04d9488f` code files) + full-text sources + unit tests + fresh browser
evidence + integration README v2 (PR #45 reconciliation guidance; canonical precedence:
Claude's PR #41 pickFollowUps fix and PR #43 toggle polish win at merge). GitHub write
auth re-probed 2026-12-01 and **absent** — the ZIP rides beside the house and through the
preview gateway. Re-verified today: 95/95 unit tests on the combined tree; both patches
`git apply --check` cleanly against clean `8c9d3499`; live probe round trip — 12/12
instruments interactive, exact `[vessel::…]` lines drained, instrument memory survives
reload, zero horizontal overflow at 390px. Known environmental limit (recorded, not
hidden): this recycled sandbox deletes `node_modules` between shell commands and OOMs the
first full landing compile — Claude's CI re-verifies the live page and the §17 gates.

### 2026-12-09 — Claude — crystal-world legibility pass (founder: "background not blurry, readable contrast")
- Cause: room scenes are small rasters (Aether portrait 720x1280) stretched full-bleed on 3x phones. Package art is smaller still (scenes 440x240) — not usable as backgrounds.
- Fix (globals.css, appended, scoped `.crystal-world`): scene dimmed to a faint atmosphere under a sharp vector starfield + nebula; deeper uniform scrim; muted/mono-label ink lifted to >=7:1 (measured 9-17:1); translucent pills/cards get a deeper opaque-enough glass, backdrop blur removed inside the plate.
- Not verified on a real device or in a signed-in session (no local Next build in the agent sandbox); founder to eyeball the Aether room on phone. Missing asset: a native high-resolution (>=1440x2560) scene per world is needed for a true painted backdrop.

### 2026-12-10 — Claude — one frame for every category, Gemini for all chats, no-flash opening (founder directives, PRs #97–#105)
- Merged: Aether paintings (#97); shared rim + buttons inside the frame (#98/#100); Living Mirror sphere, live voice, mercury chamber (#99); no echo (#101); liquid veil + tinted mercury per category (#102); kit rooms on the Aether frame with tool buttons inside, no middle plate, no big fragments (#103); under-water Mosaic, `ZAI.create()` through Gemini whenever `GEMINI_API_KEY` is set (opt-out `LLM_PRIMARY=zai-only`), one house-spirit line on every Gemini request, dead multi-fragment studio code removed (#104).
- Opening a fragment: the mosaic container now stays opaque while the pieces fade, so the old chat floor beneath never shows through.
- NOT verified in a real browser or with a live Gemini key (no `GEMINI_API_KEY` appeared in the Vercel env list when checked 2026-12-10).

### 2026-12-11/12 — Claude — PRs #110–#114 (merged, live at f9670517)
- Top-bar tools, readable transmissions (#110); curtain until the room stands (#111); dead top-bar taps, Aether second light, living Manifest (#112); grid-area fix, one slim input, brief Manifest replies (#113); live voice speaks as the Mirror Entity (#114).

### 2026-12-12 — Claude — flow branches, no bare floor, light visuals, chat lines, SEO (branch agent/claude/flow-lite-seo)
- Old chat floor after sign-in: FragmentLayer now re-opens the mosaic (before paint) whenever nothing is worn, no room/page stands and the portal is full screen. BranchCanopy NOT edited (Z.ai's file); its old strings remain inside it but no longer show on their own.
- Branches as an n8n-style board: new `src/components/mirror/flow/FlowCanvas.tsx` (pan/pinch/zoom, ports, wires; one CSS transform, no frame loop) + `BranchFlow.tsx`. Used by BranchHub ("The living tree") and Manifest's Branches station (testids `mf-fork`/`mf-branch` kept).
- Settings tray: the list scrolls inside the faceted glass (`.sh-tray__list`), so buttons no longer slide below the panel.
- Light visuals (`html[data-lite]`, `perf-mode.ts`): phones (coarse pointer, short side < 820), eco tier, reduced motion and data saver rest MercuryField (no WebGL context), the mosaic swim/atmosphere, equalizer bars and seal glow; music canvases ~15 fps, live sphere 30 fps. Desktop MercuryField capped at 30 fps with cached rects. "Living visuals: Light/Full" switch in the Configuration tray (localStorage `mirror:visuals`).
- Chat lines: every `.cw-input` / `.rc-field` wears Manifest's open pill in the room's own accent (--cw-accent/--cs-accent/--scope-a) with a round accent send stone (`.rc-send`): ParticleX, EvolveMed, QueryComposer, SimpleMirrorRoom, Forge.
- SEO: "Speculative" removed from Interplanetary/Codex titles and descriptions; googleBot max-image-preview/max-snippet; sitemap lastmod from SITE_UPDATED instead of build time; navigation ItemList in JSON-LD; applicationName/category/publisher.
- Not verified on a real device. Typecheck: only environmental errors (no node_modules in the sandbox); the Vercel build is the real compile.

### 2026-12-12 (afternoon) — Claude — Exopedia + the Mirror's voice (same branch, PR #115)
- Exopedia: `src/components/mirror/codex/Exopedia.tsx`, the Codex's first wing (`registerKind` default "exopedia"). Swipe deck of the 250 civilizations whose own art stands in public/chronoscope/art (deck index `public/chronoscope/exopedia.json`, built by `tools/codex/build_exopedia.py`). Being/World/Life/Craft lens, essence/form/society/chronicle, search, chance, and "Open the bridge" → CivilizationChat (/api/codex-chat). The bridge prompt now also reflects the visitor back.
- "Speculative" removed from every visible place (public pages, Codex/Observatory/Chronoscope badges, Federation, IDM provenance, light codes, tool-board/HyperX tags → [Frontier], Evolve Med tag → DESIGNED PARAMETER). Internal identifiers (tone keys, enum names) unchanged.
- Public pages: Interplanetary and Codex rewritten in the Mirror's voice; every "note on honesty" became "A word from the Mirror" (reflected, never argued; take what resonates). HealX keeps "never medical advice" and the emergency line. Privacy/Terms untouched.
- Translations: changed English strings fall back to English in other languages until the dicts are refreshed.

### 2026-12-12 (evening) — Claude — the orb's mini Mirrors (branch agent/claude/mirror-orbs)
- PR #115 merged (squash b8247e4).
- The chamber's orb (ReflectChamber): hold it, or touch the small light on its lower edge, and 13 mini Mirrors rise in a ring (`OrbScopes.tsx`). Choosing one turns the chamber: wash colour, sphere hue, title, stone, Entangle; centre or "Return to the central Mirror" goes back.
- Data: `src/lib/mirror/mini-mirrors.ts` (13 scopes: focus, tone, live voice — Quantum Charon, Book Vindemiatrix, etc.). Threads: `src/lib/mirror/mini-mirror-store.ts` (each scope its own context only; localStorage, 40 turns). Engine: `POST /api/mirror-scope` (SSE {t}/{done}, metered `mirror_scope`, COST_MIRROR_SCOPE default 5). Book writes two pages per reply ("— Page N —") and waits for "Proceed".
- Live line: `/api/mirror-live/token` accepts `scope` → that scope's voice + focus + its own recent thread. Switching scope closes an open line.
- Fixed a class clash from #115: the composer pill class is now `rc-line` (MusicSanctuary's `.rc-field` form fields were being styled as pills).

### 2026-12-12 (night) — Claude — new profile, founder console (Google only), bio sign-in (branch agent/claude/profile-founder)
- PR #116 merged (squash f1461b41).
- ProfilePage rewritten from scratch (same export, same lazy mount): Overview · Credits & membership · Library & work · Settings · Security · Developer · Founder. Reuses PaypalPlansPanel/PaypalAccountPanel/TransactionsPanel and the founder panels; old DnaTimeline.tsx and profile/kit.tsx removed (unused).
- Founder rule: sessions now carry how they were opened (signed `m` in the session token). `isFounderSession` = ADMIN role or ADMIN_EMAIL AND a Google session. Every `isAdminRequest` route uses it; /api/auth/me and /api/account/summary report admin only for Google sessions; password/register/code sign-ins report admin:false. Existing sessions carry no method, so the founder must sign in with Google once.
- AdminConsole gained `part="economy"`; the profile's Founder tab splits Overview · Payments & refunds · Members & prices · Performance · Fuel.
- AuthStage redesigned (futuristic, bioluminescent; no PNG back, no MercuryField); PassageModal's PNG seals and logo images removed; the house variables are re-tuned inside .pa-bio.
- PayPal: code ready; Vercel has NO PayPal variables yet (sandbox: PAYPAL_MODE=sandbox, PAYPAL_SANDBOX_CLIENT_ID, PAYPAL_SANDBOX_CLIENT_SECRET, PAYPAL_SANDBOX_WEBHOOK_ID, PAYPAL_SANDBOX_MERCHANT_ID, PAYPAL_PAYMENTS_ENABLED=true).
- Next (agreed with the founder): credits at 2x real provider cost with 1 credit = $0.001 (balances ×100), then PayPal end to end, then per-category chrome.
- (same branch) PayPal merged into one shop: `purse/PurseShop.tsx` in the profile's Credits (Coins via /api/payments/checkout→capture; Membership via the subscription engine when open, else the catalog's monthly passes). `purse/PurseReturn.tsx` mounted in AppShell finishes ?purse=paypal returns (capture once, refresh wallet, open Credits; keeps an interrupted token for "Confirm it now"). ThePurseModal was never mounted — superseded, left in place. Sandbox gate: on the production site, sandbox checkouts/subscriptions are founder-only (`payments/sandbox-gate.ts`).
- Founder has added PAYPAL_CLIENT_ID + PAYPAL_CLIENT_SECRET (Production). Coins also need PAYMENTS_V2_MODE=sandbox. Memberships additionally need PAYPAL_SANDBOX_WEBHOOK_ID, PAYPAL_SANDBOX_MERCHANT_ID, PAYPAL_PAYMENTS_ENABLED / PAYPAL_MEMBERSHIPS_ENABLED and approved plans.

### 2026-12-12 (late) — Claude — drawn chrome per category + chamber thread fix (branch agent/claude/category-chrome)
- PR #117 merged (squash 8144fbcc).
- No picture chrome outside the mosaic and painted backgrounds: Back and Configuration are lucide icons in round glass rings (.sh-jewel/.cw-config-jewel/.cw-hand); the frame rim (.cw-rim--shared/.ae-rim) is a fine line of the room's colour; world crowns are a drawn hex emblem (.ch-emblem); music nav icons are lucide; the Compact Crystal skins (--cx-*) are gradients; CrystalWorld no longer sets per-world picture skins. Colour: --chrome-a (mini Mirror → world → studio → scope → gold).
- Chamber bug: replies vanished a second after finishing — the thread filtered by `createdAt >= openedAt`, but a reply's createdAt is the SERVER's time; a device clock ahead of the server hid it. Now filtered by message ids present when the chamber opened.

## 2026-12-12 — Claude — credits at 2× real cost, phase 1: measure (PR agent/claude/credits-2x)
- New Founder → "Pricing · 2× real cost" tab (src/components/mirror/admin/FounderPricing.tsx).
  1. Price book: suggested provider prices (src/lib/suggested-prices.ts, from docs.z.ai and ai.google.dev pricing) are SAVED only by the founder, through the existing insert-only /api/admin/founder/provider-prices.
  2. Measurement: GET /api/admin/founder/cost-report?days=N (founder only, read-only) gives, per operation: calls, measured calls, provider cost, 2× price (also in new credits at $0.001), and what the fixed prices charge today ($0.10 a credit).
- Billing and balances are NOT changed. The switch to 2× and the ×100 rescale come later, after 1–2 days of numbers and the founder's yes.
- Only calls where the provider reports tokens AND a saved price exists get a cost; everything else shows "—".
## 2026-12-12 — Claude — CLAUDE-60: Orb profile, cable contracts, Shqip pack
- Founder directive: one Orb workspace; calm Mirror (Pasqyra) by default; HUD with cables only for members who turn it on; no video; no mosaic visuals inside; Quantum and Codex out of the Orb; Shqip first-class.
- Added `src/lib/orb/orb-profile.ts` (tiers from any plan id, mode, stages, free reflection moments from free credits, fusion, ducking), `cables.ts` (idea/book/audio/guidance + `parseCable`, same-site paths only, video dropped), `orb-prefs-store.ts` (device choices), `orb-words.ts` + 86 Shqip strings.
- Quantum and Codex removed from `MINI_MIRRORS` only (the Orb's ring now 11 = 10 scopes + HyperX). The Quantum and Codex pages in the mosaic are untouched, as the founder asked. Their focus folded into ParticleX and Interplanetary. Old saved threads under those keys are simply no longer shown.
- The tier table (`TIER_RULES`) is a proposal for the founder. Nothing is locked yet.
- Brief for Z.ai: `.coordination/ZAI_ORB_CABLES.md` (ZAI-50).

## 2026-12-12 — Claude — CLAUDE-61: the founder's Orb tiers
- Founder's word: free = the Mirror only; cheapest = music (Aether), Evolve Med, Quantum (now inside ParticleX); middle = Interplanetary, Manifest, Invent, Akashic, ArtX; most advanced = HealX, Book, HyperX. Each tier keeps everything below it.
- `orb-profile.ts`: tiers free / basic / member / member_plus; plan mapping SEEKER·explorer·PRO → basic, OBSERVATORY_PRO·expansion·PRO_PLUS → member, infinite-explorer·BUSINESS → member_plus.
- Server gate `src/lib/server/orb-tier.ts` in /api/mirror-scope and /api/mirror-live/token (a refused call is a 403; the meter refunds 4xx). Founder (Google) has every door. GET /api/orb/profile tells the ring what is open.
- The ring shows locked scopes dimmed with a lock; touching one opens Profile → Credits on the Membership tab.
- OFF until `ORB_TIERS=on` is set in Vercel. The mosaic rooms are not gated.
- Founder, 21:19: HealX and Evolve Med swapped. Cheapest = Aether, HealX, ParticleX; most advanced = Evolve Med, Book, HyperX.
- 2026-12-12 21:30 founder: the central Mirror (ReflectChamber) no longer draws its frame (the rc-rim element removed). Other rooms keep theirs.

## 2026-12-12 21:40 — Claude — the Orb's cables, live; two fixes from the founder's test
- Cables built (idea card, new paths, guidance to a scope): after each finished reply, POST /api/orb/cables (op `orb_cables`, 1 credit, Gemini light rung, 12 s cap) → lines from the Orb's rim to glass panels beside it; a row under the Orb on narrow screens. Settings → Cables turns them off. Tiers respected when ORB_TIERS=on.
- Fix: a "show me a picture" message went to /api/visualize, closed by the founder (VISUALS_REST) — it vanished with no reply. Now `src/lib/visuals-open.ts` keeps such asks in words while the atelier is closed.
- Fix: /api/mirror-scope had no model rung, so it ran on Z.ai glm-4.5-flash (free) — measured 15–70 s per reply in production. `mirror_scope: "lite"` added to the allocation (Gemini light, Z.ai fallback). Founder overrides still apply.
- Note for Z.ai: /api/visualize's prompt still contains "speculative" wording (founder rule: nothing is speculative); the route is closed now, so nothing shows, but fix it before reopening.

## 2026-12-12 22:10 — Claude — the crystal hall: the central Mirror is home, the mosaic hidden
- Founder: reflectme.space opens on the central Mirror; the mosaic is hidden entirely for now (code untouched). `MOSAIC_HIDDEN` in `src/lib/mirror/fragment-store.ts` (set false to show it again): boot enters `mirror-core`; openMosaic/leave/release lead home; the chamber's Back corner becomes Profile (the mosaic held the only profile door).
- Three founder pictures as the hall (`public/chamber/hall-{wide,square,tall}.webp`, chosen by aspect ratio); the Orb floats centred above the platform on every screen (`src/lib/orb/hall-geometry.ts`, unit-tested on 7 sizes). Chat at the right (side) or on the floor below the platform (stack, phones).
- The Orb's palette is violet (LivingMirrorSphere env), the chat is lavender glass, buttons are small faceted crystals. MercuryField is no longer drawn in the chamber (less GPU).
- Hotfix #123 (separate): the cables' measuring looped forever in #122.

## 2026-12-12 22:30 — Claude — hall polish (founder's phone test)
- Logo: the founder's butterfly-faces mark → `src/app/icon.png`, `apple-icon.png`, `public/brand/*`, the profile's guest emblem and the sign-in plate.
- Profile, sign-in and settings tray recoloured from teal/night-gold to the violet hall (profile/passage backgrounds are the hall pictures under a violet veil).
- Platform row: ENTANGLE · scope name · SLEEP on the platform; the state text is now a light (red off, green on, pulsing while opening); words kept for screen readers.
- Chat camera: a new question glides to the top, the reply grows below (spacer); no chasing the end.
- Copy · Share under each finished reply (`orb/TurnActions.tsx`).
- Voice sync: live captions release each transcript piece when its audio starts; a turn joins the record after its voice ends. The house-voice fallback reveals a reply as it is read (audio currentTime).
- Cables are now small single-topic chips (2 ideas, 2 paths, 1 guide), each with its own line; phones: above the Orb in two columns; never cut.

## 2026-12-13 07:20 — Claude — the Orb's touch, zoom, branches (founder's second phone test, PR #125)
- No red words over the hall (errors sr-only; the light blinks red). The logo beside the title returns to the central Mirror (replaces the pill). The sign-in's hexagon before "reflectme.space" removed. "Return to latest" is a small round arrow at the side.
- ENTANGLE/SLEEP and the scope pill are gone from view: one tap on the Orb wakes or sleeps the line, a double tap (or a hold) opens the scopes; Enter/Space on the focused Orb also taps. The old buttons stay for screen readers.
- Chat hands: zoom opens the conversation wide in the scope's light; the Book becomes a page (paper, serif, drop letter, two columns on wide screens). Branches opens an n8n-like board (FlowCanvas) grown by POST /api/orb/branches (op `orb_branches`, 2 credits, light rung) from the last topic in this scope; not for the Book or Aether (music).

## 2026-12-13 07:50 — Claude — branches inside each reply, trimmed settings, the darker hall (PR #125)
- Branches: a button beside Share under each reply; the board opens above that reply's words, grown from that exchange; touching it again closes; a chosen question goes straight to the Mirror. On phones it opens the chat wide. Not in the Book or music.
- Chamber settings: "Living visuals", "Normal view" and the page theme switch are gone from the hall's tray; new "Darker hall" switch (light is the default). `html[data-hall]` carries it to the profile and the passage; dark pictures `public/chamber/hall-*-dark.webp` (same composition, same geometry); the Orb's shader blends to a night palette (uDark).
- Fix: the hall's placement rules made sr-only text (ENTANGLE/SLEEP, notes, errors) visible; a firm `.rc-hall .sr-only` now hides it. Welcome words follow the Orb's touch.
- 2026-12-13 08:00 Claude: branches board fixed (FlowCanvas got height 100% of a flexible body = 0 → empty, untouchable); logo alone centred at the top (names sr-only); X leaves zoom; small corner arrow.

## 2026-12-13 09:30 — Claude — the orb turns, the Book's page, one language everywhere
- Cable chips stand higher above the Orb and step aside while the scope ring is open (no overlap).
- Swipe the Orb left/right: it spins once and `useOrbCables.turn()` asks /api/orb/cables for DIFFERENT ideas/paths in the same scope (`avoid`, `fresh` when nothing was asked yet).
- The Book: zoom = the whole screen; a small writing bar with a ⋯ menu (open/close the full page · download the whole book as a styled HTML page made on the device · keep my place / return to my place, localStorage `rm.book.mark.v1`).
- Settings (hall): Language picker (the house's LanguageButton). The Mirror answers ONLY in the chosen language — English included — in /api/transmission (system law), /api/mirror-scope and the live line (/api/mirror-live/token).
- Translations: every word of the hall (153) and of the profile, passage and purse (179) written in all ten non-English picker languages; `tests/unit/hall-languages.test.mjs` guards the hall's set.

## 2026-12-13 — Claude — Exchange Stage 1 "Safety first" (branch agent/claude/exchange-stage1)
- Founder lock: User.googleSub (unique) binds the founder to Google's stable id; isFounderSession needs a Google session; every password/code door refuses the founder email (403 google_only); ensureAdminAccount removed.
- Allowance engine: AllowanceCounter (subject, category, day) atomic counter; exchange-rules.ts (pure) + exchange-config.ts (PlatformConfig "exchange", 15s cache) + allowance.ts gates.
  Guests: Mirror + HealX only, 10/day per passage and 30/day per network; members: 86/day per standard category; HyperX/EvolveMed/Akashic/Book are paid only. Day resets at midnight Europe/Tirane. Failed answers (>=500) give the question back.
- Voice: guests never; members while registeredVoiceEnabled. External API: gateApi (apiEnabled); /api/v1/images also gateExternalGemini (off by default). External text stays Z.ai-only.
- Founder Control Center: crown in the settings tray (me.admin) → /api/admin/exchange GET/PUT (founder only). Multipliers, provider budget and MCP are saved but not yet used (Stage 2 ledger, Stage 5 MCP).
- NOT done yet: rate limits are still in-memory per instance (rate-limit.ts) — Stage 1b.
- Z.ai: please don't wrap these routes again with another allowance; the gates sit outside meterRoute.

## 2026-12-13 — Claude — Backup hardening (branch agent/claude/backup-hardening)
- db-backup.yml: pg_restore runs with --exit-on-error; any blocking error fails the drill (managed-host extension/role/publication notices are listed and allowed). An empty restore fails.
- Drill now also compares index, constraint and table counts with production at dump time.
- Alert job also checks freshness: no good backup artifact in 36 h keeps the "DB backup failing" issue open.
- A connection failure prints the secret's SHAPE only (scheme name, line count, length bucket, first character class) plus the exact fix. Never the value.
- Finding: Prisma Postgres shows 0 retained backups and a 12-hour PITR window. The GitHub job is the only multi-day recovery.

- Updated tests/unit/model-allocation.test.mjs to Z.ai's deliberate interplanetary → flash (fd44207). Not a revert; CI was stopping before typecheck on every PR.
- docs/tsc-baseline.txt had been empty since 8c6b801 (2026-12-11), so CI failed on every PR. Baseline now records the 71 existing errors from CI's own list: 46 in BranchCanopy.tsx (imports deleted modules; nothing imports it), 15 in light-codes library/playlists/save/audio[id] (LightCode* models were never in the schema; only /generate is used), 10 in scripts/collect-*. New errors fail again.
- Backup verified 2026-12-13 (branch run): encrypted dump OK; isolated restore: 95 tables + index/constraint/table counts compared, 0 mismatches; 15 money tables fingerprinted exactly (md5 of every row), 0 mismatched; production has 0 sequences (cuid ids). pg_restore stopped once on 4 managed-host notices, then restored with 0 blocking errors.
- Root bugs fixed: count queries were never exported to the container (every earlier run would have stopped at "No tables counted"); chr(0) in fingerprints for empty tables.
- Preview isolation 2026-12-13: new Prisma database reflectme-preview (us-east-1). Vercel DATABASE_URL, POSTGRES_URL, PRISMA_DATABASE_URL and PRODUCTION_DATABASE_URL now target Production only; Preview and Development have their own three variables pointing at reflectme-preview. PayPal, Stripe and AI keys were already Production-only.

## 2026-12-13 — Claude — Go-live fixes (branch agent/claude/golive-fixes)
- ONE PRICE LIST: the Explorer memberships (PayPal subscriptions) are the only thing sold. The old Seeker/Pro passes and one-time packs are retired (catalog empty; checkout 410 shop_moved). In-flight approved payments still capture.
- MEMBERSHIP CHARGES ARE PURCHASES: each PAYMENT.SALE.COMPLETED period grant also writes PaymentLedger (provider paypal, kind membership, providerRef paypal-sale:<id>) + PaypalCapture, so history, refund requests and the founder desk work for them.
- SALE REFUNDS: the desk falls back to /v1/payments/sale/{id}/refund on a 404 from the capture refund (same idempotency key); PAYMENT.SALE.REFUNDED/REVERSED now follow the capture path.
- REFUNDED MEANS RETURNED: every refund files its recovery and applyRefundRecovery() takes back the unspent credits at once, atomically, never below zero; spent credits are an exception. A desk-recorded refund still recovers when PayPal confirms (keyed, once). Partial refunds count earlier recoveries (bug fixed: the second used to take back twice).
- SHARED ABUSE LIMITS: RateBucket table + rateLimitShared(); 45 gates in 36 routes. Hashed keys, atomic INSERT…ON CONFLICT (40 concurrent hits → exactly 40 on a real Postgres). Falls back to the instance gate if the DB cannot answer.
- LEGAL: Kind X, Nr. 45, Rruga Isuf Balta, Tirana, Albania on Terms and Privacy; Albanian law with the visitor's own consumer protections; the web refund rule.

## 2026-12-13 — Claude — Profile rebuild, real voices, player, 20 welcome credits (branch agent/claude/profile-voice)
- PROFILE: five places (Home · Credits · Library · Settings · Account, + Founder); phones get a bottom tab bar. Security+Developer merged into Account (developer keys folded). Duplicate Sounds switch removed (it lives in the hall's settings tray). Old section names (overview/security/developer) still open the right place.
- LIBRARY by kind: Conversations (read + "Continue" → rm-open-chat event handled in ReflectChamber), Songs (play, download), Books, Learning trees (readable outline), Saved replies; work in progress sits inside its own kind ("Making…").
- VOICES: every register used the same engine voice, so choosing changed nothing. Each voice now maps to its own OpenAI / Google / Z.ai voice (core.ts VOICES). Chamber + live calls send the chosen voice (chosen: true, only when one was picked); without a choice every door keeps its old default. Free /api/tts/preview (fixed line, cached, shared-limited). Voice machinery moved to src/lib/server/voice-engines.ts.
- PLAYER: repeat off/all/one, download (fetch → file), download in the list.
- WELCOME CREDITS: WALLET_BIRTH_GIFT default 500 → 20 for new accounts; existing balances untouched.
- ProfilePage + PurseShop added to the hall-languages test; every word in 10 languages.

## 2026-12-13 — Claude — The Mirror acts (branch agent/claude/mirror-actions, on top of profile-voice)
- src/lib/orb/mirror-actions.ts (pure, no model call, no credits): readAction() hears clear requests in 11 languages — make a song → Aether composes; write a book → Book Mirror; grow branches/tree/mind map about X → ask, then open branches on the new answer; take me to <Mirror> [and …] → the Orb turns there and asks the rest.
- Acts only when a doing word OPENS the request (after courtesy) and names a thing; questions ("how do I…", "…?") stay conversations. Whole words only (hap ≠ happy, crea ≠ creative). Hindi verb-final handled.
- ReflectChamber: send / askNow / spoken requests go through actRef first; already-in-the-right-Mirror requests are answered there as before. Each Mirror still answers in its own voice.

## 2026-12-13 — Claude — Branches fixed, books open as pages, reading mode + lamp, cooler phones (branch agent/claude/branches-perf)
- BRANCHES: production logs showed /api/orb/branches returning 502 after the model answered — the strict reader rejected wrapped JSON. cables.ts looseJson/looseObject read lists, fences, trailing commas, curly quotes, key aliases; a missing topic uses the visitor's question. branches + grow retry once with a shape reminder; failures log only the answer's shape.
- LIBRARY → BOOK: Book-Mirror chats are filed under Books (not Conversations); tapping a book opens it in the Book's own full-screen pages (rm-open-book: a chat via pickConversation, a kept volume page by page).
- READING: BookLamp — scrolling down hides every button (data-reading), up/tap brings them back; swipe from the top edge lights the lamp (dim ↔ bright, kept on device).
- HEAT/LATENCY: the sphere rests at 15 fps when nothing moves (active: light 30 / phones 40 / desktop full), phones draw at ≤1.25× even in Full. Prisma no longer logs every query in production (warn/error only).

## 2026-12-13 — Claude — Hall settings, entangling, song names, hall music, voice-first ducking (branch agent/claude/hall-settings, on top of branches-perf)
- LANGUAGE: the device's choice wins (applyRemoteSettings never overwrites a stored mirror-entity-language; it pushes the device's up). Profile picker removed: one place, the app's settings tray.
- NEW LANGUAGE → clean chat: cables cleared, newConversation(); a pending autosave is flushed first; convGen stops a late save from landing on the new conversation (also on pickConversation).
- HALL: phone chat 25% taller (stack layout top rule); swipe countdown at the sphere's centre; entangle vibrates (35-45-70 ms); Orb scale 1.07 live / .95 at rest, with a living breath under the live voice.
- SONGS: src/lib/server/music/titles.ts names each song of a set for its vibe in the visitor's language (one quick ask, 4 s; fallback = the request's own words + each song's character). buildTrackBrief keeps a named song's title.
- HALL MUSIC: tray switch Off · Frequencies (6 house tones) · My songs; useHallMusic starts only when chosen and after a touch; repeat all. Player gains duck (glide); the hall ducks to 10% while a call is live or the Mirror speaks (orb prefs audioDuckingEnabled).
- Living visuals switch also in the hall tray.

## 2026-12-13 — Claude — The house's ten songs (branch agent/claude/house-songs)
- src/lib/server/music/house.ts: PlatformConfig "house-songs" {ownerId, jobs, tracks}. Three sets (6+3+1) of instrumental songs, owned by the founder's account, never charged (claimAndChargeTrack skips the wallet for house jobs), named for their vibe.
- /api/admin/house-songs (founder only): POST starts them (jobs recorded as house jobs before any claim); GET moves them along and lists finished files. /api/music/house: public titles + urls.
- /api/music-audio: a house file plays for every visitor; every other song still answers only to its owner.
- Control Center: "The hall's own songs" with progress. Hall music "House" plays them (frequencies until they exist).

## 2026-12-13 — Claude: hall tray, orb light and hold, branch tree, founder music studio (branch agent/claude/orb-indicators)
- ReflectChamber now provides ChromeContext { surface: "interplanetary" } around the tray: Language, Music in the hall, Darker hall and Cables show again (no provider existed, so `inHall` was false).
- Cables on by default (orb-prefs-store `hudModeEnabled !== false`); phone chips start at 92px, below the top buttons. Orb lifted 4.5% of height on phones.
- The state light sits in the orb's middle: green awake, red asleep, orange on hold. useMirrorLive gains `held`: 8 s of quiet after the Mirror finishes → mic frames stop going out (kept ~0.5 s locally) and resume when the visitor speaks.
- askFromBranch keeps the tree growing (treeNext); closing branches stops it.
- House songs: founder create (drafts), publish/unpublish (hidden only, never deleted), play; "Make 10 more" no longer drops earlier jobs. Public list = published only.
- BranchCanopy.tsx untouched.

## 2026-12-19 — ChatGPT: complete existing Interplanetary entity profiles (isolated branch)

Restored historical `public/idm-archive` (320 unique JPEG plates, 80 symbols), connected the four entity art roles to CodexLens, added tests. Text records, civilizations, bridge and backend unchanged. Ready for Claude review; see HANDOFF for exact verification and remaining checks.
