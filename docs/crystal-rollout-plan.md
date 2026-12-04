# Crystal rollout plan (planning only, no visual changes)

Principle: **the crystal adapts to the content, not the content to the crystal.**
Mechanism: see `crystal-mechanism.md` (verified on HyperX, commit 51e11290).
The outside mosaic is never touched. Kits are enabled one at a time via `CRYSTAL_READY` in `src/lib/mirror/crystal-ready.ts`.

## Delivery rules
- Develop and verify locally (unit tests, local harness, Playwright against `next start`). Do not push branches for previews: each push spends a Vercel deployment.
- One consolidated, verified milestone per deployment. No plan upgrade.
- Per kit, done means: 8 widths (320/360/390/430/768/1024/1440/1920), real taps only (no forced clicks), content 85-90% of plate, 0 opaque walls, 0 clipped text, 0 hscroll, 0 targets < 44px on touch, keyboard keeps composer visible, long Albanian and English content, expanded fragment states.
- Founder approves HyperX on his own devices before any other kit is enabled.

## Shared work before the second kit
1. Generalise the legacy stand-down: `.cs-win` already neutralises the chat. Add a per-workspace pass for max-w caps, `bg-background` walls, `fixed`/`vh` and modal usage (counts below).
2. Extend `BINDINGS` in `tool-board.ts` only where a real working feature exists; otherwise the fragment is a tab entrance or stays out. No invented routes or fake data.
3. Extend the probe (`qa/fragments_probe.py`) with a per-kit profile (primary scroller selector, composer or canvas selector, expected touch targets).
4. Add compose variants (below) as parameters of `crystal-compose.ts`, not a second engine.

## Order and per-kit plan

| Order | Kit | Layout | Priority | Existing workspace | Fragments map to | Legacy debt (max-w / bg / fixed / vh / modal) |
|---|---|---|---|---|---|---|
| 1 | hyperx | conversation | exploration, analysis | Chamber + 6 boards | boards (done) | done |
| 2 | quantum | canvas | exploration, analysis | scope + ParticleX tab | 4 boards (concepts, models, experiments, sources) | to audit |
| 3 | akashic | reader | expansive reading | AkashicView (1028 lines) | tabs: reflect, themes, journal, archive | 3 / 0 / 0 / 1 |
| 4 | books | reader | expansive reading | DreamBookView (5574), LibraryView (985) | create, structure, reader, library, narration | 36 / 5 / 2 / 5 / 14 modals |
| 5 | invent | canvas | creative freedom | InventView (1614) | blueprint, alternatives, prototype, validation | 6 / 0 / 0 / 2 |
| 6 | indream | canvas | creative freedom | ArtX (797) | imagine, refine, journal, gallery | 8 |
| 7 | aether-music | canvas | composition, playback | LightCodesView (2940) | compose, arrangement, library, export | 7 / 1 / 1 fixed |
| 8 | mirror, manifest, scopes | conversation / canvas | per purpose | MirrorOS, MirrorOSChat, ScopesRoom | existing tabs | 5-6 each |
| 9 | codex, gathering, my-space | canvas / canvas / reader | per purpose | CodexTabs, ArchiveRegister, GatheringView, ProfilePage | register tab; Gathering is outside chat (`?room=gathering`); ProfilePage has modals | ProfilePage: 2 fixed, 2 modal |

### Geometry variants (parameters of the one engine)
- **Reading (akashic, books)**: plate takes the most room; satellites collapse to a slim strip; on phones the reading column goes full bleed with immersive mode; type size and bookmark controls remain real HTML; Books keeps pagination, durable jobs, narration.
- **Creative freedom (invent, indream)**: plate is a near-square or wide canvas; canvas gestures scoped to the canvas (pinch/drag), zoom and undo as buttons, keyboard alternatives; tools dock in the satellites, never over the canvas; job status and consent prompts stay as native controls.
- **Composition and playback (aether-music)**: wide timeline plate; transport (play, scrub slider) always reachable and >= 44px; no autoplay; scroll-vs-scrub conflicts resolved with `touch-action` on the scrubber only.
- **Exploration and analysis (quantum, hyperx)**: wide plate plus an evidence/sources satellite pair; simulations visibly labelled; evidence separated from speculation.
- Remaining kits reuse the nearest variant; aspect ratios differ (hyperx 2.04, quantum 2.07, akashic 2.01, books 2.08, indream 2.06, aether 2.07, invent 2.02, codex 2.18, manifest 1.94, mirror 1.93, scopes 2.09), so `windowGeom` reads each kit's own inner polygon rather than a shared constant.

