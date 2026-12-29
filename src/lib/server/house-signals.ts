import { closedDoor, readSignal, restingNow, signalFrom, type HouseSignals, type Signal, type Sky } from "./house-signals-core";

/* THE HOUSE'S SIGNALS (founder, 2026-12-26: "let know when something can't be created … when the Mirror is resting").
   Each refused or answered provider call leaves one small note, shared by every server (PlatformConfig, no new table).
   Nothing about a visitor or their words is kept. A note that cannot be written never disturbs an answer. */

const KEY = { makers: "house_signal_makers", mirror: "house_signal_mirror", lead: "house_signal_lead" } as const;
type Which = keyof typeof KEY;

let cache: { at: number; value: HouseSignals } | null = null;
const wrote: Record<Which, number> = { makers: 0, mirror: 0, lead: 0 };

export async function houseSignals(fresh = false): Promise<HouseSignals> {
  if (!fresh && cache && Date.now() - cache.at < 10_000) return cache.value;
  try {
    const { db } = await import("@/lib/db");
    const rows = await db.platformConfig.findMany({ where: { key: { in: [KEY.makers, KEY.mirror, KEY.lead] } } });
    const of = (k: string) => readSignal(rows.find((r) => r.key === k)?.value);
    cache = { at: Date.now(), value: { makers: of(KEY.makers), mirror: of(KEY.mirror), lead: of(KEY.lead) } };
    return cache.value;
  } catch {
    return cache?.value ?? { makers: null, mirror: null };
  }
}

async function put(which: Which, signal: Signal): Promise<void> {
  if (Date.now() - wrote[which] < 20_000) return; // a storm writes one note, not hundreds
  wrote[which] = Date.now();
  cache = { at: Date.now(), value: { ...(cache?.value ?? { makers: null, mirror: null }), [which]: signal } };
  try {
    const { db } = await import("@/lib/db");
    const value = { kind: signal.kind, at: signal.at };
    await db.platformConfig.upsert({ where: { key: KEY[which] }, create: { key: KEY[which], value, updatedBy: "system" }, update: { value, updatedBy: "system" } });
  } catch {
    wrote[which] = 0;
  }
}

export async function clearSignals(which: Which[] = ["makers", "mirror"]): Promise<void> {
  const { db } = await import("@/lib/db");
  await db.platformConfig.deleteMany({ where: { key: { in: which.map((w) => KEY[w]) } } });
  for (const w of which) wrote[w] = 0;
  cache = null;
}

/** a call failed for good (after its retries) */
export async function noteRefusal(sky: Sky, err: unknown): Promise<void> {
  const kind = signalFrom(sky, err instanceof Error ? err.message : String(err ?? ""));
  if (kind) await put(sky === "gemini" ? "makers" : "mirror", { kind, at: Date.now() });
}

/** a call answered: a sky that was marked as spent is open again (looks at the shared note at most every 10 s) */
export async function noteAnswered(sky: Sky): Promise<void> {
  const which: Which = sky === "gemini" ? "makers" : "mirror";
  const s = (await houseSignals())[which];
  if (s?.kind !== "spent") return;
  await clearSignals([which]).catch(() => undefined);
}

/** the paid Z.ai voice said its balance is spent (the free ones go on answering, so the Mirror itself is not resting) */
export const noteLeadSpent = (): Promise<void> => put("lead", { kind: "spent", at: Date.now() });

/** which writing voices are known to be closed right now; never holds an answer up */
export async function closedDoors(): Promise<{ gemini: boolean; lead: boolean }> {
  const s = await Promise.race([houseSignals(), new Promise<null>((r) => setTimeout(() => r(null), 250))]);
  return { gemini: closedDoor(s?.makers), lead: closedDoor(s?.lead) };
}

export async function makersResting(): Promise<boolean> {
  return restingNow(await houseSignals()).makers;
}

export const MAKERS_RESTING_CODE = "makers_resting";
export const MAKERS_RESTING_MESSAGE = "This can't be created at the moment. Nothing was charged. Writing with the Mirror still works.";
