"use client";

import { memo, useCallback, useMemo, useState } from "react";
import { ChevronRight } from "lucide-react";
import { useT } from "@/lib/i18n";
import { cn } from "@/lib/utils";
import { describeState, type TreeNode, type VesselEvent, type VesselSpec } from "@/lib/vessel/spec";
import { readInstrumentState, writeInstrumentState, type StoredInstrument } from "@/lib/vessel/state";

/* ------------------------------------------------------------------ */
/*  THE VESSEL RENDERER — one registry, validated specs in, living     */
/*  instruments out. Every instrument holds real state and tells M.E.  */
/*  what changed through onChange (one plain sentence) or onAct (a     */
/*  prompt the visitor chose). No timers, no listeners outside the     */
/*  instrument, no generated code is ever run.                         */
/* ------------------------------------------------------------------ */

export interface VesselHandlers {
  /** a button the visitor pressed — send this prompt to M.E. */
  onAct?: (prompt: string) => void;
  /** an instrument's values changed — plain sentence for M.E.'s next turn */
  onChange?: (summary: string, specTitle?: string) => void;
  /** a structured touch (ZAI-38 event contract) — queued by the host, rides the visitor's next words */
  onEvent?: (ev: VesselEvent) => void;
}

/* the extras VesselOne hands each interactive instrument: identity,
   structured emission, and persistent memory (conversation-scoped) */
export interface InstrumentExtras {
  specId: string;
  initial: StoredInstrument | null;
  emit: (action: VesselEvent["action"], componentId: string, values: Record<string, string | number | boolean>) => void;
  remember: (values: Record<string, number | string | boolean>, picked?: string) => void;
}

const SHELL =
  "my-3 w-full max-w-full overflow-hidden rounded-[18px] border border-[color-mix(in_srgb,var(--scope-a,var(--gd,#d8b571))_28%,transparent)] bg-[color-mix(in_srgb,var(--background)_82%,var(--scope-a,var(--gd,#d8b571))_6%)] p-3.5 backdrop-blur-[2px]";
const TITLE = "mono-label mb-2.5 text-[10px] uppercase tracking-[0.22em] text-muted-foreground";

function Slider({ spec, h, x }: { spec: Extract<VesselSpec, { kind: "slider" }>; h: VesselHandlers; x?: InstrumentExtras }) {
  const [vals, setVals] = useState<Record<string, number>>(() => {
    const base = Object.fromEntries(spec.items.map((i) => [i.id, i.value]));
    /* the memory: the instrument stands where the visitor left it */
    if (x?.initial?.values) {
      for (const k of Object.keys(base)) {
        const v = x.initial.values[k];
        if (typeof v === "number") base[k] = v;
      }
    }
    return base;
  });
  /* report on release, never on every pixel of the drag */
  const commit = useCallback(
    (next: Record<string, number>, releasedId?: string) => {
      h.onChange?.(describeState(spec, next), spec.title);
      x?.emit("change", releasedId ?? "", next);
      x?.remember(next);
    },
    [h, spec, x]
  );
  return (
    <div className="flex flex-col gap-3">
      {spec.items.map((i) => (
        <label key={i.id} className="block">
          <span className="flex items-baseline justify-between text-[12.5px]">
            <span>{i.label}</span>
            <span className="tabular-nums text-muted-foreground">
              {Math.round(vals[i.id] * 100) / 100}
              {i.unit ? ` ${i.unit}` : ""}
            </span>
          </span>
          <input
            type="range"
            min={i.min}
            max={i.max}
            step={i.step}
            value={vals[i.id]}
            onChange={(e) => setVals((v) => ({ ...v, [i.id]: Number(e.target.value) }))}
            onPointerUp={() => commit(vals, i.id)}
            onKeyUp={() => commit(vals, i.id)}
            aria-label={i.label}
            className="mt-1 h-6 w-full cursor-pointer accent-[var(--scope-a,var(--gd,#d8b571))]"
          />
        </label>
      ))}
    </div>
  );
}

function Actions({ spec, h }: { spec: Extract<VesselSpec, { kind: "actions" }>; h: VesselHandlers }) {
  return (
    <div className="flex flex-wrap gap-2">
      {spec.items.map((a) => (
        <button
          key={a.id}
          type="button"
          onClick={() => h.onAct?.(a.prompt)}
          className="focus-glow rounded-full border border-[color-mix(in_srgb,var(--scope-a,var(--gd,#d8b571))_55%,transparent)] bg-[color-mix(in_srgb,var(--scope-a,var(--gd,#d8b571))_10%,var(--background))] px-3.5 py-1.5 text-[12.5px] text-foreground transition-colors duration-300 hover:bg-[color-mix(in_srgb,var(--scope-a,var(--gd,#d8b571))_22%,var(--background))]"
        >
          {a.label}
        </button>
      ))}
    </div>
  );
}

