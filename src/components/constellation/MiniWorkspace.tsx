"use client";

/* ------------------------------------------------------------------ */
/*  ONE MINIATURE WORKSPACE — an independent living expression.         */
/*                                                                     */
/*  (Mirror Constellation §2): every workspace supports                */
/*    · compact preview          · expanded interactive state          */
/*    · fullscreen exploration   · return to its miniature position    */
/*    · collapse and dismissal   · persistent creation state           */
/*  The interactive core is the ONE canonical VesselRenderer — the     */
/*  same instruments, the same persistence law (storageScope), the     */
/*  same event contract. The card itself is small glass with small     */
/*  symbols, quiet enough to never interfere with the words.           */
/* ------------------------------------------------------------------ */

import { memo, useCallback } from "react";
import { VesselRenderer } from "@/components/vessel/VesselRenderer";
import type { VesselEvent } from "@/lib/vessel/spec";
import { WorkspacePreview } from "./WorkspacePreview";
import type { ConstellationWorkspace } from "@/lib/vessel/constellation";

/* ---------- the lenses' own marks — one crystalline glyph each ---------- */

function LensGlyph({ lens, className }: { lens: string; className?: string }) {
  const known = (
    {
      illustration: (
        <>
          <circle cx="10" cy="10" r="6.2" />
          <circle cx="10" cy="10" r="2.2" className="const-glyph-fill" />
        </>
      ),
      simulation: (
        <path d="M 4 12 C 6.5 8, 8.5 8, 10 10.5 C 11.5 13, 13.5 13, 16 9" />
      ),
      mechanism: (
        <>
          <circle cx="5.5" cy="6" r="1.6" className="const-glyph-fill" />
          <circle cx="14.5" cy="6" r="1.6" className="const-glyph-fill" />
          <circle cx="10" cy="14" r="1.6" className="const-glyph-fill" />
          <path d="M 6.8 7 L 9 12.5 M 13.2 7 L 11 12.5 M 7 6 L 13 6" />
        </>
      ),
      branching: <path d="M 10 15 L 10 9 M 10 9 L 5.5 5 M 10 9 L 14.5 5" />,
      knowledge: (
        <>
          <circle cx="10" cy="10" r="2" className="const-glyph-fill" />
          <ellipse cx="10" cy="10" rx="7" ry="3.4" />
        </>
      ),
      composition: <path d="M 10 4 L 15 10 L 10 16 L 5 10 Z" />,
      synthesis: (
        <>
          <path d="M 10 3.5 V 6.5 M 10 13.5 V 16.5 M 3.5 10 H 6.5 M 13.5 10 H 16.5" />
          <circle cx="10" cy="10" r="2.6" className="const-glyph-fill" />
        </>
      ),
    } as Record<string, React.ReactNode>
  )[lens];
  return (
    <svg viewBox="0 0 20 20" className={className ?? "const-lens-glyph"} aria-hidden="true">
      <path d="M 10 1.2 L 18.8 10 L 10 18.8 L 1.2 10 Z" className="const-glyph-diamond" />
      {known ?? <circle cx="10" cy="10" r="3" className="const-glyph-fill" />}
    </svg>
  );
}

/* ---------- the small hands — expand, minimize, fullscreen, dismiss ---------- */

function Hand({
  label,
  onClick,
  children,
  testId,
}: {
  label: string;
  onClick: (e: React.MouseEvent) => void;
  children: React.ReactNode;
  testId?: string;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      data-testid={testId}
      onClick={onClick}
      className="const-hand"
    >
      {children}
    </button>
  );
}

