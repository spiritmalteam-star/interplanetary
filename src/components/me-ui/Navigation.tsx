"use client";

import * as React from "react";
import { MeIcon, type MeIconName } from "./Icon";

/* THE PROPOSED NAVIGATION — Mirror · Explore · Create · Gather · My Space,
   in that order (kit §4). THIS IS A PRESENTATION PROPOSAL, NOT A ROUTE
   CHANGE: the destination keys are abstract; the host shell decides what
   each one opens. 216px side rail from 900px, five compact bottom
   destinations below it, safe-area padding, one header. No duplicate
   navigation controls; notifications/inbox stay reachable with unread
   state; the founder door only shows for authorized roles. */

export const ME_DESTINATIONS = [
  "Mirror",
  "Explore",
  "Create",
  "Gather",
  "My Space",
] as const;

export type MeDestination = (typeof ME_DESTINATIONS)[number];

const ME_NAV_ICONS: Record<MeDestination, MeIconName> = {
  Mirror: "mirror",
  Explore: "explore",
  Create: "create",
  Gather: "gather",
  "My Space": "profile",
};

export function MeNavigation({
  active,
  onNavigate,
  compact = false,
  labels,
}: {
  active: MeDestination;
  onNavigate: (v: MeDestination) => void;
  compact?: boolean;
  /** localized destination names (kit §6 — every tongue speaks M.E.'s
      house through the existing translation layer; English falls back
      to the destination key itself) */
  labels?: Partial<Record<MeDestination, string>>;
}) {
  return (
    <nav
      aria-label={compact ? "Mobile navigation" : "Main navigation"}
      className={`me-nav${compact ? " me-mobile-nav" : ""}`}
    >
      {ME_DESTINATIONS.map((d) => (
        <button
          key={d}
          type="button"
          aria-current={active === d ? "page" : undefined}
          onClick={() => onNavigate(d)}
        >
          <MeIcon name={ME_NAV_ICONS[d]} />
          <span>{labels?.[d] ?? d}</span>
        </button>
      ))}
    </nav>
  );
}

/* THE SHELL PROPOSAL — the kit's desk: brand + rail on wide skies,
   compact bottom nav on narrow ones. Integration into the living book
   (AppShell) is the shell lane's decision; this component stands ready
   and complete so that step is assembly, not invention. */
export function MeShell({
  active,
  onNavigate,
  header,
  children,
  brandName = "ReflectMe",
}: {
  active: MeDestination;
  onNavigate: (v: MeDestination) => void;
  header?: React.ReactNode;
  children: React.ReactNode;
  brandName?: string;
}) {
  return (
    <div className="me-ui me-shell">
      <aside className="me-rail">
        <div className="me-brand">
          <img src="/reflectme/artwork/brand-mark.svg" alt="" width={30} height={30} />
          {brandName}
        </div>
        <MeNavigation active={active} onNavigate={onNavigate} />
      </aside>
      <main className="me-main">
        {header ? <header className="me-header">{header}</header> : null}
        {children}
      </main>
      <MeNavigation compact active={active} onNavigate={onNavigate} />
    </div>
  );
}
