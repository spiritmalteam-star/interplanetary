/* PUBLIC / PRIVATE — the safe-development law (founder, 2026-12-09).
   A world is PUBLIC only when its id is in LIVE_ROOMS, which happens only after it has passed its
   tests and received the founder's approval. Until then it exists only in Preview/Development
   builds (any Vercel env other than production): in production its fragment stays on the Mosaic
   as sealed art and its route does not exist. Opening a world = adding its id here, in its own PR. */

export const LIVE_ROOMS: ReadonlySet<string> = new Set<string>([]);

export const isProductionBuild = () => process.env.VERCEL_ENV === "production";

export const isOpen = (roomId: string | null | undefined): boolean =>
  !isProductionBuild() || (!!roomId && LIVE_ROOMS.has(roomId));
