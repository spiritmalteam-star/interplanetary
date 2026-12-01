import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { isAdminRequest } from "@/lib/server/admin";
import { percentile } from "@/lib/server/perf-beacon";

/* GET /api/admin/founder/performance?days=7 — founder-only (404 to everyone else).
   Real-device sessions from PerfSession. Counts are exact (DB aggregation); percentiles
   come from the most recent SAMPLE rows and say so. Empty = "no sessions recorded",
   never zero-filled. */
export const dynamic = "force-dynamic";
const NO_STORE = { "cache-control": "private, no-store" };
const SAMPLE = 3000;

export async function GET(req: NextRequest) {
  if (!(await isAdminRequest(req))) return NextResponse.json({ error: "Not found" }, { status: 404, headers: NO_STORE });
  const days = Math.min(30, Math.max(1, Number(new URL(req.url).searchParams.get("days")) || 7));
  const since = new Date(Date.now() - days * 86_400_000);
  const where = { receivedAt: { gte: since } };
  const [counts, rows, first] = await Promise.all([
    db.perfSession.groupBy({ by: ["deviceClass", "kind", "visibleAtEnd"], where, _count: { _all: true } }),
    db.perfSession.findMany({ where, orderBy: { receivedAt: "desc" }, take: SAMPLE, select: { deviceClass: true, kind: true, longTaskWorstMs: true, lagMaxMs: true, memoryMb: true, lcpMs: true, inpMs: true, jsErrors: true, streamsStarted: true, streamsInterrupted: true, durationMs: true, route: true, visibleAtEnd: true, receivedAt: true } }),
    db.perfSession.findFirst({ orderBy: { receivedAt: "asc" }, select: { receivedAt: true } }),
  ]);
  const classes = [...new Set(counts.map((c) => c.deviceClass))].sort();
  const nums = (xs: (number | null)[]) => xs.filter((x): x is number => x !== null);
  const byClass = classes.map((dc) => {
    const c = counts.filter((x) => x.deviceClass === dc);
    const n = (kind: string, vis?: boolean) => c.filter((x) => x.kind === kind && (vis === undefined || x.visibleAtEnd === vis)).reduce((a, x) => a + x._count._all, 0);
    const r = rows.filter((x) => x.deviceClass === dc);
    const sum = (f: (x: (typeof rows)[number]) => number | null) => nums(r.map(f)).reduce((a, b) => a + b, 0);
    return {
      deviceClass: dc,
      sessionsEnded: n("end"),
      abnormalForeground: n("abnormal", true), // heartbeat stopped while the tab was visible: freeze or crash signature
      abnormalBackground: n("abnormal", false), // stopped while hidden: usually the OS reclaiming a background tab
      sampleSize: r.length,
      longTaskWorstMs: { p50: percentile(nums(r.map((x) => x.longTaskWorstMs)), 50), p95: percentile(nums(r.map((x) => x.longTaskWorstMs)), 95) },
      eventLoopLagMaxMs: { p95: percentile(nums(r.map((x) => x.lagMaxMs)), 95) },
      memoryMb: { p50: percentile(nums(r.map((x) => x.memoryMb)), 50), p95: percentile(nums(r.map((x) => x.memoryMb)), 95) },
      lcpMs: { p75: percentile(nums(r.map((x) => x.lcpMs)), 75) },
      inpMs: { p75: percentile(nums(r.map((x) => x.inpMs)), 75) },
      jsErrors: sum((x) => x.jsErrors),
      streams: { started: sum((x) => x.streamsStarted), interrupted: sum((x) => x.streamsInterrupted) },
    };
  });
  const freezeSignatures = rows.filter((r) => r.kind === "abnormal" && r.visibleAtEnd === true).slice(0, 15).map((r) => ({ at: r.receivedAt, deviceClass: r.deviceClass, route: r.route, sessionMs: r.durationMs, memoryMb: r.memoryMb, longTaskWorstMs: r.longTaskWorstMs, lagMaxMs: r.lagMaxMs }));
  return NextResponse.json(
    {
      source: "PerfSession (anonymous real-device beacons: numbers only, 30-day retention)",
      rangeDays: days,
      recordingSince: first?.receivedAt ?? null,
      status: rows.length ? "measured" : "unavailable",
      note: rows.length ? `Percentiles are computed from the latest ${rows.length} sessions in range.` : "No real-device sessions have been recorded yet in this range.",
      byClass,
      freezeSignatures,
    },
    { headers: NO_STORE }
  );
}
