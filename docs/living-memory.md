# Akashic — Living Memory (prototype, behind a switch)

The Mirror composes a navigable world from the visitor's Akashic conversation. The world is **data** (a manifest naming known generators), compiled in the browser into **Gaussian surfels** and rendered with **Spark 2.4 + Three.js 0.180 (WebGL2)**. No video, no slideshow, no backdrop image, no prebuilt level, no captured scan.

Built from the founder's kit (`Akashic_Living_Memory_Claude_Kit`, 16 Dec 2026): stage B (a real navigable first scene) and stage C (the same engine raising the sanctuary and the future city) are done; stage D (Mirror composition) is in place and validated, not yet tried against the live model; persistence (saving scenes to the account) is not built.

## Where it lives

| Piece | File |
|---|---|
| Manifest gate (strict, kit schema v0.1 + extra checks) | `src/lib/timelines/manifest.ts` |
| Compiler — 15 generators, sampling, walking/collision | `src/lib/timelines/compiler.ts` |
| Renderer — Spark meshes, dyno programs, camera, clock | `src/lib/timelines/engine.ts` |
| The kit's 3 sample manifests (named "sample" in the UI) | `src/lib/timelines/samples/*.json`, `samples.ts` |
| Fullscreen experience (HUD, narration, hotspots, pad) | `src/components/mirror/timelines/LivingTimeline.tsx` |
| "Enter the Memory" under Akashic replies | `src/components/mirror/timelines/MemoryDoor.tsx` (one line in `ReflectChamber.tsx`) |
| Composer (Mirror → manifest, validated) | `src/app/api/timelines/compose/route.ts` |
| Switch | `src/lib/server/timelines-flag.ts`, `GET /api/timelines/flag` |
| Preview page (the three samples) | `/living-timelines` (`?enter=harbor\|sanctuary\|futures`) |
| Test harness + screenshot/recording scripts | `qa/living-memory/` |
| Tests | `tests/unit/living-memory.test.mjs` |

## The switch

`LIVING_TIMELINES = on | off | founder | members`. `members` opens it to signed-in members and the founder, like Akashic's members-only doors; the live site is set to `members`. Unset: **on** in Preview/Development, **off** on the live site (the preview page answers 404 and the Akashic button never shows). `founder` opens it only to the founder's session.

## Update — scenes from the story (2026-12-16, evening)

On the live site the first version timed out: the slow model took over 60 s to write a whole manifest, and every visitor got the sample harbour. Now:

- **The Mirror writes a short story plan**, not a manifest: setting (desert, coast, island, forest, mountains, river, plains, city, temple, village, ruins, cosmic), era, time of day, mood, 2–5 landmarks and up to 4 groups of people with what they do. It goes to the fast model (`tier: "lite"`), at most 1,400 tokens, with a 16-second time limit.
- **The director** (`src/lib/timelines/director.ts`) stages the plan with the house's own generators. Each setting gets its own ground, horizon and layout. The time of day sets the palette and puts the moon or sun in the sky. People are arranged by what they do: rings, seated circles, kneeling rows, processions that walk, working groups. The result still passes `validateManifest`.
- **11 new generators** (`compiler.ts`, `landscape.ts`): `terrain` (dunes, meadow or rocky ground, walkable, denser near the visitor), `mountain`, `moon` (the sun when gold), `tree` (broadleaf, conifer, palm, bare, cypress), `rock`, `fire`, `tent`, `pyramid`, `obelisk`, `house` (pitched, flat or glass), `statue`. Figures can stand, sit, kneel, raise their arms or carry a staff.
- **Never the stock harbour for a member:** if the Mirror is late or its answer can't be read, the conversation's own words choose the setting, landmarks and people (`planFromWords`). The server does this, and so does the browser if the network fails.
- **Less waiting:** the renderer downloads while the visitor reads the reply (code only, no AI call). Building yields a frame only when it has held the page for more than 24 ms.

## Update — the Mirror as architect (2026-12-16, night)

The founder's direction: *Claude builds the alphabet of visual reality; the Mirror composes the worlds from it.* The Mirror is no longer limited to choosing presets.

