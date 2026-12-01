/* Persistent interaction state — one mechanism. Values live per
   creation, in the visitor's own browser (instant, zero network);
   every write is guarded because storage can be closed. */
const KEY = "vessel:v1:";
const MAX_CREATIONS = 40;

export function loadVesselState(creationId: string): Record<string, Record<string, number | string | boolean>> {
  try {
    const raw = window.localStorage.getItem(KEY + creationId);
    const v = raw ? JSON.parse(raw) : {};
    return v && typeof v === "object" ? v : {};
  } catch {
    return {};
  }
}

export function saveVesselState(
  creationId: string,
  specKey: string,
  values: Record<string, number | string | boolean>
): void {
  try {
    const cur = loadVesselState(creationId);
    cur[specKey] = values;
    window.localStorage.setItem(KEY + creationId, JSON.stringify(cur));
    /* keep the shelf small: drop the oldest creations beyond the cap */
    const idx = JSON.parse(window.localStorage.getItem(KEY + "index") || "[]") as string[];
    const next = [creationId, ...idx.filter((i) => i !== creationId)];
    for (const old of next.slice(MAX_CREATIONS)) window.localStorage.removeItem(KEY + old);
    window.localStorage.setItem(KEY + "index", JSON.stringify(next.slice(0, MAX_CREATIONS)));
  } catch {
    /* storage closed — the instrument still works in memory */
  }
}
