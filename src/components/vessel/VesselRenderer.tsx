"use client";

import { memo, useCallback, useMemo, useState } from "react";
import { ChevronRight } from "lucide-react";
import { useT } from "@/lib/i18n";
import { cn } from "@/lib/utils";
import { describeState, specKeyOf, VESSEL_SPEC_VERSION, type TreeNode, type VesselEvent, type VesselSpec } from "@/lib/vessel/spec";
import { loadVesselState, saveVesselState } from "@/lib/vessel/store";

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
  onChange?: (summary: string, specTitle?: string, componentId?: string, value?: number | string | boolean, all?: Saved) => void;
  /** the one canonical interaction event (carries creation + instrument ids) */
  onEvent?: (e: VesselEvent) => void;
}

type Saved = Record<string, number | string | boolean>;

const SHELL =
  "my-3 w-full max-w-full overflow-hidden rounded-[18px] border border-[color-mix(in_srgb,var(--scope-a,var(--gd,#d8b571))_28%,transparent)] bg-[color-mix(in_srgb,var(--background)_82%,var(--scope-a,var(--gd,#d8b571))_6%)] p-3.5 backdrop-blur-[2px]";
const TITLE = "mono-label mb-2.5 text-[10px] uppercase tracking-[0.22em] text-muted-foreground";

function Slider({ spec, h, saved }: { spec: Extract<VesselSpec, { kind: "slider" }>; h: VesselHandlers; saved: Saved }) {
  const [vals, setVals] = useState<Record<string, number>>(() =>
    Object.fromEntries(spec.items.map((i) => [i.id, typeof saved[i.id] === "number" ? Math.min(i.max, Math.max(i.min, saved[i.id] as number)) : i.value]))
  );
  /* report on release, never on every pixel of the drag */
  const commit = useCallback(
    (next: Record<string, number>) => h.onChange?.(describeState(spec, next), spec.title, undefined, undefined, next),
    [h, spec]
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
            onPointerUp={() => commit(vals)}
            onKeyUp={() => commit(vals)}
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

function Cards({ spec, h, saved }: { spec: Extract<VesselSpec, { kind: "cards" }>; h: VesselHandlers; saved: Saved }) {
  const [sel, setSel] = useState<string | null>(() => spec.items.find((c) => saved[c.id] === true)?.id ?? null);
  return (
    <div className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,150px),1fr))] gap-2">
      {spec.items.map((c) => (
        <button
          key={c.id}
          type="button"
          aria-pressed={sel === c.id}
          onClick={() => {
            setSel(c.id);
            h.onChange?.(`Chose: ${c.title}`, spec.title, c.id, true, Object.fromEntries(spec.items.map((x) => [x.id, x.id === c.id])));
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

function Tree({ spec, h }: { spec: Extract<VesselSpec, { kind: "tree" }>; h: VesselHandlers }) {
  const t = useT();
  const [path, setPath] = useState<string[]>([]);
  const pick = useCallback(
    (p: string[]) => {
      setPath(p);
      h.onChange?.(`Entered: ${p.join(" › ")}`, spec.title, undefined, p.join(" › "));
    },
    [h, spec.title]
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

function Palette({ spec, h, saved }: { spec: Extract<VesselSpec, { kind: "palette" }>; h: VesselHandlers; saved: Saved }) {
  const [sel, setSel] = useState<string | null>(() => spec.colors.find((c) => saved[c.id] === true)?.id ?? null);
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
            h.onChange?.(`Chose colour: ${c.name} ${c.hex}`, spec.title, c.id, c.hex, Object.fromEntries(spec.colors.map((x) => [x.id, x.id === c.id])));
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

function VesselOne({ spec, h, saved }: { spec: VesselSpec; h: VesselHandlers; saved: Saved }) {
  let body: React.ReactNode = null;
  switch (spec.kind) {
    case "slider": body = <Slider spec={spec} h={h} saved={saved} />; break;
    case "actions": body = <Actions spec={spec} h={h} />; break;
    case "expandable": body = <Expandable spec={spec} />; break;
    case "cards": body = <Cards spec={spec} h={h} saved={saved} />; break;
    case "tree": body = <Tree spec={spec} h={h} />; break;
    case "palette": body = <Palette spec={spec} h={h} saved={saved} />; break;
    case "timeline": body = <Timeline spec={spec} />; break;
    case "compare": body = <Compare spec={spec} />; break;
  }
  return (
    <section className={SHELL} data-testid={`vessel-${spec.kind}`}>
      {spec.title && <h4 className={TITLE}>{spec.title}</h4>}
      {body}
    </section>
  );
}

export const VesselRenderer = memo(function VesselRenderer({
  specs,
  creationId,
  onAct,
  onChange,
  onEvent,
}: { specs: VesselSpec[]; creationId?: string } & VesselHandlers) {
  /* restored once per creation — local, instant, no network */
  const stored = useMemo(() => (creationId ? loadVesselState(creationId) : {}), [creationId]);
  if (!specs.length) return null;
  return (
    <div className="w-full min-w-0">
      {specs.map((s, i) => {
        const key = specKeyOf(s, i);
        const h: VesselHandlers = {
          onAct,
          onChange: (summary, title, componentId, value, all) => {
            onChange?.(summary, title, componentId, value, all);
            if (creationId) {
              if (all) saveVesselState(creationId, key, { ...(stored[key] ?? {}), ...all });
              onEvent?.({
                v: VESSEL_SPEC_VERSION, creationId, specKey: key, kind: s.kind,
                componentId, value, summary, ts: Date.now(),
              });
            }
          },
        };
        return <VesselOne key={key} spec={s} h={h} saved={(stored[key] ?? {}) as Saved} />;
      })}
    </div>
  );
});
