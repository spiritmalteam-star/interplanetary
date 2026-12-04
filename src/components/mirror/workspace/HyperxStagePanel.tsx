"use client";

import { useMemo, useState } from "react";
import { useT } from "@/lib/i18n";
import { useLandingBridge } from "@/lib/mirror/landing-bridge";
import { useWorkspace, type BoardRun } from "@/lib/mirror/workspace-store";
import { parseFindings, stagePrompt, toneOf, trailMarkdown, type Finding, type StageKey } from "@/lib/mirror/hyperx-board";

/* A STAGE'S WORKING SURFACE — what this stage asks, what came back as
   findings, what has been carried forward. Every ask is spoken into the
   one landing conversation; every finding is read out of its answer. */

const PURPOSE: Record<StageKey, string> = {
  question: "Turn a hunch into questions that can actually be answered.",
  evidence: "What is known, how well, and on what basis.",
  hypotheses: "Competing explanations, side by side.",
  counterarguments: "The strongest objections to the leading views.",
  experiments: "Tests and observations that could tell the ideas apart.",
  trail: "Everything found so far, in one place you can keep.",
};

const ASK_LABEL: Record<StageKey, string> = {
  question: "Sharpen my question",
  evidence: "Gather the evidence",
  hypotheses: "Offer hypotheses",
  counterarguments: "Raise counterarguments",
  experiments: "Propose experiments",
  trail: "Ask HyperX to summarise",
};