const ExpandGlyph = () => (
  <svg viewBox="0 0 16 16" aria-hidden="true">
    <path d="M 6 2.5 H 2.5 V 6 M 10 2.5 H 13.5 V 6 M 6 13.5 H 2.5 V 10 M 10 13.5 H 13.5 V 10" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" />
    <circle cx="8" cy="8" r="1.4" fill="currentColor" />
  </svg>
);
const MinimizeGlyph = () => (
  <svg viewBox="0 0 16 16" aria-hidden="true">
    <path d="M 2.5 6 H 6 V 2.5 M 13.5 6 H 10 V 2.5 M 2.5 10 H 6 V 13.5 M 13.5 10 H 10 V 13.5" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" />
  </svg>
);
const FullGlyph = () => (
  <svg viewBox="0 0 16 16" aria-hidden="true">
    <rect x="2.5" y="3.5" width="11" height="9" rx="1.6" fill="none" stroke="currentColor" strokeWidth="1.4" />
    <circle cx="8" cy="8" r="1.5" fill="currentColor" />
  </svg>
);
const CloseGlyph = () => (
  <svg viewBox="0 0 16 16" aria-hidden="true">
    <path d="M 4.5 4.5 L 11.5 11.5 M 11.5 4.5 L 4.5 11.5" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" />
  </svg>
);

/* ---------- the shared breath — slim bound-parameter rail ---------- */

function SharedRail({
  names,
  values,
  onChange,
}: {
  names: string[];
  values: Record<string, number | string | boolean>;
  onChange: (param: string, value: number | string | boolean) => void;
}) {
  if (!names.length) return null;
  return (
    <div className="const-shared-rail" role="group" aria-label="Shared parameters">
      {names.map((name) => {
        const v = values[name];
        const numeric = typeof v !== "number" ? NaN : v;
        const ratio = Number.isFinite(numeric) ? Math.min(1, Math.max(0, numeric <= 10 ? numeric / 10 : numeric / 100)) : 0.5;
        return (
          <label key={name} className="const-shared-param">
            <span className="const-shared-name">{name}</span>
            <input
              type="range"
              min={0}
              max={100}
              step={1}
              value={Math.round(ratio * 100)}
              aria-label={name}
              onChange={(e) => onChange(name, Number(e.target.value) / 100)}
              className="const-shared-slider"
            />
          </label>
        );
      })}
    </div>
  );
}

/* ---------- the expanded body — the real instrument stands ---------- */

function WorkspaceBody({
  ws,
  storageScope,
  shared,
  onSharedChange,
  onEvent,
  onAsk,
}: {
  ws: ConstellationWorkspace;
  storageScope: string;
  shared: Record<string, number | string | boolean>;
  onSharedChange: (param: string, value: number | string | boolean) => void;
  onEvent: (ev: VesselEvent) => void;
  onAsk?: (prompt: string) => void;
}) {
  const handleEvent = useCallback(
    (ev: VesselEvent) => {
      /* the shared breath: a touch on a bound component moves the whole
         constellation's parameter — locally, no provider hears a wiggle */
      if (ws.shared?.length && ev.componentId) {
        const name = ev.componentId.toLowerCase();
        if (ws.shared.includes(name) && ev.values && typeof ev.values.value === "number") {
          const raw = ev.values.value as number;
          const item = ws.spec.kind === "slider" ? ws.spec.items.find((i) => i.id === ev.componentId) : undefined;
          if (item) {
            const frac = Math.min(1, Math.max(0, (raw - item.min) / Math.max(1e-6, item.max - item.min)));
            onSharedChange(name, frac);
          }
        }
      }
      onEvent(ev);
    },
    [ws, onSharedChange, onEvent]
  );
  return (
    <div className="const-body">
      <SharedRail names={ws.shared ?? []} values={shared} onChange={onSharedChange} />
      <VesselRenderer specs={[ws.spec]} storageScope={storageScope} onEvent={handleEvent} onAct={onAsk} />
    </div>
  );
}

/* ---------- the card, in both of its states ---------- */

export interface MiniWorkspaceProps {
  ws: ConstellationWorkspace;
  storageScope: string;
  shared: Record<string, number | string | boolean>;
  onSharedChange: (param: string, value: number | string | boolean) => void;
  onEvent: (ev: VesselEvent) => void;
  onAsk?: (prompt: string) => void;
  expanded: boolean;
  fullscreen: boolean;
  onExpand: () => void;
  onMinimize: () => void;
  onFullscreenToggle: () => void;
  onDismiss: () => void;
  testId: string;
  sheet?: boolean;
}