## Risks and open items
- Books: 14 modals and 2 fixed layers must be reparented inside `.cs-win` (or restyled as in-plate sheets) so a real finger can reach them.
- Gathering and My Space live outside the Chamber; they need an entrance decision from the founder before wearing a kit.
- Kits without a working feature (HealX, M.E. Live, Healing, EvolveMed, ParticleX) get no crystal until they have one.
- Known HyperX gaps carried forward: plain-text chat only (no tables/images in transmissions), desktop controls remain 28px on fine pointers, real-device keyboard not yet experienced.

## Deployment gate
Vercel free daily limit (402) blocks deployment. When it resets: deploy 51e11290 once, verify READY and the `www.reflectme.space` alias, hand the link to the founder, wait for approval.

## Approved by the founder (2026-12-04 16:08, Europe/Tirane)
The plan is approved, with these principles (they override anything above that reads as a limitation):
1. **Creative authenticity.** The four variants are technical foundations only. Each category gets its own composition, crystalline geometry, atmosphere and interaction. Supplied designs may be improved.
2. **Books and Akashic.** Generous reading space, comfortable typography, immersive exploration. The crystal frames; it never distracts.
3. **Gathering and My Space.** Keep their existing entrances and navigation (not relocated into the Chamber). Each gets its own crystalline interior: social collaboration for Gathering, personal identity for My Space.
4. **Preserve functionality.** Remove obsolete visuals, never working capabilities. Every existing service finds a place in the new design.
5. **Optical coherence.** Use the transparent PNG overlays extensively so content is seen through a living crystal. Interiors stay clean and luminous: no excess particles, dots or animations.
6. **Performance and accessibility.** Native touch, readable translations, fast responses, stable scrolling, low resource use.
7. **Deployment discipline.** Branch stays local; no pushes or deployments. After the Vercel limit resets: deploy verified HyperX (51e11290) first, founder tests it personally, and only after his approval does the consolidated rollout begin.
The outside mosaic is preserved completely.

