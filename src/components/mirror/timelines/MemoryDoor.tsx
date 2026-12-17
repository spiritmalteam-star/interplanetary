"use client";

import dynamic from "next/dynamic";
import { useEffect, useState } from "react";
import { Sparkles } from "lucide-react";
import { useT } from "@/lib/i18n";
import { LANGUAGE_NAMES } from "@/lib/i18n/core";
import { useMiniMirrors } from "@/lib/mirror/mini-mirror-store";
import type { LivingScene, PhotoShot } from "@/lib/timelines/manifest";

/* the renderer and its HUD load only when the visitor enters */
const LivingTimeline = dynamic(() => import("./LivingTimeline").then((m) => m.LivingTimeline), { ssr: false });

const hash = (s: string) => {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return (h >>> 0).toString(36);
};

let flagAsk: Promise<boolean> | null = null;
const timelinesOpen = () =>
  (flagAsk ??= fetch("/api/timelines/flag", { cache: "no-store" })
    .then((r) => r.json())
    .then((d: { enabled?: boolean }) => !!d.enabled)
    .catch(() => false));

type SignedSpec = { spec: { scene: string; left: string; right: string; behind: string; ahead: string }; exp: number; sig: string };

/* photographic memories painted in this visit (several megabytes each: kept in memory, never in storage) */
const photoCache = new Map<string, LivingScene>();

async function paintOne(signed: SignedSpec, how?: { turn?: number; move?: "ahead"; from: string }): Promise<string> {
  const r = await fetch("/api/timelines/photo", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ ...signed, ...(how ?? {}) }),
  });
  const d = (await r.json().catch(() => ({}))) as { image?: string; error?: string };
  if (!r.ok || !d.image) throw new Error(d.error ?? "no photograph");
  return d.image;
}

/** a smaller JPEG of a photograph, to paint the next views from */
async function asJpeg(src: string): Promise<string> {
  const bmp = await createImageBitmap(await (await fetch(src)).blob());
  const scale = Math.min(1, 1024 / bmp.width);
  const cv = document.createElement("canvas");
  cv.width = Math.round(bmp.width * scale); cv.height = Math.round(bmp.height * scale);
  cv.getContext("2d")!.drawImage(bmp, 0, 0, cv.width, cv.height);
  bmp.close();
  return cv.toDataURL("image/jpeg", 0.86);
}

/**
 * each view as soon as it is painted (a view that fails is simply left out) — replayable, so re-entering the same memory
 * later brings every view again without painting anything twice
 */
function asReady(jobs: Promise<PhotoShot | null>[]): AsyncIterable<PhotoShot> {
  const got: PhotoShot[] = [];
  let left = jobs.length;
  const wake = new Set<() => void>();
  const ping = () => { for (const w of [...wake]) w(); wake.clear(); };
  for (const j of jobs) j.then((v) => { if (v) got.push(v); }, () => {}).finally(() => { left--; ping(); });
  return {
    async *[Symbol.asyncIterator]() {
      let i = 0;
      for (;;) {
        while (i < got.length) yield got[i++];
        if (left <= 0) return;
        await new Promise<void>((r) => wake.add(r));
      }
    },
  };
}

/**
 * the master photograph now (the visitor enters with it); then the whole circle around the arrival — 60° and 120° to each
 * side and behind, all turned from the master — and a second standing point 14 m ahead with its own views to the sides
 */
