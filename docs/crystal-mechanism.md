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
