"use client";

/* THE BRANCHES AS A FLOW — the living tree's suggestions laid out as a workflow board.

     [This conversation] ──▶ [Grown from the last reply]  (the branches the Mirror grew on its answer)
                         ──▶ [Branch] ──▶ [Scope: three suggestions, "other questions"]

   The categorization law holds: a conversation opens on its own branch only; the whole grove (no branch locked) lists every branch,
   with the focused one unfolded and the rest a touch away. Every suggestion is a button: a touch asks it through the thread's own door. */

import { useMemo, useState } from "react";
import { GitBranch, MessageCircle, RefreshCw, Sparkles, Leaf } from "lucide-react";
import { useT } from "@/lib/i18n";
import { buildSuggestionTree, type BranchId, type RankedBranch } from "@/lib/data/suggestion-tree";
import type { LearnedBranch } from "@/lib/learning-branches";
import { FlowCanvas, FlowItem, type FlowEdge, type FlowNode } from "./FlowCanvas";

/* each branch wears its own colour on the board */
const BRANCH_ACCENT: Record<BranchId, string> = {
  interplanetary: "#8fb6ff",
  healing: "#7fe0b8",
  quantum: "#b49bff",
  evolvemed: "#6fd6d0",
  invent: "#f3b46a",
  manifesting: "#f0c878",
  artx: "#f29ad0",
};

const TYPE_LABEL: Record<string, string> = {
  deepen: "Deepen",
  connect: "Connect",
  contrast: "Contrast",
  apply: "Apply",
  create: "Create",
  reflect: "Reflect",
  pause: "Pause",
};

const COL = [0, 300, 600];
const W_TRIGGER = 240;
const W_NODE = 260;
const PER_SCOPE = 3;
/* generous height guesses keep nodes from overlapping; wires only need each node's top */
const hHead = 56;
const hRow = 52;
const hFoot = 40;
const GAP = 22;

function lastLine(text: string): string {
  const lines = text.split("\n").map((l) => l.trim()).filter(Boolean);
  const l = lines[lines.length - 1] ?? "";
  return l.length > 140 ? `${l.slice(0, 138)}…` : l;
}

