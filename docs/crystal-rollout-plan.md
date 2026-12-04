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
