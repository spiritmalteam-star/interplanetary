"use client";

/* THE LEARNING TREE (founder, 2026-12-13) — the branches board grows without end.
   Opened from a reply, it begins with the topic and three branches of questions. Touch a question and the Mirror answers it right
   there, in its own card, and three new questions grow from that answer — touch one of those, and the tree grows again.
   · A credits bar at the top keeps the visitor aware: every growth spends credits.
   · "New tree" clears the board and asks for a root question, from which a fresh tree grows.
   · History keeps every tree the visitor grew (their account when signed in, this device otherwise), so nothing is lost.
   Drawn on the house's n8n-like board (pan, pinch, wheel); inline inside the reply or over the whole screen. */

import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties, type FormEvent, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { Coins, GitBranch, History, LoaderCircle, Maximize2, MessageCircle, Minimize2, Sprout, Trash2, X } from "lucide-react";
import { useT } from "@/lib/i18n";
import { useMirror } from "@/lib/mirror-store";
import { useProfileNav } from "@/lib/mirror/profile-nav";
import { FlowCanvas, FlowItem, type FlowEdge, type FlowNode } from "@/components/mirror/flow/FlowCanvas";
import type { BranchTree, Growth } from "@/lib/orb/cables";
import { getShelf, listShelf, removeShelf, saveShelf, SHELF_EVENT, type ShelfSummary } from "@/lib/orb/hall-shelf";

/** one card of the tree */
export type TreeNode = {
  id: string;
  parent: string | null;
  /** topic: the reply's subject · group: a branch of questions · grown: a question the Mirror answered inside the tree */
  kind: "topic" | "group" | "grown";
  /** the question that grew this card (grown cards) */
  via?: string;
  title: string;
  answer?: string;
  questions: string[];
  status?: "growing" | "failed" | "credits";
};

const uid = () => Math.random().toString(36).slice(2, 10);

/* -------------------------------- layout -------------------------------- */

const COL_W = 400;
const GAP_Y = 36;
/** a card's height in board units, estimated from its words (the board draws it; this only keeps cards apart) */
function heightOf(n: TreeNode): number {
  if (n.kind === "topic") return 150;
  const items = n.questions.length * 56;
  if (n.kind === "group") return 70 + items;
  if (n.status === "growing" || n.status === "failed" || n.status === "credits") return 170;
  const lines = Math.ceil((n.answer?.length ?? 0) / 44) + Math.ceil((n.via?.length ?? 0) / 48);
  return 96 + lines * 20 + items;
}

function layout(nodes: TreeNode[]): Map<string, { x: number; y: number }> {
  const kids = new Map<string | null, TreeNode[]>();
  for (const n of nodes) kids.set(n.parent, [...(kids.get(n.parent) ?? []), n]);
  const pos = new Map<string, { x: number; y: number }>();
  /* each subtree takes the height of its tallest arrangement; a card sits at the middle of its children */
  const span = new Map<string, number>();
  const measure = (n: TreeNode): number => {
    const ch = kids.get(n.id) ?? [];
    const own = heightOf(n) + GAP_Y;
    const childSpan = ch.reduce((a, c) => a + measure(c), 0);
    const s = Math.max(own, childSpan);
    span.set(n.id, s);
    return s;
  };
  const place = (n: TreeNode, depth: number, top: number) => {
    const s = span.get(n.id) ?? heightOf(n);
    const ch = kids.get(n.id) ?? [];
    pos.set(n.id, { x: depth * COL_W, y: top + s / 2 - heightOf(n) / 2 });
    const childSpan = ch.reduce((a, c) => a + (span.get(c.id) ?? 0), 0);
    let y = top + (s - childSpan) / 2;
    for (const c of ch) {
      place(c, depth + 1, y);
      y += span.get(c.id) ?? 0;
    }
  };
  let top = 0;
  for (const r of kids.get(null) ?? []) {
    measure(r);
    place(r, 0, top);
    top += span.get(r.id) ?? 0;
  }
  return pos;
}

