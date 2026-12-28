"use client";

/* ------------------------------------------------------------------ */
/*  PERF BEACON — the house learns how it ran on a real phone.         */
/*                                                                     */
/*  · A light heartbeat (every 2 s, only while the tab is visible)     */
/*    keeps a tiny record in localStorage: when it last beat, whether  */
/*    the tab was visible, and the worst numbers so far.               */
/*  · A clean exit (pagehide) marks the record clean and sends ONE     */
/*    "end" beacon with aggregate numbers.                             */
/*  · If a later load finds a record whose heartbeat stopped > 30 s    */
/*    ago without a clean exit, that session ended abnormally; it is   */
/*    reported once as "abnormal" with visibleAtEnd — a visible tab    */
/*    that simply stopped is the signature of a freeze or crash.       */
/*  Numbers only: no content, no user id, no URL beyond a short route  */
/*  token. Failures are swallowed — this can never affect the page.    */
/* ------------------------------------------------------------------ */

import { lastStep, type LastStep } from "@/lib/journey";
import { perfSnapshot } from "@/lib/perf-telemetry";

const PREFIX = "rm_hb:";
const STALE_MS = 30_000;
const BEAT_MS = 2_000;
const ENDPOINT = "/api/perf-beacon";

interface Heart {
  sid: string;
  start: number;
  t: number;
  visible: boolean;
  clean: boolean;
  route: string;
  lagMax: number;
  snap: ReturnType<typeof perfSnapshot> | null;
  device: Device;
  left?: LastStep;
}
interface Device { mobile: boolean; browser: string; cores: number | null; memory: number | null; vw: number }

let booted = false;
let leftSent = false; // a page kept by the browser and left again is one leaving, not two
let sid = "";
let startedAt = 0;
let lagMax = 0;
let last = 0;
let timer: number | null = null;

const rid = () => Math.random().toString(36).slice(2, 12);
const routeToken = () => {
  try { return (location.pathname.split("/")[1] || "home").slice(0, 24); } catch { return "home"; }
};
function device(): Device {
  const ua = typeof navigator !== "undefined" ? navigator.userAgent : "";
  const browser = /SamsungBrowser/i.test(ua) ? "samsung" : /Edg\//i.test(ua) ? "edge" : /Firefox|FxiOS/i.test(ua) ? "firefox" : /Chrome|CriOS/i.test(ua) ? "chrome" : /Safari/i.test(ua) ? "safari" : "other";
  const nav = navigator as Navigator & { deviceMemory?: number };
  return { mobile: /Mobi|Android|iPhone|iPad/i.test(ua), browser, cores: navigator.hardwareConcurrency || null, memory: typeof nav.deviceMemory === "number" ? nav.deviceMemory : null, vw: window.innerWidth };
}
const read = (k: string): Heart | null => { try { return JSON.parse(localStorage.getItem(k) ?? "null") as Heart | null; } catch { return null; } };
const write = (h: Heart) => { try { localStorage.setItem(PREFIX + h.sid, JSON.stringify(h)); } catch { /* storage unavailable: the beacon degrades to nothing */ } };

function payload(kind: "end" | "abnormal", h: Heart) {
  const s = h.snap;
  return {
    v: 1, kind, visibleAtEnd: h.visible, route: h.route, durationMs: Math.max(0, h.t - h.start), device: h.device,
    vitals: { lcp: s?.webVitals.lcpMs ?? null, cls: s?.webVitals.cls ?? null, inp: s?.webVitals.inpMs ?? null },
    longTasks: { count: s?.longTasks.count ?? null, worstMs: s?.longTasks.worstMs ?? null },
    lagMaxMs: h.lagMax, jsErrors: s?.jsErrors ?? null, memoryMb: s?.memoryMb ?? null,
    streams: { started: s?.streams.started ?? null, interrupted: s?.streams.interrupted ?? null }, hiddenCount: s?.lifecycle.hiddenCount ?? null, left: h.left,
  };
}
function send(body: unknown) {
  try {
    const text = JSON.stringify(body);
    if (navigator.sendBeacon && navigator.sendBeacon(ENDPOINT, new Blob([text], { type: "text/plain" }))) return;
    void fetch(ENDPOINT, { method: "POST", body: text, keepalive: true, headers: { "content-type": "text/plain" } }).catch(() => undefined);
  } catch { /* never interrupt */ }
}
const heart = (clean: boolean): Heart => ({ sid, start: startedAt, t: Date.now(), visible: document.visibilityState === "visible", clean, route: routeToken(), lagMax, snap: perfSnapshot(), device: device(), left: leftSent ? undefined : lastStep() });

function beat() {
  const now = performance.now();
  if (last) lagMax = Math.max(lagMax, Math.round(now - last - BEAT_MS));
  last = now;
  write(heart(false));
}
function startBeating() { if (timer === null) { last = 0; timer = window.setInterval(beat, BEAT_MS); beat(); } }
function stopBeating() { if (timer !== null) { window.clearInterval(timer); timer = null; } }

export function bootPerfBeacon(): void {
  if (booted || typeof window === "undefined") return;
  booted = true;
  try {
    sid = rid(); startedAt = Date.now();
    /* sessions that stopped beating without a clean exit: report once, then forget */
    for (let i = localStorage.length - 1; i >= 0; i--) {
      const k = localStorage.key(i);
      if (!k || !k.startsWith(PREFIX) || k === PREFIX + sid) continue;
      const h = read(k);
      if (!h) { localStorage.removeItem(k); continue; }
      if (h.clean) { localStorage.removeItem(k); continue; }
      if (Date.now() - h.t > STALE_MS) { send(payload("abnormal", h)); localStorage.removeItem(k); }
    }
    if (document.visibilityState === "visible") startBeating();
    document.addEventListener("visibilitychange", () => {
      if (document.visibilityState === "visible") startBeating();
      else { stopBeating(); write(heart(false)); }
    }, { passive: true });
    window.addEventListener("pagehide", () => {
      stopBeating();
      const h = heart(true);
      write(h);
      send(payload("end", h));
      leftSent = true;
    });
  } catch { /* storage blocked or unsupported: no beacon, no harm */ }
}
