import data from "./universe.json";

/* THE ILLUSTRATED UNIVERSE (2026-12-09) — the one source of truth for the mosaic and its rooms.
   universe.json is generated from the founder's "ReflectMe Illustrated Universe" packages:
   the Mosaic manifest (polygons) and each room's room.json (theme, sections, actions). */

export interface Fragment {
  id: string;
  label: string;
  route: string;
  description: string;
  room: string | null;
  box: [number, number, number, number] | null;
  polygon: [number, number][] | null;
  alias: boolean;
}
export interface RoomAction { label: string; effect: string }
export interface RoomSection { id: string; name: string; layout: string | null; fields: string[]; actions: RoomAction[]; scene: string }
export interface Room {
  id: string;
  name: string;
  route: string;
  theme: { background: string; panel: string; accent: string; trim: string };
  identity: string;
  hero: string;
  sections: RoomSection[];
}

export const FRAGMENTS = data.fragments as Fragment[];
export const ROOMS = data.rooms as unknown as Record<string, Room>;
export const ROOM_LIST = Object.values(ROOMS);
export const roomByRoute = (slug: string): Room | undefined => ROOM_LIST.find((r) => r.route === `/${slug}`);
/** canvas pieces (everything that has a traced polygon); InDream lives in the native list */
export const MOSAIC_PIECES = FRAGMENTS.filter((f) => f.box && f.polygon);
/** the visible native list: every distinct category (Mirror OS is only an alias of Mirror) */
export const LIST_ENTRIES = FRAGMENTS.filter((f) => !f.alias);
export const ROUTE_SLUGS = ROOM_LIST.map((r) => r.route.slice(1));