/* -------------------------------- the board -------------------------------- */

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
  /** "Continue in the chat": the card's question is asked in the conversation itself */
  onAsk: (q: string) => void;
  onClose: () => void;
  /** drawn inside the reply it grows from (above its words), not over the hall */
  inline?: boolean;
}) {
  const t = useT();
  const [nodes, setNodes] = useState<TreeNode[]>([]);
  const [mode, setMode] = useState<"loading" | "tree" | "plant" | "quiet">(question || answer ? "loading" : "plant");
  const [treeId, setTreeId] = useState<string | null>(null);
  const [fitRound, setFitRound] = useState(0);
  /* THE FOCUS FOLLOWS THE GROWTH (founder, 2026-12-17): a touched question's new card — and then its answer — glides into view */
  const [focus, setFocus] = useState<{ id: string; n: number } | null>(null);
  const [full, setFull] = useState(false);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [root, setRoot] = useState("");
  const nodesRef = useRef<TreeNode[]>([]);
  nodesRef.current = nodes;
  const treeIdRef = useRef<string | null>(null);
  treeIdRef.current = treeId;
  const selfRef = useRef<HTMLElement>(null);
  const wallet = useMirror((s) => s.wallet);
  /* the founder's branches draw no credits: no price and no "Add credits" for them */
  const founder = useMirror((s) => s.me?.admin === true);
  const [price, setPrice] = useState<number | null>(null);

  useEffect(() => {
    if (inline) selfRef.current?.scrollIntoView({ block: "nearest", behavior: "smooth" });
    void useMirror.getState().refreshWallet();
    void fetch("/api/orb/grow", { cache: "no-store" })
      .then((r) => r.json())
      .then((d: { cost?: number }) => typeof d.cost === "number" && setPrice(d.cost))
      .catch(() => undefined);
  }, [inline]);

  /* the tree born from a reply: its topic and three branches of questions */
  useEffect(() => {
    if (!question && !answer) return;
    let live = true;
    setMode("loading");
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
          const tree = d.tree;
          setNodes([
            { id: "t", parent: null, kind: "topic", title: tree.topic, answer: question, questions: [] },
            ...tree.branches.map((b, i): TreeNode => ({ id: `g${i}`, parent: "t", kind: "group", title: b.title, questions: b.steps })),
          ]);
          setTreeId(null);
          setMode("tree");
          setFitRound((n) => n + 1);
          void useMirror.getState().refreshWallet();
        } else setMode("quiet");
      } catch {
        if (live) setMode("quiet");
      }
    })();
    return () => {
      live = false;
    };
  }, [scope, question, answer, language]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      if (historyOpen) setHistoryOpen(false);
      else if (full) setFull(false);
      else onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose, full, historyOpen]);

  /* every growth is kept on the visitor's shelf, so the tree is never lost */
  const keep = useCallback(
    async (list: TreeNode[]) => {
      const rootNode = list.find((n) => n.parent === null);
      if (!rootNode) return;
      const payload = list.filter((n) => n.status !== "growing").map(({ status: _s, ...n }) => n);
      const id = await saveShelf("trees", { id: treeIdRef.current, scope: scope ?? "mirror", title: rootNode.via || rootNode.title, payload });
      if (id) setTreeId(id);
    },
    [scope]
  );

  const patch = (id: string, p: Partial<TreeNode>) => setNodes((list) => list.map((n) => (n.id === id ? { ...n, ...p } : n)));

  /* THE GROWTH: the Mirror answers a card's question and three new questions grow from the answer */
  const grow = useCallback(
    async (id: string) => {
      const node = nodesRef.current.find((n) => n.id === id);
      if (!node?.via) return;
      patch(id, { status: "growing" });
      const trail: string[] = [];
      let p = node.parent;
      while (p) {
        const up = nodesRef.current.find((n) => n.id === p);
        if (!up) break;
        if (up.via) trail.unshift(up.via);
        else if (up.kind === "topic" && up.answer) trail.unshift(up.answer);
        p = up.parent;
      }
      try {
        const r = await fetch("/api/orb/grow", {
          method: "POST",
          headers: { "content-type": "application/json" },
          credentials: "same-origin",
          body: JSON.stringify({ scope, question: node.via, trail, language }),
        });
        const d = (await r.json().catch(() => null)) as { grown?: Growth; error?: string } | null;
        if (r.ok && d?.grown) {
          const grown = d.grown;
          const next = nodesRef.current.map((n) => (n.id === id ? { ...n, title: grown.title, answer: grown.answer, questions: grown.questions, status: undefined } : n));
          setNodes(next);
          void keep(next);
          setFocus((f) => ({ id, n: (f?.n ?? 0) + 1 }));
        } else patch(id, { status: r.status === 402 ? "credits" : "failed" });
      } catch {
        patch(id, { status: "failed" });
      }
      void useMirror.getState().refreshWallet();
    },
    [scope, language, keep]
  );

  /* a question touched: its card grows beside the card that holds it (touching it again shows the card already grown) */
  const touch = (parent: string, q: string) => {
    const existing = nodesRef.current.find((n) => n.parent === parent && n.via === q);
    if (existing) {
      if (existing.status === "failed" || existing.status === "credits") void grow(existing.id);
      setFocus((f) => ({ id: existing.id, n: (f?.n ?? 0) + 1 }));
      return;
    }
    const id = uid();
    setNodes((list) => [...list, { id, parent, kind: "grown", via: q, title: q, questions: [], status: "growing" }]);
    setFocus((f) => ({ id, n: (f?.n ?? 0) + 1 }));
    window.setTimeout(() => void grow(id), 0);
  };

  /* NEW TREE: the board is cleared and asks for the root question */
  const plant = (e?: FormEvent) => {
    e?.preventDefault();
    const q = root.trim();
    if (q.length < 3) return;
    const id = uid();
    setNodes([{ id, parent: null, kind: "grown", via: q, title: q, questions: [], status: "growing" }]);
    setTreeId(null);
    setRoot("");
    setMode("tree");
    setFitRound((n) => n + 1);
    window.setTimeout(() => void grow(id), 0);
  };

  const openTree = async (id: string) => {
    const item = await getShelf<TreeNode[]>("trees", id);
    if (!item || !Array.isArray(item.payload)) return;
    setNodes(item.payload);
    setTreeId(item.id);
    setMode("tree");
    setHistoryOpen(false);
    setFitRound((n) => n + 1);
  };

  const { flowNodes, edges } = useMemo(() => {
    const pos = layout(nodes);
    const flowNodes: FlowNode[] = [];
    const edges: FlowEdge[] = [];
    for (const n of nodes) {
      const p = pos.get(n.id) ?? { x: 0, y: 0 };
      if (n.parent) edges.push({ from: n.parent, to: n.id });
      const opened = new Set(nodes.filter((c) => c.parent === n.id).map((c) => c.via));
      const items =
        n.questions.length > 0 ? (
          <div className="fl-items">
            {n.questions.map((q, j) => (
              <FlowItem key={j} tag={opened.has(q) ? "✓" : `${j + 1}`} onClick={() => touch(n.id, q)} testId={`ob-q-${n.id}-${j}`}>
                {q}
              </FlowItem>
            ))}
          </div>
        ) : null;
      let body: ReactNode = items;
      if (n.kind === "topic") body = <p className="fl-node__text">{n.answer || t("Begin anywhere — every branch is open.")}</p>;
      if (n.kind === "grown") {
        body =
          n.status === "growing" ? (
            <p className="ob-grow">
              <LoaderCircle className="ob-spin" aria-hidden="true" />
              {t("The Mirror is answering…")}
            </p>
          ) : n.status === "credits" ? (
            <div className="ob-grow ob-grow--msg">
              <span>{t("Not enough credits for this branch.")}</span>
              <button
                type="button"
                className="ob-link"
                onClick={() => {
                  useProfileNav.getState().ask("credits");
                  useMirror.getState().openProfilePage();
                }}
              >
                {t("Add credits")}
              </button>
            </div>
          ) : n.status === "failed" ? (
            <div className="ob-grow ob-grow--msg">
              <span>{t("This branch could not grow just now.")}</span>
              <button type="button" className="ob-link" onClick={() => void grow(n.id)}>
                {t("Try again")}
              </button>
            </div>
          ) : (
            <>
              {n.via && n.via !== n.title && <p className="ob-via">{n.via}</p>}
              <p className="fl-node__text ob-answer">{n.answer}</p>
              {items}
              {n.via && (
                <button type="button" className="ob-chat" onClick={() => { setFull(false); onAsk(n.via!); }}>
                  <MessageCircle aria-hidden="true" />
                  {t("Continue in the chat")}
                </button>
              )}
            </>
          );
      }
      flowNodes.push({
        id: n.id,
        x: p.x,
        y: p.y,
        w: n.kind === "grown" ? 340 : n.kind === "topic" ? 260 : 300,
        title: n.title,
        subtitle: n.kind === "topic" ? t(scopeName) : undefined,
        role: n.parent ? "step" : "trigger",
        accent,
        waiting: n.status === "growing",
        testId: `ob-node-${n.kind}`,
        children: body,
      });
    }
    return { flowNodes, edges };
    // touch/grow read the latest nodes through the ref
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [nodes, accent, scopeName, t]);

  const board = (
    <section ref={selfRef} className="ob" data-inline={inline && !full ? true : undefined} data-full={full || undefined} role={inline ? "region" : "dialog"} aria-label={t("Branches")} style={{ "--ob-a": accent } as CSSProperties} data-testid="orb-branches">
      <header className="ob-head">
        <GitBranch className="ob-head__ico" aria-hidden="true" />
        <h2>{t("Branches")}</h2>
        <span className="ob-head__scope">{t(scopeName)}</span>
        <button type="button" className="ob-btn" onClick={() => setHistoryOpen((o) => !o)} aria-pressed={historyOpen} aria-label={t("Your trees")} title={t("Your trees")} data-testid="ob-history">
          <History aria-hidden="true" />
        </button>
        <button
          type="button"
          className="ob-btn"
          onClick={() => {
            setNodes([]);
            setTreeId(null);
            setHistoryOpen(false);
            setMode("plant");
          }}
          aria-label={t("New tree")}
          title={t("New tree")}
          data-testid="ob-new"
        >
          <Sprout aria-hidden="true" />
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
      {/* THE CREDITS BAR: every growth spends credits — the visitor always sees what they hold and what one answer costs */}
      {!founder && (
        <div className="ob-credits" data-testid="ob-credits">
          <Coins aria-hidden="true" />
          <span>{wallet ? t("{n} credits", { n: Math.max(0, Math.floor(wallet.total)) }) : t("Credits")}</span>
          {price !== null && <em>{t("Each answer in the tree: {n} credits", { n: price })}</em>}
          <button
            type="button"
            className="ob-link"
            onClick={() => {
              useProfileNav.getState().ask("credits");
              useMirror.getState().openProfilePage();
            }}
          >
            {t("Add credits")}
          </button>
        </div>
      )}
      <div className="ob-body">
        {historyOpen && <TreeHistory onOpen={(id) => void openTree(id)} current={treeId} />}
        {!historyOpen && mode === "loading" && (
          <p className="ob-wait">
            <LoaderCircle className="ob-spin" aria-hidden="true" />
            {t("The branches are growing…")}
          </p>
        )}
        {!historyOpen && mode === "quiet" && <p className="ob-wait">{t("The branches could not grow just now.")}</p>}
        {!historyOpen && mode === "plant" && (
          <form className="ob-plant" onSubmit={plant} data-testid="ob-plant">
            <Sprout aria-hidden="true" />
            <h3>{t("Plant a root question")}</h3>
            <p>{t("Write the question your tree will grow from. Touch any question that grows, and the Mirror answers it here.")}</p>
            <textarea value={root} onChange={(e) => setRoot(e.target.value)} rows={2} maxLength={400} placeholder={t("What do you want to understand?")} aria-label={t("Plant a root question")} />
            <button type="submit" disabled={root.trim().length < 3}>
              {t("Grow the tree")}
            </button>
          </form>
        )}
        {/* a definite height: "100%" of this flexible body collapsed to nothing (an empty board that could not be touched) */}
        {!historyOpen && mode === "tree" && (
          <FlowCanvas
            nodes={flowNodes}
            edges={edges}
            height={inline && !full ? "calc(min(380px, 60vh) - 84px)" : full ? "calc(100dvh - 100px)" : "calc(100dvh - 206px)"}
            fitKey={`${fitRound}|${full ? "full" : "small"}`}
            focusId={focus?.id ?? null}
            focusKey={focus?.n}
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

/* -------------------------------- the visitor's trees -------------------------------- */

function TreeHistory({ onOpen, current }: { onOpen: (id: string) => void; current: string | null }) {
  const t = useT();
  const [items, setItems] = useState<ShelfSummary[] | null>(null);
  useEffect(() => {
    let live = true;
    const load = () => void listShelf("trees").then((x) => live && setItems(x));
    load();
    window.addEventListener(SHELF_EVENT, load);
    return () => {
      live = false;
      window.removeEventListener(SHELF_EVENT, load);
    };
  }, []);
  return (
    <div className="ob-hist" data-testid="ob-hist">
      <h3>{t("Your trees")}</h3>
      {items === null && <p className="ob-wait">{t("Opening…")}</p>}
      {items?.length === 0 && <p className="ob-wait">{t("The trees you grow are kept here.")}</p>}
      <ul className="nice-scroll">
        {items?.map((it) => (
          <li key={it.id} data-on={it.id === current ? "true" : undefined}>
            <button type="button" className="ob-hist__open" onClick={() => onOpen(it.id)}>
              <Sprout aria-hidden="true" />
              <span>{it.title}</span>
              <time>{new Date(it.updatedAt).toLocaleDateString()}</time>
            </button>
            <button type="button" className="ob-hist__del" onClick={() => void removeShelf("trees", it.id)} aria-label={t("Delete")} title={t("Delete")}>
              <Trash2 aria-hidden="true" />
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}
