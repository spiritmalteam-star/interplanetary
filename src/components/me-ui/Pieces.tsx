"use client";

import * as React from "react";
import { MeIcon, type MeIconName } from "./Icon";

/* THE QUIET PIECES — tabs, chips, list rows, progress, empty states.
   Straight from the kit's contract: 44px tab targets, aria-pressed
   tabs, one jade selected tone, amethyst for selected conceptual
   categories, honest empty states (never invented counts). */

export function MeTabs<T extends string>({
  values,
  value,
  onChange,
  label,
}: {
  values: readonly T[];
  value: T;
  onChange: (v: T) => void;
  label: string;
}) {
  return (
    <div className="me-tabs" role="group" aria-label={label}>
      {values.map((v) => (
        <button
          key={v}
          type="button"
          aria-pressed={v === value}
          onClick={() => onChange(v)}
        >
          {v}
        </button>
      ))}
    </div>
  );
}

export function MeChip({
  children,
  tone = "neutral",
}: {
  children: React.ReactNode;
  tone?: "neutral" | "jade" | "purple";
}) {
  return <span className={`me-chip ${tone}`}>{children}</span>;
}

export function MeRow({
  icon,
  title,
  description,
  onOpen,
}: {
  icon: MeIconName;
  title: string;
  description?: string;
  onOpen: () => void;
}) {
  return (
    <button
      type="button"
      className="me-button ghost me-list-row"
      style={{ width: "100%", justifyContent: "flex-start", textAlign: "left" }}
      onClick={onOpen}
    >
      <MeIcon name={icon} />
      <span className="me-grow">
        <strong>{title}</strong>
        {description ? <span className="me-muted">{description}</span> : null}
      </span>
      <MeIcon name="chevron" />
    </button>
  );
}

export function MeProgress({
  value,
  max,
  label,
}: {
  value: number;
  max: number;
  label: string;
}) {
  return (
    <div className="me-stack">
      <div className="me-row me-between">
        <span className="me-muted">{label}</span>
        <span className="me-muted">
          {value} / {max}
        </span>
      </div>
      <progress className="me-progress" value={value} max={max} aria-label={label} />
    </div>
  );
}

export function MeEmptyState({
  title,
  description,
  action,
  onAction,
}: {
  title: string;
  description: string;
  action?: string;
  onAction?: () => void;
}) {
  return (
    <div className="me-empty">
      <h2>{title}</h2>
      <p className="me-muted">{description}</p>
      {action && onAction ? (
        <button type="button" className="me-button primary" onClick={onAction}>
          {action}
        </button>
      ) : null}
    </div>
  );
}
