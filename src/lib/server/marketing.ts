import { db } from "@/lib/db";
import { STARTER_ITEMS, STARTER_PLAN, type ContentItem, type ItemStatus } from "@/lib/marketing/starter";

/* ------------------------------------------------------------------ */
/*  THE MARKETING WORKSPACE (founder, 2026-12-17) — kept in            */
/*  PlatformConfig rows (no schema change, no migration):              */
/*   marketing_items    — the content (ideas → drafts → approved → …)  */
/*   marketing_settings — pause switch, autonomy level, connections    */
/*   marketing_log      — the last 300 actions, newest first           */
/*  Nothing is published from here until a platform is connected and   */
/*  the founder has approved the item (level 2) or authorised level 3. */
/* ------------------------------------------------------------------ */

export type Platform = "tiktok" | "instagram" | "youtube";
export interface Connection { status: "not_connected" | "connected" | "error"; account?: string; note?: string; at?: string }
export interface MarketingSettings {
  paused: boolean;
  /** 1 prepare for review · 2 publish approved items · 3 routine publishing (founder-authorised) */
  level: 1 | 2 | 3;
  connections: Record<Platform, Connection>;
}
export interface LogLine { at: string; who: string; what: string }

const DEFAULT_SETTINGS: MarketingSettings = {
  paused: false,
  level: 1,
  connections: {
    tiktok: { status: "not_connected", note: "Needs a TikTok developer app; public posts need TikTok's audit." },
    instagram: { status: "not_connected", note: "Needs a professional account and a Meta developer app (own account: no review)." },
    youtube: { status: "not_connected", note: "Needs a Google Cloud project; public uploads need YouTube's audit." },
  },
};

const STATUSES: ItemStatus[] = ["idea", "draft", "approved", "rejected", "produced", "scheduled", "published"];

async function readRow<T>(key: string, fallback: T): Promise<T> {
  const row = await db.platformConfig.findUnique({ where: { key } }).catch(() => null);
  return (row?.value as T | undefined) ?? fallback;
}
async function writeRow(key: string, value: unknown, by: string) {
  const v = value as never;
  await db.platformConfig.upsert({ where: { key }, create: { key, value: v, updatedBy: by }, update: { value: v, updatedBy: by } });
}

export async function marketingItems(): Promise<ContentItem[]> {
  const saved = await readRow<ContentItem[] | null>("marketing_items", null);
  return Array.isArray(saved) && saved.length ? saved : [...STARTER_ITEMS, ...STARTER_PLAN];
}

export async function marketingSettings(): Promise<MarketingSettings> {
  const s = await readRow<Partial<MarketingSettings>>("marketing_settings", {});
  return { ...DEFAULT_SETTINGS, ...s, connections: { ...DEFAULT_SETTINGS.connections, ...(s.connections ?? {}) } };
}

export async function marketingLog(): Promise<LogLine[]> {
  return readRow<LogLine[]>("marketing_log", []);
}

export async function logMarketing(who: string, what: string) {
  const log = await marketingLog();
  await writeRow("marketing_log", [{ at: new Date().toISOString(), who, what: what.slice(0, 300) }, ...log].slice(0, 300), who);
}

const EDITABLE = ["title", "hook", "caption", "cta", "note", "record", "day", "lang", "series"] as const;

export async function updateItem(by: string, id: string, patch: Record<string, unknown>): Promise<ContentItem | null> {
  const items = await marketingItems();
  const i = items.findIndex((x) => x.id === id);
  if (i < 0) return null;
  const next = { ...items[i] } as ContentItem & Record<string, unknown>;
  if (typeof patch.status === "string" && STATUSES.includes(patch.status as ItemStatus)) next.status = patch.status as ItemStatus;
  for (const k of EDITABLE) {
    const v = patch[k];
    if (k === "day" && typeof v === "number" && v >= 1 && v <= 366) next.day = Math.floor(v);
    else if (k === "lang" && (v === "en" || v === "sq")) next.lang = v;
    else if (k !== "day" && k !== "lang" && typeof v === "string") next[k] = v.slice(0, 2000);
  }
  if (Array.isArray(patch.scenes)) {
    next.scenes = (patch.scenes as unknown[]).slice(0, 12).map((s) => {
      const o = (s ?? {}) as Record<string, unknown>;
      const str = (x: unknown) => (typeof x === "string" ? x.slice(0, 600) : "");
      return { sec: str(o.sec), visual: str(o.visual), voice: str(o.voice), caption: str(o.caption) };
    });
  }
  items[i] = next;
  await writeRow("marketing_items", items, by);
  await logMarketing(by, `${id}: ${typeof patch.status === "string" ? `status → ${patch.status}` : "edited"}`);
  return next;
}

