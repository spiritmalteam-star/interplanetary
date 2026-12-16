"use client";

import dynamic from "next/dynamic";
import { useEffect, useState } from "react";
import { Sparkles } from "lucide-react";
import { useT } from "@/lib/i18n";
import { LANGUAGE_NAMES } from "@/lib/i18n/core";
import { useMiniMirrors } from "@/lib/mirror/mini-mirror-store";
import type { LivingScene } from "@/lib/timelines/manifest";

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
    const context = (thread ?? [])
      .filter((x) => !x.failed && !x.pending && !x.hidden)
      .slice(-8)
      .map((x) => `${x.role === "you" ? "Visitor" : "Mirror"}: ${x.text}`)
      .join("\n\n");
    /* a memory already composed from this very conversation opens again without asking anyone */
    const key = `lm.scene.${hash(context)}`;
    try {
      const cached = sessionStorage.getItem(key);
      if (cached) {
        setScene(JSON.parse(cached) as LivingScene);
        setComposing(false);
        return;
      }
    } catch { /* no storage */ }
    const ctl = new AbortController();
    const timer = setTimeout(() => ctl.abort(), 25_000);
    try {
      const r = await fetch("/api/timelines/compose", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ context, lang: LANGUAGE_NAMES[lang as keyof typeof LANGUAGE_NAMES] ?? "English" }),
        signal: ctl.signal,
      });
      const d = (await r.json()) as { scene?: LivingScene };
      if (!d.scene) throw new Error("no scene");
      setScene(d.scene);
      if (d.scene.origin === "composed") try { sessionStorage.setItem(key, JSON.stringify(d.scene)); } catch { /* full */ }
    } catch {
      /* the line failed: the scene is staged here, in the browser, from the conversation's own words — still this story */
      const { planFromWords, directScene, seedOf } = await import("@/lib/timelines/director");
      const { validateManifest } = await import("@/lib/timelines/manifest");
      const { manifest, narration } = directScene(planFromWords(context, t("A living memory")), seedOf(context));
      const v = validateManifest(manifest);
      if (v.ok) setScene({ origin: "composed", manifest: v.manifest, narration, note: t("The Mirror could not be reached, so this scene was raised from the conversation's own words.") });
      else {
        const { SAMPLE_SCENES } = await import("@/lib/timelines/samples");
        setScene({ ...SAMPLE_SCENES.harbor, note: t("The Mirror could not compose just now. Here is a sample memory instead.") });
      }
    } finally {
      clearTimeout(timer);
      setComposing(false);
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
        {composing ? t("Composing the memory…") : t("Enter the Memory")}
      </button>
      {scene && <LivingTimeline scene={scene} lang={lang} onClose={() => setScene(null)} onAsk={askInside} />}
    </>
  );
}
