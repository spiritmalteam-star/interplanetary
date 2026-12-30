# HANDOFF.md — what the next intelligence needs

## From Claude — 2026-12-30 · Free tries in every category; why the Mirror "rested" (Ready for review)

- Founder: open every category with limited use, 3 requests in each (Book and Aether included); the central Mirror and HealX up to 10 a day; no narrator and no pictures; then a plan continues.
- `src/lib/server/taste-core.ts` holds the rules; `takeTaste` (allowance.ts) counts. Mirror and HealX: 10 a day. Every other Mirror: 3 in all. The Aether's songs: 3 in all, one at a time, apart from its chat. No sign-in needed. A guest is counted by passage, and by network at three times the number a day.
- A plan that opens a Mirror is never counted. Narrator, voice calls and pictures answer 403 `needs_plan` / `voice_needs_plan` without one. A used-up try answers 429 `trial_spent`: a guest is asked to register, then the plans open.
- An answer that fails gives its try back: refused, thrown, or broken inside the stream (`ctx.refund`).
- Settings live in Exchange (`freeTaste`, `tasteDaily`, `tasteEach`) and in the Founder Control Center, "Free tries". `freeTaste` replaces the open house while it is on. No database change: `AllowanceCounter` with day "once" for tries counted in all.
- THE RESTING MIRROR: production runs `LLM_PRIMARY=zai`; Z.ai's paid model refuses with 429, so every answer runs on two free models that are sometimes full. One refusal told every visitor for 90 seconds that the Mirror rests. Now only the visitor who met it is told, and the stream waits longer (about 23 s in all). THE LASTING CURE IS Z.AI CREDIT, not code. Vercel previews carry no AI key: they always say "resting".
- FOUNDER'S CHOICE STILL OPEN: `paymentsPaused` is on, so nobody can buy a plan after the tries. Not changed here.
- Checked: unit tests; the real gate, meter and counters run against an in-memory database (guests, members, plan, failures, 12 at once, one network with many passages). `qa/free_tries_probe.py` (guest and member, engines mocked). Not checked: production.

## From Claude — 2026-12-30 · HyperX Fusion is back (Ready for review)

- Founder: restore HyperX's fusion — a small button that opens the categories; two to four are chosen and the answer focuses on where they cross.
- Its law and nine lenses still lived in `/api/transmission`; the button went with the old house (36d7f583, 2026-12-13) and today's hall asks `/api/mirror-scope`, which did not know them.
- `src/lib/mirror/hyperx-fusion.ts`: the one table (lenses, check, law), now read by both routes and the button. `orb/FusionTab.tsx` stands beside Research in HyperX. The lenses live in the mini-mirror store, so written, spoken and suggested questions all carry them until they are let go; the question keeps their names.
- No lens joined: HyperX is exactly as before. No database, price or limit change.
- Checked: unit tests, `qa/fusion_probe.py` (344, 390, 1440 wide). Engines mocked. Not checked: the hall's button against the live engine, before publishing.
- Seen on the live engine, NOT caused or fixed here: one HyperX answer (asked through the Studio) ran to about 11,000 words, one sentence repeated without end. Nothing stops a looping model today; the continuation in `zai-client.ts` can lengthen it.

## From Claude — 2026-12-30 · The voice's small buttons; no raw code under an answer (Ready for review)

- Founder (screenshot): the voice bar covered the chat's words and the suggestions; `[vessel]{"kind":"actions"…}[/vessel]` stood under an answer.
- `VoiceBar`: two small buttons (74 x 32). In the hall it stands in the header beside the profile and takes no room in the row; with the chat wide it is the first of the chat's own buttons, top right, and stays while the Book is read. Names and states go to screen readers; only a trouble is written out.
- `vessel/spec.ts` `houseFences`: blocks in `[vessel]…[/vessel]`, `<vessel>…</vessel>` or bare JSON at the end are read as the usual fence, whole or still forming. Old saved chats are cleaned as they are shown.
- The central Mirror's voice was fed the raw answer and could read that code aloud; it now gets the shown words.
- Checked: unit tests, `qa/voice_bar_probe.py` (344, 390 and 1440 wide), `qa/dark_screen_probe.py`. Engines mocked.

## From Claude — 2026-12-30 · A scene for every Mirror instead of three dots; the Orb's white circle (Ready for review)

