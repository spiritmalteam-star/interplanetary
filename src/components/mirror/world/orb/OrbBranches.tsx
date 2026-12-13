"use client";

/* THE BRANCHES BOARD — opened from the chat: the topic now open in this scope, and three branches to continue along, drawn on the
   house's n8n-like board (pan, pinch, wheel). Each branch holds two or three questions in order; one touch asks it here, in the same
   scope, and the board closes. Grown once per topic (asked again only when the topic changes or the visitor regrows it). */

import { useEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import { createPortal } from "react-dom";
import { GitBranch, LoaderCircle, Maximize2, Minimize2, RefreshCw, X } from "lucide-react";
import { useT } from "@/lib/i18n";
import { FlowCanvas, FlowItem, type FlowEdge, type FlowNode } from "@/components/mirror/flow/FlowCanvas";
import type { BranchTree } from "@/lib/orb/cables";

export function OrbBranches({
  scope,
  scopeName,
  accent,
  question,
  answer,
  language,
  onAsk,
  onClose,
  inline = false,
}: {
  scope: string | null;
  scopeName: string;
  accent: string;
  question: string;
  answer: string;
  language: string;
  onAsk: (q: string) => void;
  onClose: () => void;
  /** drawn inside the reply it grows from (above its words), not over the hall */
  inline?: boolean;
}) {
  const t = useT();
  const [tree, setTree] = useState<BranchTree | null>(null);
  const [state, setState] = useState<"growing" | "ready" | "quiet">("growing");
  const [round, setRound] = useState(0);
  /* FULL SCREEN (founder): the small board inside the reply opens over the whole screen; a pick or minimize returns it small */
  const [full, setFull] = useState(false);
  const selfRef = useRef<HTMLElement>(null);
  useEffect(() => {
    if (inline) selfRef.current?.scrollIntoView({ block: "nearest", behavior: "smooth" });
  }, [inline]);

  useEffect(() => {
    let live = true;
    setState("growing");
    setTree(null);
    void (async () => {
      try {
        const r = await fetch("/api/orb/branches", {
          method: "POST",
          headers: { "content-type": "application/json" },
          credentials: "same-origin",
          body: JSON.stringify({ scope, question, answer, language }),
        });
        const d = (await r.json().catch(() => null)) as { tree?: BranchTree | null } | null;
        if (!live) return;
        if (r.ok && d?.tree) {
          setTree(d.tree);
          setState("ready");
        } else setState("quiet");
      } catch {
        if (live) setState("quiet");
      }
    })();
    return () => {
      live = false;
    };
    // grown again only when the topic, the scope or the visitor's "regrow" changes
  }, [scope, question, answer, language, round]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      if (full) setFull(false);
      else onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose, full]);
  const ask = (q: string) => {
    setFull(false);
    onAsk(q);
  };

  const { nodes, edges } = useMemo(() => {
    const nodes: FlowNode[] = [];
    const edges: FlowEdge[] = [];
    if (!tree) return { nodes, edges };
    const gapY = 230;
    const top = -((tree.branches.length - 1) * gapY) / 2;
    nodes.push({
      id: "root",
      x: 0,
      y: 0,
      w: 250,
      title: tree.topic,
      subtitle: t(scopeName),
      role: "trigger",
      accent,
      testId: "ob-root",
      children: <p className="fl-node__text">{question || t("Begin anywhere — every branch is open.")}</p>,
    });
    tree.branches.forEach((b, i) => {
      const id = `b${i}`;
      nodes.push({
        id,
        x: 360,
        y: top + i * gapY,
        w: 300,
        title: b.title,
        role: "step",
        accent,
        testId: `ob-branch-${i}`,
        children: (
          <div className="fl-items">
            {b.steps.map((q, j) => (
              <FlowItem key={j} tag={`${j + 1}`} onClick={() => ask(q)} testId={`ob-step-${i}-${j}`}>
                {q}
              </FlowItem>
            ))}
          </div>
        ),
      });
      edges.push({ from: "root", to: id });
    });
    return { nodes, edges };
  // ask only closes the full view before asking
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tree, accent, question, scopeName, onAsk, t]);

  const board = (
    <section ref={selfRef} className="ob" data-inline={inline && !full ? true : undefined} data-full={full || undefined} role={inline ? "region" : "dialog"} aria-label={t("Branches")} style={{ "--ob-a": accent } as CSSProperties} data-testid="orb-branches">
      <header className="ob-head">
        <GitBranch className="ob-head__ico" aria-hidden="true" />
        <h2>{t("Branches")}</h2>
        <span className="ob-head__scope">{t(scopeName)}</span>
        <button type="button" className="ob-btn" onClick={() => setRound((n) => n + 1)} disabled={state === "growing"} aria-label={t("Grow new branches")} title={t("Grow new branches")}>
          <RefreshCw aria-hidden="true" />
        </button>
        {inline && (
          <button type="button" className="ob-btn" onClick={() => setFull((f) => !f)} aria-pressed={full} aria-label={full ? t("Return the branches to their place") : t("Open the branches full screen")} title={full ? t("Return the branches to their place") : t("Open the branches full screen")} data-testid="ob-full">
            {full ? <Minimize2 aria-hidden="true" /> : <Maximize2 aria-hidden="true" />}
          </button>
        )}
        <button type="button" className="ob-btn" onClick={onClose} aria-label={t("Close")} title={t("Close")} data-testid="ob-close">
          <X aria-hidden="true" />
        </button>
      </header>
      <div className="ob-body">
        {state === "growing" && (
          <p className="ob-wait">
            <LoaderCircle className="ob-spin" aria-hidden="true" />
            {t("The branches are growing…")}
          </p>
        )}
        {state === "quiet" && <p className="ob-wait">{t("The branches could not grow just now.")}</p>}
        {/* a definite height: "100%" of this flexible body collapsed to nothing (an empty board that could not be touched) */}
        {state === "ready" && (
          <FlowCanvas
            nodes={nodes}
            edges={edges}
            height={inline && !full ? "calc(min(340px, 56vh) - 48px)" : full ? "calc(100dvh - 64px)" : "calc(100dvh - 170px)"}
            fitKey={`${round}|${tree?.topic}|${full ? "full" : "small"}`}
            testId="ob-canvas"
            ariaLabel={t("Branches")}
          />
        )}
      </div>
    </section>
  );
  /* full screen lives above everything (the hall's stacking cannot clip it); the reply keeps a quiet place-holder */
  if (full && typeof document !== "undefined")
    return (
      <>
        <div className="ob-held" aria-hidden="true" />
        {createPortal(board, document.body)}
      </>
    );
  return board;
}