async function paintMemory(scene: LivingScene, signed: SignedSpec, status: (s: string) => void): Promise<LivingScene | null> {
  const [{ warmDepth }, { PHOTO_TURN, PHOTO_HFOV }] = await Promise.all([import("@/lib/timelines/photo/depth"), import("@/lib/timelines/photo/lift")]);
  try { warmDepth(); } catch { /* tried again when the depth is read */ }
  status("Painting the memory…");
  let master: string;
  try { master = await paintOne(signed); } catch { return null; }
  const deg = PHOTO_TURN / 60; // radians per degree, as the lens's turn is defined
  const masterJpeg = asJpeg(master);
  const shot = (src: string, turn: number, weight: number, at?: [number, number]): PhotoShot => ({ src, yaw: turn * deg, hfov: PHOTO_HFOV, weight, ...(at ? { at } : {}) });
  const turned = (turn: number, weight: number) => masterJpeg.then((from) => paintOne(signed, { turn, from })).then((src) => shot(src, turn, weight));
  const AHEAD: [number, number] = [0, -14];
  const aheadShot = masterJpeg.then((from) => paintOne(signed, { move: "ahead", from })).then((src) => shot(src, 0, 0.14, AHEAD));
  const aheadTurned = (turn: number) => aheadShot.then((a) => asJpeg(a.src)).then((from) => paintOne(signed, { turn, from })).then((src) => shot(src, turn, 0.08, AHEAD));
  const jobs: Promise<PhotoShot | null>[] = [turned(60, 0.1), turned(-60, 0.1), aheadShot, turned(120, 0.08), turned(-120, 0.08), turned(180, 0.08), aheadTurned(60), aheadTurned(-60)];
  return { ...scene, photo: { shots: [{ src: master, yaw: 0, hfov: PHOTO_HFOV, weight: 0.22 }], later: asReady(jobs) } };
}