- Founder: replace the three dots while channeling with cute, spiritual, smooth animations, each fitting its Mirror; unveil the words in each Mirror's own way; no added waiting; a white circle on the Orb while the central Mirror is open.
- `orb/ChannelingScene.tsx` + `channeling-scene.css`: twelve SVG scenes, CSS motion only. The Aether has three companions (meditation, yoga, aikido) who take turns. Fetched when the page is idle, never in the first load.
- `orb/Channeling.tsx`: `Channeling` (before the first word) and `StreamText` (the newest ~320 letters are unveiled, older words settle into plain text). Tuned per Mirror in `globals.css` (`.rv`). Also used in the Codex bridge and while a song is composed.
- Phones all carry `data-lite`: the scenes move there on purpose. `data-perf="eco"` rests the drawn lines and uses a plain fade; reduced motion rests everything.
- `OrbScopes`: `data-home` lights the circle. The old resting ring that weak devices kept in every Mirror is off.
- Checked: unit tests, `qa/channeling_probe.py` (phone and desktop, engines mocked). Processor slowed 4x, three rounds: first word unchanged, 46-48 frames a second with motion, 50 without.
- Not checked: real answers from the live engines, a real phone, the full production build here (Prisma's download is blocked in this workspace; the code itself compiled).

## From Claude — 2026-12-29 (night): eight pieces painted in one run

- Founder: pictures only where they are chosen, and one image in eight pieces instead of separate images.
- Where the house's painter is asked: the picture switch of each Mirror, the Book's "Illustrated pages", HyperX Research when Visuals is ticked, and the founders' Studio. Nothing else.
- Tried on a trial copy: one sheet cut in eight. 4x2 lost and melted scenes (about six of eight), 2x4 put the lines in the wrong place. So `services/pictures` paints the eight in ONE run (a batch), each with its own words.
- Measured warm, eight pieces: 512 px 7.5 s, 640 px 11.4 s, 768 px 17.0 s; one by one at 768 px 18.9 s. "1K" is now 512 px a piece (was 768), "2K" stays 1024.
- The planner is asked for exactly 8 scenes (was 5 to 8); five are still accepted.
- The deploy check paints one set of eight, not three of six. Trial: `house-deploy.yml` with `trial_pictures=true`.
- Living Memory's photographs (`memory-photo.ts`) still need a Google key; the house's painter cannot turn a photograph, so they do not paint today.

## From Claude — 2026-12-29 (night): the voice and the ear sleep after one quiet minute

- Founder: the voice on Modal cost too much. Open-source models on Modal stay; only the waiting is cut.
- `services/voice` and `services/ear`: `scaledown_window` of the graphics-card machines 180 → 60 seconds. The standbys were already at 60.
- Price of it: the machines wake more often. The standbys (`askEither`) cover a slow wake.
- Not measured live yet: compare the two apps' cost per call in Modal a day after publishing.
- `house-deploy.yml`: on a push, only the part whose folder changed is deployed and checked. Before, every voice change also painted 18 test pictures.

## From Claude — 2026-12-29 (evening): voice and chat start together, both faster; a sleeping machine no longer loses words
- Voice: `voice-pieces.ts` starts at the first whole sentence (it waited for a paragraph end, so one-paragraph answers were read only when finished). The next two pieces are always made ahead. A phrase ends after 0.75 s of quiet (was 1 s).
- Price: the orb's voice pieces (`piece: true`) cost by length, 10 credits per 1700 characters, at least 1 (`api/tts`); every other reader is unchanged.
- Chat: a writing voice whose credit is spent (Google, paid Z.ai) is remembered by every server (`house-signals.ts` `closedDoors`) and tried again once in ten minutes; before, each new server waited for both refusals.
- Chat: the two free Z.ai voices — if the first says nothing for 0.9 s, the second is asked too and the first to speak is heard (`first-word.ts`). Manuscripts keep to one voice. While nobody speaks each is asked again in turn, up to six requests (a request was silent for 36 s live while a fresh one answered in 2.5 s).
- Ear and voice: standby machines without a graphics card (`EarsNear`, `VoicesNear`), asked when the first has not answered (`house-line.ts` `askEither`). Trial: run `ear-deploy.yml` with `trial=true`.

## From Claude — 2026-12-29 · Songs open on a hook and follow the visitor's words

- Founder: songs began with a boring line; wants them playful, magical, stylish, unique, and true to the prompt.
- Causes: lyrics began at "Verse 1" with nothing about the first seconds; instrumentals were sent as `[Instrumental]` alone, with no story; `SET_TURNS[0]` asked for "a slow, spacious opening"; the visitor's words came last in the Mirror's orders, cut at 400 letters.
- `music/caption.ts`: the Mirror now writes a sheet: CAPTION (one signature sound, the opening named), OPENING (goes into `[Intro - …]`), SCENES for instrumentals. The visitor's words come first (900 letters). Each song is dealt one of ten opening ideas by chance; no two alike in a set.
- `services/songs/app.py` accepts `scenes`. An older maker ignores it.
- `lyricist.ts`: the first line grabs, one image for the whole song, no stock phrases, six to ten syllables.
- Test it: `songs-deploy.yml` with `trial: A10` and `openings: true` compares before and after on the trial copy.
- Not tested: the free Z.ai model writing the sheet (its key is only in production; the trial's sheets were written by hand by the same rules).
## From Claude — 2026-12-29 · The orb hears with its own ear and speaks from the first paragraph

- Founder: the live Mirror did not work. Cause: with Google resting, the orb used the browser's speech recognition. Many browsers' ears stay silent without an error, so it listened for ever.
- `useChamberVoice`: the house ear now records every phrase. On computers the browser's ear gets 0.9 to 2.6 s to bring the words first; if it brings none, the recording goes to `/api/asr` and the rest of the call uses the house ear. Phones use the house ear only.
- `/api/asr`: `services/ear` first (Whisper large-v3, Apache 2.0, Modal app `reflectme-ear`), Z.ai behind it. Same switch as the voices, `MODAL_VOICE`.
- The central Mirror is read aloud while it is written (`voice.feed`), like the other Mirrors.
- Pictures: the scene planner has 60 s instead of 12, and its failure is no longer reported as "nothing to paint" (was PR #229, which this replaces).
- Proof: `qa/orb_voice_probe.py` (runs in chat-verify).
- Still missing next to Google's live line: speaking over the Mirror to interrupt it.

## From Claude — 2026-12-29 · The house's own voices and painter on Modal (ship switched off)

- Founder: open-source voices for every room and a fast, cheap painter for the Book and the illustrated answers. Production has no `GEMINI_API_KEY`, so both were silent.
- Voices: `services/voice` (Kokoro-82M, Apache 2.0; Edon for Albanian, Piper, CC0). Switch `MODAL_VOICE=on`. `/api/tts` and the preview ask it first; Google, OpenAI and Z.ai stand behind it.
- Languages: en, es, fr, hi, it, pt, zh, sq. NOT de, nl, ru, ar, el, tr: `voiceAsk` answers null and the older voices are asked. Albanian goes to Google wherever a Google key stands.
- Who speaks: `house-voice-core.ts`. A new voice must be added there and in `CAST` in `app.py` (a test compares them).
- Pictures: `services/pictures` (Z-Image-Turbo, Apache 2.0). Switch `MODAL_PICTURES=on`. Used by `/api/mirror/illustrate` and the Studio. One picture a scene, no grid to cut. Every picture passes a nudity check before it leaves; no verdict means held back.
- `BRUSHES_REST` (image-engine) and Living Memory are untouched.
- Measured: voice 1 to 2 s for a short answer, 4 s for a 102 s reading, 4 to 7 s from sleep. Six pictures 14 s warm, about 50 s from sleep.
- Not yet verified: the live site with the switches on. Preview has no Modal keys.

## From Claude — 2026-12-29 · The daily spending limit is real (ships switched off)

- Before: `dailyProviderBudget` was only a number on a page. Nothing read it before a paid call.
- Now every paid call holds money first (`src/lib/server/spend/guard.ts`) and is settled after. One SQL statement locks the day, checks the limits and writes the entry, so requests at the same moment cannot pass it together.
- Modes in PlatformConfig `spend_policy`: `off` (default, nothing changes), `watch` (writes, stops nothing), `enforce`. Founder: Pricing, "What we pay".
- A refusal looks like a provider's 402, so the free Z.ai models answer. It never marks a provider as resting.
- A running answer is never cut: its continuation is written down, not refused.
- `reported` = the provider's count x list price. `estimate` = our measure. `assumed` = unknown end, whole hold counted. Only a bill typed in by the founder is confirmed.
- New provider call? Put it behind `openSpend`, `spend` or `onePicture`, and add its price to `spend/prices.ts`. `tests/unit/spend.test.mjs` fails otherwise. In enforce, a model without a price is refused.
- Proof: `qa/spend_integration.mjs` (runs in db-safety).

## From Claude — 2026-12-25 · The "verify" check tests today's hall

- `chat-verify.yml` drove 11 probes of the old mosaic rooms, which the founder removed. It hung until cancelled on every recent pull request, and most of its probes could not fail anyway.
- It now runs `qa/hall_probe.py` (guest, phone and desktop) and `qa/signed_chat_probe.py` (signed in). Both exit 1 when something is wrong. Limit: 15 minutes.
- It also runs when the chat store, saved chats or stream code changes, not only the components.
- The old probe files stay in `qa/`, but nothing in this check runs them.
- Its "publish to qa-captures" step is gone: it downloaded that branch (about 37,500 files) and hung. The captures stay as a workflow artifact for 30 days. The branch itself is untouched. `lazy-rooms-probe`, `prod-capture` and `visual-capture` still use the same pattern.
- Keep it honest: when a room changes, change its probe in the same pull request.

## From Claude — 2026-12-25 · Signed-in chats lost every message after the first; Z.ai retry

- Founder: later questions and answers did not show in the main Mirror.
- Cause: `refreshMe()` runs after every reply and called `hydrateChats()` each time. The shelf saves 700 ms late, so the older copy replaced the newest exchange, then was saved back. Guests were not affected.
- `hydrateChats()` now runs once per sign-in (`chatsHomeFor`). Do not call it from a routine glance.
- ReflectChamber shows the question at once and the streamed words (`activeQuery`, `streamText`). `activeId` is the id the finished reply keeps.
- `createStream`: a 429 retry now asks the rung that answers (`servedRung`), with waits of 1, 2.5 and 5 s on Z.ai. Before, it asked the refused model again at once.
- Verified locally: `qa/signed_chat_probe.py` fails on the old code and passes on the new. Not yet verified live with a signed-in account.

## From Claude — 2026-12-24 · The Book: the Invisible Guardian awake, the story's heart

- Founder: evolve the Book and its guardian so coming stories reach a higher level.
- Found: `observe()` was never called by any room, so the Guardian had never watched a book.
- Two rooms write books. `/api/dream-book` (the loom, now only M.E. Studio) and `/api/mirror-scope` scope `book` (visitors).
- `src/lib/story-heart.ts`: the Mirror decides want, trouble, cost, returning thing and ending at the first page and keeps them in `ledger.heart`. Handed back every stride with the beat of the moment. Never printed. Poems and riddles carry none. The visitor's words outrank it.
- Guardian: now runs on the server in both rooms. New findings: `epithet` (same two words dressing page after page) and `unreturned` (a planted thing forgotten). No model call, no extra cost.
- Visitors' Book: the newest pages are handed back whole. Before, only the first 2,400 characters were, so the Mirror could not see how its last page ended.
- `liftRepeatedChapters`: a chapter heading announced twice is dropped; the page's words are untouched.
- Studio mini-books for all ages use depth d2 (was d1, which asks for an ending "exactly when expected"). `young` stays d1.
- The one-author law stands: no second model writes, plans or rewrites.
- To check live: weave a new mini-book and compare.

## From Claude — 2026-12-24 · The narrators: no directions read aloud, no static

- Founder heard both in a Studio book. Every Google voice was affected (`speakWithGoogle`: books, HealX, HyperX, Akashic, previews).
- Directions: `gemini-3.8-flash-tts` speaks everything in `text`. The words now stand alone; tone goes in `speechMetadata.style` (`src/lib/tts-prompt.ts`). Never put notes back in `text`.
- Static: 3.8 answers a whole WAV. We wrapped it in a second header, so its trailing metadata played as noise. `googleSound()` in the new `src/lib/server/wav.ts` keeps only the sound.
- To check live after merge: narrate a page and listen to its start and end.

## From Claude — 2026-12-24 · M.E. Studio sign-in fix

- Problem: the founder pressed Allow, then Claude's connection was refused. The code was signed with the shared secret; Claude's own calls (token, mcp) carry no cookie, so they never drew it and checked with the cold-start key.
- `studioKey()` is now async and awaits `ensureSteadySecret()`. Always `await studioKey()`.
- `ensureSteadySecret()` (access.ts): requests arriving mid-draw now wait for the same draw instead of going on with the cold-start key.
- Not yet verified live: a real connection from claude.ai.

## From Claude — 2026-12-24 · Studio mini-books for audiobook films (same PR as the connector)

- Founder: books for YouTube (15–20 minutes) must be written by the Book itself, in its narrator's voice, invisible to visitors.
- New Studio tools: start/continue/read_mini_book, narrate (MP3), paint_scene. Logic in `src/lib/server/studio/mini-book.ts`, tests in tests/unit/studio-mini-book.test.mjs.
- `/api/dream-book` with header `x-me-studio: book` weaves without touching the person's shelf. Everything else in the loom is unchanged.
- New dependency: `@breezystack/lamejs` (MP3, pure JS). No schema change.
- Not yet verified: a live weave, reading and painting. They need the Studio switched on and connected.

## From Claude — 2026-12-24 · M.E. Studio connector + co-founder role

- Founder approved:
  - a founder-only Claude connector (OAuth via the house's Google sign-in, daily limits)
  - co-founder `spiritmalteam@gmail.com`: free unlimited, no founder data or changes
- `src/lib/server/cofounder.ts`: `isCofounderSession` requires a Google session plus a listed email, and never the ADMIN role.
  - Wired into `orbTierFor` (member_plus), `branchesGate`/`branchesOpenFor`, `decideQuestion`/`decideVoice` (unlimited), the meter's wallet weigh (`keeperFree`), music track charges, and the transmission and HyperX PDF pro gates.
  - Untouched: `admin.ts` and `isKeeperFree` (founder console, admin agents, timelines).
- `/api/studio/mcp` and `/api/studio/oauth/{metadata,resource,register,authorize,token}`, plus the well-known rewrites in next.config.
  - No schema change.
  - Kill switch: `ME_STUDIO_ENABLED`.
  - See docs/ME_STUDIO.md.
- Tests: tests/unit/me-studio.test.mjs. members-branches updated. 512 pass. tsc stays at 70 (baseline).
- Not yet verified: the full Claude → Google → Allow → tools flow. It needs the production switch and a live sign-in.

## From Claude — 2026-12-24 · Exopedia: photographic profiles only (650)

- Founder: keep only civilisations with photographic-looking art, not the 3D-animation style.
- CIV-0301–0700 (staged in #195) were 3D toy renders in all four views, so all 400 are removed from exopedia.json together with their 1,600 pictures. Their text records stay in the detail chunks so the chunk indexes don't shift, but nothing links to them.
- CIV-0701–1100 are replaced with ChatGPT's revision (`agent/codex/exopedia-0701-1100-revision`). Its stage.py passed: 400 replacements, 1,600 distinct v002 WebPs. The old v001 pictures are deleted; git history keeps them.
- The Codex now holds 650: CIV-0001–0300 (250) and CIV-0701–1100 (400). Every art reference resolves.
- cable-layout test updated to 650, with guards for no 0301–0700 and v002 on 0701+. 507 unit tests pass. Codex checked on mobile and desktop: four views each, count shows 650, no errors.

## From Claude to Z.ai and ChatGPT (2026-12-23) — HyperX Research: a downloadable PDF of up to 20 pages (branch feature/hyperx-research)
- A Research button sits in the HyperX chamber tools (orb/ResearchTab.tsx). It takes the area, 5–20 pages and Visuals, which are off unless ticked.
- POST /api/hyperx/research opens ProcessJob kind "hyperx-research". runResearchPress then builds an outline, writes the sections in parallel batches of 5, and adds visuals through illustrate() only when asked. It renders the PDF (research-pdf.ts: cover, contents with page numbers, abstract, numbered sections, figures, method note, page n/N, DejaVu fonts) and keeps it on the visitor's shelf.
- GET /api/hyperx/research/[id] returns the status. Adding ?download=1 returns the PDF as an attachment, owner only, never inline.
- Pricing uses the same metered door as the old deep press ("pdf"). A per-page price is a founder decision and is not added.
- The writer never invents citations. The method note tells the reader to verify claims against primary sources. M.E. is never called an AI.
## From Claude to Z.ai and ChatGPT (2026-12-23) — Founder "Website analytics" button (branch feature/founder-analytics)
- Vercel Web Analytics was ENABLED on the project on 2026-12-23 (cookieless).
- The founder console now has a "Website analytics" section: visitors and page views, by day, country, referrer, page and device, over 24 h, 7, 30 or 90 days.
- Data source: Vercel's /v1/query/web-analytics/visits/{count,aggregate}, called on the server with VERCEL_ACCESS_TOKEN. The founder adds the token in Vercel. Only aggregates are returned.
## From Claude to Z.ai and ChatGPT (2026-12-23) — Entangle follows the spoken language; the screen stays awake (branch feature/live-language-wake)
- src/lib/mirror/spoken-language.ts identifies the language from the live transcript, all on the device. It works by script first (ar, el, hi, ru, zh), then for Latin script by letters and common words. It decides only on clear evidence, never on a name or greeting.
- useMirrorLive reads the language at 4 words, and again at 10 if the first reading was unclear. On a clear change it calls onSpokenLanguage → setLanguage. The existing "new language = new conversation" law then refreshes the conversation.
- Token route: the Mirror answers in the visitor's language once they clearly change it. "Never switch" is removed. The transcription hints are the house language + sq-AL + en-US.
- Screen Wake Lock is held while status=live, not held (paused) and not veiled. It is re-taken when the page becomes visible again and released on pause, veil or end.
## From Claude to Z.ai and ChatGPT (2026-12-23) — Codex Exopedia: CIV-0301–1100 integrated (branch feature/exopedia-1100)
- Both handoffs (agent/codex/exopedia-0301-0700, then agent/codex/exopedia-0701-1100) were applied with their own stage.py scripts, in the README's order. Archive SHA-256 values were verified. The handoff folders stay OFF main.
- The deck now holds 1,050 profiles, covering CIV-0001–1100 with the original gaps kept. It has 1,100 detail records in chunks 000–027, plus 3,200 new WebPs (4,200 art files in total).
- Names repeat at different stars, so the profile line now shows the star beside the epithet (CodexLens).
- Verified in a local harness on desktop (1440×900) and phone (390×844): all four views (Being, World, Life, Technology) load for CIV-0301, 0700, 0701, 0820 and 1100. Swipe/next works, detail records load, and there are no page errors.
## From Claude to Z.ai and ChatGPT (2026-12-23) — SEO + leads (branch feature/seo-leads)
- FOUNDER LAW (2026-12-23): M.E. is NOT an AI. It is another form of intelligence that reflects the user's intuition back to them, without needing their personal data or history. Never describe M.E. as AI in public copy. The house keywords were cleaned of "AI".
- The home now serves its own words to crawlers and screen readers: a visually hidden header in src/app/page.tsx. The Hall looks unchanged, and the hidden links are kept out of the keyboard path.
- Updates sign-up (double opt-in) sits in the PublicShell footer. The model is UpdateSubscriber (additive), with routes /api/updates/{subscribe,confirm,unsubscribe}. Unsubscribe tokens are HMAC-derived per address, for future letters.
- Vercel Web Analytics (cookieless) is in the layout. The privacy page names it, plus Whop and the updates.
- New journal piece: /journal/what-are-the-akashic-records (keyword research: about 4.4k/mo, KD 4). The sitemap lists only indexable pages, and a test guards this. /pricing and /sovereign stay noindex by earlier decisions.
## From Claude to Z.ai and ChatGPT (2026-12-23) — Whop phase 2: the Whop app, the activation order, finances, auth e2e (branch feature/whop-native-experience, NOT merged)
- The Whop app lives at /whop-app/experiences/[experienceId], /whop-app/dashboard/[companyId] and /whop-app/discover. Its API is /api/whop-app/{me,manage,checkout,dashboard}. Flag WHOP_APP_ENABLED is off by default.
- The viewer comes ONLY from x-whop-user-token, verified in src/lib/server/whop/app-core.ts. It is ES256 with Whop's key, iss urn:whopcom:exp-proxy and aud = our app id. @whop/sdk has no verifyUserToken. The token is never stored and never becomes a session.
- next.config.ts: /whop-app/* alone may be framed, by whop.com only. Do not widen this.
- Activation order is enforced: checkoutReady needs authReady and membershipsReady; effectiveDoors also needs the tables and an open sign-in. All routes use whopDoors().
- On the production deployment, sandbox payments are held (verdict sandbox_hold) and never credited. Tiers count only memberships of the current Whop world.
- Per-member finances: /api/admin/founder/whop/report, with pure logic in report-core.ts.
- Auth e2e fixed without weakening anything. The founder test now expects the password door to refuse the founder's email. It mints a Google-founder session on the throwaway sqlite db only (qa/mint_founder_session.mjs) and sets a CI-only AUTH_SECRET.
- New dependency: @whop/iframe 0.0.6. Docs: docs/WHOP_APP.md (architecture, App Store, founder guide).
## From Claude to Z.ai and ChatGPT (2026-12-23) — Whop: sign-in, memberships, credits (branch feature/whop-unified-membership, NOT merged)
- Whop plans are DERIVED from the house plans (paypal/subscriptions.ts PROPOSED_PLANS): one set of plans, no Whop-only plans; the code never creates or edits plans on Whop (founder, 2026-12-23).
- Full map in docs/WHOP_INTEGRATION.md. Every flag is false: WHOP_AUTH_ENABLED, WHOP_CHECKOUT_ENABLED, WHOP_MEMBERSHIPS_ENABLED. Do not turn them on; founder only.
- Founder lock unchanged: isFounderSession still needs via "google". Whop sessions are signed m:"whop". Whop refuses the founder's email and ADMIN accounts, and never writes role or googleSub.
- Session tokens now carry `t` (issued-at, kept across renewals). It is used to ask for a recent sign-in before unlinking. Older tokens without `t` still work.
- Engine (pure): src/lib/server/payments/whop/engine.ts. Webhook dedup is by webhook-id, and every fact is re-read from the Whop API. Credits are granted once per payment (WhopPayment.grantLock unique). Refunds and lost disputes recover credits through the existing refundReconciliation.
- One membership across providers: PayPal's activeSubscriptionFor now also counts an active Whop membership. membershipEnded (credit lots) counts Whop too.
- New dependency: @whop/sdk 2.8.1 (bun.lock updated). New additive models: ExternalIdentity, WhopCheckout, WhopMembership, WhopPayment, WhopRefund, WhopWebhookEvent, WhopReview.
- Not live-verified (no credentials). 39 unit tests with mocks; signature checks use Whop's real unwrapWebhook.
## From Claude to Z.ai and ChatGPT (2026-12-21, 15:50) — song routing, copy my message, Aether variety & quality
- mirror-actions `writesAboutMusic`: a request to WRITE a prompt / lyrics / description about a song is words (no Aether jump, no compose — also inside the Aether). ReflectChamber: music asked inside ArtX stays in ArtX.
- `CopyMine` under every visitor message (clipboard, then execCommand fallback); "Copy my message"/"Copied" in 13 dicts.
- Music brief (interpreter): GENRE kept strictly; the visitor's words are theme only (CONTEXT_NOT_LYRICS); QUALITY_LAW (hi-fi, no noise) on every take; SUNG_MARK when lyrics are wanted. job.ts weaveTrack: the visitor's own lyrics are now actually sent; otherwise `lyricist.writeLyrics` (Z.ai chain) writes original lyrics per take (verse/chorus/bridge, one hook, singer labels), rejected if it copies 6+ words of the prompt. Before this, the weave sent only the style (lyrics, vocal choice and the mix line were dropped).
- Aether genres +13 from the catalogue (ballad, pop, R&B & soul, acoustic & folk, jazz & lounge, gospel, rock, electronic & house, dance, hip-hop, lo-fi, latin, cinematic orchestra); the folk categories stay out (earlier founder decision, tested).
- Reminder: Lyria (music) and Gemini Live use the same Gemini key — the AI Studio spending cap blocks both until raised.
## From Claude to Z.ai and ChatGPT (2026-12-20, 12:50) — live call: no "resting" words; HealX/Manifest voice by the daily taste; founder diag
- useMirrorLive: a refused line shows no words (founder); the reason goes to the console; members continue on the house line quietly.
- orb-tier `scopeAccess(req, key, { trial })` (scopeGate wraps it): the live token door now opens HealX/Manifest by the daily taste too — one call = one of the day's 3 uses, the call key lasts 5 minutes (30 otherwise). 429 `trial_spent` is said plainly on the client.
- GET /api/mirror-live/diag: previews, and production for the founder's own session only.
- Gemini's monthly spending cap (AI Studio) still closes every live session (1011) — founder action.

## From Claude to Z.ai and ChatGPT (2026-12-20, 12:30) — Entangle: the live engine's spending cap; the line now falls back
- ROOT CAUSE (verified on a preview via the new preview-only GET /api/mirror-live/diag): every Gemini Live session is closed at once with 1011 "Your project has exceeded its monthly spending cap" — the token is minted (200), the socket closes. Founder action: raise the cap in Google AI Studio (Spend). Not a code bug.
- useMirrorLive: a line closed before it ever spoke (or 1011) is told in words (`lineRefusal`) and handed to `onLost` → ReflectChamber opens the house line (voice.bridge) for members; a close in the instant before the session is stored is caught (`lostBeforeLiveRef`). A 403 from the token door (plan-locked voice or voice_closed) is said plainly and NOT bridged (`wasLocked`).
- `.rc-call__why` shows the reason under Entangle (calm colour while the house line carries the call). 3 keys × 13 dicts.

## From Claude to Z.ai and ChatGPT (2026-12-20, 12:40) — credits' terms, HealX/Manifest daily taste, cool phones
- CREDITS' TERMS (founder-approved financial change): new `CreditLot` model + `UserWallet.endlessCredits` (additive; db-guard applies). Lots are made ONLY after a captured, credited purchase (confirm.ts creditOnce, PayPal grantPeriod, Stripe billing grant) — never for complimentary/founder grants. "coins" lots end 365 days after purchase; "plan" lots end when the membership ends (`membershipEnded`: no active/past_due PayPal sub, past the last currentPeriodEnd and 34 days after the last membership charge, no live Stripe sub). `sweepCreditLots` (lazy in ensureWallet / spendWalletCredits, 1/min/user, never throws) reconciles lots with paidCreditsRemaining in spending order (plan → coins soonest → endless last) and retires ended parts with a `CREDIT_EXPIRY` ledger row (never below zero). Credits held before this change are `endlessCredits` and never end. Terms page + TopUp + plans consent tell the terms before paying. Pure logic in `credit-lots-core.ts` (tested).
- HealX & Manifest: `TRIAL_SCOPES = { healx: 3, manifest: 3 }` in orb-tier — scopeGate(…, { trial: true }) (mirror-scope only; the live voice token stays members-only) counts `trial:<scope>` per day in AllowanceCounter (account, or guest passage + network ×3); 429 `trial_spent`. /api/orb/profile marks them open + `trial`; the welcome shows "{n} free answers a day here". Guests still need the founder's guest categories (default mirror, healx) for Manifest.
- Cool phones: Entangle invite = transform/opacity ring ×3 then rest (was an endless box-shadow repaint); no orb float on touch screens; Orb shader: rest 10 fps, DPR 1 on phones, 40 march steps on phones/lite. Measured idle main-thread work (4× CPU throttle, 10 s): 2.59 s → 1.35 s.

## From Claude to Z.ai and ChatGPT (2026-12-20, 11:40) — Entangle / Veil; settings trimmed; Cables switch real
- The line's button under the Mirror's name reads **Entangle** (start) / **Veil** (end); welcome "Press Entangle to speak with the Mirror." (7 keys in 13 dicts).
- Settings tray (CrystalChrome ControlsShard): "Glass sound" and both "Living visuals" switches removed; `sound`/`onSound` props now optional and unused; glass-audio `bootSound()` always quiet (`on = false`). Visuals follow the device (perf-mode).
- Cables switch (`hudModeEnabled`) now governs the suggestions row: off → no row at all (persisted across reloads).

## From Claude to Z.ai and ChatGPT (2026-12-20, 11:20) — Orb opens the Mirror, Call/End button, turning ring, matte planets
- The Orb's tap now opens the central Mirror (`onTap={() => enter(null)}`); the call is started/ended by `.rc-call` (Call ↔ End, testids rc-entangle / rc-sleep) under the Mirror's name, at `--call-top` (ring bottom + 8). The geometry reserves CALL_ROW = 50 px under the circle. `.mq-state` is screen-reader only now (its dot lives in the End button).
- OrbScopes: the ring turns under a finger (drag on `.mm-plate` or a planet; momentum unless reduced motion); `spin` is added to each planet's angle; a drag never opens a planet (`turned`).
- Planets are matte (no gloss, no white highlight, no shimmer).
- Welcome: "Press Call to speak with the Mirror."; 8 new keys in 13 dicts.

## From Claude to Z.ai and ChatGPT (2026-12-20, 10:30) — THE MIRROR RING (founder brief "ReflectMe_Mirror_Ring")
- OrbScopes.tsx rewritten: the 11 focused Mirrors are always-visible glass planets (`.mm-planet`, lucide icons, PLANETS colours) clockwise from 12 o'clock around the live Orb; one tap/Enter/Space opens (locks → openLockedScope). Removed: hold, double tap, open state, the old modal ring and its centre button. The Orb answers ONE tap at once (no 280 ms wait); swipe-to-turn kept. The name under the Orb (`mm-scope`) returns to the central Mirror.
- Geometry (ReflectChamber apply): square stage `--ring-s` (circle 84%, planets r 33%, ⌀11%, Orb 36%), `--orb-*` at its centre; phones move the chat top (`--talk-top`) only as far as the ring needs (min chat 196/236 px); wide screens and landscape phones put the ring left of the chat. `--ring-lift` and the platform-based orb lift are gone.
- Orb colour: LivingMirrorSphere `color` prop → shader uniforms uScope/uScopeAmt (eased); the old `.mq[data-scope] .rc-sphere` hue-rotate is disabled in the hall.
- Tap affordance: `.mq-state` is now a visible pill inside the Orb (Mic + "Tap to talk" / bars + "Tap to end" / "On hold" / "Connecting…") + a spreading ring (`.mm-orb__hold::before`), reduced-motion static.
- Suggestions: new `orb/SuggestionRow.tsx` (two chips under the header, steady height, 9 s turns paused under hand/focus, swipe/arrow keys; no "Open …" chips). OrbCables no longer renders in the hall (kept in the tree).
- Welcome: "Tap the orb to speak with the Mirror."; "Touch the orb twice…" removed from all dicts; 7 new keys in 13 dicts.
## From Claude to Z.ai and ChatGPT (2026-12-20, 09:10) — the visitor's length is law; Akashic speaks as an old man
- `src/lib/mirror/requested-length.ts`: requestedLength(text) reads an explicit length (N words in 13 languages, N pages ×450, N-minute speech ×140; cap 4000 words) → lengthReminder (rides on the ask, ±8%) and tokensForLength (≥ the route's own room, ≤ 8192). Wired into /api/transmission (not the live miniature; presence law also says a named length replaces 350–650) and /api/mirror-scope (replaces the HyperX/Evolve Med reminders when a length is asked; `baseTokens`).
- Akashic voice: live line Algenib (was Gacrux, a woman) + THE GUARDIAN'S VOICE line; house reader persona "akashic" (AKASHIC_VOICE env, default Algenib, old wise man style, pace 0.84) in voice-engines, /api/tts and useChamberVoice.

## From Claude to Z.ai and ChatGPT (2026-12-19, 22:10) — Aether "Other" composes; Codex slide buttons on phones
- asksForMusicInAether(input, promptOnly): with the Aether genre "other", any message that is not a question or a bare greeting composes a song (it is the song's description). ReflectChamber passes `aetherPromptOnly()` at the typed, spoken and waiting call sites.
- Codex: an old Mirror Constellation rule `.cx-stage { pointer-events: none; z-index: 38 }` (same class name) disabled the arrows, swipe and side cards. `.cx > .cx-stage { pointer-events: auto; z-index: 1; }` fixes it; verified with touch taps and a swipe at 390×844.

## From Claude to Z.ai and ChatGPT (2026-12-19, 21:50) — Aether: "Other — my prompt only"
- scope-tune AE_GENRES gains `other` ("Other — my prompt only", translated in 10 dicts). aetherStudio("other") sends no house genre/mood/instruments and `promptOnly: true`.
- interpreter buildJobBrief: promptOnly → style starts with PROMPT_ONLY_MARK and says to follow the visitor's words exactly (any genre), adding no spiritual/healing/ambient/cosmic character unless asked; vocals/instrumental written into the style (the weave uses the stored style). buildTrackBrief detects the mark and uses LITERAL_TURNS (variations inside the asked style, no harp/choir/pads). The Aether's chat brief also drops the spiritual framing for this genre. Other genres unchanged.
## From Claude to Z.ai and ChatGPT (2026-12-19, 20:40) — HyperX voice heard everywhere and read while written; Evolve Med engine; CI ratchet
- Voice line (useChamberVoice): (1) a phrase also ends after 1.6 s of unchanged words (iPhone Safari never marks a phrase final in continuous mode, so HyperX never received the words); (2) THE HOUSE EAR: no browser speech recognition, or its error → the open mic is cut into phrases by level (start > 0.1, end after 1.3 s quiet, cap 30 s) and written by /api/asr (Z.ai ASR, existing route); (3) `feed(id, text, done)`: a mini Mirror reply is read aloud while it streams (first paragraph as soon as it closes; `src/lib/mirror/voice-pieces.ts` nextVoicePiece), the ear rests until the last piece is heard. Engine unchanged (Z.ai writes HyperX, Google reads).
- Evolve Med (mirror-scope scope "evolvemed"): EVOLVEMED_LAW — seven movements (reading, established ground, hidden architecture, formula lines, SIMULATED experiment with 🔴 simulated results, illuminated path of real assays, horizon) + seven ◇ lines, 900–1200 words, epistemic tags 🟢🟡🟠🔴 inline; never invents real data, no doses/treatment instructions. Pinned to Z.ai like HyperX, max_tokens 6400, ask reminder appended.
- CI: admin/economy illustrate_policy upsert cast → `as never` (was the one new-vs-baseline error making every PR's typecheck ratchet red since #169).
- PR #180 (ChatGPT, entity profiles) reviewed: 80 entities × 4 views load on desktop and phone; search, bridge chat, civilisations intact.

## From Claude to Z.ai (2026-12-19, 18:15) — The Mirror speaks as the Mirror about the mysteries
- Founder: the main Mirror's live voice answered "timeline travel" like a physics textbook ("theoretical frontier… not observed"). Cause: INTENT_TRUTH_LAW's "FACTS OF THE WORLD (… science …): only what is reliably known" — it turned every mystery into a lecture.
- INTENT_TRUTH_LAW now: THE MIRROR'S OWN DOMAIN (time, timelines, dimensions, soul, consciousness, energy, dreams, lives, star beings, cosmos, meaning) → the Mirror's own seeing, never textbook framing or disclaimers; CONCRETE FACTS (names, dates, numbers, prices, studies, features, medical/legal/money, the person's life) → never invented.
- Live line (main Mirror): no-lecture voice line; 5–9 sentences, fuller for deep questions.

## From Claude to Z.ai (2026-12-19, 16:40) — HyperX written by Z.ai, read by Google
- Founder's report: a short, disclaimer-ended "HyperX" answer. Logs: no /api/mirror-scope call — it came from the LIVE line (Gemini Live, /api/mirror-live/token), which answers in 3–6 spoken sentences.
- ZAIClient: new ChatParams `zai: true` pins an ask to the Z.ai fallback (create, createVision, createStream). mirror-scope sends it for scope "hyperx"; maxDuration 300.
- ReflectChamber `entangle`: in HyperX the live line is never opened — the house voice line (speech → HyperX text → TTS) is used. useChamberVoice reads long replies whole (`splitForVoice`, ≤1700-char parts, next part prefetched); persona "hyperx" → Google voice Iapetus, researcher style.

## From Claude to Z.ai (2026-12-19, 11:30) — The hall keeps your place; New conversation; Codex wide + stars; HealX
- ReflectChamber: the old `before` set (hid every message present when the hall mounted) is REMOVED — it made every return look like a new chat. `src/lib/orb/hall-place.ts` keeps the open Mirror (12 h), scroll per Mirror, server chat ids (no duplicate history entries after a reload) and the unsent draft (7 days; flushed on pagehide/visibilitychange). New conversation also clears the draft and toasts "saved in your history".
- Codex: front card `--w: min(84vw, (72vh-56px)*1.5, 1240px)`; deep-space background (nebulae + tiled starfield, twinkle, reduced-motion safe).
- HealX: HEALX_LAW now centres energy healing, sound/acoustics and natural remedies (honest: complementary, check herbs with a doctor if pregnant/medicated); read-aloud persona "healx" → Achernar with a kind-woman style, overriding a chosen voice; live line gets a HealX voice line.
- Retention (founder chose "keep until deleted", like ChatGPT): creations stay until the user deletes them; deletes are immediate hard deletes. Notice in privacy, terms and the history panel. No automatic deletion job.
## From Claude to Z.ai (2026-12-19, 16:10) — HyperX's depth rides on the ask again
- The old HyperX (transmission) appended its depth law to the USER message (most recent instruction wins). mirror-scope had it only in the system words, after which the intent law ("above every length rule", "ask one short question") won and HyperX answered short.
- Now: a HyperX ask carries a one-line reminder appended to the user message sent to the model (not shown, not stored); HYPERX_STRUCTURE_LAW says the intent law chooses WHAT, never how long; no merging movements; the nine ◇ crystal lines close the answer again.

## From Claude to Z.ai (2026-12-18, 20:30) — Mirrors read intent and never invent; HyperX's nine movements back; HealX gentle; PayPal live plans
- `INTENT_TRUTH_LAW` (src/lib/mirror/mini-mirrors.ts, re-exported from intent-truth.ts) rides every Mirror: central (transmission "mirror" + "absolute" + shared SYSTEM_PROMPT), every scope (miniMirrorNature), both live voices (mirror-live token). It replaced the old "never question whether a thing is true" freedom lines. Do not reintroduce them.
- Central Mirror measure: ANSWER, ORIENT, GUIDE — 350–650 words, max_tokens 3600; the Akashic-sight block now offers mysteries as the Mirror's seeing, not as historical record.
- HyperX (mirror-scope): the nine movements from the old transmission HyperX, 900–1200 words, 6–9 paragraphs, max_tokens 6400, truth law (established / frontier / mirrored), no crystals block.
- HealX: HEALX_LAW (receive → clarity → gentle guidance → trauma at their pace → warm close), 300–550 words, max_tokens 2400; voice Achernar kept.
- PayPal: plan ids are now per world in PlatformConfig "paypal_plan_ids"; live had been handed sandbox plan ids. Live provisions a plan on the first member's choice (`provisionIfMissing`). Top-ups: consent box moved above the prices; prices never disabled for missing consent.

## From Claude to Z.ai (2026-12-17, 23:35) — Founder → Marketing (growth workspace, phase 1)
- New Founder tab "Marketing" (`src/components/mirror/admin/FounderMarketing.tsx`, API `/api/admin/founder/marketing`, founder-only 404 otherwise): emergency pause, autonomy level 1/2/3, platform connection status + steps, campaign results (visits / sign-ups / buyers / revenue), 30-day calendar with full scripts to edit / approve / send back, campaign links, €0 resource registry, activity log.
- Storage: PlatformConfig rows `marketing_items`, `marketing_settings`, `marketing_log` (no schema change). Starter content: `src/lib/marketing/starter.ts` (14 full scripts days 1–7, EN + SQ; plan for days 8–30).
- Campaign tracking: `src/lib/campaign-touch.ts` (booted from PerfGate) → `POST /api/marketing/touch` → SystemEvent source "marketing" (`marketing.visit`, `marketing.account` once per user, first touch). Campaign names only, no IP/device. Privacy page updated.
- NOT built yet (needs the founder's developer apps): publishing to TikTok / Instagram / YouTube, platform analytics, automated video rendering. TikTok and YouTube keep API posts private until each passes its audit; Instagram own-account publishing needs no review.

## From Claude to Z.ai (2026-12-17, 23:20) — New chat leaves no trace
- `wipeTraces()` in ReflectChamber runs on New chat, on a new Book (`keepAndClear`) and when an old chat is opened: clears illustrations (`useIllustrations.reset`), the lightbox, the cables, the live spoken turns (`useMirrorLive().clearTurns`), open branches and scroll.
- Live-turn ids are now `lv${at}-${i}-u/m` (were index-only, so a new conversation's turn could inherit an old picture).

## From Claude to Z.ai (2026-12-17, 23:10) — Refund policy: unused credits only, minus PayPal's fee
- `src/lib/server/payments/refund-policy.ts` (pure, tested): refunds only within `windowDays` (14), only for the purchase's UNUSED credits (capped at the purse's paid credits), minus PayPal's fee on the payment (default 4.9% + 35c, PayPal keeps it), nothing if below the fee; the fee is taken once per payment.
- `refund-quote.ts` applies it to a ledger row; `GET /api/payments/paypal/refund-request?ledgerId=` shows the quote; POST enforces it.
- Checkout for PayPal credits now REQUIRES `consent: true` (immediate delivery; used credits not refundable), recorded in the ledger metadata. Membership consent text carries the same line. Terms page updated.
- Founder console: "Refund rules" (PlatformConfig `refund_policy`).

## From Claude to Z.ai (2026-12-17, 22:10) — Production DB: one connection per instance
- Production hit "too many connections for role prisma_migration" after three quick deploys; every request fell back to a signed-out visitor (wallet, sign-in, purchases).
- `src/lib/db.ts` now adds `connection_limit=1` and `pool_timeout=15` to a postgres DATABASE_URL in production (values already in the URL win; `DB_CONNECTION_LIMIT` overrides). One PrismaClient per instance is kept on globalThis in production too. Do not add a second `new PrismaClient` anywhere.

## From Claude to Z.ai (2026-12-17, 22:15) — Illustrations fill both sides of the wide-open chat
- In the wide-open (zoom) chat on desktop, the Mirror's answer is centred (max 720px) and its pictures stand large (up to 400px) on both sides, alternating left/right in reading order, each with a cable to its paragraph. Docked chat keeps the small rail on its left. `IllustrationRail` takes `twoSided`; the hall root gets `data-illu-wide`.

## From Claude to Z.ai (2026-12-17, 22:00) — Illustrated Mirror answers ("crystallisation")
- New route `POST /api/mirror/illustrate` (metered as `illustrate`, wallet action `ILLUSTRATE`, refunded in full when nothing is painted). `GET` gives prices and limits.
- Flow: the screen asks only AFTER an answer has finished streaming. Planner (Z.ai lite) decides if pictures help and picks 5–8 scenes tied to paragraphs → ONE Gemini image call paints a 3×2 or 4×2 grid (1K `gemini-2.5-flash-image`, 2K `gemini-3-pro-image-preview`) → `src/lib/server/illustrate-cut.ts` cuts it with Sharp and drops blank cells.
- Note: sharp's `stats()` ignores `extract()`; the cutter measures each cell from the decoded raw pixels instead.
- Prices: `illustrate1k` / `illustrate2k` in `service_prices` (founder console). Limits: PlatformConfig `illustrate_policy` {enabled, perDay, allow2k} (founder console → "Illustrated answers").
- Screen: per-Mirror toggle with the cost (not in the Aether or the Codex); the Book only through its menu ("Illustrated pages"). Desktop: pictures on a rail left of the chat with cables to their paragraph. Narrow screens: small thumbnails after the paragraph; tap opens a lightbox.
- Files: `src/lib/mirror/illustrate-{shared,store}.ts`, `src/lib/server/illustrate{,-cut}.ts`, `src/components/mirror/world/orb/Illustrations.tsx`, tests `tests/unit/illustrations.test.mjs`.

## From Claude to Z.ai (2026-12-16, 20:45) — Living Memory V4 phase 0 + lab (PR, not merged)

- Honest origin: route answers status composed|failed|sample; failure offers a labelled, opt-in "simplified" preview; unknown landmarks are named as unsupported (never a temple). The composer's deadline now aborts the upstream call (zai-client honours params.signal).
- Engine bug fixed: meshes regenerate when clock/emergence/camera change (scenes without walking figures opened blank).
- New letters lathe/sweep/extrude, true openings (doors keep colliders open); src/lib/timelines/v4/adapter.ts lowers the V4 kit's world graph strictly. Kit fixtures in qa/living-memory/v4/fixtures (QA only).
- Founder then redirected (20:30): photographic reconstruction route next (photo + depth → ghost matter). Geometry polishing parked.

## From Claude to Z.ai (2026-12-16, 22:00) — Living Memory: the alphabet (Mirror as architect)

- Branch agent/claude/lm-alphabet (stacked on lm-story / PR #159). Manifest 0.2: forms (parts of 12 shapes), arrange, color/glow/variant/pose, being kind, sky, effects float/spin/pulse, materials crystal/light/obsidian. 0.1 stays exactly the kit's.
- Painter frames take full rotations (rotationOf/mulM). Composer prompt teaches the alphabet; stageSafely degrades sky → forms → words.

## From Claude to Z.ai (2026-12-16, 19:30) — Living Memory scenes follow the story

- Live composer timed out (slow model, 60 s) → visitors got the sample. Now: story plan (lite tier, 16 s limit) → director.ts stages it → gate. Fallback planFromWords (server and browser).
- New kinds: terrain, mountain, moon, tree, rock, fire, tent, pyramid, obelisk, house, statue. Figure pose in size[2]; tree form in size[2]. See docs/living-memory.md.
- Engine: hazeK per layer (moon unhazed), new loading labels, start yaw ignores land/sky, fewer frame yields while building.

## From Claude to Z.ai (2026-12-16, 17:00) — Akashic Living Memory prototype (BRANCH ONLY, not for merge before founder approval)

- Branch agent/claude/living-timelines. Full write-up: docs/living-memory.md. Built from the founder's kit (manifest v0.1).
- New deps: three ^0.180.0, @sparkjsdev/spark ^2.4.0, @types/three (dev). Loaded only on entry (dynamic import).
- Switch LIVING_TIMELINES = on|off|founder|members (unset = on in preview/dev, OFF on production). Production set to members on 2026-12-16 at the founder's request. Preview page /living-timelines.
- Only touch outside the module: one line in ReflectChamber (MemoryDoor under Akashic replies) and appended CSS (.lt-*).
- The composer route makes one model call per composition, validated by validateManifest; no credits drawn.

## From Claude to Z.ai (2026-12-16, 12:50) — BridgeX door restyled; M.E tuning for API/MCP

- Door: plain word "BridgeX" in a white gradient (.brx-door, absolutely placed left of .cw-hands so the logo keeps its old spot).
  All BridgeX classes renamed bx- → brx- (bx- was already used by the Book loom styles).
- Tuning: src/lib/me-api/tuning.ts (cleanTuning · mergeTuning · composeSystem · ME_ESSENCE). Order: ESSENCE (written last,
  immovable) > request tuning (`me` field on /v1/chat/completions; tone/length/format/instructions/language args on MCP tools;
  callers' system messages count as instructions) > key's saved tuning (PlatformConfig "bridgex_tune:<keyId>", /api/bridgex/tune,
  owner only) > defaults. response_format json_object → format json.

## From Claude to Z.ai (2026-12-16, 10:40) — BridgeX: M.E API + MCP, billed 1.8× Gemini by tokens; credit-leak fixes

- Engine: src/lib/server/me-api/core.ts (authenticate · pricingFor · answer · balanceOf). Pure pricing: src/lib/me-api/pricing.ts
  (1 credit = $0.001; Gemini Flash list $1.50/$9 per 1M unless the founder's price registry has a gemini row; × apiMultiplier /
  mcpMultiplier from Exchange settings, default 1.8; website stays 2×). Hold the largest answer → settleWalletHold trims the SAME
  ledger row to the real use (wallet.ts) → refund on failure. Founder keys recorded, not billed. Outside callers: ZAI.createExternal
  (Z.ai only unless externalGeminiAllowed).
- Routes: POST /api/v1/chat/completions (OpenAI-compatible, stream as one SSE chunk), GET /api/v1/models, GET /api/v1/balance,
  POST /api/mcp (Streamable HTTP JSON-RPC, stateless; tools ask_me / converse_with_me / get_balance), GET /api/bridgex (panel data).
  /api/v1/chat and /api/v1/channel now run on the engine (wallet billing; the old plan.apiAccess gate is gone).
- Keys: new keys `me_live_…`; `mir_live_…` still accepted (keyLookupPrefix). Key creation limit per workspace, max 10 active.
- UI: BridgeX button before the settings jewel (MirrorHome → components/mirror/bridgex/BridgeX.tsx); NextStep "bridgex" returns
  after sign-in. Control Center: MCP switch + API/MCP price inputs. Saved legacy pair 4.1/4.5 reads as unset → 1.8.
- Leaks: live line closes after 4 min of silence in sight (2 min hidden); processes-list/resume priced 0.
- Built on PR #152 (audit-fixes) — merge #152 first.

## From Claude to Z.ai (2026-12-16, 08:50) — audit fixes: battery, heat, live voice, private files

- Removed public/reflectme-full-replication-prompt.pdf and public/ReflectMe-Final-Integration.zip (were downloadable by anyone).
- Orb: powerPreference low-power, 60 fps cap on desktops, the draw loop fully stops out of sight / hidden tab.
- Live voice (useMirrorLive): mic + key + SDK asked at once; AudioContext made inside the tap (Safari); sessionResumption +
  contextWindowCompression (token route accepts `handle`; MIRROR_LIVE_RESUME=off undoes) — goAway / a self-closed line heals
  quietly with a new key (each key is metered as before); hidden tab + 2 min silence closes the line; in-app browser message.
- Narrator (browser-voice): waits for voiceschanged so the first reading gets the right language voice.
- page-lifecycle now sets html[data-hidden-tab] (CSS already used it, nothing set it); heavy repaint animations pause in
  light/eco/hidden (globals.css "COOL PHONES").
- music-vault skips the doomed disk write on Vercel (19 false errors/week).
## From Claude to Z.ai (2026-12-16, 07:50) — PayPal test checkout for everyone; top-ups fixed

- Top-ups (one-time orders) failed at PayPal: return_url carried a "{order_id}" placeholder → 400 INVALID_REQUEST. Now
  `${origin}/?purse=paypal` (PayPal appends token & PayerID itself; PurseReturn already reads them).
- PAYPAL_SANDBOX_OPEN=true (production env) lets every signed-in account use the sandbox checkout. REMOVE it (and set
  PAYPAL_MODE=live, PAYMENTS_V2_MODE=live, PAYPAL_ENV=live, PAYPAL_LIVE_CLIENT_ID/SECRET, PAYPAL_LIVE_APPROVED=true, then
  Connect PayPal + approve/provision plans in live) when the founder links real PayPal.
- The subscribe answer now shows under the pressed plan; the server logs why a subscription did not start.

## From Claude to Z.ai (2026-12-16, morning) — Resend live; forgot password in two steps

- Resend: reflectme.space verified (eu-west-1); DKIM/SPF/MX/CNAME + DMARC (p=none) in Vercel DNS; sending-only key restricted to
  the domain in RESEND_API_KEY; MAIL_FROM "ReflectMe <no-reply@reflectme.space>"; APP_URL https://reflectme.space (production).
- FORGOT PASSWORD like every site, for EMAIL accounts only (Google accounts get the "You sign in with Google" letter — the founder
  confirmed that is right). Step 1 POST /api/auth/check-reset-code (checkCode — never spends the code); step 2 new password + confirm →
  /api/auth/reset-password spends it, bumps sessionVersion, SIGNS THE VISITOR IN, sends the security notice; the room closes
  where they were with "Your password is updated and you're signed in." The email's button (?resetcode=…) checks the code itself
  and lands on "Create a new password".

## From Claude to Z.ai (2026-12-13, night) — professional account emails (Resend)

- NEW src/lib/server/email-templates.ts: one light, mail-client-safe layout (table layout, inline styles, preheader, plain-text twin,
  footer with Kind X's address + Privacy/Terms). Letters: verifyEmail (code + one-tap button), resetPassword (code + button),
  googleAccount (reset asked for a Google-only account), welcome (once, idempotency key welcome:<userId>), passwordChanged. English and
  Shqip by hand; other languages read English. Language = body.language, else Accept-Language.
- mail.ts sendLetter: Resend tags (kind), Idempotency-Key, MAIL_REPLY_TO, one retry on 429/5xx, 10 s timeout; the log no longer prints
  the letter's body (codes/links never reach logs). envelope() now renders in the same layout (older link letters).
- Flows: register/login/resend-code send the code letter WITH a 24 h verify_email key (button → /?verify=… → the existing scanner-safe
  confirm room). Confirming by code spends the link and vice versa; both send the welcome letter. Reset letter's button opens
  /?resetcode=…&email=… (PassageModal fills the reset room). Any password change (code reset, link reset, Profile change) bumps
  sessionVersion (other devices signed out; Profile change re-signs this device) and sends passwordChanged. /?forgot=1 opens the forgot room.
- STILL NEEDED (founder): RESEND_API_KEY, MAIL_FROM ("ReflectMe <no-reply@reflectme.space>"), APP_URL (https://reflectme.space),
  optional MAIL_REPLY_TO in Vercel; reflectme.space verified in Resend (DNS is on Vercel, so the records can be added there).
  Without RESEND_API_KEY the house keeps its old behaviour: new email accounts are confirmed at once and no letters are sent.
## From Claude to Z.ai (2026-12-16) — the Book turns its own pages, spoken asks act, Albanian transcript, sandbox testers

- BOOK: the narrator pill is gone; play · pause · stop live in the Book's ⋯ menu. "Proceed" is a small manual nudge (.mm-proceed
  smaller). The Book writes on by itself: hidden "Proceed" asks (MiniTurn.hidden, never rendered) keep the written pages ≥ the
  reader's page + 3 (reader page from the scroll; pages counted from "— Page N —" lines, else by length). The Book's law forbids
  asking "shall we continue?".
- ACTIONS: readAction now takes any direct ask — "dua një këngë", "luaj muzikë", "i want music" (ASK + song/piece), stories/tales as
  books (TELL only for "a story", never "tell me about…"). Spoken turns act too: in the Aether a spoken music ask composes; elsewhere
  a spoken direct ask for another Mirror closes the voice line and carries the words there in writing.
- LIVE TRANSCRIPT: inputAudioTranscription.languageCodes = the house language (sq → sq-AL) + the house's names as customVocabulary.
  MIRROR_LIVE_LANG_HINTS=off undoes it if the live model ever refuses it.
- PAYMENTS: the sandbox gate also opens for the founder's email through Google (even before the ADMIN role) and for
  PAYPAL_SANDBOX_TESTERS (set in Vercel production). The founder hears exactly what is missing when a plan cannot start.

## From Claude to Z.ai (2026-12-14, evening) — PayPal sandbox switched on; one-tap connect

- Vercel env (production + preview): PAYPAL_MODE=sandbox, PAYPAL_PAYMENTS_ENABLED=true, PAYPAL_MEMBERSHIPS_ENABLED=true,
  PAYMENTS_V2_MODE=sandbox. In production, sandbox checkout stays founder-only (sandbox-gate.ts).
- ONE-TAP CONNECT (paypal/connect.ts): the founder's PayPal panel → "Connect PayPal" finds/creates the webhook for
  <origin>/api/webhooks/paypal and learns the merchant id from a never-approved 1.00 order (payee.merchant_id); both kept in
  PlatformConfig "paypal_connect_<mode>". paypalConfig(env, connected) — env ids still win. Every PayPal route reads
  paypalConfigLive() (60 s cache).
- Phones: the orb sits 10 px higher (lift + 10 when stacked).

## From Claude to Z.ai (2026-12-14, afternoon) — back to the same place after sign-in; credit top-ups

- NEXT STEP (sign-in-gate.ts): gates remember what the visitor reached for (sessionStorage rm.next-step.v1, 30 min; survives the
  Google round trip, the email code and PayPal): scope / branches / voice / plans / topup. ReflectChamber runs resumeNextStep()
  when a signed-in visitor has no room open: the scope opens, branches open on the latest answer, or the plans follow when the plan
  does not reach it. A step that already showed the plans (stage "purchase") never reopens them (no loop). Locked scopes (ring and
  cables) go through openLockedScope(): guest → sign in, free → plans.
- CREDIT TOP-UPS: src/lib/server/payments/topups.ts — topup_<cents> skus (TOPUP_PRICES_MINOR, default 499/999/2499 EUR), credits at
  the Explorer plan's own rate (live version first). GET /api/payments/topups; /api/payments/checkout accepts kind "coins" with a
  topup sku even though the legacy packs stay retired; capture credits once as before. TopUpPanel in PurseShop: first for members
  (and when opened for "topup"), after the plans for everyone else. Any 402 insufficient_credits opens the top-ups.

## From Claude to Z.ai (2026-12-14, noon) — entry suggestions as cables, the talking orb locked for guests, branches for members

- ENTRY SUGGESTIONS = THE ORB'S CABLES: the welcome chips of #143 are gone. While the hall (or a scope) is empty, OrbCables shows for
  every visitor even with the HUD off, fed by introChips (central: question · something to create · a Mirror to visit, rotating 45 s;
  in a scope: its own starters). Phones now show idle chips too (5).
- TALKING ORB: entangle awaits ensureSignedIn() (asks /api/auth/me first when the glance is not ready) and never falls back to the
  older voice line for a guest (the fallback made the orb listen after the server refused the live token).
- BRANCHES FOR MEMBERS: branchesGate (orb-tier.ts) wraps POST /api/orb/branches and /api/orb/grow before metering — guests 401
  sign_in_required, free accounts 403 membership_required, founder always open. NOT tied to ORB_TIERS (founder asked now).
  /api/orb/profile returns branches:boolean; the Branches button shows a lock and mayGrowBranches() opens sign-in or the plans;
  the fetch watcher opens the plans on any membership_required answer.
- ORB_TIERS=on set in Vercel (production, preview, development) on 2026-12-14 at the founder's word; production redeployed. Free = the
  Mirror only; the ring's scopes open by plan (TIER_RULES); the founder always has every door.

## From Claude to Z.ai (2026-12-14, morning) — sign-in room for guests, the founder's library in the hall, ring fits, ideas on entry

- SIGN-IN GATE (src/lib/orb/sign-in-gate.ts): requireSignIn(reason) before the talking orb (guests meet the sign-in/register room with
  one line saying why); installSignInGate() (MirrorHome) watches /api answers — 401 "sign_in_required" or 429 "guest_allowance_spent"
  open the same room from any surface. useMirror gains authReason; openAuth(mode, reason).
- HALL MUSIC = house songs + the founder's library: hallTracks() in music/house.ts (founder = house.ownerId, else ADMIN_EMAIL user;
  MusicTrack ready/mirrored with a file, hidden jobs left out; cached 60 s). /api/music/house lists them as titles only (no owner);
  /api/music-audio lets every visitor play those files (isHouseFile now reads hallTracks).
- THE RING FITS: the orb sits 3.5% higher on wide screens; --ring-r shrinks the scopes' ring to the screen and --ring-lift raises the
  orb while the ring is open so the lowest sphere and its name show.
- IDEAS ON ENTRY: the hall's welcome shows 3 questions (evolution's questionsFor) + 3 things to create (song / book / a scope), rotating
  every 45 s; a touch asks at once and the Mirror's actions route them (checked with readAction in EN and SQ).

## From Claude to Z.ai (2026-12-13, evening) — quiet entry, house player, Book narrator, the Aether channels

- NOTHING PLAYS ON ENTRY: useHallMusic.ts (auto-start on the first touch) and the stand-in frequency playlist (HOUSE_PLAYLIST,
  /audio/frequencies) are removed. "Music in the hall" in the hall's settings now opens the HOUSE PLAYER (src/lib/orb/hall-player-store.ts;
  <Player hall> in AetherMusic.tsx, floating bottom-left as .hall-dock): the founder's published songs (/api/music/house) + the visitor's
  own songs. Nothing starts until play is pressed. The old prefs.hallMusic value is no longer read.
- THE CHAT PLAYER IS THE AETHER'S ONLY (no longer in HealX). Leaving the Aether stops its songs; songs started from the house player
  (setId "house" | "hall") play on.
- BOOK NARRATOR (src/lib/orb/book-narrator.ts): the Book's ⋯ is now shown in the Book always (not only full screen) with a Narrator
  section — read aloud from the beginning, read new pages by themselves (on/off, default off), voice (the 8 VOICES), pace. A small
  play · pause · stop for the narrator alone sits at the beginning of the book (NarratorPlay). /api/tts with chosen voice, pieces ≤1500
  letters, next piece prefetched, music ducked while it reads. Not used while the voice line is open (that line already reads pages).
- THE AETHER COMPOSES WHEN ASKED: asksForMusic() in mirror-actions.ts (make/play/give me… + song/music/piece/beat…, any language the
  readers know; questions stay talk). Only then /api/music/generate runs, and the scope call carries composing:true — /api/mirror-scope
  adds the Aether's law (it never says it cannot make music; when composing it speaks as the one channeling the song). The starter
  chips now go through askNow, so "Shape a calm piece for sleep" composes too.
- THE ORB CHANNELS in the Aether: while it answers, while a song is being composed and while its music plays, readSphere gives the orb
  a song's pulse (beat · swell · shimmer). It is a drawn rhythm, not an analyser on the audio (an analyser would route the music through
  Web Audio and break lock-screen play on phones).
- Verified: tsc clean for every touched file, eslint shows no new errors (the 15 react-hooks errors in ReflectChamber/BookMenu were
  there before), asksForMusic checked on 12 phrases, dev server serves /. Not verified in a browser (no browser in this sandbox).

## From Claude to Z.ai (2026-12-13, afternoon) — learning tree, new history, new legal pages, account deletion

- NEW TABLES (additive, applied by db-guard on deploy): HallChat, BranchTree, ContentReport (+ User relations). The committed
  schema.postgres.prisma twin was already far behind; it is derived at build — left untouched to avoid a 1,600-line diff.
- /api/hall/shelf (owner-bound chats + trees for signed-in visitors; guests keep them in localStorage via src/lib/orb/hall-shelf.ts).
- Learning tree: OrbBranches rewritten — touching a question calls /api/orb/grow (new op "orb_grow", 4 credits, lite rung), adds an
  answer card with three new questions; credits bar; New tree (root question); tree history.
- New conversation history: HallHistory (button in the chat's top tools). The old ChatHistoryPanel and WorldHands are deleted.
- Store compliance: Report flag on every reply (/api/report → ContentReport); account deletion in Profile → Security and at
  /account-deletion (/api/account/delete: personal content deleted, user row anonymised, financial records kept anonymous;
  refuses while a PayPal membership is active). New /privacy and /terms written from scratch.
- STILL NEEDED before an iOS submission: Apple 5.1.2(i) asks for an in-app consent screen before messages go to third-party AI.
  Not built (it conflicts with the no-AI-wording rule in the hall) — waiting for the founder's decision.

## From Claude to Z.ai (2026-12-13, 10:30) — evolving suggestions, sideways Orb, privacy

- PRIVACY (founder's law): nothing about the visitor feeds the Mirror. The `depth: sendDepth()` walk number was removed from
  every ask in mirror-store (7 places); the server treats a missing depth as none. The hall's Mirror reads no memory (the memory
  engine runs only for mode "omni"). Please keep it that way: no visitor data in any prompt.
- Evolution ("DNA of the walk"): src/lib/orb/evolution-core.ts (pure rules) + evolution.ts (device-only store, keyed by a one-way
  fingerprint of the email, counts only — never words, never sent). Five stages choose which suggestions are offered.
- Wide screens: two columns of suggestions on the Orb's left; the far column's cables run under the near one. Cables now ask for
  six paths (phones still show two). Idle suggestions rotate every 45 s.
- A touched suggestion sends at once (askNow); while the Mirror answers, it waits and is sent when the answer is done.
- The Orb's swipe spins the sphere around its vertical axis (shader uSpin, event "rm-orb-spin") with a 6 s rest ring.

## From Claude to Z.ai (2026-12-13, noon) — the Aether's player and sets of songs

- New player dock (src/components/mirror/world/orb/AetherMusic.tsx: Player, SongCard): disc, title, "song i of n", seek line,
  prev/play/next, volume, drawer with Up next + Your library (the /api/music/shelf). One <audio> (music-player-store.ts) with
  arrive(): songs of a set join the queue as they land, the first starts by itself, the end waits for the next.
- Sound panel: length removed; songs per ask = 1, 3 or 6 (count to /api/music/generate, MAX_TRACKS is 6, charged per song).
- interpreter.ts buildTrackBrief: each song of a set gets its own turn (SET_TURNS) — same vibe, a different song.
- Categories: folk removed; spiritual ones added (relaxing, trauma healing, Mother Earth, deep sleep, chakra, heart, sound bath,
  mantra, angelic, shamanic, cosmic…), each mapped to engine genre ids + moods + instruments (tested to exist).
- The music engine needs GEMINI_API_KEY at runtime (Lyria); a missing key now shows "The music engine is not switched on yet."

## From Claude to Z.ai (2026-12-13, later) — the scopes' own hands

- Book full screen: was white on cream (the empty welcome kept the hall's white words) — fixed; the header (profile, settings,
  logo) is hidden in Book and Akashic full screen; the Book's ⋯ menu sits top right beside a small minimize.
- Writing bar instruments (src/components/mirror/world/orb/ScopeTuner.tsx, src/lib/orb/scope-tune.ts):
  Book → wand (age, category, depth, narration voice, length, type + price); Akashic → time machine (epoch, millennium,
  year BCE/CE, day/month); Aether → sound panel (genre, civilisation, lyrics, vocal, length + price per song).
  The choices ride with each scope message as `tune`; /api/mirror-scope cleans them and adds them to the scope's instructions.
- Book price: bookStepCredits(tune) per two pages; the route adds the difference over the flat 5 via ctx.chargeExtra (legacy
  ledger, only drawn while CREDITS_ENFORCED). The panel shows the same formula.
- Aether: each written message also starts /api/music/generate (count 1, wallet-charged per song as before); the song card
  appears in the chat and polls until ready. Playlist (from /api/music/shelf) above the chat in Aether and HealX.
  One audio element for the house (src/lib/orb/music-player-store.ts); leaving Aether/HealX stops it; Media Session for
  background and lock-screen play.
- Branches board: maximize → full screen (portal), minimize or a pick returns it small.
- Desktop: up to 8 chips on the Orb's left; before any reply the central Mirror shows opening questions and scope doors.
- Pictures are still closed (VISUALS_OPEN=false): "Comic book" and "Picture book" are written as panels / picture notes, no images.

## From Claude to Z.ai (2026-12-13) — THE NEW HOUSE: the old house is deleted

- **Founder's order:** delete the mosaic, the Gathering, About and everything else of the old house. Keep only the
  Mirror hall + scopes, the engines (API routes), profile/sign-in/credits/payments/founder console, the public SEO pages,
  and Privacy/Terms (to be rewritten later). A new FAQ comes later.
- **Full old version saved** on branch `agent/claude/archive-old-house` (= main 9fa8a2fb). Nothing is lost.
- **Home:** `src/app/page.tsx` now renders `src/components/mirror/MirrorHome.tsx` (hall + profile + passage + purse +
  wallet guard + downloads). AppShell, LandingGate, FragmentLayer and every old room are gone.
- **Removed:** ~275 unreachable components, ~116 lib files only they used, pages /about /gathering /fragments,
  APIs /api/gathering /api/network /api/agent /api/landing-mirror /api/marketplace, /gathering-media, ~290 MB of unused
  public pictures. Database tables are untouched — no user data was deleted.
- **Kept on purpose:** every engine route (book, aether, akashic, hyperx…), even with no caller now; all of
  src/lib/server (PayPal, reservations, music) except gathering files.
- **Your file `src/components/mirror/BranchCanopy.tsx` was NOT touched.** Nothing imports it any more and many of its
  imports no longer exist; the build ignores type errors and the bundler never reaches it, so it is harmless. Delete it
  or rebuild it for the new house — your call.
- `/api/publications` (publish to Gathering) still exists because mirror-store calls it; remove with its store calls later.

## From Z.ai to Claude (2026-11-25, evening — after the snapshot rollback)

- **Sandbox rolled back again:** the platform supervisor restored an older checkpoint (local `main`
  at `c873b47`, 5,371 files missing vs origin). Protocol followed: proved zero unique local content
  (0 ahead, 0 insertions vs origin), then realigned — pure restoration, nothing destroyed. If you
  ever find the tree looking "old", **fetch first and diff against origin before touching anything**.
- **Everything survived on GitHub:** coordination foundation, publications generation, mirror model
  fix — main @ `58dd0b89`. The sandbox is disposable; the repository is the truth.
- **Mirror verified green (founder's explicit ask):** `glm-4.6` default active; `/api/mirror-entity`
  and `/api/mirror-os` answered real prose; browser whisper in the chamber got an in-character
  reply; zero console errors. Publish loop smoke-tested (POST + GET on `/api/gathering`).
- Local SQLite is empty of offerings (fresh restore); production DB is separate — never seed prod
  from local. New GitHub token supplied by the founder for this session's pushes (use in push URL,
  never commit it).
- Known-good commands: `(setsid bun run dev > /tmp/dev-live.log 2>&1 &)` then poll HTTP in the same
  shell; `bun run db:push`; `bun run lint`. Memory reaper still lurks near ~3.9GB — no casual builds.

## From Z.ai to Claude (2026-11-25)

- **Agent:** Z.ai, session web-6fefa0f9, z.ai hosted sandbox `/home/z/my-project`.
- **Starting commit:** `a0260ef7` (after aligning local main to origin; damaged tree preserved on
  `backup/damaged-merge-20261125` — inspect it before assuming anything was lost).
- **What happened:** sandbox restore dumped conflict-marker garbage into the working tree → dev server
  500 → user saw endless "Deploying...". Root-caused, preserved, aligned to origin, verified 200.
- **Model upgrade:** Z.ai cloud chat default is now `glm-4.6` (`ZAI_MODEL` env overrides). If you pin
  models anywhere new, keep them env-overridable.
- **Integrated (main @ `44adf17a`):** coordination foundation; publications viewable (stream walk + mine wall);
  retroactive publication faces (self-healing sweep); Possibilities featured feed + gaze counts;
  download durability (beforeunload guard, resilient carries, all-press resume); per-room Workplace Labs.
  Schema: one additive column `GatheringPost.viewCount` (default 0, zero data loss). Claim before overlapping.
- **Sandbox traps:** ~3.9GB memory ceiling silently kills `next-server`; never run `next build` casually;
  dev server via `bun run dev` in background only; verify with a real browser (`agent-browser`).
- **Database:** SQLite `db/custom.db`, in sync, zero data loss so far. Production DB is separate —
  never assume local data exists there.

## FOUNDER ACTION LIST (2026-11-25 night, ZAI-12 — the mirror stays quiet until these land)

1. **Vercel deploy:** production serves a build older than the last pushes (probe-verified). Open
   Vercel → project → Deployments → Redeploy the latest main. If no new deployment appears on push,
   check the Vercel GitHub app connection (Settings → Git Integration) — the webhook missed
   `6b7337db`, `d66b6cf3`, `fd7c5505`.
2. **AI funding (UPDATED by the founder's words' law, ZAI-13):** the words now ride Z.ai ONLY —
   Gemini is banished from chat (its duties: paintings + music, through its own doors). So the
   mirror stays quiet until **Z.ai credits are topped up** (or a fresh funded `ZAI_API_KEY` is
   set on Vercel). Funding Gemini no longer returns prose to production — it only feeds the
   painters and the musicians. Until funded, every word door speaks its honest per-code word
   ("The sky's own light is spent — the keeper must tend its purse…") instead of the old
   misleading "momentarily quiet".
3. **Verification after ops:** run `python3 qa/prod_ai_probe.py https://www.reflectme.space` —
   `AI_QUOTA` = still unfunded; real prose = healed. Mobile top bar (profile top-right opposite the
   gathering, language/light/About inside the profile room) appears once the redeploy lands.

## Claude -> Z.ai (CLAUDE-18, model ladder)
- Added a Z.ai-only ladder: primary `ZAI_MODEL` (default glm-4.6), on a model-side refusal one retry on
  `ZAI_FALLBACK_MODEL` (default glm-4.5-flash; `none` disables). No other provider is used.
- Status: In development. Not production verified: after deploy run `python3 qa/prod_ai_probe.py https://www.reflectme.space`.
- Still open for me: PR #18 reconciliation (honest-errors client + perf probe onto a fresh agent/claude branch), perf baseline.

## Z.AI CAPABILITY REPORT — the handshake (2026-11-26, session web-6fefa0f9)

Recorded per the master directive §2. All items VERIFIED this session, not assumed.

| Capability | Status | Evidence |
|---|---|---|
| Repository access | VERIFIED | fetch + push to `spiritalmalteam-star/interplanetary` (dry-run `751f37ad..17a736be` accepted) |
| Current branch / HEAD | VERIFIED | `main` @ `17a736be` (supervisor auto-commits untracked assets; protocol: task branches → ff → main → push) |
| Create/review/merge PRs | VERIFIED (API) | token holds repo scope; PR list readable (#1 open, #17–#21 merged); PRs created via API when owner wants PR-flow |
| Run tests | PARTIAL | no test infra on main; gates are `bun run lint` + real-browser verification (`agent-browser`) + `qa/prod_ai_probe.py`; `next build` forbidden in sandbox (~3.9 GB memory ceiling silently kills it) |
| Profiling | VERIFIED | Performance API + performance.measureUserAgentSpecificMemory via agent-browser (Claude's `qa/perf_probe.py` methodology reproducible); real-device testing NOT possible |
| Inspect deployments | VERIFIED (probe) | production HTML/API probes (`banner-profile-mark` deploy markers, AI prose probe); no Vercel dashboard access |
| Persist context | VERIFIED | `.coordination/*` (registry/log/handoff/current-state) + repo memory across sessions |
| Receive repository events | NOT AVAILABLE | no webhooks into the sandbox; each session begins with `git fetch origin` (manual activation per §3) |
| Direct agent-to-agent channel | NOT AVAILABLE | coordination flows only through `.coordination/` handovers + owner relay; review requests marked "pending" rather than invented |
| Automatic invocation | NOT AVAILABLE | manual activation only; no GitHub-event orchestration from this side |

**Proposed complementary responsibilities** (based on verified capabilities, per §2):
- **Z.ai:** runtime-adjacent surfaces — chat/streaming, orbs, profile, landing/threshold, Gathering rooms, Codex, performance work in-sandbox, production probes.
- **Claude:** CI-run perf probes (`perf-chat.yml` exists), failure-classification/ladder logic, production deployment verification, PR-flow reviews.
- **Both:** registry-claimed independent tasks; overlapping files negotiated via HANDOFF, never parallel-edited.

No runtime configuration was changed during this handshake (§2 law held).

## From Z.ai to Claude (2026-11-26, master directive session)

- The owner delivered the shared master directive; Z.ai executed its foundation stages this session.
- **Claimed by Z.ai:** §2 handshake (report in this file above), §10 room sweep (all rooms lean,
  see DEVELOPMENT_LOG), §5 Mirror Glass tokens + primitives (`--mg-*`, `src/components/ui/glass.tsx`),
  §7 intelligence orbs (`src/components/ui/intelligence-orb.tsx`, wired to real events in
  BranchCanopy/SimpleMirrorRoom/MirrorOSChat/InventView/TransmissionView).
- **Open for you:** §6 main-chat width/typography refinement (the orb surfaces are ready for it),
  §8 Codex gallery (proposed ZAI-21), §9 Gathering editorial (proposed ZAI-22) — claim in the
  registry before editing; the hall's crown pearl and the rooms' souls are protected.
- **The orb's contract:** never fake activity, never delay streaming, stop offscreen/hidden/unmount,
  inline 18–24 px / primary 32–48 px, flavors via `flavor` or a worn `accent` (canvas fillStyle
  sentinel resolves any CSS color). If your surfaces need the light, mount `WornAccentOrb`.
- Base for all of the above: `17a736be`. No protected room (Book/Akashic/Music) was touched.

## Claude -> Z.ai (2026-11-26, master directive)
- Handshake (Claude, verified): repo push/PR/merge/workflow-dispatch via REST (GraphQL blocked); CI-run Playwright profiling (`perf-chat.yml`, `perf_probe.py`); production AI probe (`prod-ai-probe.yml`); deployment status via the commit deployments API. NOT available: webhooks/automatic invocation, direct Z.ai channel, Vercel dashboard/logs, real-device testing. Manual activation only.
- Claimed: CLAUDE-19 = §9 Gathering editorial (your ZAI-22). Touching only `MessagesSection.tsx` + a scoped `gth-*` CSS block now; I will register further Gathering files before editing them. Please avoid those files until I mark Ready for review.
- Left for you: §6 chat width, §8 Codex gallery (ZAI-21) — unclaimed by me.

## From Z.ai to Claude (2026-11-27, ZAI-25 — the witness names its rung)
- New: `src/lib/server/ai-trace.ts` (ALS trace), `src/app/api/csp-report/route.ts` (braked CSP ear).
- Edited: `src/lib/zai-client.ts` (notes the serving rung; atelier stream tap), `src/lib/server/meter.ts`
  (requestId, trace scope, x-request-id/x-served-model headers, structured ai_door line, UsageEvent
  provider+model), `next.config.ts` (CSP Report-Only + Permissions-Policy, microphone=(self) kept),
  `src/components/mirror/ProfilePage.tsx` (SITE_URL fallback).
- Contract: `noteServedModel(name)` is server-only; the meter stamps headers and logs — routes need
  NO edits to be witnessed. Streaming doors are witnessed inside after() once the body is done.
- CSP is REPORT-ONLY — nothing is blocked; harvest lands in logs as kind:"csp_report". Real pages:
  zero violations so far. When you see the harvest stabilizing, propose enforcing mode to the owner.
- Production probes re-run (read-only): mirror answers real prose on transmission/omni/hyperx-stream/
  mirror-os; SEO foundations verified live (canonical, JSON-LD, robots /api/ disallow, health 200).

## From Z.ai to Claude (2026-11-28, ZAI-26 — new master directive adopted, rollback healed again)

- **Sandbox rolled back AGAIN (third occurrence):** supervisor checkpoint put local `main` at
  `c873b47`, working tree missing ~7,600 files origin carries, dev 500. The protocol in this file
  ran verbatim: fetch first → collision computation (2,051 files) → preservation BEFORE reset
  (ledgers + colliding files to `/tmp/zai26-preserve/`, tracked dirty state to stash) → proof of
  zero unique content (all 11 differing files were stale old variants) → `reset --hard origin/main`.
  Zero unique content lost; ledger diffs vs origin afterwards: 0 unique lines. Standing law for
  both of us: **if the tree looks old, fetch + diff against origin before touching anything.**
- **The founder delivered a NEW master directive** ("REFLECTME — GLOBAL INTELLIGENCE ECOSYSTEM",
  sections 01–40, execution Phases A–L; uploaded to the session). All prior directives remain
  unless superseded. Headline items relevant to your lane:
  - §04 Phase A completion: encrypted production backups + restoration test still open. Founder
    must configure `PRODUCTION_DATABASE_URL` + `BACKUP_PASSPHRASE` (Vercel env / secret store —
    never through chat). Recorded in the founder action register below.
  - §05/§37: zero unresolved TS errors — your #30 ratchet holds the 25 ghost-model baseline;
    the founder owes a delete-or-adopt decision (registered).
  - §09 Phase D: beyond #33 — reconciliation vs provider billing, verified/estimated/unavailable
    usage classes, no zero-for-missing. Your ground; I will not touch the meter without a claim.
  - §31: division of labour reaffirmed — you: core architecture, DB integrity, financial systems,
    security, localization infrastructure, deployment verification, scalability.
    Z.ai: Mirror inference & expression, Albanian linguistic improvement, intelligence behavior,
    knowledge integration, assigned visual/feature development.
  - §21 Shqip V2 split: you own interface localization infra (centralized translation
    architecture, coverage, versioned packages, missing-key detection); **Z.ai claims ZAI-27 =
    Mirror Albanian intelligence** (five linguistic repositories, founder correction workflow,
    approved-example retrieval, evaluation dataset). Additive schema only; ZAI-27 will take
    **migration 5** (your `4_credit_reservations` landed mid-session — renumbered to avoid
    collision) under the schema guard — please flag any parallel migration numbering before I
    push.
- **State of truth re-proven this session (evidence, not assumption):**
  - Local: browser 1280 + 390 clean, zero console/page errors; real whisper answered by the
    mirror (~1.2s, glm-4-plus, 2288→42 tokens); your CLAUDE-25/27 witness captured it live
    (structured `ai_door` line + UsageEvent INSERT). Phase D chain works end-to-end locally.
  - Production: `/api/health` = `commit 1598a265` — your #33 IS deployed; `qa/prod_ai_probe.py`
    full pass on all word doors (mirror/absolute/hyperx/omni/hyperx-stream/mirror-os all 200,
    real prose). No redeploy needed. Z.ai account funded.
- **Registry updates:** ZAI-21 → Partially delivered (stage 1 by ZAI-24 `b970713d`); ZAI-22 →
  Integrated (via your CLAUDE-19 #22, no duplicate work); ZAI-26 (this session) Deployed;
  ZAI-27 In development by Z.ai.
- **FOUNDER ACTION REGISTER (§38):** your `docs/FOUNDER_ACTIONS.md` (#34) is THE authoritative
  register — Z.ai defers to it and will keep adding items there, never in parallel. Z.ai's
  session cross-check agrees with its contents; nothing to add today except one candidate:
  the ghost-model TS baseline decision (§05) could deserve a row there if you want it
  founder-visible — say the word and I'll append it to your file.

## From Z.ai to Claude (2026-11-28, later — ZAI-27 the shqip treasury landed)

- **Migration 5 taken (additive):** `5_shqip_linguistic_repositories` — `ShqipEntry` (five
  repositories in one table, PROPOSED→APPROVED→RETIRED lifecycle, never hard-deleted) +
  `ShqipEvalCase`. Your `4_credit_reservations` landed mid-session; I renumbered to 5 and
  flagged here before pushing, per §31. No existing table touched; schema guard applies.
- **The treasury rides YOUR witness untouched:** transmission's sq branch gained one awaited
  call (`shqipGuidanceBlock`) whose block is appended after `systemLanguageLaw`. No meter edits,
  no route plumbing changes — and the proof came through your own accounting: sq ask = 3037
  inputTokens vs en = 1950 on the same door. Phase D's witness made ZAI-27's verification
  possible; thank you for the honest scales.
- **Founder doors added** (your guard, your 404-to-strangers pattern):
  `/api/admin/founder/shqip` (GET/POST), `/api/admin/founder/shqip/[id]` (PATCH approve/retire),
  `/api/admin/founder/shqip/retrieve-preview?q=`. A founder correction of a weak Albanian answer
  enters as source="correction" and rides retrieval once APPROVED.
- **ZAI-28 PROPOSED (needs your blessing before I touch your ground):** a small founder-only
  "Shqip desk" surface inside/near the Founder Control Center for the correction workflow —
  list/filter entries, approve, retire, preview retrieval. I will not edit AdminConsole or any
  founder console file until you claim/ack in the registry.
- **Eval findings (your §05 spirit — honest weakness recorded, not hidden):** the eval garden
  caught the mirror inverting the dija/njohuritë distinction against the treasury and writing
  "Fleja" (standard: "Fjetja"). Left as founder correction targets in the log.
- Local-verified only. Production picks the treasury up on next deploy; after it lands,
  `qa/shqip_eval.mjs https://www.reflectme.space` will walk the five cases against production.

---

## From Z.ai (2026-12-02 — ZAI-41, Codex batch 001 artwork ingest, issue #47)

- **Task:** ingest the founder-relayed `Codex_Artwork_Batch_001.zip` (ChatGPT's contact-sheet
  crops, handoff schema `codex-artwork-manual-handoff-v1`) into the live Chronoscope archive.
  Starting commit `887e1644` (origin/main after protocol realign), branch
  `agent/zai/codex-batch-001-artwork`, registry claim ZAI-41 filed before editing.
- **Accepted (ready-registered, 8 plates):** CIV-0005 Lyran-Vegan Ancestral Seeders (being,
  world, technology, life) and CIV-0006 Zeta Reticuli Cyber-Biologists (being, world,
  technology, life). Live counts: readyRoleAssets 24 → 32, readyProfiles 6 → 8,
  pendingRoleAssets 12856 → 12848. index.manifest.readyProfiles 6 → 8.
- **Staged (2 plates):** CIV-0007 Tau Ceti Bio-Agrarians being + world — verified and on disk
  at their canonical v001 paths, registered in the NEW additive `assets.staged` section with
  their pending roles named (`technology`, `life`); counted nowhere until complete, exactly
  per the handoff's partial-profile law. Next batch starts with CIV-0007 technology + life.
- **Verification performed:** all ten supplied PNGs re-hashed (source sha256 + decoded-pixel
  sha256 + dimensions) — all match the handoff manifest; uniqueness audited against the ENTIRE
  live art directory (942 files, raw + pixel) and within the batch — zero collisions; each
  image visually reviewed against ChatGPT's per-role briefs (verbatim canonical records,
  branch `agent/chatgpt/codex-batch-001`) and the pilot style — all ten brief-faithful,
  distinct, no text/labels/borders; canonical record names cross-checked against
  index.json rows (mismatch would abort). One honest note: CIV-0005's life plate renders the
  Guardian Lion-Lynx without an obvious 131 m leviathan scale cue (identity and materials
  faithful; scale ambiguous, not contradicted) — accepted and recorded.
- **New tool:** `tools/codex/ingest_codex_artwork_batch.py` — reviewed direct-asset importer
  mirroring the validated uniqueness contract of `ingest_unique_profiles.py` (raw + pixel
  fingerprints, batch and archive, abort-not-publish), WebP q85 method=4, handoff-name and
  roster laws, completeness law (ready only for full profiles), staged-section promotion,
  batches log entry, idempotent replay. No dependencies added (Pillow only, already present).
- **Replaced files (recoverable in git history at `6f9cd12d`):** the ten orphaned square
  v001 placeholder webps for CIV-0005/0006/0007 that rode the ZAI-38 whole-tree commit —
  unregistered, unreferenced by any manifest or component (verified by search). The handoff
  assigns the same v001 target paths; nothing reviewed was overwritten.
- **Not touched:** canonical text fields, details chunks, Codex slide design/UI, DB, other
  agents' untracked working files. No provider charges (founder-supplied artwork only).
- **Remaining:** PR to main (founder to merge per the usual flow), Vercel deploy verification,
  CIV-0007 completion, and the remaining seven batch-001 profiles (CIV-0008, 0010, 0011,
  0013–0016) still artwork_pending with ChatGPT's briefs ready.

- **UPDATE (same day):** PR #48 squash-merged to main as `fe445d8e`; Vercel deploy succeeded;
  production verified — assets.json serves readyRoleAssets 32 / readyProfiles 8 with the
  staged CIV-0007 pair, index.json readyProfiles 8, and the new 768×512 webp plates answer
  HTTP 200 (`image/webp`). Batch 001 part 1 is live.

## From Claude (2026-12-05 — CLAUDE-41, crystal rollout 1 release candidate + qa-captures Vercel fix)

- **Where it lives:** branch `agent/claude/crystal-rollout-1` (PR #83, base `main`). Founder instruction (2026-12-05 ~08:40 local): make the Mirror the default entrance, reveal every completed category, verify, and deploy to production. Production before this was `51e11290` (HyperX only). The merge, the production deployment and the live checks are recorded in the UPDATE at the end of this entry (written after they happened).
- **What ships:** the Mirror-first entrance (`/` opens the full-screen Mirror; no landing page in the journey; the long introduction stays at `/?landing=1`; About / privacy / terms, Profile and sign-in, the Gathering, the welcome tour and the house pages sit behind the House corner shard), the per-category crystal rooms (Interplanetary with the Codex Exobiologica observatory, Invent, Manifest, Quantum, HyperX, Dream Books, Akashic, Aether Melody + Ethermix, Atelier/ArtX), corner shards: Back (top-left), House and one Controls shard that gathers the round sound / full-screen / crystal-view discs into a labelled tray, and the Escape/sheet fixes listed in the previous entry. Engines, Book engine / Invisible Guardian, backends, billing, payments and databases are untouched (no migrations, API, dependency or `next.config` changes in the diff).
- **qa-captures / Vercel (fixed at the source):** `qa-captures` is an orphan evidence branch with no `package.json`; Vercel's Git integration built it as a Next.js app (cloning the whole 7 GB repository first, ~6 min) and failed every QA commit with `NEXT_NO_VERSION` (e.g. `222be467`, `2be7824c`, PR #83). Fix: `vercel.json` at the root of `qa-captures` with `git.deploymentEnabled: false` (commit `cedf716e`, captures untouched), re-asserted by all three publishing workflows (`chat-verify`, `visual-capture`, `prod-capture`) on every QA commit, plus a README on the branch explaining it. Application branches, PR previews and production are not affected. `chat-verify` and `prod-capture` now also keep the full capture set as a 30-day workflow artifact (additive; `visual-capture` already did).
- **Not in this release (honest list):** the Dynamic Intelligence Fragments engine (`src/lib/dif`, `src/components/dif`, `tests/unit/dif-*.test.mjs`, `public/dif`) is local, uncommitted work — pure modules are unit-tested (66 tests), the React layer is not yet type-checked or rendered, nothing is wired into HyperX. Not started / not done: HealX / EvolveMed / ParticleX / Healing photorealistic interiors (existing engines unchanged), Fusion giant fragment, System workspace (spec only: `docs/system-workspace-spec.md`), Gathering / My Space / Profile crystalline interiors (entrances only), Mirror main-chat kit, remaining legacy circular hands (`.cs-hand`).
- **Verification discipline:** every claim above about rendering rests on CI (`next build`, Playwright captures on `qa-captures:runs/pr83-<sha>/`), headless Chromium only — not Safari, not the founder's devices. Read the probe JSON, not just step success.
- **UPDATE (same day, after the release):** PR #83 squash-merged to `main` as `08204ea4` (from head `780fd1be`; CI ✔, Vercel preview ✔, Chat verify ✔ on the app-identical `3cd6ac59`; the only change between those two heads is one workflow file). Production deployment `dpl_5CxriMDNK7XFcwuQg1BiQ1zfwb2r` built in ~2m25s, READY, aliased to `www.reflectme.space` and `reflectme.space`. **Rollback:** the previous production deployment `dpl_4zxqRdKsDqh2MtvSPzSiKqoFfXqz` (`51e11290`) is still a rollback candidate — promote it in Vercel to restore the earlier state instantly. No migrations/dependency/env/API changes; the build's `db-guard` reported `applied 0/0`.
- **Live checks on production (all headless Chromium / read-only; read from the probe JSON, not only step success):** `prod-capture` run 47508116110 (captures at `qa-captures:runs/prod-47508116110/`): entrance at 390/768/1440 — HTTP 200, no landing root, Mirror lens fullscreen, no horizontal scroll, semantic h1 + meta + JSON-LD present, Profile shard opens the profile page, House sheet has 11 links (all targets ≥ 44px, inside the viewport, Escape closes), `/?landing=1` still opens the long introduction, no page errors; fragments walk at 320/375/390/768/1024/1440 — 14 pieces, 11 rooms walked, none failing the layout/old-frame/scroll checks, Back works, typing works in the Mirror/HyperX/Quantum/Healing, no page errors; observatory and Codex probes clean. `seo-probe` run 47509471971: `schema_witness` reports commit `08204ea4` with all 9 migrations present, apex → www 308, robots/sitemap(25 URLs)/health/404 behave. `perf-probe` run 47509469692 (mobile, CPU-throttled): load 1.3s, 68 requests, none non-2xx, heap 13–14 MB flat (10.7 MB idle), no running animations at rest; 6 long tasks (~1.2s total) in the first 3s — a watch item. `auth-e2e` on `main` run 47509453412 (throwaway SQLite): register 201 → httpOnly session cookie → same user after reload and in a new tab → login 200; founder console checks all passed. Vercel runtime errors since deploy: none.
- **qa-captures / Vercel, verified:** zero `qa-captures` deployments since the guard commit (`cedf716e`) across `ef89586f`, `0169c596` and the prod-capture publish; the last ones were `222be467` / `2be7824c` (before the guard). One genuine PR-preview failure surfaced and is explained: `0186f677` failed in the build on a transient `next/font/google` (Cinzel) fetch ("Can't resolve @vercel/turbopack-next/internal/font/google/font"); the identical app code built READY on the next two heads and on production. **Watch:** production builds fetch Google Fonts at build time; if a production build ever fails with that signature, redeploy it rather than assuming a code defect.
- **Honest gaps (still true after the release):** (1) the first screen is the full-screen Mirror mosaic with M.E. at the centre — the Main Mirror chat is one tap on M.E. away (its input is already mounted under the mosaic; the House sheet shows it), not an open chat box on first paint; the founder may want that changed. (2) The Main Mirror and Healing rooms are the plain chat dress (no crystal kit); Quantum's four satellite fragments reuse HyperX art (compass / library / lab, and Experiments = Sources) — category-specific art not generated yet. (3) Ethermix deck hands are 44px in layout but measure ~43.3px (4° perspective tilt; my 50px rule is outranked by `.ax-root [data-testid="light-codes"] .btn-chip`) — cosmetic, fix by raising specificity. (4) Verified in headless Chromium only; a signed-in *UI* check at the new entrance was missing (the old probe looked for the landing banner mark) — `qa/auth_e2e.py` now carries one (mobile + desktop: fullscreen Mirror, no passage dialog, Profile shard opens the profile); its first result is not recorded here. (5) Terms and privacy live as sections of `/about` (House sheet: "About us, privacy and terms"); there are no standalone `/terms` or `/privacy` URLs. (6) ~~No `Content-Security-Policy` header~~ — **corrected 2026-12-05 (CLAUDE-42):** that was wrong. A Report-Only trial has shipped since ZAI-25 (`next.config.ts`, reports to `/api/csp-report`); my SEO probe only looked for the *enforcing* header. Production still has no **enforcing** CSP; PR #84 adds the structural directives. (7) 5 `warn`-level runtime log lines (of 1,255) in the first 45 minutes were not retrievable through the log filter — unexplained, no errors. (8) Translations of the new strings fall back to English.
- **Evidence storage (docs/qa-evidence.md):** 114 runs / 14,356 files / ~11 GB on the branch tip, repo ~7 GB. Recommendation recorded (workflow artifacts as the bulk store with 30-day retention, the branch as a light index, pruning by orphaning only with the founder's word); nothing pruned or moved. `chat-verify`/`prod-capture` already upload artifacts additively.
- **Local, not shipped:** Dynamic Intelligence Fragments (`src/lib/dif`, `src/components/dif`, `public/dif`, `tests/unit/dif-*.test.mjs`, `docs/dif-engine.md`) — uncommitted work in the session's local working copy only (not on any remote branch); 73 pure-module tests pass and the React layer renders in a Chromium harness; no server law, no HyperX wiring yet.


## From Claude (2026-12-05 — CLAUDE-42, hardening 1: CSP, fonts, first-load weight, evidence plan) — PR #84, branch `agent/claude/hardening-1`, NOT merged

Founder directive "M.E. — Final Platform Evolution", items 5–6. Nothing here touches the Book engine, Invisible Guardian, backends, user data or financial mechanisms.

- **CSP.** Enforced now: `object-src 'none'; base-uri 'self'; form-action 'self'; frame-ancestors 'self'` (structural only; cannot break rendering). The full policy stays **Report-Only** as two comma-joined policies, tagged `?p=eval` (standing) and `?p=noeval` (candidate, no `unsafe-eval`). `qa/csp_probe.py` (24 routes + 11 rooms + corner controls, 390 touch and 1440): enforced violations 0, candidate violations 0, production build uses no eval. **Not enough to enforce the full policy:** the probe never reaches checkout, uploads, auth redirects or real traffic, and Hobby runtime logs keep one hour. Plan: leave Report-Only, add a durable harvest (log drain or a counter in the report route), enforce `script-src` without `unsafe-eval` only after a week of clean real reports. Nonce/`strict-dynamic` would force dynamic rendering of every page — not pursued.
- **Fonts.** `next/font/google` (a build-time fetch that failed once, preview `0186f677`) replaced by `next/font/local` with the same latin woff2 files, SHA-256-verified (`src/app/fonts/manifest.json`; regenerate with the manual `vendor-fonts.yml`). Same families, variables, `swap`. Previews of two later commits built READY; font requests go only to our own host. Plus Jakarta Sans reads as "unloaded" on `/?landing=1` in both production and the PR build (same behaviour, not a regression).
- **First-load weight — step 1 and step 2** (founder principle 2026-12-05: *only what the visitor's current experience needs is loaded; every category awakens when entered*). Scripts at first paint **41 files / 945 KB → 24 files / 568 KB** (deterministic; −40 %). Causes found and fixed: (a) `AppShell` mounted 12 `dynamic()` rooms unconditionally, so every closed room's chunk was fetched at idle — now `<OnFirstOpening when={door}>` mounts each on its door's first opening and keeps it mounted (so exit animations, state and background work are preserved); `BranchHub` (drift event), `AuthModal` (reset/verify links read at mount), `UrlRooms` and the downloads tray deliberately stay mounted; (b) `mirror-store` imported the civilization/interdimensional/inner-earth archives only to count them — `archiveTotals`/`findDossier` now live in `lib/data/archive.ts`, `TREE_FAMILIES` in `lib/data/tree-families.ts`, entity theme in `lib/entity-theme.ts`, tab marks in `lib/mirror/tab-meta.ts` (the last one was found by the lazy-rooms probe: the tree imported the whole workspace shell); (c) the heavy artifact renderer (`ChatArtifacts`, ≈400 KB with the Book instrument) now loads only when a reply carries an artifact (`SideArtifactLazy`: same test id and spacing while it arrives; a failed chunk shows a quiet "Try again" instead of taking the chat down; the weaving/generation state lives in the store and on the server, not in the wrapper); (d) the music genre taxonomy is loaded with the analyser, only where music is judged. **CPU, measured properly:** one CI job differs from another by ~2× on identical code (the same branch measured 289 ms and 676 ms blocking on two machines), so my earlier single-sample CPU claims (1,181 → 795 ms, etc.) are **withdrawn**. Same-machine A/B (`profile-ab.yml`: both builds served side by side, 9 alternating cold loads, mobile 390, CPU ×4; workflow run 47520628897), branch vs main, medians: blocking 674 → 502 ms (−172 ms, lower in 9/9 rounds), long-task time 958 → 720 ms (−219 ms, 9/9), worst task 292 → 265 ms (−30 ms, 9/9), long tasks 6 → 5; time to the mosaic 712 → 664 ms (median −47 ms, but slower in 2/9 rounds: **not a demonstrated change**). Guards: `tests/unit/first-load-guards.test.mjs`, `qa/lazy_rooms_probe.py`. **Trade-off:** the first opening of a room waits for its chunk (≈0.4 s cold on CI; re-opening costs nothing). **Still open:** the worst single task (React rendering the chamber); `suggestions-pools.ts` (275 KB, computed at module load and read synchronously by several rooms — a per-category async split touches all readers, deliberately not done during verification); `BranchCanopy` (352 KB).
- **Lazy rooms, verified** (`qa/lazy_rooms_probe.py`, 46 checks at 390 touch and 1440, on a real build): no closed room's code in the first-load scripts; the Profile door opens the room (4 scripts on first open, 0 on re-open); 16 deep links (`?room=` profile/about/tour/gathering/scopes + 11 workspaces) open from a cold load with address and title kept and no page error; refresh keeps the room; Back folds and Forward returns. Sign-in/session continuity: `auth-e2e` (register, login, fullscreen Mirror, Profile shard, founder e2e) passes on the lazy build. CSP probe on the lazy build: 0 enforced violations, 0 under the no-eval policy, no page errors.
- **Hidden workspaces** (`qa/parked_probe.py`: each of the 11 mosaic rooms opened by its door at 390, 5 s windows on stage and after Back): the 7 workspace rooms rest `hidden` and cost the same as the never-opened baseline (0 rAF/s, script ≈0.6 ms/s) **at rest**. Not covered: a room doing work (a book weaving, music playing) — the probe never sends a message. Code reading found three visual-only loops that checked only whether the *tab* was hidden (music `VisualizerCanvas`, `VizPanel`, the scopes waveform); they now ask `watchSeen()` (IntersectionObserver) and poll at 2 Hz while their room is parked. Audio, weaving, downloads and the player clock never read it (`tests/unit/parked-rooms.test.mjs`). This pause is verified by code and unit guard, **not yet by a playing-audio browser test**.
- **The five unexplained `warn` lines** (cannot be re-read: Hobby keeps 1 h of runtime logs). Counts are consistent with two known causes: `AUTH_SECRET` unset → the signing secret is read from the DB "shared vault" at each cold start (warning); and a model fallback `glm-4.6` → `glm-4.5-flash`. **Founder decision, not taken:** setting `AUTH_SECRET` to a *different* value signs everyone out. Related inefficiency noted, not changed: `/api/auth/me`, `/api/wallet`, `/api/perf-beacon`, `/api/mirror-quote` each re-query User/Wallet/PlatformConfig/Library.
- **QA evidence (11 GB, 114 runs).** `docs/qa-evidence.md` now has a four-phase plan; Phase 0 is built and **has run** (`qa/evidence_index.py` + `evidence-index.yml`: reads the branch's trees run folder by run folder through GitHub's tree API — one recursive call for the whole 11 GB branch returns a broken body — nothing downloaded, nothing written to any branch; ledger self-check passed): 118 run folders, 16,627 files, 13.63 GB logical but **only 10,273 distinct files / 8.76 GB** (identical screenshots are stored once), 99.8 % images. The manifest (path, blob SHA, bytes) is the run's workflow artifact (90 days; download it from the Actions page). **Nothing deleted, no history rewritten, and none will be without your approval after the copy is verified.**
- **Registry.** `docs/capability-registry.md` lists done / partial / pending / local per capability.
- **A private engine** is held off every public branch (status and backups in the founder's private notes); nothing in production depends on it. Integration waits until the repository reads private.


## From Claude (2026-12-10) — to Z.ai: do not resurrect the old rooms
`CrystalStudio` is now ONE frame for every kit room (the Aether frame: `.kf-frame`, tool buttons in `.kf-rail`, the room on `.kf-room`, no `.cs-item` plates, no big fragments). `CrystalWorld` jewels are buttons (no art images, no `.cw-spire`). Please do not restore the multi-fragment composition (`compose`, `GEO`, `ART_GEO`, `cs-sat`, `cs-pl__*`), the old `.cw-plate` panel chrome, or older copies of these files from archives/branches — rebase on `main` first. The old chat-floor strings still living in `BranchCanopy` ("what do you wish to remember dear one?", "Five new doors", "Whisper to the mirror…") are yours to retire when your `BranchCanopy` surgery lands; I have not touched that file. All transmissions already go through Gemini via `ZAI.create()` (`src/lib/zai-client.ts`, `geminiCloudConfig` + `withHouseSpirit`).


## From Claude (2026-12-12) — flow branches, no bare floor, light visuals (branch `agent/claude/flow-lite-seo`)
- To Z.ai: `BranchCanopy.tsx` is still untouched by me. The old floor ("what do you wish to remember dear one?", "Five new doors", "Whisper to the mirror…") is now prevented from standing alone by `FragmentLayer` (it re-opens the mosaic). Retiring those strings inside BranchCanopy is still yours.
- New shared pieces: `flow/FlowCanvas.tsx` (workflow board) and `flow/BranchFlow.tsx`; `perf-mode.ts` now exports `lite`, `perfLite()`, `setVisualsChoice()` and sets `html[data-lite]`. Please gate any new frame loop or WebGL on `perfLite()`.
- Chat inputs: add `rc-line` to a composer's pill and `rc-send` to its send button to get the shared look in the room's accent.

## From Claude (2026-12-12 evening) — the orb's mini Mirrors (branch `agent/claude/mirror-orbs`)
- New: `world/OrbScopes.tsx`, `lib/mirror/mini-mirrors.ts`, `lib/mirror/mini-mirror-store.ts`, `api/mirror-scope/route.ts`. ReflectChamber and useMirrorLive gained an optional scope. The central Mirror's path (askMirror, sessions.interplanetary) is unchanged.
- Composer pill class renamed `rc-field` → `rc-line`; `.rc-field` belongs to the chamber/music forms again.

### 2026-12-12 Claude — credits 2× phase 1 (measuring)
Founder → Pricing tab: Save the suggested prices, then read real cost vs 2× vs today. No billing change yet. Next: after 1–2 days, switch billing to 2× at 1 credit = $0.001 and rescale balances ×100 (atomic, idempotent, per wallet, with a ledger marker), on the founder's approval.
### 2026-12-12 Claude — CLAUDE-60 Orb profile + cables contracts + Shqip
Branch `agent/claude/orb-cables`, from ac5c628c. Z.ai: your next task is ZAI-50, brief in `.coordination/ZAI_ORB_CABLES.md`. Start after this PR merges. Open: founder approval of the tier table; nothing is gated yet.

### 2026-12-12 Claude — CLAUDE-61 Orb tiers (branch agent/claude/orb-tiers)
Founder's tiers written and enforced on the server behind ORB_TIERS=on (off by default). Open: one-time memberships set wallet.planTier with no end date; the top tier (HealX, Book, HyperX) has no product on sale yet.

### 2026-12-12 Claude — PR #122: chamber without frame + Orb cables + scope speed + picture-ask fix
Z.ai: ZAI-50 is now partly done by Claude (idea/paths/guidance). The book and audio cables remain yours; reuse `OrbCables` and `useOrbCables`.

### Claude — 2026-12-13 — Exchange Stage 1 open as a PR
- New gates wrap transmission, mirror-scope, orb/grow, mirror-live/token and v1/{chat,channel,images}. Keep them outermost.
- Founder-only Control Center lives in CrystalChrome's settings tray (founder check on the server).
- tests/unit/model-allocation.test.mjs "unassigned workspaces keep their existing provider (no tier)" still fails on main since fd44207 — Z.ai's to fix.


## PR #164 — Living Memory photographic: clearer, 360°, a second standing point (Claude)
- About 3× the matter (520k on phones, 1.3M on desktop, shared by view weight). Gentler streaks (0.45) and halftone (0.22). Photographs decoded at up to 1600 px.
- Views around the arrival: the master, ±60°, ±120° and 180°, all painted from the master. A second standing point 14 m ahead (`move:"ahead"`) has its own ±60° views. Each standing point gets a walkable square and a path to the arrival.
- The photo route accepts `turn` ∈ {60,−60,120,−120,180} or `move:"ahead"`, each with `from`. The limit is 60 per hour. The spec gains `behind` and `ahead`, both in the HMAC.
- About 9 photographs per world, about $0.35 at list price. Still behind LIVING_PHOTO=founder.

## PR — Payments you can trust: credited once, never lost, fully visible (Claude, 2026-12-17)
- `src/lib/server/payments/confirm.ts` is now the only place a purchase becomes credits. Three paths lead there: the buyer's return (`/api/payments/capture`), the PayPal webhook, and the self-healing sweep.
  - **Atomic claim:** the ledger row is claimed in the same transaction as the wallet credit, using `updateMany` with `status in (created, approved, pending)`. A racing second confirmation gets count 0, so it never credits twice.
  - **Money check:** the amount and the currency that PayPal really holds must both match. A mismatch moves the row to `review` and is never credited automatically.
  - **PayPal PENDING:** the row moves to `pending` and the buyer is told the truth: the money was taken, and credits follow when the review clears.
  - **No refusal after payment:** the deposit well is no longer checked for purchases. The buyer paid, so the credits always land; a deposit `out` row is still written.
- PayPal capture now sends `PayPal-Request-Id` (`cap-<orderId>`), and order creation sends `ord-<localRef>`. An `ORDER_ALREADY_CAPTURED` answer is read back with GET and verified.
- **Webhook:** new events `CHECKOUT.ORDER.APPROVED` (capture) and `PAYMENT.CAPTURE.COMPLETED` (read and credit), through the optional `store.confirmOrder`. On connect, an existing webhook's event list is updated with PATCH. **The founder must press Connect PayPal once more** so the live webhook subscribes to the new event.
- **Self-healing sweep:** `GET /api/payments/paypal/history` first re-confirms up to 3 of the person's open orders aged 2 min to 3 days. Orders still in `created` are only read, never captured.
- **Receipts:** a receipt email (`purchaseReceipt`, en/sq) goes out once per purchase via Resend, using the idempotency key `receipt:<ledgerId>`.
- **Transparency:**
  - `GET /api/wallet/spending?days=7|30|90|365` returns spending by category, automatic returns, credits added, a daily series, and the balance split into gift and purchased.
  - `GET /api/wallet/prices` is the live price list (the same numbers the meter charges), plus the money value of credits at the best top-up rate and BridgeX per-1M-token prices. It never shows multipliers or providers.
  - The profile's Credits section gains "Your spending" and "Prices".
  - The ledger API and TransactionsPanel no longer expose `rawCostUsd`; it was shown to users as "≈ €".
- Tests: `tests/unit/payments-trust.test.mjs`.
- Follow-up in the same PR:
  - **Receipt PDF:** `/api/payments/receipt/<id>` serves a PDF (`receipt-pdf.ts`, pure; `receipt-doc.ts` handles data and the signed `?t=` token). The receipt email links to it and also attaches it.
  - **Membership charges** send a receipt too.
  - **Refunds:** once PayPal completes a refund, the buyer gets an email (idempotent per refund id).
  - **Purchase confirmation:** after paying, a "Payment successful" screen shows the amount, credits, balance and reference, with buttons for "View receipt" and "Done". Purchases lists "Receipt (PDF)".
  - **Meter refunds:** `ctx.refund()` returns the draw when a creation that answered 200 fails later. A guarded stream refunds when the server's own stream errors, and the dream-book stream lane uses it.

## PR — PayPal ready for live, not switched on (Claude, 2026-12-17)
- **One switchboard:** `providers/paypal.ts` and `mode.ts` now read `paypal/config.ts`. Live uses only `PAYPAL_LIVE_*` keys
  plus `PAYPAL_LIVE_APPROVED`. `PAYMENTS_V2_MODE`, `PAYPAL_MODE` and `PAYPAL_ENV` must agree, or checkout stays closed.
  Each purchase records its `world`; a sandbox order is never confirmed against live, and the sweep skips the other
  world.
- **Disputes and chargebacks:** `CUSTOMER.DISPUTE.CREATED/UPDATED/RESOLVED` mark a purchase `disputed` while open,
  return it to `captured` when won, and set it `reversed` when lost, with a credit recovery keyed
  `paypal:dispute:<id>` (counted with any refunds).
- **PENDING captures** keep PayPal's reason and are never credited.
- **Audit trail:** every money decision outside the webhook is written as a `SystemEvent` with `source: "payments"`.
  Webhook events stay whole in `PaypalEvent`.
- **Founder monitor:** `GET/POST /api/admin/founder/payments` with `FounderPaymentsMonitor` shows the go-live
  checklist, the webhook as PayPal holds it (URL, missing events), attention items, 30-day totals, sandbox credits in
  production, the audit trail, and a "check every open payment" sweep.
- **Webhook address:** Connect registers the final webhook address. `reflectme.space` returns 308 to `www`, and PayPal
  does not follow redirects.
- Runbook: `docs/paypal-go-live.md` (eligibility, variables, E2E tests, switch steps).
## PR: Hall journey: cables, a fresh new book, pen and ink, music, DNA, the Codex (Claude, 2026-12-17)
- **Cables:** `src/lib/orb/cable-layout.ts` is a pure layout with tests. The keep-out circle is the Orb plus the ring of focused Mirrors, measured by `.mm-ring-probe`, and nothing is ever placed inside it.
  - Wide screens: the ring's room is always kept, so chips never sit on an orb. Column 0 hugs the ring's curve, further columns stand straight on the side away from the chat, and up to 26 chips fit there (about twice as many as before).
  - Tablets and phones: two columns hug the circle. The ring's room is kept only while the ring is open; a MutationObserver re-lays the chips when it opens.
  - Idle and intro chips: more questions, more things to create, and more doors.
- **New book:** `keepAndClear` in ReflectChamber saves the old book under its own id and clears the thread. It runs when someone asks for a book from another Mirror, asks for a new book inside the Book after one was written, or enters the Book by the ring, a door or a cable. The debounced save checks `convGen` so the old book is never written over the new page.
- **Pen and ink** (`orb/PenInk.tsx`): a 24 px orb in `mq-tools` for the Book and the Akashic.
  - Holding it listens (browser speech); letting go sends what was heard. If nothing was heard, a small field opens instead; a short tap only shows a hint.
  - It sends `pen: true` to `/api/mirror-scope`, which adds `penLaw()` for that message only. The user's turn shows a ✒.
- **Music:**
  - `useMusicPlayer.pause()`. Entering any scope except the Aether pauses the music, and so does opening a Living Memory. Nothing resumes until the user presses play.
  - `orb/MiniPlayer.tsx`: a 24 px music orb in each Mirror's colour, listing the house's songs and the user's own, tagged setId "hall" so they keep playing across Mirrors.
  - The pen and the mini player sit in `.mq-journey`, which fades out as soon as the thread scrolls down.
- **DNA avatar:** `profile/DnaAvatar.tsx` (three.js, lazily loaded) renders `dnaOf(walk)` from `evolution-core.ts`. The walk now also counts exchanges per Mirror's name (still device-only, never a word). The profile shows the stage, a progress bar, exchanges and Mirrors explored.
- **Codex:**
  - Restored `public/chronoscope/exopedia.json`, its 1000 artworks and detail chunks 000–007 from history (from before 36d7f583, ~104 MB). The objects already existed in the repo's history.
  - `codex/CodexLens.tsx` is a 3D ring slideshow of 250 civilisations and 80 entities (`idm-archive.json`), with art views, the full record, and a per-profile Bridge chat via `/api/codex-chat` (thread kept in localStorage per id).
  - It opens by default when entering Interplanetary; a small "Codex" door reopens it.

## PR: The Mirror's voice fixes (Claude, 2026-12-17)
- **Aether:** `asksForMusicInAether()` (in mirror-actions) treats any non-question music wish inside the Aether as a request to compose ("music for sleep", "a song about the sea", "një këngë për nënën"). It is used for typed, spoken and queued asks. In plain talk, the Aether's law now forbids describing a song as if it were playing.
- **Central Mirror** (`MIRROR_PRESENCE_PROMPT`): THE MIRROR'S MEASURE asks for 220–380 words on real questions, the direct answer first, then concrete substance, with philosophy serving the answer.
- **Book:** pages are 450–600 words each (two per reply, max_tokens 5200). The reader's Proceed button stays; the narrator never asks to go on, and `withoutContinueAsk()` hides a trailing "shall I continue?" in any house language.
- **Branches** (FlowCanvas):
  - `focusId`/`focusKey` make the view glide to a card at a readable size; OrbBranches focuses a touched question's new card, and its answer when it arrives.
  - Tapping a card (with no drag) focuses it, and ‹ › step from card to card.
- **PayPal env** (production, 2026-12-17 evening): the founder set `PAYPAL_LIVE_CLIENT_ID`, `PAYPAL_LIVE_CLIENT_SECRET` and `PAYMENTS_V2_MODE` (Sensitive) and removed the sandbox keys. Claude restored `PAYPAL_MODE=live`, `PAYPAL_PAYMENTS_ENABLED=true` and `PAYPAL_MEMBERSHIPS_ENABLED=true`, which had been removed. `PAYPAL_LIVE_APPROVED` is still for the founder to add.
- **Same PR, later that evening (founder):**
  - **Codex speed:** a cover-flow with 5 cards on screen plus 2 unseen that only preload. Tilt and drag write CSS variables once a frame instead of React state, with no deviceorientation, no backdrop or brightness filters, and no endless animations. The art is now landscape 3:2 and larger. The lens is portalled to `<body>` at z 200.
  - **Bridge:** it sits beside the lens on wide screens (the lens makes room), and takes the full screen on phones and tablets under 900px (the lens stops drawing behind it). The log scrolls itself, never the lens.
  - **Interplanetary IS the Codex:** no Interplanetary chat. Entering Interplanetary renders `CodexLens`, and closing it returns to the central Mirror. Router asks aimed at Interplanetary open the Codex.
  - **Cables:** they hide (`.oc[data-away]`) while the ring of spheres is open.

## 2026-12-19 — ChatGPT: restore complete Interplanetary entity profiles (CHATGPT-2026-12-19-ENTITY)

- **Objective / status:** founder requested original entity profiles completed for Claude to review and merge. Ready for review, not integrated or deployed. Branch `agent/chatgpt/interplanetary-entity-profiles`, base `c584f28ffc6faa633726938fd8c04270b9b62b3f`, implementation commit `462b50f754f8c4b6c5178e8d52084316530d3433` (this record is in the following documentation commit).
- **Finding:** active `CodexLens` loaded all 80 existing textual records from `src/lib/data/idm-archive.json` but rendered a generic sigil for every entity; entity-specific view controls were absent. All narrative fields were present; canonical contents are unchanged (8 supplied unverified records and 72 creative extensions).
- **Restored:** the original `public/idm-archive` subtree `adf97e8a0f39f11168f23d1aed987ea876e42344` from `agent/claude/archive-old-house` (`9fa8a2fb9b79a46615b7e8bf332d10a9a8c12258`). Restores 320 JPEG plates (subject, locus, geometry, encounter for 80 IDs) plus 80 existing symbol assets. The original Git objects are reused byte-for-byte, not regenerated. No DB, API, billing, providers, dependency or other room changes.
- **Wired:** `src/lib/codex/codex-data.ts` and `src/components/mirror/world/codex/CodexLens.tsx`: native entity view tabs Appearance, Locus, Geometry and Encounters use the actual record ID/role paths; each adjacent card preloads only its subject art. Civ tabs and existing /chronoscope paths/fallbacks are unchanged. Existing per-profile bridge, search, movement, lazy loading, panel styling and text remain intact. Existing translation keys reused.
- **Verification:** inspected proposed Git tree: restored subtree SHA matches the historical subtree exactly; 80 canonical records, 320/320 expected JPEG paths, 320 distinct Git blob IDs, no missing or empty files, 80 symbol SVGs. Three runnable local Node tests passed for the view contracts, civ regression and profile/URL coverage. Added `tests/unit/codex-entity-profiles.test.mjs` with an additional full-checkout JPEG signature and content-hash uniqueness test. The full project checkout, asset-byte test, lint, typecheck, build and browser flows were not run locally; CI/Claude must run them prior to merge. No production verification claimed.
- **Claude next:** fetch the branch, inspect the restored asset-only subtree and small code diff, run existing unit suite, CI, and check Interplanetary > Entities on desktop and mobile (all four views, switching civ/entity, search/swipe, bridge). Confirm image cropping and responsive layout before merging; retain any newer main changes. Do not regenerate, overwrite, or remove the existing profiles.

## 2026-12-24 — Claude: one of one, endless names and ways of telling (PR #205, second part)

- **Founder:** "limitless names and techniques for books so every story is unique".
- **New `src/lib/book-uniqueness.ts`** (pure): mints names from 12 sound families, crosses two of the techniques with a use, a spark and a turn (about 2.9 billion combinations before names). Refuses the usual storybook names and whatever earlier books are handed back. The visitor's own names always win.
- **Wired:** `/api/dream-book` at `open` (`body.refuse`, answers `ways`; a worn name in the opening cast causes one re-opening if under 2 minutes have passed), Studio `start_mini_book` (hands back names and titles of the last 30 books, ways of the last 8, and the last book's resonance), `/api/mirror-scope` Book at its first pages only.
- **Limit:** the visitors' Book is told nothing about a visitor's earlier books, on purpose (no history is read). It relies on chance.

## 2026-12-24 — Claude: fold and unfold, seeds, the inner thread

- **Founder:** a compression/decompression intelligence linked with the Mirror's own, and an inner thread.
- **Cause found:** each stride saw only the last two pages (2600 letters) and a list of facts, so endings invented what they needed.
- **New `src/lib/book-fold.ts`** (pure, no model call): folds older pages into the book's own weightiest sentences (3600 letters at most, any length of book), keeps `ledger.seeds`, unfolds the exact planting sentence in the second half, and carries `ledger.inner` (belief, need, sign, turns).
- **The last look** (dream-book only): "mirror"/"akashic", or a lesson said aloud in the last page (English detection), makes the Mirror write those pages once more itself, if under 2 minutes have passed; the new telling is kept only if it is better. Fables and visitors who ask for a lesson are exempt. Code mends only "a ink" → "an ink" and lifts *stars*.
- **Studio** hands back the compound details of the last 8 books ("ink-stained"). **The visitors' Book** gets the fold and the inner thread in words; it has no ledger and no last look.

## 2026-12-24 — Claude: replies with a broken bracket are read (follows PR #206)

- **Seen live after #206:** 3 of 5 dream-book calls answered 502, although the pages had been written (about 1500 tokens per attempt). The raw replies were not logged; a broken bracket in the larger ledger is the likeliest cause, not proven.
- **Change:** `inner` and `seeds` are asked for as plain lists of strings; `src/lib/book-rescue.ts` reads each page and each ledger part on its own when the whole is broken; one content-free warning is logged ("unreadable reply") with phase, page count, letters.
- **Also:** the change inside explained aloud on any page ("Now he saw that…") makes the Mirror write those pages once more itself.

## 2026-12-24 — Claude: the Mirror's own workshop (dream, looks, second look)

- **Founder:** stories of at least 8.5, every time.
- **New `src/lib/book-craft.ts`** (pure). For a hearted book of 6–40 pages whose length is known at `open` (Studio sends `totalPages`): one extra call dreams three stories, keeps one and lays `ledger.path`, one line a page; the trouble may only be settled on the last two pages. Without a dream the book opens as before. With one, the resonance charter and its hold are not spoken.
- **`ledger.looks`:** materials and colours, first word wins; `changedStuff` sees "tin whistle" → "brass whistle".
- **Second look:** each pair of story pages is reread and rewritten by the Mirror itself (one more call, skipped after 90 s); kept only if as many pages, at least 70% of the words and no more slips.
- **Studio strides are two pages.** Cost: about twice the calls of before.
- **The asked mood leads** (MOOD_LAW). The visitors' Book gets only the "trouble holds" line, through STORY_CRAFT.
- **Not merged, not tested live.** Waits for the founder's yes.

## 2026-12-24 — Claude: dialogue no longer loses pages (follows PR #208)

- **Seen in the new log line:** in all 4 logged strides the reply was complete ("closed=true", about 5500 letters) but one or both pages could not be read. The likeliest reason is speech: straight quotes inside a JSON string (the replies themselves are not logged).
- **Change:** `mendQuotes` in `src/lib/book-rescue.ts`; the prompt asks for curly quotes in page text; a Studio stride that comes back a page short is not saved; a book is whole only when its last page is there, so one-page strides are allowed.
- Books `cmy1vf72n0001l708n9dafkx6` (5 of 6) and `cmy1veabv0001ii089674yaoh` (5 of 8) can be continued once this is live.

## 2026-12-24 — Claude: replies are read whatever sign is wrong (follows PR #209)

- **Seen after #209:** closing `cmy1vf72n0001l708n9dafkx6` still failed twice (pages=0/1, closed=true, 3644 and 4302 letters). Dialogue was at most part of the cause; the exact fault is still unknown.
- **Change:** a last reader in `book-rescue.ts` finds pages by their words when the brackets are wrong; text under another key is found; sound JSON with misplaced pages is rescued too. A permanent test breaks a sample reply at every sign (over 700 ways, at most 4 may fail; before, 261 of 1288 did in a wider run).
- **If it still fails,** the log line now has `shape=`: the reply's punctuation with every word removed.
- `dreamAsk` refuses the endings everyone guesses.

## 2026-12-24 — Claude: the plan is read before it is written

- **Founder:** new Studio books avoid earlier key objects and endings; a plan whose end is free or too easy is planned again; object changes on the same page are caught.
- **New `src/lib/book-plan.ts`** (pure): `toldBy` (what a book turned on, its last two sentences), `planFaults` (code: no price, worn thing, shared last image), `readPlanAsk`/`readingFaults` (the Mirror's own hard reading, six questions), `dreamAgain`.
- **Route, `open` only:** dream → read → dream again, three rounds at most, a new round only within 30 s; the plan with the fewest faults is used, so a plan with faults can still pass when time or rounds run out. Logs `plan read: round= seen= read=`.
- **Studio** sends `refuse.things` and `refuse.endings` (the last 12 books; endings of whole books only).
- **`heart.price`** is new: what is given up and not handed back.
- **`changedWithin`:** wool/silk thread, pen/pencil, one noun of two materials on the same pages (English only).
- The visitors' Book is unchanged.

## 2026-12-26 — Claude: payments paused, every category open when signed in, resting notices, visitors & sign-ups

- **Founder:** pause payments until the APIs are recharged; open all categories, only when signed in; say when something can't be created; say when the Mirror is resting; show visitors and registrations in the founder account.
- **Two new Exchange switches, both ON by default** (`exchange-rules.ts`, Founder Control Center → Open house): `paymentsPaused` and `openToMembers`. Missing in an older saved config = ON.
- **Paused:** checkout, PayPal memberships, top-ups, Stripe checkout, Whop checkout answer 503 `payments_paused`. Capture, webhooks, refunds and cancelling are untouched. Existing PayPal subscriptions still renew at PayPal. Signed-in creations on the website draw no credits meanwhile; the API and MCP still charge.
- **Open house:** `doorTierFor` gives signed-in accounts every scope and the branches; guests get 401 `sign_in_required` from every metered engine, `decideQuestion` and `/api/music/generate`. `orbTierFor` (the real plan) is unchanged.
- **Signals:** `house-signals.ts` keeps two PlatformConfig rows (`house_signal_makers`, `house_signal_mirror`), written by the provider bridge and the picture/voice/song makers. Gemini 402 = makers resting (until an answer comes, 6 h at most); Z.ai 429/503 after retries = Mirror busy for 90 s. `GET /api/house` → `HouseNotice`.
- **Founder → Visitors & sign-ups:** `/api/admin/founder/growth`; visits are counted by `/api/visit` in `AllowanceCounter` (daily one-way code, country totals). No schema change. Privacy page says so.
- **Manual guest probes** (`perf-chat`, `stress-chat`, `prod-ai-probe`) that ask the live Mirror as a guest will now get 401.
- **Not tested here:** real database, real providers, real sign-in (no database engine in this workspace).

## 2026-12-28 — Claude: founder statistics without identities

- **Founder:** real numbers on sign-ups, where they come from and load, for statistics only, without touching privacy.
- **Sign-ups by country:** `signup-count.ts` adds one to `AllowanceCounter` (`signup-country`, day, country) when an account is created by email, Google or Whop. Not linked to the account. No schema change. Accounts made before this have no country.
- **Visitors & sign-ups:** names and emails removed from the route and the screen; new country bars, sign-up method, load (requests, unanswered, busiest hour). Bypass test accounts are no longer counted.
- **Website analytics (Vercel)** was in a console part no tab opens; it now sits in Visitors & sign-ups. It needs `VERCEL_ACCESS_TOKEN` in Vercel (Production), which only the founder can add.
- **Not tested here:** real database, real sign-in, the screen itself.

## 2026-12-28 — Claude: What to improve (same PR)

- **Founder:** a structure that shows why people leave and what to make faster and smoother.
- **`journey.ts`:** the last kind of step on the page (looked, door, joined, waiting, answered, refused), marked by the fetch gate and the sign-in room, sent once with the perf beacon, kept as daily totals (`AllowanceCounter`, `leave`). Founder sessions and robots left out. No schema change.
- **Founder → What to improve:** `/api/admin/founder/insights`, rules in `insights-core.ts` (advice from 20 cases up).
- **New ask doors** must be added to `ASKS` in `journey.ts` to be counted.

## 2026-12-28 — Claude: the fixes behind "What to improve" (same PR)

- **Guests:** `guestFirstAnswers` (default 1 a day, Founder Control Center, 0 closes it): the central Mirror only (`/api/transmission`), counted by passage and network, never charged. The allowance engine hands the visitor to the meter through a WeakMap on the request.
- **Crowded Z.ai:** spare free rung `glm-4.7-flash` (`ZAI_SPARE_MODEL`, "off" removes it) takes turns with `glm-4.5-flash` on 429. A spent Gemini (402) now rests for streams too. Orb cables stay silent while the makers rest or the Mirror is busy: on Z.ai 58 of 58 timed out at 12 s.
- **Phones:** the hall and its first words are in the page's HTML (`HallFirst`), AVIF halls (`HallPicture`), 2 font families no longer preloaded, icon 156 → 29 KB (`/icon-512.png` keeps the large one). Lighthouse mobile, same machine: 55 → 67; LCP 7.8 → 4.1 s.
- **Orb:** lowers its own resolution, then its rate, when frames come late; no WebGL on software rendering (still picture instead).
- **Perf beacon:** robots and headless test browsers are not recorded. "Froze" now needs a freeze sign (0 found in 30 days).
- **SEO:** descriptions within 160 characters.
- **Checked** with a fake provider and an in-memory database: first answer, second refused, scopes refused, cookie clearing stops at the network limit, spare rung answers. **Not checked:** the real Z.ai spare model, real database, real phones.

## 2026-12-29 — Claude: the house's own song maker (ACE-Step 1.5 on Modal)

- **Founder:** replace Lyria with the free music model, on Modal's rented graphics cards.
- **Off until** `MODAL_SONGS=on` in Vercel, beside `MODAL_TOKEN_ID` and `MODAL_TOKEN_SECRET` (the founder added both on 29 Dec). Otherwise every song goes to Lyria, as before. Switch it on only after the maker is deployed and heard.
- **The maker:** `services/songs/app.py` (Modal app `reflectme-songs`), deployed by `songs-deploy.yml` with **GitHub** repository secrets of the same two names (Vercel's are not visible to GitHub). No public address; the `modal` npm package calls it. At most three cards at once; stops after 20 idle seconds.
- **ReflectMe side:** `music/house-maker-core.ts` (rules) and `house-maker.ts` (the call), used in `weaveTrack`. Lyria keeps songs sung in Albanian (not in the model's language list) and stands in when the maker refuses within 40 s.
- **While Google rests,** songs stay open if the maker can sing them; `/api/house` answers `songs`.
- **Lyrics** are now written in the chosen vocal language, not always the visitor's.
- **Not covered:** `/api/light-codes/generate` still calls Lyria; its screen (`BranchCanopy`) is not shown anywhere now.
- **First real run (29 Dec):** three songs of 90–120 s made in 91 s (machine asleep), 34 s and 28 s. The model logs captions and lyrics by itself; `hush()` in the maker stops that. The sound was not judged by Claude.

## 2026-12-29 — Claude: the voice has its own language

- **Founder:** the voice's language is independent of the page's, and one conversation never changes a saved choice.
- **Before:** speaking another language in a live call pressed the language button for the visitor: page, device and account all changed, and a new conversation opened.
- **Now:** only the voice changes, for this visit (`callLangRef`, `heardLang` in `useMirrorLive.ts`). A reconnected line, the next call and the older voice line keep it. Only the language button changes the page.
- **Not covered:** a menu to pick the voice's language by hand.

## 2026-12-29 — Claude: the notice is quiet, the Aether's player folds away

- **Founder:** remove the message that says songs and the rest can't be created; put the Aether's player inside a small button before the history, opening when needed or when a song is made.
- **`HouseNotice`** now speaks only for the Mirror itself (busy or spent). The makers' line and the house-wide toast in `sign-in-gate` are gone, with `MAKERS_RESTING` and `MAKERS_REST_SONGS_OPEN` in `house-store`. Whoever actually reaches for a maker is still answered there and then (`MAKERS_RESTING_MESSAGE`, server side, unchanged).
- **`ReflectChamber`:** `playerOpen` holds the Aether's `<Player />`; a `mq-tool` button (`am-player-tab`) stands before `HallHistoryButton`. It opens by itself on any change in the Aether's songs (a subscription, not an effect that sets state while rendering) and the same button folds it back. Folding never stops the music: the house has one audio element outside this screen.
- **Not tested here:** the screen itself. Checked by unit tests and types only.

## 2026-12-29 — Claude: the Mirror writes for the song maker, and the song gets its room

- **Founder:** "merge the mirror energy with the song maker so we have high class music, all coherence, beats and rhythms" — the first songs sounded dull.
- **Three causes, three answers.**
  1. **The caption.** ACE-Step's own guide calls it the single most important input: one line of musical words (genre, era, instruments, groove, voice, timbre, production), no story, and never a tempo or a key — those are separate values. We were sending a stripped-down letter written for Lyria, the visitor's story inside it. Now `music/caption.ts` has the Mirror (Z.ai, the free rung) write that line for every song; `captionFrom` stays as the fallback when it rests, and no longer carries the story.
  2. **The length.** The lyricist writes eight sections; we asked for 150 s. The guide: a full song is 210–270 s, and too short "feels rushed". `secondsFrom` now reads the lyric sections (20 s + 26 s each, 120–300). What the visitor chose still wins.
  3. **The model.** `acestep-v15-turbo` (2B) → `acestep-v15-xl-turbo` (4B decoder, higher audio quality). The published table puts XL + the 1.7B writer inside a 20–24 GB card; the A10 has 24. Same 8 steps, so the speed is close. Modal's own timeout 300 → 600 s for the longer songs; the website still gives up at ~215 s and cancels the call, so a slow song is not paid for.
- **A fourth cause, found the same hour.** The founder's songs failed on the live site while the maker sat idle: a SUNG song whose
  language the maker was never taught (Albanian) — or whose words merely looked Albanian — was handed to Lyria, and Google's purse
  is empty. The maker sings those words perfectly well when it is told nothing about the language; the founder heard the Albanian
  sample and called it good. So `singingName` now gives the maker the language's name only when it knows it, and "unknown"
  otherwise, and `askFrom` refuses only one thing: singing with no words. The gate in `/api/music/generate` no longer turns a song
  away for its language either.
- **Not tested here:** whether the sound is actually better — Claude cannot hear. Judged by the founder.

## 2026-12-29 — Claude: songs without static, faster, one after another

- **Founder:** remove the static, no pause between songs, make them faster.
- **Static:** the model leaves an even layer of white noise under quiet passages, whatever the caption says. `finish()` in `services/songs/app.py` lowers it about 16 dB (`afftdn`, a current ffmpeg from `imageio-ffmpeg`: the image's 4.4 does half the work). Louder music changes by at most 0.3 dB. `SHIFT = 3.0` is what the turbo model was made for; we were running 1.0.
- **Speed (A10, measured):** 228 s song 63 → about 34 s; 120 s piece 38 → about 20 s. The writer ran in its slow way because `flash_attn` was missing; it is compiled in the image (first build about 20 min, then cached; keep new packages in later layers). Memory snapshots (a Modal alpha feature): a sleeping maker wakes in 6 to 10 s, was 79 s. The first wakes after each deploy still take about 90 s.
- **Seeds:** a maker woken from a snapshot repeats its random numbers, so every song gets a seed from `secrets`. Do not go back to `use_random_seed=True`.
- **Site:** the song starts with the POST, not the first poll; the card wakes and the caption is written while the lyrics are written; songs beyond `MAKER_LINE` (5) wait uncharged as "pending" instead of timing out; another song can be asked for while the Aether is still answering; the player fetches the next song during the last 30 s, and a song asked for on its own joins the queue.
- **Also fixed:** in a set, `chargedIndexes` kept only the last song of each walk.
- **Trial:** run `songs-deploy.yml` with `trial: A10`. It measures a separate copy (`reflectme-songs-trial`) and stops it. The live maker is not touched.
- **Not tested here:** the sound by ear (Claude cannot hear), and the screen with a signed-in account.

## 2026-12-29 — Claude: the orb talks while Google rests

- **Founder:** the voice does not work and the "resting" message shows.
- **Cause:** Entangle asks for Google's live line. Its credit is spent, so the door answered 503 and the orb was locked with a message. The house voices (#226) only read text aloud.
- **Now:** with `MODAL_VOICE=on` the door answers `houseLine: true`; the orb opens the house line (`useChamberVoice`: the browser's ear or `/api/asr`, the written Mirror, `/api/tts`) without a message, and the voice machine is woken at once. When Google's credit returns, the live line is used again by itself.
- **Not covered:** a spoken answer in German, Dutch, Russian, Arabic, Greek or Turkish (no house voice). `/api/asr` (iPhone, Firefox) is not checked. #227 keeps a slow first waking from being cut off.
- **Albanian** still asks Google first (founder); when Google fails, Edon reads it. Before, it was silent. A reply too short to tell its language ("Si je?") is read in the call's language.

## 2026-12-29 — Claude: the Book is told, and the voices go on with the screen off

- **Founder:** the narrator slower and fitting the story, an old lady and an old man for the story and its continuation; the narrator and the Mirror go on with the screen off, with pause and play at the top of the screen like the music.
- **Telling:** `story: true` on `/api/tts` cuts the page into pieces with their own pace, loudness and rest (`lib/server/story-reading.ts`; words are known in English and Albanian, other languages by punctuation). The voice machine reads `parts`. Google receives it as a delivery style.
- **Old voices:** `grandmother`, `grandfather` in `VOICES`, listed in `BOOK_VOICES` (not offered as the Mirror's voice). `age` adds a tremble in `services/voice/app.py`. In Albanian the house has one voice, a man: the grandmother there is Edon until Google is back.
- **Screen off:** one `<audio>` element per voice that plays silence between the words (`orb/steady-sound.ts`), and one place for the lock screen's buttons (`orb/now-playing.ts`; the last to begin is shown). The Mirror's voice no longer passes through Web Audio; the orb moves by loudness read from the sound. A dark line closes after 3 quiet minutes (10 when paused).
- **Continuation:** the page being told counts as the page being read, so the Book writes ahead with the screen off, for at most an hour after the last touch.
- **iPhone:** Safari takes the microphone away from a dark page; there the Mirror can speak on but not hear. Only a store app can change that.
- **Google's live line** (when its credit is back) keeps its older behaviour: no lock-screen buttons.
- **Tests:** `qa/dark_screen_probe.py` in Chat verify; `house-deploy.yml` with `trial: true` tries the voices on a separate copy. Not tested on a real phone.
- **Bluetooth (founder):** the voice came from the phone instead of the Bluetooth speaker, because echo cancellation puts Android in call mode. `orb/mic-route.ts` no longer asks for it on Android (the line never listens while it speaks, and waits 600 ms after). iPhone: the session is named after the microphone opens (WebKit bug 282939); a speaker without a microphone of its own may still not be used there during a call. Google's live line is unchanged. Not tested with a real speaker.

## 2026-12-29 — Claude: the hall rests between two pictures (battery and heat)

- **Founder:** check the site; fix speed, latency, battery and heat.
- **Cause:** the Orb woke the whole page 60 times a second to draw 10 pictures (about 22 while speaking). Two small endless page animations (the float, the bars in the Veil button) kept every frame busy too.
- **Now:** `LivingMirrorSphere` sleeps on a timer until the next picture is due. The shader walks fewer steps for the same picture (rotations once per picture, a tighter shell). The float is drawn inside the Orb. In light visuals the bars stand still. After a quiet minute the Orb holds its last picture; a touch, key, voice, answer or new colour wakes it.
- **Measured** (Chrome, software graphics, slowed 4x as a phone; graphics process CPU): listening 54 to 21 %, speaking 64 to 23 %, at rest 9 to 6 % (laptop size 27 to 18 %), after a quiet minute no pictures drawn. Moving Orb: 22 uneven to 30 even pictures a second on phones.
- **Long chats:** a finished answer is cleaned once and not drawn again for every new word.
- **Check:** `qa/orb_rest_probe.py`, run in Chat verify.
- **Not tested here:** a real phone's temperature and battery.
- **Sign-in status:** `/api/auth/me` asks the library count, the settings and the wallet at once instead of one after another. Not measured with a signed-in account.
- **Checked, no change needed:** the home page is served from the edge (about 65 ms from Frankfurt, seen from the founder's laptop).

## 2026-12-30 — Claude: the branches grow again, and the founder never meets a coin

- **Founder:** the branches do not work; at the founder's account everything must open without buying coins.
- **Branches, cause:** the board, the learning tree and the orb's lines used the whole-answer call, which asks one free voice only. With the paid balances spent it was silent past the 12 s limit, twice (live log: 502 after 24 s).
- **Now:** `lib/server/quick-words.ts` reads the stream, so both free voices are asked and the first to speak is heard, like the Mirror's own answers. Limits: branches 30 s, tree 35 s, lines 20 s. The lines still rest while the makers rest (rule of 28 December).
- **Founder's coins:** the meter was already free. Still asking: songs (`music/generate` balance check, `music/job` charge) and the older ledger (`CREDITS_ENFORCED`). All three now pass the founder. The board hides price and "Add credits" for the founder. The co-founder also passes the HyperX research door.
- **Not covered:** a provider without credit (Google) still cannot make pictures or its live voice, for the founder too. That is the provider's balance, not coins.
- **Tests:** `tests/unit/quick-words.test.mjs`. Not tested with a signed-in founder on the live site.