- **The alphabet** (`manifest.ts` version `0.2`, drawn in `compiler.ts`):
  - **12 letters:** block, column (round or 3–12 facets, tapering to a point or flaring), sphere (or dome), crystal, ring, arch, shell, spiral, plane, shard, cloud, strand.
  - **10 surface patterns:** plain, courses, facets, grid, flutes, veins, scales, bands, glyphs, dots.
  - **12 materials**, including crystal, light (it gives its own light) and obsidian, plus exact `#rrggbb` colours and a glow from 0 to 1.
  - **Full rotation** (yaw, pitch and roll) and scaling.
  - **Arrangements:** line, ring, grid, spiral, scatter. Arranged copies follow the land.
  - **Motions:** float, spin (an arrangement that spins becomes an orbit), pulse, sway.
  - **Beings:** humanoid, tall, winged, orb, serpent, quadruped, tree, crystal, with pose, colour and glow.
  - **Ground variants:** dunes, meadow, rocky, terraces, crater, glass, ice. **Tree variants** include fungal, crystal and willow.
  - **The sky:** moons, suns, planets, ringed planets, a nebula, an aurora and far stars.
- **Forms:** the Mirror defines its own structures (up to 16 parts each, up to 24 forms) and places, scales, raises, arranges and animates them. Level panels and broad block tops can be walked on; upright solids block the way.
- **Safety:** every value is bounded and checked by the strict gate. There is still no code, shader, link or path anywhere. Each form is checked alone, so a broken one is left out without costing the world. `stageSafely` drops the sky, then the Mirror's own forms, before giving up, and the conversation's words remain the last fallback.
- **The scene builder still owns safety:** ground at the arrival point, the road, budgets and collisions.
- **Examples** in `qa/living-memory/stories/architect.mjs` (Vael'tar and Mycelia) are built from letters only.
- **Composer:** the plan with forms needs up to 3,600 tokens, so the limit is now 24 s (route `maxDuration` 45). The real time on the live model is not yet measured.

## Route A — photographic memories (2026-12-16, evening; founder-only switch)

The founder's direction after comparing with spatial-recording art: the look comes from **photographs reconstructed into depth**, not from geometry built in code.

1. **The Mirror composes the experience:** the story plan as before. When the switch is open it also writes `photo: { scene, left, right }`, a photographic description of the ONE place. The server signs it with an HMAC bound to the visitor, valid for one hour.
2. **The photographic appearance:** `POST /api/timelines/photo` paints the **master** establishing photograph (Gemini image model, 16:9, a fixed photographic style law). The left and right views are painted **from the master** (it is passed as the image input: "the same place, the same spot, turned 60°"), so architecture, proportions and light are inherited rather than invented apart. Only signed descriptions are painted; requests are rate-limited (30/hour), have a 50 s deadline that stops the upstream call, and draw no credits. The founder's rest law for the general brushes (`BRUSHES_REST`) is untouched.
3. **Depth:** Depth Anything V2 **Small** (Apache-2.0; the larger variants are non-commercial and not used) runs in the visitor's browser through Transformers.js: WebGPU in fp16, else WebAssembly in q8. It starts loading while the master is being painted.
4. **Ghostly matter** (`photo/lift.ts`): every sampled pixel becomes a flat Gaussian facing the original camera, at its estimated depth.
   - Stepping aside stretches it, like a recording seen from where it was never taken.
   - Breaks in depth **streak** and thin.
   - A 45° **halftone** screen in the photograph's own pixels gives the dot grain.
   - The sky and the far haze **dissolve** into the void.
   - A faint drifting copy gives the temporal trail (the echo slider governs it).
   - The visitor enters with the master and can walk a 12 m square around the spot where the photographs were taken. The turned views join while the visitor is inside.

**Switch:** `LIVING_PHOTO = off | founder | members` (unset = off). If the master cannot be painted, the Mirror's built memory opens instead, with a note saying so.

**Not yet verified:**
- the real depth model, on any device (my workspace cannot download it);
- Gemini image calls (no key here);
- consistency between master and turned views;
- cost and time per world;
- phone performance.

The local look was tuned with a stand-in corridor depth on one test photograph (not committed).

## How it works

1. **Compose** (one model call, only when the visitor presses *Enter the Memory*): the Mirror returns `{ manifest, narration, note }`. The manifest is checked by `validateManifest`: unknown fields, unknown generators, non-finite or out-of-range numbers, duplicate ids, dangling references, repeats over 24, more than 360 expanded objects, markup, links or control characters are refused with reasons. On refusal the visitor is told *why* and a **named sample** opens — never a silent substitute. A composed scene is cached for the session, so reopening it calls nothing. No credits are drawn.
2. **Compile** (in the browser, deterministic): each object × repeat is built by its generator in metres; surfaces are sampled area-proportionally into oriented anisotropic surfels (orthonormal frame → quaternion, two in-plane scales, a thin normal scale), coloured by material × palette × soft key light, with brighter, more opaque **memory edges** at silhouettes, openings and joints, dark creases kept, and world-space noise. Spacing follows `detail` and the device budget (≈650k desktop / 200k phone). The same geometry declares walkable surfaces (floors, stairs, bridge decks with ramps, the manifest's walk paths) and colliders (walls, piers, columns, towers, drums, gardens, vessels). Water is never walkable.
3. **Render**: one Spark `SplatMesh` per object; a dyno program per kind moves the splats on the GPU from the scene clock `t`: emergence from the visitor outward, `materialize` windows, `sway`, `ripple`, independent **echo** layers (same splats, own slow track, a fraction of the opacity, warmed toward gold), and walking figures with swinging limbs and trailing echoes. Every motion is a pure function of `t`, so pause, scrub and reverse rebuild the same state; the camera is independent of `t`.
4. **Leave**: the render loop, every mesh and packed buffer, the Spark renderer, the WebGL context, listeners, observers and narration audio are released; focus returns to where it was.

Generators: `wall` (ashlar courses, arched windows and doorway cut through, reveals), `archway` (piers, impost, voussoir ring with gold keystone, soffit, cornice), `column` (plinth, torus, fluted tapered shaft, echinus, abacus), `dome` (ribs, rings, oculus, lantern, and a windowed drum to the ground when raised), `floor` (irregular paving), `vault` (elliptic barrel, coffers, gold transverse ribs), `tower` (podium, tapering shaft with spiral lit windows, ringed balconies, spire), `bridge` (ramps, deck, arch beneath, railings, gold handrail), `garden` (kerb, shrubs, trees, flowers), `figure` (articulated volumes, draped robe), `water`, `canopy` (sagging striped cloth on poles), `stairs`, `roof` (tiled gable), `vessel` (planked hull, mast, yard, full sail).

## Controls

Desktop: drag to look; **W A S D** / arrows walk; **Q E** turn; **Shift** faster; **Space** pause; **G** guided journey; **R** back to the start; **I** details; **Esc** leave. No pointer lock is required.
Touch: drag to look; the pad walks. Buttons (all labelled, 44 px): leave, details, fullscreen, play/pause, turn time back, timeline, echo strength, guided journey / explore, discover (next point of interest), back to the start, narration (off until the visitor turns it on), ask M.E.

## Measured here (and what was not)

All numbers below come from this workspace: headless Chrome 158 with **software WebGL** (SwiftShader / llvmpipe, no GPU). They prove correctness, not speed.

| | Lost Harbor | Sanctuary | Future city |
|---|---|---|---|
| Surfels compiled, before echo layers (desktop / phone budget) | 263k / 216k | 398k / 214k | 572k / 188k |
| Compile time (Node, CPU; desktop / phone budget) | 0.37 / 0.21 s | 0.45 / 0.26 s | 0.51 / 0.13 s |
| Ready to explore (software WebGL) | 0.4–1.1 s | — | — |
| Frame rate (software WebGL, 1280×720) | 1–2 fps | — | — |

- 10 enter/leave cycles: every canvas released each time; JS heap grew ≈0.17 MB per cycle (likely Spark's shader-program cache) — small, not zero.
- **Not measured**: real GPUs (desktop, Android, iPhone, tablet), real frame times, memory peaks and heat. The 30 fps phone / 60 fps desktop targets are untested until someone opens the preview on real devices.

## Licences and provenance

- `three` (MIT), `@sparkjsdev/spark` 2.4.0 (MIT). No other runtime dependency.
- No external assets: every splat is generated by code. The kit's art board is concept art and is **not** used at runtime.
- The three sample manifests are the kit's own examples, labelled "sample" in the interface.

## Gaps against the art board (honest)

- Matter reads as luminous stone, columns, vaults and towers, but not yet with the art board's photographic detail: no carved reliefs, statues, mouldings on every edge, or fine texture beyond procedural courses and coffers.
- Figures are approximate articulated volumes, not sculpted bodies; gait is a simple swing.
- Water is a rippling surface with restrained glints, not reflective.
- The harbour's dome stands on an automatic drum; terraces, stairs and hillside houses from the art board would need richer manifests (the composer can write them; the samples don't).
- Lighting is a single soft key light plus edge glow; there is no global illumination or shadowing.

## Next steps

1. Founder walks the preview on real phones and a desktop; record fps and feel; tune budgets.
2. Try the composer against the live model with a dozen requests; tighten the prompt where the gate refuses.
3. Save composed scenes to the account (owner-scoped, versioned) so they reopen across devices without a model call.
4. Richer generators: relief panels, statues on plinths, terraces/hillside massing, reflective water.