function Expandable({ spec }: { spec: Extract<VesselSpec, { kind: "expandable" }> }) {
  const [open, setOpen] = useState<string | null>(null);
  return (
    <div className="flex flex-col divide-y divide-[var(--hairline,rgba(128,128,128,0.2))]">
      {spec.items.map((e) => {
        const on = open === e.id;
        return (
          <div key={e.id}>
            <button
              type="button"
              aria-expanded={on}
              onClick={() => setOpen(on ? null : e.id)}
              className="flex w-full items-center gap-2 py-2 text-left text-[13px]"
            >
              <ChevronRight className={cn("size-3.5 shrink-0 transition-transform duration-300", on && "rotate-90")} aria-hidden="true" />
              {e.title}
            </button>
            {on && <p className="pb-2 pl-5 text-[13px] leading-relaxed text-muted-foreground">{e.body}</p>}
          </div>
        );
      })}
    </div>
  );
}

function Cards({ spec, h, x }: { spec: Extract<VesselSpec, { kind: "cards" }>; h: VesselHandlers; x?: InstrumentExtras }) {
  const [sel, setSel] = useState<string | null>(x?.initial?.picked ?? null);
  return (
    <div className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,150px),1fr))] gap-2">
      {spec.items.map((c) => (
        <button
          key={c.id}
          type="button"
          aria-pressed={sel === c.id}
          onClick={() => {
            setSel(c.id);
            h.onChange?.(`Chose: ${c.title}`, spec.title);
            x?.emit("select", c.id, { choice: c.title });
            x?.remember({}, c.id);
          }}
          style={c.accent ? ({ "--scope-a": c.accent } as React.CSSProperties) : undefined}
          className={cn(
            "rounded-[14px] border p-2.5 text-left transition-colors duration-300",
            sel === c.id
              ? "border-[var(--scope-a,var(--gd,#d8b571))] bg-[color-mix(in_srgb,var(--scope-a,var(--gd,#d8b571))_16%,var(--background))]"
              : "border-[var(--hairline,rgba(128,128,128,0.25))]"
          )}
        >
          <span className="block text-[13px] font-semibold">{c.title}</span>
          {c.body && <span className="mt-1 block text-[12px] leading-snug text-muted-foreground">{c.body}</span>}
        </button>
      ))}
    </div>
  );
}

function Branch({ node, depth, trail, onPick }: { node: TreeNode; depth: number; trail: string[]; onPick: (path: string[]) => void }) {
  const [open, setOpen] = useState(depth === 0);
  const path = [...trail, node.label];
  const kids = node.children ?? [];
  return (
    <li>
      <button
        type="button"
        aria-expanded={kids.length ? open : undefined}
        onClick={() => {
          if (kids.length) setOpen((o) => !o);
          onPick(path);
        }}
        className="flex w-full items-center gap-1.5 py-1 text-left text-[13px]"
      >
        {kids.length > 0 ? (
          <ChevronRight className={cn("size-3.5 shrink-0 transition-transform duration-300", open && "rotate-90")} aria-hidden="true" />
        ) : (
          <span className="size-3.5 shrink-0 text-center text-[8px] leading-[14px]" aria-hidden="true">●</span>
        )}
        {node.label}
      </button>
      {open && node.note && <p className="pl-5 text-[12px] text-muted-foreground">{node.note}</p>}
      {open && kids.length > 0 && (
        <ul className="ml-2 border-l border-[var(--hairline,rgba(128,128,128,0.25))] pl-3">
          {kids.map((k) => (
            <Branch key={k.id} node={k} depth={depth + 1} trail={path} onPick={onPick} />
          ))}
        </ul>
      )}
    </li>
  );
}

function Tree({ spec, h, x }: { spec: Extract<VesselSpec, { kind: "tree" }>; h: VesselHandlers; x?: InstrumentExtras }) {
  const t = useT();
  const [path, setPath] = useState<string[]>([]);
  const pick = useCallback(
    (p: string[]) => {
      setPath(p);
      h.onChange?.(`Entered: ${p.join(" › ")}`, spec.title);
      x?.emit("enter", "", { path: p.join(" › ") });
      x?.remember({}, p[p.length - 1]);
    },
    [h, spec.title, x]
  );
  return (
    <div>
      <ul><Branch node={spec.root} depth={0} trail={[]} onPick={pick} /></ul>
      {path.length > 1 && (
        <button
          type="button"
          onClick={() => h.onAct?.(`Go deeper into: ${path.join(" › ")}`)}
          className="focus-glow mt-2 rounded-full border border-[var(--hairline,rgba(128,128,128,0.35))] px-3 py-1 text-[12px]"
        >
          {t("Explore this branch")}
        </button>
      )}
    </div>
  );
}