function MiniWorkspaceImpl({
  ws,
  storageScope,
  shared,
  onSharedChange,
  onEvent,
  onAsk,
  expanded,
  fullscreen,
  onExpand,
  onMinimize,
  onFullscreenToggle,
  onDismiss,
  testId,
  sheet = false,
}: MiniWorkspaceProps) {
  /* the preview's breath: the first shared parameter, when it lives */
  const firstParam = ws.shared?.[0];
  const rawRatio = firstParam ? shared[firstParam] : undefined;
  const sharedRatio = typeof rawRatio === "number" && rawRatio >= 0 && rawRatio <= 1 ? rawRatio : undefined;

  if (!expanded) {
    return (
      <div
        className="const-card"
        data-testid={`${testId}-card`}
        style={{ ["--ws-tint" as string]: "var(--scope-a, var(--gd, #d8b571))" }}
      >
        <button type="button" className="const-card-main" onClick={onExpand} aria-haspopup="dialog" aria-label={`${ws.title} — open workspace`} data-testid={`${testId}-open`}>
          <span className="const-card-head">
            <LensGlyph lens={ws.lens} />
            <span className="const-card-title">{ws.title}</span>
          </span>
          {ws.note ? <span className="const-card-note">{ws.note}</span> : null}
          <span className="const-card-preview">
            <WorkspacePreview spec={ws.spec} sharedRatio={sharedRatio} />
          </span>
          <span className="const-card-foot">
            <span className="const-card-lensname">{ws.lens}</span>
            <span className="const-card-expand">
              <ExpandGlyph />
            </span>
          </span>
        </button>
        <span className="const-card-tools">
          <Hand label="Expand workspace" onClick={(e) => { e.stopPropagation(); onExpand(); }} testId={`${testId}-expand`}>
            <ExpandGlyph />
          </Hand>
          <Hand label="Dismiss this expression" onClick={(e) => { e.stopPropagation(); onDismiss(); }} testId={`${testId}-dismiss`}>
            <CloseGlyph />
          </Hand>
        </span>
      </div>
    );
  }

  return (
    <div
      className={`const-panel${fullscreen ? " const-panel-full" : ""}${sheet ? " const-sheet" : ""}`}
      role="dialog"
      aria-label={ws.title}
      data-testid={`${testId}-panel`}
      style={{ ["--ws-tint" as string]: "var(--scope-a, var(--gd, #d8b571))" }}
    >
      <div className="const-panel-head">
        <LensGlyph lens={ws.lens} className="const-lens-glyph const-lens-glyph-panel" />
        <div className="const-panel-headtext">
          <span className="const-panel-title">{ws.title}</span>
          {ws.note ? <span className="const-panel-note">{ws.note}</span> : null}
        </div>
        <div className="const-panel-tools">
          {!sheet && (
            <Hand label={fullscreen ? "Return to the panel" : "Explore fullscreen"} onClick={onFullscreenToggle} testId={`${testId}-fullscreen`}>
              <FullGlyph />
            </Hand>
          )}
          <Hand label="Minimize — return to its place" onClick={onMinimize} testId={`${testId}-minimize`}>
            <MinimizeGlyph />
          </Hand>
          <Hand label="Dismiss this expression" onClick={onDismiss} testId={`${testId}-dismiss`}>
            <CloseGlyph />
          </Hand>
        </div>
      </div>
      <div className="const-panel-body">
        <WorkspaceBody
          ws={ws}
          storageScope={storageScope}
          shared={shared}
          onSharedChange={onSharedChange}
          onEvent={onEvent}
          onAsk={onAsk}
        />
      </div>
    </div>
  );
}

export const MiniWorkspace = memo(MiniWorkspaceImpl);
export { LensGlyph };