export default function StagePanel({ stage, names, accent }: { stage: StageKey; names: Record<StageKey, string>; accent: string; order: StageKey[] }) {
  const t = useT();
  const { question, setQuestion, runs, carried, addRun, dropRun, carry, uncarry, open } = useWorkspace();
  const { turns, busy, speak } = useLandingBridge();
  const [tab, setTab] = useState<"board" | "carried">("board");
  const [copied, setCopied] = useState(false);

  const mine = runs.filter((r) => r.stage === stage);
  const answerOf = (r: BoardRun) => {
    const hit = turns.findIndex((x, i) => i >= Math.max(0, r.turn - 1) && x.q === r.prompt);
    return hit >= 0 ? turns[hit] : null;
  };

  const ask = () => {
    if (!speak || busy) return;
    if (stage !== "trail" && !question.trim()) return;
    const prompt = stagePrompt(stage, question || names.trail, carried);
    speak(prompt);
    addRun({ id: `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 5)}`, stage, prompt, turn: turns.length, question, at: Date.now() });
  };

  const trailRuns = useMemo(
    () =>
      runs.map((r) => {
        const a = answerOf(r);
        return { stage: r.stage, question: r.question, at: r.at, findings: a && !a.loading && !a.failed ? parseFindings(a.a) : [] };
      }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [runs, turns]
  );
  const md = useMemo(() => trailMarkdown(question, trailRuns.filter((r) => r.findings.length), carried, names), [question, trailRuns, carried, names]);

  const finding = (f: Finding, key: string) => {
    const tone = toneOf(f.tag);
    const id = `${stage}:${key}`;
    const kept = carried.some((c) => c.id === id);
    return (
      <li key={id} className="cw-finding" data-testid="cw-finding">
        {f.tag && <span className={`cw-tag cw-tag--${tone}`}>{f.tag}</span>}
        <p>{f.text}</p>
        <div className="cw-actions">
          <button type="button" className="cw-btn" aria-pressed={kept} onClick={() => (kept ? uncarry(id) : carry({ id, stage, text: f.text, tag: f.tag }))}>
            {kept ? t("Carried") : t("Carry forward")}
          </button>
          {stage === "question" && (
            <button type="button" className="cw-btn" onClick={() => setQuestion(f.text)}>{t("Use as working question")}</button>
          )}
          <button
            type="button"
            className="cw-btn"
            onClick={() => {
              if (!speak) return;
              speak(`Go deeper on: ${f.text}`);
              open("chat");
            }}
          >
            {t("Take into conversation")}
          </button>
        </div>
      </li>
    );
  };

  return (
    <section
      data-testid="cw-panel"
      data-stage={stage}
      aria-label={t(names[stage])}
      className="cw-panel pointer-events-auto absolute inset-x-1.5 bottom-1.5"
      style={{ top: 58, ["--cw-accent" as string]: accent }}
    >
      <header className="cw-panel__head">
        <h2>{t(names[stage])}</h2>
        <p>{t(PURPOSE[stage])}</p>
        <label className="cw-q">
          <span>{t("Working question")}</span>
          <textarea
            data-testid="cw-question"
            rows={2}
            value={question}
            onChange={(e) => setQuestion(e.target.value)}
            placeholder={t("What are you trying to find out?")}
            maxLength={1200}
          />
        </label>
        <div className="cw-tabs" role="tablist">
          <button type="button" role="tab" aria-selected={tab === "board"} onClick={() => setTab("board")}>{t("Board")}</button>
          <button type="button" role="tab" aria-selected={tab === "carried"} onClick={() => setTab("carried")}>{t("Carried")} ({carried.length})</button>
        </div>
      </header>

      <div className="cw-panel__body">
        <div className="cw-work" data-hidden={tab !== "board"}>
          <button
            type="button"
            data-testid="cw-run"
            className="cw-run"
            disabled={!speak || busy || (stage !== "trail" && !question.trim())}
            onClick={ask}
          >
            {busy ? t("HyperX is answering…") : t(ASK_LABEL[stage])}
          </button>
          {!speak && <p className="cw-note">{t("The conversation isn't ready yet.")}</p>}

          {stage === "trail" && (
            <div className="cw-trail">
              <pre data-testid="cw-trail-md">{md}</pre>
              <div className="cw-actions">
                <button
                  type="button"
                  className="cw-btn"
                  onClick={async () => {
                    try {
                      await navigator.clipboard.writeText(md);
                      setCopied(true);
                      window.setTimeout(() => setCopied(false), 1600);
                    } catch {
                      /* clipboard closed */
                    }
                  }}
                >
                  {copied ? t("Copied") : t("Copy")}
                </button>
                <button
                  type="button"
                  className="cw-btn"
                  onClick={() => {
                    const a = document.createElement("a");
                    a.href = URL.createObjectURL(new Blob([md], { type: "text/markdown" }));
                    a.download = "research-trail.md";
                    a.click();
                    URL.revokeObjectURL(a.href);
                  }}
                >
                  {t("Download")}
                </button>
              </div>
            </div>
          )}

          {mine.length === 0 && stage !== "trail" && <p className="cw-note">{t("Nothing asked in this stage yet.")}</p>}
          {[...mine].reverse().map((r) => {
            const a = answerOf(r);
            const findings = a && !a.loading && !a.failed ? parseFindings(a.a) : [];
            return (
              <article key={r.id} className="cw-run-card" data-testid="cw-run-card">
                {!a || a.loading ? (
                  <p className="cw-note" role="status">{t("HyperX is thinking…")}</p>
                ) : a.failed ? (
                  <p className="cw-note" role="alert">{a.errMessage || t("That didn't go through.")}</p>
                ) : !a.a.trim() ? (
                  <p className="cw-note" role="alert">{t("No answer came back for this ask. Try it again.")}</p>
                ) : findings.length ? (
                  <ul>{findings.map((f, i) => finding(f, `${r.id}:${i}`))}</ul>
                ) : (
                  <p className="cw-answer">{a.a}</p>
                )}
                <button type="button" className="cw-btn cw-btn--quiet" onClick={() => dropRun(r.id)}>{t("Remove from board")}</button>
              </article>
            );
          })}
        </div>

        <aside className="cw-side" data-hidden={tab !== "carried"} aria-label={t("Carried forward")}>
          <h3>{t("Carried forward")}</h3>
          {carried.length === 0 && <p className="cw-note">{t("Carry a finding and it travels into the next stage.")}</p>}
          <ul>
            {carried.map((c) => (
              <li key={c.id} className="cw-carried">
                <small>{t(names[c.stage])}{c.tag ? ` · ${c.tag}` : ""}</small>
                <p>{c.text}</p>
                <button type="button" className="cw-btn cw-btn--quiet" onClick={() => uncarry(c.id)}>{t("Remove")}</button>
              </li>
            ))}
          </ul>
        </aside>
      </div>
    </section>
  );
}