function Palette({ spec, h, x }: { spec: Extract<VesselSpec, { kind: "palette" }>; h: VesselHandlers; x?: InstrumentExtras }) {
  const [sel, setSel] = useState<string | null>(x?.initial?.picked ?? null);
  return (
    <div className="flex flex-wrap gap-2.5">
      {spec.colors.map((c) => (
        <button
          key={c.id}
          type="button"
          aria-pressed={sel === c.id}
          aria-label={`${c.name} ${c.hex}`}
          onClick={() => {
            setSel(c.id);
            h.onChange?.(`Chose colour: ${c.name} ${c.hex}`, spec.title);
            x?.emit("pick", c.id, { hex: c.hex, name: c.name });
            x?.remember({}, c.id);
          }}
          className="flex flex-col items-center gap-1 text-[11px]"
        >
          <span
            className={cn("size-10 rounded-full border-2", sel === c.id ? "border-foreground" : "border-transparent")}
            style={{ backgroundColor: c.hex }}
          />
          {c.name}
        </button>
      ))}
    </div>
  );
}

function Timeline({ spec }: { spec: Extract<VesselSpec, { kind: "timeline" }> }) {
  const [open, setOpen] = useState<string | null>(null);
  return (
    <ol className="relative ml-1.5 border-l border-[var(--hairline,rgba(128,128,128,0.35))] pl-4">
      {spec.items.map((i) => (
        <li key={i.id} className="pb-2.5">
          <button type="button" onClick={() => setOpen(open === i.id ? null : i.id)} aria-expanded={open === i.id} className="text-left text-[13px] font-semibold">
            {i.label}
          </button>
          {open === i.id && i.body && <p className="mt-0.5 text-[12.5px] text-muted-foreground">{i.body}</p>}
        </li>
      ))}
    </ol>
  );
}

function Compare({ spec }: { spec: Extract<VesselSpec, { kind: "compare" }> }) {
  return (
    <div className="grid gap-2" style={{ gridTemplateColumns: `repeat(${spec.columns.length}, minmax(0,1fr))` }}>
      {spec.columns.map((c) => (
        <div key={c.id} className="min-w-0 rounded-[12px] border border-[var(--hairline,rgba(128,128,128,0.25))] p-2">
          <p className="text-[12.5px] font-semibold">{c.title}</p>
          <ul className="mt-1 space-y-1 text-[12px] text-muted-foreground">
            {c.rows.map((r, i) => <li key={i} className="break-words">{r}</li>)}
          </ul>
        </div>
      ))}
    </div>
  );
}

/* ---------- the four reconciled instruments (ZAI-38): validated in the
   same grammar, painted in the same glass, bounded by the same limits ---------- */

function Diagram({ spec, x }: { spec: Extract<VesselSpec, { kind: "diagram" }>; x?: InstrumentExtras }) {
  const [sel, setSel] = useState<string | null>(x?.initial?.picked ?? null);
  return (
    <div
      className="relative w-full overflow-hidden rounded-[12px] border border-[var(--hairline,rgba(128,128,128,0.25))]"
      style={{ aspectRatio: "16 / 10", background: "color-mix(in srgb, var(--background) 55%, var(--scope-a, var(--gd, #d8b571)) 7%)" }}
    >
      <svg className="absolute inset-0 size-full" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
        {spec.edges.map((e, i) => {
          const a = spec.nodes.find((n) => n.id === e.from);
          const b = spec.nodes.find((n) => n.id === e.to);
          if (!a || !b) return null;
          return (
            <line
              key={i}
              x1={a.x}
              y1={a.y}
              x2={b.x}
              y2={b.y}
              className="stroke-muted-foreground/40"
              strokeWidth={1}
              vectorEffect="non-scaling-stroke"
            />
          );
        })}
      </svg>
      {spec.nodes.map((n) => (
        <button
          key={n.id}
          type="button"
          aria-pressed={sel === n.id}
          onClick={() => {
            setSel(n.id);
            x?.emit("select", n.id, { label: n.label });
            x?.remember({}, n.id);
          }}
          style={{ left: `${n.x}%`, top: `${n.y}%` }}
          className={cn(
            "absolute max-w-[46%] -translate-x-1/2 -translate-y-1/2 truncate rounded-full border px-2 py-0.5 text-[10.5px] leading-tight transition-colors duration-300",
            sel === n.id
              ? "border-[var(--scope-a,var(--gd,#d8b571))] bg-[color-mix(in_srgb,var(--scope-a,var(--gd,#d8b571))_20%,var(--background))]"
              : "border-[var(--hairline,rgba(128,128,128,0.35))] bg-[color-mix(in_srgb,var(--background)_88%,transparent)]"
          )}
        >
          {n.label}
        </button>
      ))}
    </div>
  );
}

