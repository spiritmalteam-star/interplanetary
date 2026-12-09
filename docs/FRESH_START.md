# Fresh start — how the house is built now

The visit opens on the **mirror mosaic** (14 pieces). Every piece opens an **empty room**.
Rooms are rebuilt one at a time on top of this skeleton.

## Code map
- `src/app/page.tsx` → `src/components/fresh/FreshApp.tsx` (boot effects, overlays, mosaic).
- `src/components/mirror/landing/FragmentLayer.tsx` — the mosaic and worn-piece routing.
- `src/components/fresh/EmptyRoom.tsx` — the blank room (`data-testid="empty-room"`, Back = `fragment-back`).
- `src/lib/mirror/fragments.ts` — the 14 fragment ids, art, polygons. `fragment-store.ts` — open/active state.
- `src/lib/ai/index.ts` — the only AI layer: `generateText`, `generateImage` (Gemini first, Claude fallback).
- Kept shells: Profile, Account, Auth, Gathering, wallet/payments, admin, public pages (`/about`, `/faq`, …).

## Adding a room
1. Create the room component, e.g. `src/components/fresh/rooms/Quantum.tsx`.
2. Create `src/components/fresh/rooms.ts` mapping fragment id → component (lazy), and have `EmptyRoom`
   render `ROOMS[frag.id]` inside `empty-room-field` when present.
3. If it needs AI, add an API route under `src/app/api/<room>/route.ts` that calls `@/lib/ai`.
4. Add a check to `qa/mosaic_probe.py`.

## Tools
- `python3 scripts/fresh/graph.py check` — every import resolves; `orphans` — unreachable files.
- `node --test tests/unit/*.test.mjs` — unit tests.
- `python qa/mosaic_probe.py BASE OUT` — the mosaic, every room, the native list at four viewports.

## Env (Vercel)
Keep: `ANTHROPIC_API_KEY`, `GEMINI_API_KEY`, `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `AUTH_SECRET`, `DATABASE_URL`.
Everything else (Z.ai, memory A/B, Suno, bridge, backup passphrase) is obsolete.

## Public vs private (flags)
`src/lib/universe/flags.ts` — `LIVE_ROOMS` lists the worlds that are public. Production (`VERCEL_ENV=production`) serves a world's route and makes its fragment clickable only if its id is listed; Preview/Development builds open everything. Add an id in the PR that opens that world, after tests + founder approval.
