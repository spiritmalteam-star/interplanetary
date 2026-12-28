/* PERF BEACON — pure sanitiser + aggregation helpers (no DB, no secrets).
   The browser sends numbers only; this clamps every field, drops anything
   unknown, and never accepts free text beyond a short route token. */

import { LAST_STEPS, type LastStep } from "../journey.ts";

export interface BeaconRow {
  kind: "end" | "abnormal";
  visibleAtEnd: boolean | null;
  deviceClass: string;
  cores: number | null;
  deviceMemoryGb: number | null;
  viewportW: number | null;
  route: string | null;
  durationMs: number | null;
  lcpMs: number | null;
  cls: number | null;
  inpMs: number | null;
  longTaskCount: number | null;
  longTaskWorstMs: number | null;
  lagMaxMs: number | null;
  jsErrors: number | null;
  memoryMb: number | null;
  streamsStarted: number | null;
  streamsInterrupted: number | null;
  hiddenCount: number | null;
}

const num = (v: unknown, max: number, round = true): number | null => {
  if (typeof v !== "number" || !Number.isFinite(v) || v < 0) return null;
  const c = Math.min(v, max);
  return round ? Math.round(c) : Math.round(c * 1000) / 1000;
};
const BROWSERS = new Set(["chrome", "safari", "firefox", "samsung", "edge", "other"]);

export function sanitizeBeacon(raw: unknown): BeaconRow | null {
  if (!raw || typeof raw !== "object") return null;
  const r = raw as Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any
  if (r.v !== 1) return null;
  if (r.kind !== "end" && r.kind !== "abnormal") return null;
  const dev = (r.device ?? {}) as Record<string, unknown>;
  const form = dev.mobile === true ? "mobile" : "desktop";
  const br = typeof dev.browser === "string" && BROWSERS.has(dev.browser) ? dev.browser : "other";
  const v = (r.vitals ?? {}) as Record<string, unknown>;
  const lt = (r.longTasks ?? {}) as Record<string, unknown>;
  const st = (r.streams ?? {}) as Record<string, unknown>;
  const route = typeof r.route === "string" ? r.route.replace(/[^a-z0-9_\-/]/gi, "").slice(0, 24) : null;
  return {
    kind: r.kind,
    visibleAtEnd: r.kind === "abnormal" && typeof r.visibleAtEnd === "boolean" ? r.visibleAtEnd : null,
    deviceClass: `${form}-${br}`,
    cores: num(dev.cores, 128),
    deviceMemoryGb: num(dev.memory, 512, false),
    viewportW: num(dev.vw, 10000),
    route: route || null,
    durationMs: num(r.durationMs, 7 * 86_400_000),
    lcpMs: num(v.lcp, 600_000),
    cls: num(v.cls, 100, false),
    inpMs: num(v.inp, 600_000),
    longTaskCount: num(lt.count, 1_000_000),
    longTaskWorstMs: num(lt.worstMs, 600_000),
    lagMaxMs: num(r.lagMaxMs, 600_000),
    jsErrors: num(r.jsErrors, 1_000_000),
    memoryMb: num(r.memoryMb, 100_000),
    streamsStarted: num(st.started, 1_000_000),
    streamsInterrupted: num(st.interrupted, 1_000_000),
    hiddenCount: num(r.hiddenCount, 1_000_000),
  };
}

/** the last thing that happened before the page was left — one of six words, or nothing */
export function leftAt(raw: unknown): LastStep | null {
  const v = (raw as { left?: unknown } | null)?.left;
  return LAST_STEPS.find((s) => s === v) ?? null;
}

/** nearest-rank percentile on an ascending-sortable list; null when empty (never zero) */
export function percentile(values: number[], p: number): number | null {
  const a = values.filter((x) => Number.isFinite(x)).sort((x, y) => x - y);
  if (a.length === 0) return null;
  const idx = Math.min(a.length - 1, Math.max(0, Math.ceil((p / 100) * a.length) - 1));
  return a[idx];
}