function Field({ spec, x }: { spec: Extract<VesselSpec, { kind: "field" }>; x?: InstrumentExtras }) {
  const [vals, setVals] = useState<Record<string, string>>(() => {
    const base: Record<string, string> = {};
    for (const f of spec.fields) {
      base[f.id] =
        f.kind === "choice"
          ? (f.options?.[0] ?? "")
          : f.value !== undefined
            ? String(f.value)
            : "";
    }
    /* the desk stands where the visitor last left it */
    if (x?.initial?.values) {
      for (const k of Object.keys(base)) {
        const v = x.initial.values[k];
        if (v !== undefined && v !== null) base[k] = String(v);
      }
    }
    return base;
  });
  const set = (id: string, v: string) => {
    setVals((prev) => {
      const next = { ...prev, [id]: v };
      x?.remember(next);
      return next;
    });
  };
  const offer = () => {
    x?.emit("submit", "", vals);
    x?.remember(vals);
  };
  return (
    <div className="flex flex-col gap-2.5">
      {spec.fields.map((f) => (
        <label key={f.id} className="block">
          <span className="mb-1 block text-[12.5px]">{f.label}</span>
          {f.kind === "choice" ? (
            <select
              value={vals[f.id] ?? ""}
              onChange={(e) => set(f.id, e.target.value)}
              aria-label={f.label}
              className="focus-glow w-full rounded-[10px] border border-[var(--hairline,rgba(128,128,128,0.35))] bg-[color-mix(in_srgb,var(--background)_80%,transparent)] px-2.5 py-1.5 text-[12.5px] text-foreground outline-none"
            >
              {(f.options ?? []).map((o) => (
                <option key={o} value={o}>
                  {o}
                </option>
              ))}
            </select>
          ) : (
            <input
              type={f.kind === "number" ? "number" : "text"}
              value={vals[f.id] ?? ""}
              onChange={(e) => set(f.id, e.target.value)}
              aria-label={f.label}
              className="focus-glow w-full rounded-[10px] border border-[var(--hairline,rgba(128,128,128,0.35))] bg-[color-mix(in_srgb,var(--background)_80%,transparent)] px-2.5 py-1.5 text-[12.5px] text-foreground outline-none placeholder:text-muted-foreground/60"
            />
          )}
        </label>
      ))}
      <button
        type="button"
        onClick={offer}
        className="focus-glow self-start rounded-full border border-[color-mix(in_srgb,var(--scope-a,var(--gd,#d8b571))_55%,transparent)] bg-[color-mix(in_srgb,var(--scope-a,var(--gd,#d8b571))_10%,var(--background))] px-3.5 py-1.5 text-[12.5px] transition-colors duration-300 hover:bg-[color-mix(in_srgb,var(--scope-a,var(--gd,#d8b571))_22%,var(--background))]"
      >
        Offer
      </button>
    </div>
  );
}