## Visual Evolution packs 1-4 (received 2026-12-04 18:53) — how they change the plan
Source: four zips (HyperX/Mirror/Manifest/Scopes; Akashic/Art/Books/Codex/InDream; Aether/Invent/Particle X/Quantum; Evolve Med/Gathering/Heal/My Space) plus shared Back, Profile, Core, Fusion, System art. They are visual-only and supersede the earlier kit art where they overlap.
- **Same engine, different geometry per category** (confirmed). Giant illustrated shards form the surround; no row of icons, no tiny pills; supplied overlays are references, not certified nine-slices; measure the true alpha opening before adopting any replacement frame.
- **Outside the plate:** continuous violet/iridescent background (done for the HyperX surround, 303f440d); interior stays luminous translucent white in light mode, appropriate in dark mode.
- **Shared Back shard** replaces the circular utility buttons inside workplaces; audio, immersive, theme/overlay move to labelled tools or a utility-fragment menu. No capability removed, no duplicates, correct history/focus/unsaved state.
- **New categories not yet in `KitId`:** Art (InDream's atelier; to be reconciled with the existing InDream kit), Particle X, Evolve Med, Heal. They get a kit only where a working feature exists; otherwise art waits ("commission matching artwork if required").
- **Per-category layouts** (desktop / phone) are in each category README; e.g. Books reading plate 65-78% of width and hidden dock while reading; Manifest scrollable path-map with stacked path gates; Scopes one perspective at a time on phones; Codex swipe gallery with visible arrows; Heal botanical leaf/petal pieces (not hard crystals); My Space six facets (Library, Profile, Credits, Preferences, Subscription, Privacy).
- **Acceptance widths expanded:** 280, 320, 360, 390, 430, 768, 1024, 1200, 1440, 1920, 2560, portrait and landscape, 200% zoom, keyboard, long Albanian/English/mixed-script content.
- **Asset budget:** WebP variants total about 21 MB (PNG masters 39 MB are not committed). Ingest per category as it is built, use srcset by rendered width x DPR, no fake upscaling.
- **Acoustic (requested by the founder):** each workplace has a synthesized voice (root, scale, timbre, decay) in `glass-audio.ts`: sapphire glass for HyperX/Scopes, electric lydian for Quantum, soft low hall for Akashic/Books, metallic coil for Invent, airy moonlit for InDream, plucked harmonic strings for Aether and Manifest, warm circle for Gathering, pearl for My Space. Plays only after the visitor's tap (arrival, piece chosen), only with the sound switch on, never loops or autoplays. Implemented in 35eaea5f with unit tests.

### Founder decisions (2026-12-04 18:59)
1. **Profile shard: approved at the top-left of the main mosaic.** This is the one deliberate exception to "outside mosaic untouched"; the mosaic image and every other hit region stay unchanged.
2. **Fusion: use the previous fusion structure we already have** (the existing HyperX nine-lens fusion, `HyperXFusion.tsx`), wearing the supplied Fusion art. No new backend. Desktop only (>= 1200px, fine pointer) as the pack specifies. System has no existing structure, so it waits.
3. **Heal, Evolve Med, Particle X, Art are separate categories**, each with its own fragmentation, design, use and function. Each is bound to its current workspace (HealX, EvolveMed, ParticleX, ArtX/InDream) as its working core and keeps its own distinct geometry; they are not folded into other kits.
4. **Hover acoustic:** fragments inside a workplace whisper in that workplace's own voice, distinct from the main mirror's shared glass (69161068).

### Founder direction (2026-12-04 19:02)
- **Acoustic:** the main mosaic keeps its original glass sound. Inside each category, hovering fragments gives a subtle, short, non-disruptive variation tied to its atmosphere, always under the existing sound preference. Voices exist for: Invent (metallic lab), Aether (harp), Heal (soft botanical), Quantum and Particle X (distinct electronic/crystalline), Books and Akashic (warm spacious library), Art (delicate artistic), Manifest (immersive simulation-like shimmer), Evolve Med, System, Mirror, Scopes, Codex, Gathering, My Space.
- **Fusion:** the existing nine-lens HyperX Fusion (`HyperXFusion.tsx`) is mounted in the new giant desktop Fusion fragment with its intelligence and function untouched.
- **System:** a new desktop workspace, specified in `system-workspace-spec.md`; inactive until its real mechanism is built and verified. HyperX (discover/challenge), Fusion (connect/synthesise), System (analyse/model/improve organisations) stay distinct.
- **Sovereignty:** HealX, EvolveMed, ParticleX, Quantum, ArtX and InDream are independent categories with their own identity, geometry, tools, intelligence and purpose. HyperX supplies the technical mechanism only; no recoloured copies.
- **Profile** top-left is the approved exception to the untouched mosaic.
- **Preserve** the latest Book engine, the Invisible Guardian and all working functionality.
- **Delivery:** continue locally, consolidate, one coordinated push for verification when the next milestone is ready.

### Crystal Workspace packs: Books, Akashic, Aether Music (2026-12-04 19:26; supersede earlier visual instructions for these three)
Implemented on the verified mechanism, each as its own environment:
- **Jewel pieces + petal geometry.** The finished jewel art (WebP only) is the fragment itself; outlines are measured from alpha (`scripts/gen-crystal-art.py` -> `crystal-art.ts`). `crystal-compose.ts` gained a petal arrangement: one row under the reading plate on phones, margins either side on wide screens, hidden in immersive mode; the plate keeps the rest. HyperX/Quantum geometry is untouched.
- **Real actions only.** `workspace-actions.ts`: each workspace publishes its own existing handlers while open; a jewel appears only for a registered action; no handler, no fragment. Akashic: Visualize (same visualization engine, only on tap), Copy, Share, Listen. Books: Library (the shelf), Create book (focus the composer / back from the reader), Narration and Structure (reader only). Aether Music: Compose (focus the composer), Player (the one audio element), Library (the shelf), Track details (the more-menu), Export (the existing download). Reader and Progress (Books) stay hidden: there is no existing handler for them.
- **Preserved:** Book engine, jobs, credits and Invisible Guardian untouched (UI handlers only); Akashic fair-use policy and routes; the one Aether audio owner; no hover playback. In-plate copy/share/listen duplicates hide under the crystal only.
- **Gate:** the three kits are enabled on the verification branch only; production stays as deployed until CI and the founder's device review pass.

#### Artistic correction (2026-12-04 19:48) — the layout diagrams are placement guides, not the artwork
The original Mirror mosaic is the standard: edge-to-edge shards, one continuous atmosphere. Implemented: jewels enlarged until their edges slide under the plate's rim (no gaps) and meet each other; the workplace's own scene extends softly across the whole composition (no empty frame, no flat panel); the reading surface is a translucent ivory crystal (backdrop blur over the atmosphere) instead of an opaque panel, with ink contrast kept >= 4.5:1; opaque cards inside the crystal become soft glass. Each workplace has its own arrangement: Akashic "flank" (a sanctuary: plate between two interlocked stacks), Books "spine" (a column of spines beside a wide reader), Aether Music "band" (a wide stage with a row of pieces locked beneath it).
