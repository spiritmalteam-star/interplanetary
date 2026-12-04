# The crystal mechanism (reusable foundation for every workplace)

**Permanent principle: the crystal adapts to the content, not the content to the crystal.**

1. **Content leads.** The working window (live room or open tool) is sized first; the art is drawn around it.
2. **Segmented frame.** Each kit's `rim-main.webp` is nine-sliced (four fixed corners + four stretching edges). The slice scale (`rimScale` in `CrystalStudio.tsx`) follows the plate that the content can spare, so a phone gets a slim crystal and a desktop a deep one. Art stays photorealistic: it is only scaled, never redrawn.
3. **Opening from the art.** `crystal-geometry.ts` holds each piece's inner opening; `windowGeom` maps it through the same nine-slice, so the clip polygon and the PNG agree to the pixel.
4. **Overlay, not backdrop.** The rim sits above the content with `pointer-events: none`, `aria-hidden`; the window keeps native scroll, selection, typing, touch.
5. **Legacy walls stand down** (`.cs-win` rules in `globals.css`): no opaque rectangles, no width caps, no page-yield on touch.
6. **Mobile:** vertical reassembly (`compose`), fragments beneath the plate, an immersive-reading hand that tucks them away, and automatic focus mode while the soft keyboard is open (the studio follows `visualViewport`).
7. **Touch:** 44px minimum on coarse pointers; probes use real taps — no forced clicks.
8. **Outside mosaic is never touched.**

Per-category identity lives in the kit art, `GEO`, `BINDINGS` and arrangement variants; the mechanism above is shared.

---

## Extensions learned while rebuilding every world (CLAUDE-41)

### Arrangements (`crystal-compose.ts`, `Kit.arrange`)
A kit chooses how its fragments stand around the working window. All are pure functions of the viewport (`compose(kit, W, H)`), unit-tested in `tests/unit/crystal-compose.test.mjs`; tall/phone viewports always fall back to the vertical reassembly (`isTall`).

| `arrange` | Shape | Used by |
|---|---|---|
| `flank` / `spine` / `band` | stones beside, down, or under the plate | HyperX, Quantum, Akashic, Books, Aether |
| `orbit` | stones circle the plate | Interplanetary observatory |
| `lab` | a drafting table with a coil of instruments | Invent |
| `gallery` | a picture rail of windows above a wide plate | ArtX · InDream atelier |

A new world never reuses another world's layout: add an arrangement (or a new geometry) rather than recolouring one.

### The ring decides how much of the window the room can use
`windowGeom` returns the largest rectangle inside the ring's inner polygon. A ring with a slanted opening wastes window area (the Codex ring wasted ~40%: `padY` 127). Before assigning a ring to a world, run `scratchpad/wg.mjs`-style geometry (`windowGeom(GEO[kit].main, W, H, sc)`) and compare the pad values. The probes now report `room_fill_pct` (room size ÷ open window) — a room under ~90% on desktop is a geometry bug, not a content problem. Known: the `mirror` kit's ring has `padY` ≈ 198 and must be swapped when the Mirror category is built.

### Real actions only (`workspace-actions.ts`)
A stone exists only for an action a room has registered with `usePublishActions(kit, { id: { run, disabled, busy, active } })`; `tool-board.ts` binds stone *n* to the *n*-th id. A disabled action stays dimmed, an absent one has no stone. Nothing is simulated, nothing plays on hover. When a room publishes from inside a sub-component (Aether's player), the stone only exists while that component is mounted — publish from the room root if a stone must be reachable before a sub-state exists.

### Each world has its own glass
Per-kit `--cs-mist / --cs-ink / --cs-soft` on `.cs-frame[data-kit=…]` set the window's own atmosphere. Rooms must **not** paint solid backgrounds (`.ob-root[data-worn="true"]{background:none}` pattern): the window already carries the world's light. Rooms read `[data-crystal-room]` tokens (`--rm-glass`, `--rm-ink`, `--rm-line`, `--rm-glow`) and the shared `.rm-pill / .rm-chip` hands; legacy children still read `--foreground`, `--muted-foreground`, `--hairline`, `--glass-bg`, which each room root redefines.

### Room contract (what "complete" means for a world)
1. Every functional state — empty, composing, working/generating, result, saved/library, long content, error — lives inside the crystal (no modal dialogs, no conventional floating panels, no old header bar).
2. Fixtures prove it: probes seed saved content (a long book, a long transmission, saved tracks) and intercept every engine at the network edge; no credit is ever spent.
3. 44px touch targets, no horizontal overflow, readable translations (strings fall back to English until translated), reduced motion respected, AA contrast.
4. The Back fragment (tool 0, `data-tool="room"`) and the Profile shard are preserved; the main mosaic stays untouched.
