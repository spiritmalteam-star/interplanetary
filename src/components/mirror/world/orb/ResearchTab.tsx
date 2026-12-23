"use client";

import { useEffect, useRef, useState, type CSSProperties } from "react";
import { FileText } from "lucide-react";
import { useT } from "@/lib/i18n";
import { useMirror } from "@/lib/mirror-store";
import { useMiniMirrors } from "@/lib/mirror/mini-mirror-store";

/* HYPERX RESEARCH (founder, 2026-12-23) — a mini tab beside HyperX: the visitor names an area, chooses 5–20 pages and (only if they
   wish) visuals; HyperX writes a precise research document in the background, and when it is ready it is DOWNLOADED as a PDF —
   never opened on screen. The work keeps going if the visitor walks elsewhere; its id is kept on this device until it is saved. */

const KEEP = "rm.hyperx.research";
type Job = { id: string; status: string; progress: number; stage: string | null; error: string | null; title: string | null; ready: boolean };

function lastWords() {
  const thread = useMiniMirrors.getState().threads.hyperx ?? [];
  const you = [...thread].reverse().find((x) => x.role === "you" && x.text.trim())?.text ?? "";
  const mirror = [...thread].reverse().find((x) => x.role === "mirror" && !x.failed && x.text.trim())?.text ?? "";
  return { you: you.slice(0, 600), mirror: mirror.slice(0, 8000) };
}

export function ResearchTab({ accent }: { accent: string }) {
  const t = useT();
  const [open, setOpen] = useState(false);
  const [topic, setTopic] = useState("");
  const [pages, setPages] = useState(10);
  const [visuals, setVisuals] = useState(false);
  const [job, setJob] = useState<Job | null>(null);
  const [err, setErr] = useState("");
  const box = useRef<HTMLDivElement>(null);
  const saved = useRef<string | null>(null);

  /* a research still running from before (another visit, another page) is picked up again */
  useEffect(() => {
    let id: string | null = null;
    try { id = localStorage.getItem(KEEP); } catch { /* storage closed */ }
    if (id) void Promise.resolve().then(() => setJob({ id: id!, status: "running", progress: 0, stage: null, error: null, title: null, ready: false }));
  }, []);

  useEffect(() => {
    if (!open) return;
    const away = (e: PointerEvent) => box.current && !box.current.contains(e.target as Node) && setOpen(false);
    window.addEventListener("pointerdown", away);
    return () => window.removeEventListener("pointerdown", away);
  }, [open]);

  /* follow the work until it is ready, then save the file (download only) */
  useEffect(() => {
    if (!job || job.ready || job.status === "failed") return;
    const tick = window.setInterval(async () => {
      const r = await fetch(`/api/hyperx/research/${job.id}`, { cache: "no-store" }).catch(() => null);
      if (!r) return;
      if (r.status === 404) { try { localStorage.removeItem(KEEP); } catch { /* */ } setJob(null); return; }
      const j = (await r.json().catch(() => null)) as Job | null;
      if (!j) return;
      setJob({ ...j, id: job.id });
      if (j.ready && saved.current !== job.id) {
        saved.current = job.id;
        const a = document.createElement("a");
        a.href = `/api/hyperx/research/${job.id}?download=1`;
        a.rel = "noopener";
        a.download = "";
        document.body.appendChild(a);
        a.click();
        a.remove();
        try { localStorage.removeItem(KEEP); } catch { /* */ }
      }
      if (j.status === "failed") { try { localStorage.removeItem(KEEP); } catch { /* */ } }
    }, 3000);
    return () => window.clearInterval(tick);
  }, [job]);

  const start = async () => {
    setErr("");
    const { mirror } = lastWords();
    const r = await fetch("/api/hyperx/research", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ topic, context: mirror, language: useMirror.getState().language, pages, visuals }) }).catch(() => null);
    const j = r ? ((await r.json().catch(() => ({}))) as { id?: string; error?: string }) : {};
    if (!r || !r.ok || !j.id) { setErr(j.error ? t(j.error) : t("The research could not start just now. Please try again.")); return; }
    try { localStorage.setItem(KEEP, j.id); } catch { /* */ }
    setJob({ id: j.id, status: "running", progress: 3, stage: null, error: null, title: null, ready: false });
  };

  const openTab = () => {
    setOpen((o) => {
      if (!o && !topic) setTopic(lastWords().you);
      return !o;
    });
  };

  const running = !!job && !job.ready && job.status !== "failed";
  return (
    <div className="il-tg" ref={box} style={{ "--il-c": accent } as CSSProperties}>
      <button type="button" className="il-tg__orb" data-on={running || undefined} aria-expanded={open} aria-label={t("Research")} title={t("Research")} onClick={openTab} data-testid="hyperx-research">
        <FileText aria-hidden="true" />
      </button>
      {open && (
        <div className="il-tg__panel rs-panel" role="dialog" aria-label={t("Research")} data-testid="hyperx-research-panel">
          <p className="rs-title">{t("Research")}</p>
          {job && !job.ready && job.status !== "failed" ? (
            <div role="status" aria-live="polite">
              <p>{job.stage ? t(job.stage) : t("Starting the research…")}</p>
              <div className="rs-bar" aria-hidden="true"><span style={{ width: `${Math.max(4, job.progress)}%` }} /></div>
              <p className="rs-fine">{t("You can keep exploring — the PDF downloads by itself when it is ready.")}</p>
            </div>
          ) : (
            <>
              {job?.ready && <p className="rs-ok" role="status">{t("Your research PDF was downloaded.")} <a href={`/api/hyperx/research/${job.id}?download=1`} download>{t("Download again")}</a></p>}
              {job?.status === "failed" && <p className="rs-err" role="alert">{job.error ? t(job.error) : t("The research stopped before it finished. Please try again.")}</p>}
              <label className="rs-label" htmlFor="rs-topic">{t("The area you want researched")}</label>
              <textarea id="rs-topic" className="rs-topic" rows={3} maxLength={600} value={topic} onChange={(e) => setTopic(e.target.value)} placeholder={t("e.g. the Fermi paradox and the main proposed solutions")} />
              <label className="rs-label" htmlFor="rs-pages">{t("Length: about {n} pages", { n: pages })}</label>
              <input id="rs-pages" type="range" min={5} max={20} step={1} value={pages} onChange={(e) => setPages(Number(e.target.value))} />
              <label className="il-tg__row rs-row">
                <span>{t("Visuals")}</span>
                <input type="checkbox" checked={visuals} onChange={(e) => setVisuals(e.target.checked)} data-testid="hyperx-research-visuals" />
              </label>
              <p className="rs-fine">{t("A PDF to download — it is not shown on screen. Visuals add illustrations only when this is ticked.")}</p>
              {err && <p className="rs-err" role="alert">{err}</p>}
              <button type="button" className="rs-go" disabled={topic.trim().length < 4} onClick={() => { setJob(null); void start(); }} data-testid="hyperx-research-go">{t("Create research PDF")}</button>
            </>
          )}
        </div>
      )}
    </div>
  );
}