/* ------------------------------------------------------------------ */
/*  ENTER THE MEMORY (Akashic, behind LIVING_TIMELINES).               */
/*  Under the Akashic conversation: the Mirror composes the scene the  */
/*  conversation speaks of, and the visitor walks into it. The thread  */
/*  is left exactly as it was; questions asked inside join it.         */
/* ------------------------------------------------------------------ */
export function MemoryDoor({ lang }: { lang: string }) {
  const t = useT();
  const thread = useMiniMirrors((s) => s.threads.akashic);
  const [allowed, setAllowed] = useState(false);
  const [composing, setComposing] = useState(false);
  const [scene, setScene] = useState<LivingScene | null>(null);
  const [painting, setPainting] = useState<string | null>(null);
  const [failure, setFailure] = useState<{ message: string; simplified: LivingScene | null } | null>(null);

  useEffect(() => {
    let alive = true;
    void timelinesOpen().then((ok) => alive && setAllowed(ok));
    return () => { alive = false; };
  }, []);

  const ready = (thread ?? []).some((x) => x.role === "mirror" && !x.failed && !x.pending && !x.hidden);

  /* while the visitor reads, the renderer is fetched quietly (code only — no question is asked of anyone), so entering does not wait for it */
  useEffect(() => {
    if (!allowed || !ready) return;
    const warm = () => { void import("./LivingTimeline"); void import("@/lib/timelines/engine"); };
    const w = window as Window & { requestIdleCallback?: (cb: () => void, o?: { timeout: number }) => number };
    if (w.requestIdleCallback) w.requestIdleCallback(warm, { timeout: 4000 });
    else setTimeout(warm, 1500);
  }, [allowed, ready]);
  if (!allowed || !ready) return null;

  const enter = async () => {
    if (composing) return;
    setComposing(true);
    /* a new experience begins in silence: the music waits until the visitor presses play again (founder, 2026-12-17) */
    void import("@/lib/orb/music-player-store").then((m) => m.useMusicPlayer.getState().pause());
    const context = (thread ?? [])
      .filter((x) => !x.failed && !x.pending && !x.hidden)
      .slice(-8)
      .map((x) => `${x.role === "you" ? "Visitor" : "Mirror"}: ${x.text}`)
      .join("\n\n");
    /* a memory already composed from this very conversation opens again without asking anyone */
    const key = `lm.scene.${hash(context)}`;
    const painted = photoCache.get(key);
    if (painted) { setScene(painted); setComposing(false); return; }
    try {
      const cached = sessionStorage.getItem(key);
      if (cached) {
        setScene(JSON.parse(cached) as LivingScene);
        setComposing(false);
        return;
      }
    } catch { /* no storage */ }
    const ctl = new AbortController();
    const timer = setTimeout(() => ctl.abort(), 40_000);
    setFailure(null);
    try {
      const r = await fetch("/api/timelines/compose", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ context, lang: LANGUAGE_NAMES[lang as keyof typeof LANGUAGE_NAMES] ?? "English" }),
        signal: ctl.signal,
      });
      const d = (await r.json()) as { status?: string; scene?: LivingScene; message?: string; simplified?: LivingScene | null; photo?: SignedSpec };
      if (d.status === "failed" || !d.scene) {
        // honest: the Mirror did not compose this world. The visitor chooses — try again, or a clearly labelled simplified preview
        setFailure({ message: d.message ?? "Unable to compose this scene.", simplified: d.simplified ?? null });
        return;
      }
      if (d.photo) {
        // a photographic memory: the master photograph first (the visitor enters as soon as it is here), the turned views after
        const withPhoto = await paintMemory(d.scene, d.photo, setPainting);
        if (withPhoto) { photoCache.set(key, withPhoto); setScene(withPhoto); return; }
        // the photograph could not be painted: the Mirror's built memory opens instead, and says so
        setScene({ ...d.scene, note: [d.scene.note, t("The photograph could not be painted; this is the Mirror's built memory.")].filter(Boolean).join(" ") });
        return;
      }
      setScene(d.scene);
      if (d.scene.origin === "composed") try { sessionStorage.setItem(key, JSON.stringify(d.scene)); } catch { /* full */ }
    } catch {
      // the line itself failed: the same honest choice, the preview raised here in the browser from the conversation's words
      const { planFromWords, directScene, seedOf } = await import("@/lib/timelines/director");
      const { validateManifest } = await import("@/lib/timelines/manifest");
      const { manifest, narration } = directScene(planFromWords(context, t("A living memory")), seedOf(context));
      const v = validateManifest(manifest);
      setFailure({
        message: "The Mirror could not be reached.",
        simplified: v.ok ? { origin: "simplified", manifest: v.manifest, narration, note: "A simplified preview, raised from the conversation's own words — not composed by the Mirror." } : null,
      });
    } finally {
      clearTimeout(timer);
      setComposing(false);
      setPainting(null);
    }
  };

  /* a question from inside joins the Akashic thread itself, carrying what the visitor was looking at */
  const askInside = async (q: string, about?: string): Promise<string | null> => {
    await useMiniMirrors.getState().ask("akashic", about ? `${q}\n\n(${t("Asked inside the memory")}: ${about})` : q, lang);
    const th = useMiniMirrors.getState().threads.akashic ?? [];
    const last = [...th].reverse().find((x) => x.role === "mirror" && !x.pending);
    return last && !last.failed ? last.text : null;
  };

  return (
    <>
      <button type="button" className="mm-proceed mm-memory" onClick={() => void enter()} disabled={composing} data-testid="mm-enter-memory">
        <Sparkles className="size-4" aria-hidden="true" />
        {composing ? t(painting ?? "Composing the memory…") : t("Enter the Memory")}
      </button>
      {failure && !composing && (
        <div className="mm-memory-failed" role="status" data-testid="mm-memory-failed">
          <p>{t(failure.message)} {t("Unable to compose this scene. Try again.")}</p>
          <div className="mm-memory-failed__row">
            <button type="button" className="mm-memory-failed__btn" onClick={() => void enter()}>{t("Try again")}</button>
            {failure.simplified && (
              <button type="button" className="mm-memory-failed__btn mm-memory-failed__btn--ghost" onClick={() => { setScene(failure.simplified); setFailure(null); }} data-testid="mm-open-simplified">
                {t("Open a simplified preview")}
              </button>
            )}
          </div>
        </div>
      )}
      {scene && <LivingTimeline scene={scene} lang={lang} onClose={() => setScene(null)} onAsk={askInside} />}
    </>
  );
}
