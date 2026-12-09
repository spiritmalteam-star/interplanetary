"use client";

import * as React from "react";
import { MeIcon, type MeIconName } from "./Icon";

/* THE QUIET CONTROLS — native accessible buttons wearing the kit's
   seven variants (primary / gold / secondary / glass / ghost / danger /
   selected). The kit's per-state SVGs were appearance references; the
   interaction stays a real <button> with real disabled/loading/focus
   states (§3). One primary action per surface, by law. */

export type MeButtonVariant =
  | "primary"
  | "gold"
  | "secondary"
  | "glass"
  | "ghost"
  | "danger"
  | "selected";

export type MeButtonProps = React.ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: MeButtonVariant;
  busy?: boolean;
};

export function MeButton({
  variant = "secondary",
  busy = false,
  className = "",
  type = "button",
  disabled,
  children,
  ...props
}: MeButtonProps) {
  return (
    <button
      type={type}
      className={`me-button ${variant}${busy ? " is-busy" : ""}${className ? ` ${className}` : ""}`}
      disabled={disabled || busy}
      aria-busy={busy || undefined}
      {...props}
    >
      {children}
    </button>
  );
}

/* Icon-only control: the label is the accessible name (aria-label +
   title), the target is the shared 44px button. */
export function MeIconButton({
  icon,
  label,
  variant = "ghost",
  iconSize = 20,
  className = "",
  ...props
}: MeButtonProps & {
  icon: MeIconName;
  label: string;
  iconSize?: number;
}) {
  return (
    <MeButton
      variant={variant}
      className={`me-icon-button${className ? ` ${className}` : ""}`}
      aria-label={label}
      title={label}
      {...props}
    >
      <MeIcon name={icon} size={iconSize} />
    </MeButton>
  );
}