export async function addIdea(by: string, day: number, title: string, lang: "en" | "sq"): Promise<ContentItem> {
  const items = await marketingItems();
  const item: ContentItem = {
    id: `i${Date.now().toString(36)}`, day: Math.max(1, Math.min(366, Math.floor(day) || 1)), lang, series: "Founder idea", fragment: "ReflectMe", pillar: "story",
    platforms: ["tiktok", "instagram", "youtube_shorts"], seconds: 40, title: title.slice(0, 200), hook: "", scenes: [], cta: "", caption: "", hashtags: [],
    record: "", campaign: `idea-${Date.now().toString(36)}`, status: "idea",
  };
  await writeRow("marketing_items", [...items, item], by);
  await logMarketing(by, `idea added: ${item.title}`);
  return item;
}

export async function saveSettings(by: string, patch: Partial<MarketingSettings>): Promise<MarketingSettings> {
  const cur = await marketingSettings();
  const next: MarketingSettings = {
    paused: typeof patch.paused === "boolean" ? patch.paused : cur.paused,
    /* level 3 (routine publishing) is only ever set by the founder, here; it publishes nothing until a platform is connected */
    level: patch.level === 1 || patch.level === 2 || patch.level === 3 ? patch.level : cur.level,
    connections: cur.connections,
  };
  await writeRow("marketing_settings", next, by);
  if (next.paused !== cur.paused) await logMarketing(by, next.paused ? "EMERGENCY PAUSE on — nothing is prepared or published" : "pause lifted");
  if (next.level !== cur.level) await logMarketing(by, `autonomy level ${cur.level} → ${next.level}`);
  return next;
}

/* ---------------- what the campaigns brought (measured, not estimated) ---------------- */

export interface CampaignRow { campaign: string; source: string; visits: number; accounts: number; buyers: number; revenueMinor: number; currency: string }

export async function campaignResults(days = 30): Promise<{ rows: CampaignRow[]; since: string }> {
  const since = new Date(Date.now() - days * 86_400_000);
  const events = await db.systemEvent.findMany({
    where: { source: "marketing", createdAt: { gte: since } },
    select: { type: true, actorId: true, payload: true },
    take: 20_000,
  }).catch(() => [] as { type: string; actorId: string | null; payload: string }[]);
  const by = new Map<string, CampaignRow & { users: Set<string> }>();
  for (const e of events) {
    let p: { campaign?: string; source?: string } = {};
    try { p = JSON.parse(e.payload); } catch { /* skip */ }
    if (!p.campaign) continue;
    const row = by.get(p.campaign) ?? { campaign: p.campaign, source: p.source ?? "", visits: 0, accounts: 0, buyers: 0, revenueMinor: 0, currency: "EUR", users: new Set<string>() };
    if (e.type === "marketing.visit") row.visits += 1;
    if (e.type === "marketing.account" && e.actorId) { row.accounts += 1; row.users.add(e.actorId); }
    by.set(p.campaign, row);
  }
  /* purchases by people a campaign brought (captured payments, minus nothing estimated) */
  const allUsers = [...by.values()].flatMap((r) => [...r.users]);
  if (allUsers.length) {
    const paid = await db.paymentLedger.findMany({
      where: { userId: { in: allUsers }, status: { in: ["captured", "partially_refunded"] }, createdAt: { gte: since } },
      select: { userId: true, amountCents: true, currency: true },
    }).catch(() => [] as { userId: string | null; amountCents: number; currency: string }[]);
    for (const row of by.values()) {
      const mine = paid.filter((x) => x.userId && row.users.has(x.userId));
      row.buyers = new Set(mine.map((x) => x.userId)).size;
      row.revenueMinor = mine.reduce((a, x) => a + x.amountCents, 0);
      if (mine[0]) row.currency = mine[0].currency;
    }
  }
  const rows = [...by.values()].map(({ users: _u, ...r }) => r).sort((a, b) => b.visits - a.visits);
  return { rows, since: since.toISOString() };
}
