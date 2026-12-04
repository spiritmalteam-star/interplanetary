"use client";

import { useMemo, useState } from "react";
import { X } from "lucide-react";
import { useT } from "@/lib/i18n";
import { useLandingBridge } from "@/lib/mirror/landing-bridge";
import { useWorkspace, type BoardRun } from "@/lib/mirror/workspace-store";
import { KITS, type KitId } from "@/lib/mirror/crystal-kit";
import { parseFindings, toneOf, trailMarkdown, type Finding, type StageKey } from "@/lib/mirror/hyperx-board";
import type { Binding } from "@/lib/mirror/tool-board";

/* A TOOL'S WORKING PLATE — what this tool asks, what came back as
   findings, what has been carried forward. Every ask is spoken into the
   one landing conversation; every finding is read out of its answer.
   Findings keep the answer's own labels; an answer with none shows its
   words as they came. */

type Board = Extract<Binding, { kind: "board" }>;

export default function ToolBoardPanel({ kit, n, binding, onClose }: { kit: KitId; n: number; binding: Board; onClose: () => void }) {
  const t = useT();
  const tool = KITS[kit].tools[n - 1];
  const toolKey = `${kit}:${tool.id}`;
  const { question, setQuestion, runs, carried, addRun, dropRun, carry, uncarry, pick } = useWorkspace();
  const { turns, busy, speak } = useLandingBridge();
  const [tab, setTab] = useState<"board" | "carried">("board");
  const [copied, setCopied] = useState(false);

  const mine = runs.filter((r) => r.tool === toolKey);
  const answerOf = (r: BoardRun) => {
    const hit = turns.findIndex((x, i) => i >= Math.max(0, r.turn - 1) && x.q === r.prompt);
    return hit >= 0 ? turns[hit] : null;
  };

  const ask = () => {
    if (!speak || busy) return;
    if (!binding.trail && !question.trim()) return;
    const prompt = binding.prompt(question || tool.label, carried.filter((c) => c.tool.startsWith(`${kit}:`)));
    speak(prompt);
    addRun({ id: `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 5)}`, tool: toolKey, prompt, turn: turns.length, question, at: Date.now() });
  };

  const kitRuns = useMemo(
    () =>
      runs
        .filter((r) => r.tool.startsWith(`${kit}:`))
        .map((r) => {
          const a = turns.findIndex((x, i) => i >= Math.max(0, r.turn - 1) && x.q === r.prompt);
          const turn = a >= 0 ? turns[a] : null;
          return { stage: r.tool.split(":")[1] as StageKey, question: r.question, at: r.at, findings: turn && !turn.loading && !turn.failed ? parseFindings(turn.a) : [] };
        }),
    [runs, turns, kit]
  );
  const names = useMemo(() => Object.fromEntries(KITS[kit].tools.map((x) => [x.id, x.label])) as Record<StageKey, string>, [kit]);
  const md = useMemo(
    () =>
      binding.trail
        ? trailMarkdown(question, kitRuns.filter((r) => r.findings.length), carried.map((c) => ({ stage: c.tool.split(":")[1] as StageKey, text: c.text, tag: c.tag })), names)
        : "",
    [binding.trail, question, kitRuns, carried, names]
  );
  const mineCarried = carried.filter((c) => c.tool.startsWith(`${kit}:`));

  const finding = (f: Finding, key: string) => {
    const tone = toneOf(f.tag);
    const id = `${toolKey}:${key}`;
    const kept = carried.some((c) => c.id === id);
    return (
      <li key={id} className="cw-finding" data-testid="cw-finding">
        {f.tag && <span className={`cw-tag cw-tag--${tone}`}>{f.tag}</span>}
        <p>{f.text}</p>
        <div className="cw-actions">
          <button type="button" className="cw-btn" aria-pressed={kept} onClick={() => (kept ? uncarry(id) : carry({ id, tool: toolKey, label: tool.label, text: f.text, tag: f.tag }))}>
            {kept ? t("Carried") : t("Carry forward")}
          </button>
          {n === 1 && kit === "hyperx" && (
            <button type="button" className="cw-btn" onClick={() => setQuestion(f.text)}>{t("Use as working question")}</button>
          )}
          <button
            type="button"
            className="cw-btn"
            onClick={() => {
              if (!speak) return;
              speak(`Go deeper on: ${f.text}`);
              pick(null);
            }}
          >
            {t("Take into conversation")}
          </button>
        </div>
      </li>
    );
  };

  return (
    <section data-testid="cw-panel" data-tool={toolKey} aria-label={t(tool.label)} className="cw-panel">
      <header className="cw-panel__head">
        <div className="cw-panel__title">
          <h3>{t(tool.label)}</h3>
          <button type="button" className="cw-close" data-testid="cw-back" aria-label={t("Back to the conversation")} onClick={onClose}>
            <X className="h-4 w-4" aria-hidden="true" />
            <span>{t("Conversation")}</span>
          </button>
        </div>
        <p>{t(binding.purpose)}</p>
        <label className="cw-q">
          <span>{t("Working question")}</span>
          <textarea data-testid="cw-question" rows={2} value={question} onChange={(e) => setQuestion(e.target.value)} placeholder={t("What are you trying to find out?")} maxLength={1200} />
        </label>
        <div className="cw-tabs" role="tablist">
          <button type="button" role="tab" aria-selected={tab === "board"} onClick={() => setTab("board")}>{t("Board")}</button>
          <button type="button" role="tab" aria-selected={tab === "carried"} onClick={() => setTab("carried")}>{t("Carried")} ({mineCarried.length})</button>
        </div>
      </header>

      <div className="cw-panel__body">
        <div className="cw-work" data-hidden={tab !== "board"}>
          <button type="button" data-testid="cw-run" className="cw-run" disabled={!speak || busy || (!binding.trail && !question.trim())} onClick={ask}>
            {busy ? t("Answering…") : t(binding.ask)}
          </button>
          {!speak && <p className="cw-note">{t("The conversation isn't ready yet.")}</p>}

          {binding.trail && (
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

          {mine.length === 0 && !binding.trail && <p className="cw-note">{t("Nothing asked here yet.")}</p>}
          {[...mine].reverse().map((r) => {
            const a = answerOf(r);
            const findings = a && !a.loading && !a.failed ? parseFindings(a.a) : [];
            return (
              <article key={r.id} className="cw-run-card" data-testid="cw-run-card">
                {!a || a.loading ? (
                  <p className="cw-note" role="status">{t("Thinking…")}</p>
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
          <h4>{t("Carried forward")}</h4>
          {mineCarried.length === 0 && <p className="cw-note">{t("Carry a finding and it travels into the next tool.")}</p>}
          <ul>
            {mineCarried.map((c) => (
              <li key={c.id} className="cw-carried">
                <small>{t(c.label)}{c.tag ? ` · ${c.tag}` : ""}</small>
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
