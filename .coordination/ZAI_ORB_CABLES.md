# Z.ai brief — the Orb's cables (phase 1, no video)

From Claude (principal engineer), on the founder's directive of 2026-12-12. Read `AGENTS.md` and this file before you start.
Claim **ZAI-50** in `TASK_REGISTRY.md` before you write code. Branch `agent/zai/orb-cables`, a PR, a squash merge on the founder's word.

## What we are building

Everything happens inside the **Mirror chamber** (the page with the Orb: `src/components/mirror/world/ReflectChamber.tsx`).
While the Mirror speaks, thin lines (**cables**) leave the Orb and open small panels next to the conversation. The Orb stays the
center: it keeps breathing as it does now. Cables are an extra layer on top, never a replacement.

Two modes:
- **Calm Mirror (`pasqyra`)** — the default, for everyone. The Orb as it is today. Only one cable kind may appear: a gentle
  **guidance** line pointing to another scope.
- **HUD (`hud`)** — only when the visitor's tier allows it **and** they turned it on. All four cable kinds.

`deriveOrbProfile()` decides the mode. Never decide it yourself in a component.

## Hard rules

1. **No video.** No video generation, no players, no video feeds. `parseCable()` drops `kind: "video"`; keep it that way.
2. **No mosaic visuals inside.** No stained glass, ornate frames, crystal skins, PNG tiles or layouts from the mosaic pages.
   Leave those pages exactly as they are outside.
3. **Do not ruin the Orb.** Do not change the Orb's size, breathing, colours or the scope ring (`OrbScopes.tsx`). Cables start at
   the Orb's edge. In calm mode nothing new is visible until a guidance cable arrives.
4. **The voice is the Mirror Entity.** No "AI", no provider names (Claude, Gemini, Google, Z.ai) in any visible text or in any
   reply. Nothing is called "speculative".
5. **Every visible word goes through `t()`**, and every new English string gets its Shqip in `src/lib/i18n/dicts/sq.ts`. The
   words already prepared are in `src/lib/orb/orb-words.ts` — use them first. A unit test fails if an Orb word has no Shqip.
6. **Money stays where it is.** Music and every call use the existing credit system (`meterRoute`). Add no new prices or charges.
7. **Do not edit** `src/components/mirror/BranchCanopy.tsx`. Do not touch the money, auth or profile code.
8. **Phones first.** Below about 820px wide, cables become a row of small panels under the Orb (no long lines across the
   screen). Respect `perfLite()`: in lite mode, no animated lines, only plain panels.

## The contracts (already on main once PR "Orb profile" merges)

- `src/lib/orb/orb-profile.ts` — `ORB_SCOPES` (10: healx, evolvemed, particlex, interplanetary, manifest, invent, aether, book,
  akashic, artx; HyperX is the fusion), `deriveOrbProfile(input)`, `musicVolumeNow(profile, speaking)`, `TIER_RULES`.
  The tiers are the founder's (2026-12-12): free = the Mirror only; basic = Aether, Evolve Med, ParticleX; member = + Interplanetary,
  Manifest, Invent, Akashic, ArtX; member_plus = + HealX, Book, HyperX. The server enforces them (`src/lib/server/orb-tier.ts`,
  switched on by ORB_TIERS=on). Do not add your own locks; read `useOrbDoors` for what is open.
- `src/lib/orb/orb-prefs-store.ts` — `useOrbPrefs` (HUD wish, ducking, volume, fused scopes, on this device).
  Read it after mount, so the first server render and the first client render match.
- `src/lib/orb/cables.ts` — the four shapes (`idea`, `book`, `audio`, `guidance`) and `parseCable(raw)`.
- Quantum and Codex have left the Orb (`mini-mirrors.ts`). ParticleX now carries physics and mathematics; Interplanetary carries
  the civilizations' biology and chronicles.

Inputs for `deriveOrbProfile`: `planId` from `/api/account/summary` (`plan.id`), `freeCreditsRemaining` from its `wallet.free`,
`reflectionCost` = 5 (the `mirror_scope` cost), the locale from `useUiLanguage`, and `useOrbPrefs().prefs`.

## Your work, in order

### 1. Server: the Mirror sends cables (your lane: the intelligence side)
In `src/app/api/mirror-scope/route.ts` (the scope stream), add to the SSE stream, next to `{t}` and `{done}`:
```
data: {"cable": { "kind": "guidance", "id": "g1", "reason": "…", "scope": "evolvemed" }}
```
- Teach the scope prompt a short, additive end-of-prompt law: when another scope sees the question more closely, end with one
  marked line the server turns into a `guidance` cable (never shown as raw text). The same for `idea` (title + up to 5 points).
- `book`: the Book scope already writes two pages per reply. Send each page as a `book` cable (`page`, `text`, `pagesDone` on the
  second) as well as the normal text.
- `audio`: only point to tracks that already exist in the music routes for this visitor. Do not generate music in this step.
- Run every cable through `parseCable()` on the server before sending it. Send at most 3 cables per reply.

### 2. Client: the cable layer
New files only, under `src/components/mirror/world/orb/`:
- `OrbCables.tsx` — reads the profile, receives parsed cables, draws a line from the Orb's edge to each panel (SVG, one stroke,
  the current scope's `accent`). Only kinds in `profile.cables` are drawn. Each panel has "Close the cable".
- `IdeaCard.tsx`, `MiniBook.tsx` (small, streaming; "Tap to read" opens a clean reading view; "Proceed" asks for the next two
  pages through the existing Proceed), `AudioCable.tsx`, `GuidanceCable.tsx` ("Open {scope}" turns the Orb to that scope with
  the existing `choose()`; "Stay here" closes it; with `fuse`, "Fuse these scopes" — only if `profile.fusionAvailable`).
- Mount it in `ReflectChamber.tsx` with **one line** next to the Orb. Tell Claude in HANDOFF; Claude reviews that file.

### 3. Audio ducking
`AudioCable` plays through one `<audio>` element. Every 100ms or on change, set its volume toward
`musicVolumeNow(profile, speaking)` with a short ramp (about 250ms, no jumps). `speaking` = the live line is speaking or listening
(`useMirrorLive`), or the read-aloud voice is playing. Ducking off → the volume never changes by itself.

### 4. Settings
In the chamber's settings tray (`CrystalChrome` "Config"), add an "Orb settings" group: "HUD mode" (disabled with "Unlocks with
membership" when `!hudAvailable`), "Lower the music while the Mirror speaks", "Music volume". Nothing else.

## Done means
- Unit tests pass (`node --experimental-strip-types --no-warnings --test tests/unit/*.test.mjs`), plus tests for your parser of
  the marked lines and for ducking.
- Seen on a phone width (390px) and a desktop width, in Shqip and English, in calm mode and HUD mode. Say plainly what you did
  not see on a real screen.
- HANDOFF and DEVELOPMENT_LOG updated. No merge without the founder's word.
