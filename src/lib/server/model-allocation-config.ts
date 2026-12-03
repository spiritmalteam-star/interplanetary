import { db } from "@/lib/db";
import { parseAllocationOverrides, setAllocationOverrides } from "@/lib/model-allocation";

const TTL_MS = 60_000;
let loadedAt = 0;
let inflight: Promise<void> | null = null;

/** Loads the founder's allocation overrides (PlatformConfig
    `model_allocation`) at most once a minute per instance. If the read
    fails the last known table stays in force — routing never breaks and
    no redeploy is needed to change an assignment. */
export function refreshAllocationOverrides(): Promise<void> {
  if (Date.now() - loadedAt < TTL_MS) return Promise.resolve();
  if (inflight) return inflight;
  inflight = (async () => {
    try {
      const row = await db.platformConfig.findUnique({ where: { key: "model_allocation" } });
      setAllocationOverrides(parseAllocationOverrides(row?.value ?? null));
    } catch {
      /* keep the last known table */
    } finally {
      loadedAt = Date.now();
      inflight = null;
    }
  })();
  return inflight;
}