function Meter({ spec }: { spec: Extract<VesselSpec, { kind: "meter" }> }) {
  const pct = Math.min(100, Math.max(0, Math.round((spec.value / spec.max) * 100)));
  const toneColor =
    spec.tone === "deep"
      ? "rgba(126,116,168,0.92)"
      : spec.tone === "alive"
        ? "rgba(196,152,92,0.95)"
        : "rgba(146,156,146,0.9)";
  return (
    <div>
      <div className="flex items-baseline justify-between text-[12.5px]">
        <span>{spec.label}</span>
        <span className="tabular-nums text-muted-foreground">
          {Math.round(spec.value * 100) / 100} / {spec.max}
        </span>
      </div>
      <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-[color-mix(in_srgb,var(--scope-a,var(--gd,#d8b571))_14%,transparent)]">
        <div
          className="h-full rounded-full transition-[width] duration-700 ease-out"
          style={{ width: `${pct}%`, background: toneColor }}
        />
      </div>
    </div>
  );
}

function Canvas({ spec }: { spec: Extract<VesselSpec, { kind: "canvas" }> }) {
  const px = (v: number | undefined, span: number, fallback: number) => `${(((v ?? fallback) / span) * 100).toFixed(2)}%`;
  return (
    <div
      className="relative w-full max-w-full overflow-hidden rounded-[12px] border border-[var(--hairline,rgba(128,128,128,0.25))]"
      style={{
        aspectRatio: `${spec.width} / ${spec.height}`,
        background: spec.background ?? "color-mix(in srgb, var(--background) 70%, var(--scope-a, var(--gd, #d8b571)) 8%)",
      }}
    >
      {spec.elements.map((el) => {
        const base: React.CSSProperties = {
          position: "absolute",
          left: px(el.x, spec.width, 0),
          top: px(el.y, spec.height, 0),
          opacity: el.opacity,
        };
        if (el.type === "rect") {
          return <div key={el.id} style={{ ...base, width: px(el.w, spec.width, 40), height: px(el.h, spec.height, 40), background: el.fill ?? "rgba(216,181,113,0.45)" }} />;
        }
        if (el.type === "circle") {
          return (
            <span
              key={el.id}
              className="absolute rounded-full"
              style={{
                left: px(el.x, spec.width, 0),
                top: px(el.y, spec.height, 0),
                width: px((el.r ?? 10) * 2, spec.width, 20),
                aspectRatio: "1 / 1",
                background: el.fill ?? "rgba(216,181,113,0.55)",
                opacity: el.opacity,
              }}
            />
          );
        }
        if (el.type === "line") {
          return <span key={el.id} style={{ ...base, width: px(el.w, spec.width, 60), height: "1px", background: el.fill ?? "rgba(128,128,128,0.6)" }} />;
        }
        return (
          <span
            key={el.id}
            className="absolute whitespace-pre-wrap"
            style={{ ...base, color: el.fill ?? "var(--foreground)", fontSize: "12px", maxWidth: "92%" }}
          >
            {el.text}
          </span>
        );
      })}
    </div>
  );
}

function VesselOne({ spec, h, scope, specId }: { spec: VesselSpec; h: VesselHandlers; scope?: string; specId: string }) {
  /* the extras: identity, structured emission, persistent memory */
  const x = useMemo<InstrumentExtras | undefined>(() => {
    if (!scope) return undefined;
    const initial = readInstrumentState(scope, specId);
    return {
      specId,
      initial,
      emit: (action, componentId, values) => h.onEvent?.({ kind: spec.kind, specId, componentId, action, values }),
      remember: (values, picked) => writeInstrumentState(scope, specId, { kind: spec.kind, values, picked }),
    };
  }, [scope, specId, h, spec.kind]);
  let body: React.ReactNode = null;
  switch (spec.kind) {
    case "slider": body = <Slider spec={spec} h={h} x={x} />; break;
    case "actions": body = <Actions spec={spec} h={h} />; break;
    case "expandable": body = <Expandable spec={spec} />; break;
    case "cards": body = <Cards spec={spec} h={h} x={x} />; break;
    case "tree": body = <Tree spec={spec} h={h} x={x} />; break;
    case "palette": body = <Palette spec={spec} h={h} x={x} />; break;
    case "timeline": body = <Timeline spec={spec} />; break;
    case "compare": body = <Compare spec={spec} />; break;
    case "diagram": body = <Diagram spec={spec} x={x} />; break;
    case "field": body = <Field spec={spec} x={x} />; break;
    case "meter": body = <Meter spec={spec} />; break;
    case "canvas": body = <Canvas spec={spec} />; break;
  }
  return (
    <section className={SHELL} data-testid={`vessel-${spec.kind}`} data-vessel-id={specId}>
      {spec.title && <h4 className={TITLE}>{spec.title}</h4>}
      {body}
    </section>
  );
}

export const VesselRenderer = memo(function VesselRenderer({
  specs,
  storageScope,
  idPrefix,
  onAct,
  onChange,
  onEvent,
}: { specs: VesselSpec[]; storageScope?: string; /** the constellation's own ids: workspaces carry "cx0-", "cx1-" … so every window's instruments keep their own honest identity */ idPrefix?: string } & VesselHandlers) {
  const h = useMemo(() => ({ onAct, onChange, onEvent }), [onAct, onChange, onEvent]);
  if (!specs.length) return null;
  const prefix = typeof idPrefix === "string" ? idPrefix.replace(/[^a-zA-Z0-9_-]/g, "").slice(0, 16) : "";
  return (
    <div className="w-full min-w-0">
      {specs.map((s, i) => (
        <VesselOne key={i} spec={s} h={h} scope={storageScope} specId={`${prefix}vs${i}`} />
      ))}
    </div>
  );
});