export function BranchFlow({
  focusBranch,
  lockedBranch,
  contextText,
  channeling,
  onPick,
  disabled,
  transmitting,
  height,
  testIdPrefix = "flow",
}: {
  focusBranch: BranchId;
  lockedBranch?: BranchId;
  contextText: string;
  channeling?: LearnedBranch[] | null;
  onPick: (q: string) => void;
  disabled?: boolean;
  transmitting?: boolean;
  height?: number | string;
  testIdPrefix?: string;
}) {
  const t = useT();
  const tree: RankedBranch[] = useMemo(() => buildSuggestionTree(contextText, undefined, lockedBranch), [contextText, lockedBranch]);
  const [open, setOpen] = useState<Set<BranchId>>(() => new Set([lockedBranch ?? focusBranch]));
  const [turn, setTurn] = useState<Record<string, number>>({});

  const { nodes, edges } = useMemo(() => {
    const nodes: FlowNode[] = [];
    const edges: FlowEdge[] = [];
    let cursor = 0;
    const grown = (channeling ?? []).filter((b) => b.type !== "pause").slice(0, 5);

    if (grown.length) {
      nodes.push({
        id: "grown",
        x: COL[1],
        y: cursor,
        w: W_NODE,
        title: t("Grown from the last reply"),
        subtitle: t("{n} branches", { n: grown.length }),
        icon: <Sparkles className="h-4 w-4" />,
        accent: "#f0c878",
        role: "end",
        testId: `${testIdPrefix}-grown`,
        children: grown.map((b, i) => (
          <FlowItem key={i} tag={t(TYPE_LABEL[b.type] ?? b.type)} disabled={disabled} onClick={() => onPick(b.question)} testId={`${testIdPrefix}-grown-${i}`}>
            {b.question}
          </FlowItem>
        )),
      });
      edges.push({ from: "root", to: "grown" });
      cursor += hHead + grown.length * hRow + GAP * 2;
    }

    for (const branch of tree) {
      const accent = BRANCH_ACCENT[branch.id] ?? "#e8bf72";
      const isOpen = open.has(branch.id);
      const scopes = branch.scopes.filter((s) => s.leaves.length > 0);
      const bid = `b:${branch.id}`;
      const branchNode = (y: number): FlowNode => ({
        id: bid,
        x: COL[1],
        y,
        w: W_NODE,
        title: t(branch.label),
        subtitle: t("{n} scopes", { n: scopes.length }),
        icon: <GitBranch className="h-4 w-4" />,
        accent,
        role: isOpen ? "step" : "end",
        selected: branch.id === focusBranch,
        testId: `${testIdPrefix}-branch-${branch.id}`,
        children: lockedBranch ? undefined : (
          <button
            type="button"
            className="fl-more"
            aria-expanded={isOpen}
            onClick={() =>
              setOpen((prev) => {
                const next = new Set(prev);
                if (next.has(branch.id)) next.delete(branch.id);
                else next.add(branch.id);
                return next;
              })
            }
          >
            {isOpen ? t("Fold") : t("Unfold")}
          </button>
        ),
      });
      edges.push({ from: "root", to: bid });
      if (!isOpen || !scopes.length) {
        nodes.push(branchNode(cursor));
        cursor += hHead + (lockedBranch ? 0 : hFoot) + GAP;
        continue;
      }
      const start = cursor;
      for (const scope of scopes) {
        const sid = `s:${branch.id}:${scope.key}`;
        const offset = turn[sid] ?? 0;
        const ranked = [...scope.leaves].sort((a, b) => b.score - a.score);
        const shown = Array.from({ length: Math.min(PER_SCOPE, ranked.length) }, (_, i) => ranked[(offset + i) % ranked.length].text);
        nodes.push({
          id: sid,
          x: COL[2],
          y: cursor,
          w: W_NODE,
          title: t(scope.label),
          icon: <Leaf className="h-4 w-4" />,
          accent,
          role: "end",
          testId: `${testIdPrefix}-scope-${scope.key}`,
          children: (
            <>
              {shown.map((q, i) => (
                <FlowItem key={`${offset}-${i}`} disabled={disabled} onClick={() => onPick(q)} testId={`${testIdPrefix}-leaf-${scope.key}-${i}`}>
                  {q}
                </FlowItem>
              ))}
              {ranked.length > PER_SCOPE && (
                <button type="button" className="fl-more" onClick={() => setTurn((p) => ({ ...p, [sid]: (offset + PER_SCOPE) % ranked.length }))}>
                  <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                  {t("Other questions")}
                </button>
              )}
            </>
          ),
        });
        edges.push({ from: bid, to: sid });
        cursor += hHead + shown.length * hRow + hFoot + GAP;
      }
      const groupH = cursor - start - GAP;
      const bh = hHead + (lockedBranch ? 0 : hFoot);
      nodes.push(branchNode(start + Math.max(0, (groupH - bh) / 2)));
      cursor += GAP;
    }

    const rootH = 120;
    const total = Math.max(cursor - GAP, rootH);
    const snippet = lastLine(contextText);
    nodes.unshift({
      id: "root",
      x: COL[0],
      y: Math.max(0, total / 2 - rootH / 2),
      w: W_TRIGGER,
      title: t("This conversation"),
      subtitle: transmitting ? t("The Mirror is answering") : undefined,
      icon: <MessageCircle className="h-4 w-4" />,
      accent: "#e8d9b0",
      role: "trigger",
      waiting: transmitting,
      testId: `${testIdPrefix}-root`,
      children: <p className="fl-node__text">{snippet || t("Begin anywhere — every branch is open.")}</p>,
    });
    return { nodes, edges };
  }, [tree, open, turn, channeling, contextText, disabled, transmitting, focusBranch, lockedBranch, onPick, t, testIdPrefix]);

  /* frame again only when the shape changes (a branch unfolds, the reply grows branches), never on a rotation */
  const fitKey = `${[...open].join(",")}|${(channeling ?? []).length}|${lockedBranch ?? "grove"}`;

  return (
    <FlowCanvas
      nodes={nodes}
      edges={edges}
      height={height ?? "min(64dvh, 560px)"}
      fitKey={fitKey}
      flowing={transmitting}
      testId={`${testIdPrefix}-canvas`}
      ariaLabel={t("The living tree")}
    />
  );
}
