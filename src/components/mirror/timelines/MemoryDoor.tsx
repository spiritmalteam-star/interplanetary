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
    const timer = setTimeout(() => ctl.abort(), 40_000);
    setFailure(null);
    try {
      const r = await fetch("/api/timelines/compose", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ context, lang: LANGUAGE_NAMES[lang as keyof typeof LANGUAGE_NAMES] ?? "English" }),
        signal: ctl.signal,
      });
      const d = (await r.json()) as { status?: string; scene?: LivingScene; message?: string; simplified?: LivingScene | null };
      if (d.status === "failed" || !d.scene) {
        // honest: the Mirror did not compose this world. The visitor chooses — try again, or a clearly labelled simplified preview
        setFailure({ message: d.message ?? "Unable to compose this scene.", simplified: d.simplified ?? null });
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
