import { db } from "@/lib/db";
import { DEFAULT_ECONOMICS, parseEconomics, type EconomicConfig } from "@/lib/economics-core";

/* The founder's economics (PlatformConfig `economics`) — read at most
   once a minute per instance; if the read fails the last known config
   stays in force, so pricing can never break an operation. Enforcement
   of anything commercial is NOT decided here: this only supplies the
   numbers the shadow witness and (later) the verified billing use. */
const TTL_MS = 60_000;
let cfg: EconomicConfig = DEFAULT_ECONOMICS;
let loadedAt = 0;
let inflight: Promise<EconomicConfig> | null = null;

export function loadEconomics(): Promise<EconomicConfig> {
  if (Date.now() - loadedAt < TTL_MS) return Promise.resolve(cfg);
  if (inflight) return inflight;
  inflight = (async () => {
    try {
      const row = await db.platformConfig.findUnique({ where: { key: "economics" } });
      cfg = parseEconomics(row?.value ?? null);
    } catch {
      /* keep the last known config */
    } finally {
      loadedAt = Date.now();
      inflight = null;
    }
    return cfg;
  })();
  return inflight;
}
