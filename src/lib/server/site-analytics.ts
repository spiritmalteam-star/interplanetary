/* ------------------------------------------------------------------ */
/*  THE FOUNDER'S WINDOW ON THE HOUSE'S VISITS (founder, 2026-12-23).  */
/*  Read from Vercel Web Analytics (cookieless; no one is identified): */
/*  totals, days, countries, where visitors came from, pages, devices. */
/*  Only aggregates ever leave Vercel — never a visitor id, never an   */
/*  address. The token lives only in the server's environment.         */
/* ------------------------------------------------------------------ */

const API = "https://api.vercel.com/v1/query/web-analytics/visits";
/* the project and team are not secrets; the env may override them */
const PROJECT = () => process.env.WEB_ANALYTICS_PROJECT_ID || process.env.VERCEL_PROJECT_ID || "prj_eAZWRENbZgh1AIeNqCuKQd1riZG7";
const TEAM = () => process.env.WEB_ANALYTICS_TEAM_ID || "team_MynukD2tNEHbSrftvYhTvVuC";

export type Dim = "day" | "country" | "referrerHostname" | "requestPath" | "deviceType" | "browserName" | "osName";
export interface Row { label: string; visitors: number; pageviews: number }

const num = (v: unknown) => (typeof v === "number" && Number.isFinite(v) ? v : Number(v) || 0);

/** one aggregate row from Vercel → our plain row (only the dimension's value and the two counts are kept) */
export function toRow(r: Record<string, unknown>, dim: Dim): Row {
  const raw = dim === "day" ? r.timestamp ?? r.day : r[dim];
  const label = typeof raw === "string" && raw ? (dim === "day" ? raw.slice(0, 10) : raw) : dim === "referrerHostname" ? "Direct" : "Unknown";
  return { label, visitors: num(r.visitors), pageviews: num(r.pageviews ?? r.total ?? r.count) };
}

/** the period asked for, clamped to what makes sense */
export function period(daysRaw: unknown, now = Date.now()) {
  const days = [1, 7, 30, 90].includes(Number(daysRaw)) ? Number(daysRaw) : 7;
  return { days, since: new Date(now - days * 864e5).toISOString(), until: new Date(now).toISOString() };
}

async function call(path: string, q: Record<string, string>, token: string) {
  const u = new URL(`${API}/${path}`);
  for (const [k, v] of Object.entries({ projectId: PROJECT(), teamId: TEAM(), ...q })) u.searchParams.set(k, v);
  const r = await fetch(u, { headers: { Authorization: `Bearer ${token}` }, cache: "no-store", signal: AbortSignal.timeout(8000) });
  if (!r.ok) throw new Error(`vercel analytics ${r.status}`);
  return (await r.json()) as { data?: unknown };
}

export async function siteAnalytics(daysRaw: unknown) {
  const token = process.env.VERCEL_ACCESS_TOKEN || "";
  if (!token) return { configured: false as const };
  const p = period(daysRaw);
  const base = { since: p.since, until: p.until };
  const agg = async (dim: Dim, limit: number) => {
    const j = await call("aggregate", { ...base, by: dim, limit: String(limit) }, token);
    return (Array.isArray(j.data) ? (j.data as Record<string, unknown>[]) : []).map((r) => toRow(r, dim));
  };
  const [count, days, countries, referrers, pages, devices] = await Promise.all([
    call("count", base, token),
    agg("day", 100),
    agg("country", 20),
    agg("referrerHostname", 12),
    agg("requestPath", 15),
    agg("deviceType", 5),
  ]);
  const c = (count.data ?? {}) as { visitors?: unknown; pageviews?: unknown };
  return { configured: true as const, days: p.days, since: p.since, until: p.until, totals: { visitors: num(c.visitors), pageviews: num(c.pageviews) }, byDay: days, countries, referrers, pages, devices };
}
