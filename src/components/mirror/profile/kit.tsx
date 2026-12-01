"use client";

/* ------------------------------------------------------------------ */
/*  THE FRONTIER KIT — shared primitives for the personal workspace.   */
/*                                                                     */
/*  Founder directive §12: one premium design system for the whole     */
/*  profile / workspace / account experience. Sophistication through   */
/*  simplicity — precision, not decoration. Every surface here:        */
/*                                                                     */
/*   · wears the Mirror Glass tokens (--mg-*) on both skies            */
/*   · keeps a 4–8px spacing rhythm, restrained radii (8–12px)         */
/*   · uses thin separators instead of nested card borders             */
/*   · keeps interface text 14–16px, section titles 18–24px            */
/*   · keeps touch targets ≈44px                                       */
/*   · reserves serif for editorial moments, sans for function         */
/*                                                                     */
/*  Nothing here talks to the store — the kit is pure presentation,    */
/*  so every panel and every future surface can share one voice.       */
/* ------------------------------------------------------------------ */

import { ChevronRight, type LucideIcon } from "lucide-react";
import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

/* ------------------------- layout containers ------------------------ */

/** One consistent page padding: 16px mobile → 28px desktop, with a
    readable content width for settings-style material. */
export function PageBody({
  children,
  className,
  wide = false,
}: {
  children: ReactNode;
  className?: string;
  wide?: boolean;
}) {
  return (
    <div
      className={cn(
        "px-4 pb-10 pt-4 sm:px-6",
        wide ? "mx-auto w-full max-w-[960px]" : "mx-auto w-full max-w-[760px]",
        className,
      )}
    >
      {children}
    </div>
  );
}

/** A section title + one quiet description line. 18–24px, no drama. */
export function SectionTitle({
  title,
  description,
  className,
}: {
  title: ReactNode;
  description?: ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("mb-4", className)}>
      <h2 className="text-[19px] font-semibold leading-snug text-[var(--mg-ink)] sm:text-[22px]">
        {title}
      </h2>
      {description ? (
        <p className="mt-1 text-[14px] leading-relaxed text-[var(--mg-ink-soft)]">
          {description}
        </p>
      ) : null}
    </div>
  );
}

/** A small quiet label above a group — normal case, no letter storms. */
export function GroupLabel({ children }: { children: ReactNode }) {
  return (
    <p className="mb-1.5 px-1 text-[12px] font-semibold tracking-wide text-[var(--mg-ink-faint)]">
      {children}
    </p>
  );
}

/** Thin separator — the house's only divider. */
export function Hairline({ className }: { className?: string }) {
  return <div className={cn("h-px w-full bg-[var(--mg-edge-ink)]", className)} />;
}

/* ----------------------------- navigation --------------------------- */

/** One destination row — the entire navigation is built from these.
    Whole row interactive, ≈44px tall, chevron whisper on the right. */
export function NavRow({
  icon: Icon,
  label,
  description,
  trailing,
  active = false,
  onClick,
  testId,
}: {
  icon?: LucideIcon;
  label: ReactNode;
  description?: ReactNode;
  trailing?: ReactNode;
  active?: boolean;
  onClick?: () => void;
  testId?: string;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      data-testid={testId}
      aria-current={active ? "page" : undefined}
      className={cn(
        "group flex min-h-[44px] w-full items-center gap-3 rounded-lg px-3 py-2 text-left transition-colors duration-150",
        "hover:bg-[var(--mg-inset)] focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[var(--mg-focus)]",
        active && "bg-[var(--mg-inset)]",
      )}
    >
      {Icon ? (
        <Icon
          className={cn(
            "size-[18px] shrink-0",
            active ? "text-[var(--gd)]" : "text-[var(--mg-ink-faint)]",
          )}
          aria-hidden="true"
        />
      ) : null}
      <span className="min-w-0 flex-1">
        <span
          className={cn(
            "block truncate text-[14.5px] font-medium",
            active ? "text-[var(--mg-ink)]" : "text-[var(--mg-ink-soft)]",
          )}
        >
          {label}
        </span>
        {description ? (
          <span className="mt-0.5 block truncate text-[12.5px] text-[var(--mg-ink-faint)]">
            {description}
          </span>
        ) : null}
      </span>
      {trailing}
      <ChevronRight
        className="size-4 shrink-0 text-[var(--mg-ink-faint)] opacity-0 transition-opacity duration-150 group-hover:opacity-100"
        aria-hidden="true"
      />
    </button>
  );
}

/* ----------------------------- settings ----------------------------- */

/** One settings row — label (and description) on the left, control on
    the right whenever width permits; wraps gracefully on narrow phones. */
export function SettingsRow({
  label,
  description,
  children,
  htmlFor,
}: {
  label: ReactNode;
  description?: ReactNode;
  children: ReactNode;
  htmlFor?: string;
}) {
  return (
    <div className="flex min-h-[44px] flex-col gap-2 py-2.5 sm:flex-row sm:items-center sm:justify-between sm:gap-6">
      <label
        htmlFor={htmlFor}
        className="min-w-0 shrink-0 basis-[46%] text-[14.5px] font-medium text-[var(--mg-ink)]"
      >
        {label}
        {description ? (
          <span className="mt-0.5 block text-[12.5px] font-normal leading-snug text-[var(--mg-ink-faint)]">
            {description}
          </span>
        ) : null}
      </label>
      <div className="flex min-h-[36px] items-center sm:justify-end">{children}</div>
    </div>
  );
}

/* --------------------------- status pills --------------------------- */

export type WorkStatus = "queued" | "processing" | "completed" | "failed" | "paused";

const STATUS_STYLE: Record<WorkStatus, { dot: string; text: string }> = {
  queued: { dot: "bg-[var(--mg-ink-faint)]", text: "text-[var(--mg-ink-soft)]" },
  processing: { dot: "bg-[var(--gd)] animate-pulse", text: "text-[var(--gd)]" },
  completed: { dot: "bg-[var(--cy)]", text: "text-[var(--cy)]" },
  failed: { dot: "bg-[var(--pk)]", text: "text-[var(--pk)]" },
  paused: { dot: "bg-[var(--mg-ink-faint)]", text: "text-[var(--mg-ink-soft)]" },
};

/** One honest status pill — small dot + word, no decoration. */
export function StatusPill({
  status,
  label,
}: {
  status: WorkStatus;
  label: ReactNode;
}) {
  const s = STATUS_STYLE[status];
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full border border-[var(--mg-edge-ink)] px-2.5 py-0.5 text-[12px] font-medium",
        s.text,
      )}
    >
      <span className={cn("size-1.5 rounded-full", s.dot)} aria-hidden="true" />
      {label}
    </span>
  );
}

/* --------------------------- empty states --------------------------- */

/** A simple, elegant empty state: icon, one title, one line. */
export function EmptyState({
  icon: Icon,
  title,
  line,
  action,
  className,
}: {
  icon?: LucideIcon;
  title: ReactNode;
  line?: ReactNode;
  action?: ReactNode;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "flex flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-[var(--mg-edge-ink)] px-6 py-10 text-center",
        className,
      )}
    >
      {Icon ? <Icon className="size-6 text-[var(--mg-ink-faint)]" aria-hidden="true" /> : null}
      <p className="text-[15px] font-semibold text-[var(--mg-ink)]">{title}</p>
      {line ? <p className="max-w-[360px] text-[13.5px] text-[var(--mg-ink-soft)]">{line}</p> : null}
      {action ? <div className="mt-2">{action}</div> : null}
    </div>
  );
}

/* -------------------------- summary numbers ------------------------- */

/** One compact stat: value first, quiet label under it. */
export function SummaryTile({
  value,
  label,
  sub,
}: {
  value: ReactNode;
  label: ReactNode;
  sub?: ReactNode;
}) {
  return (
    <div className="min-w-0">
      <p className="truncate text-[20px] font-semibold leading-tight text-[var(--mg-ink)] sm:text-[22px]">
        {value}
      </p>
      <p className="mt-0.5 truncate text-[12.5px] text-[var(--mg-ink-faint)]">{label}</p>
      {sub ? <p className="mt-0.5 truncate text-[12px] text-[var(--mg-ink-faint)]">{sub}</p> : null}
    </div>
  );
}

/* ------------------------------ rows -------------------------------- */

/** A compact activity / transaction row: leading slot, title, meta,
    trailing value. The whole row is the interaction. */
export function ActivityRow({
  leading,
  title,
  meta,
  trailing,
  onClick,
  testId,
  expandable,
}: {
  leading?: ReactNode;
  title: ReactNode;
  meta?: ReactNode;
  trailing?: ReactNode;
  onClick?: () => void;
  testId?: string;
  expandable?: boolean;
}) {
  const Tag = onClick ? "button" : "div";
  return (
    <Tag
      type={onClick ? "button" : undefined}
      onClick={onClick}
      data-testid={testId}
      className={cn(
        "flex min-h-[44px] w-full items-center gap-3 px-1 py-2 text-left",
        onClick &&
          "rounded-lg transition-colors duration-150 hover:bg-[var(--mg-inset)] focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[var(--mg-focus)]",
      )}
    >
      {leading ? <span className="shrink-0">{leading}</span> : null}
      <span className="min-w-0 flex-1">
        <span className="block truncate text-[14px] font-medium text-[var(--mg-ink)]">{title}</span>
        {meta ? (
          <span className="mt-0.5 block truncate text-[12.5px] text-[var(--mg-ink-faint)]">
            {meta}
          </span>
        ) : null}
      </span>
      {trailing ? (
        <span className="shrink-0 text-right text-[13px] text-[var(--mg-ink-soft)]">{trailing}</span>
      ) : null}
      {expandable ? (
        <ChevronRight className="size-4 shrink-0 text-[var(--mg-ink-faint)]" aria-hidden="true" />
      ) : null}
    </Tag>
  );
}

/* --------------------- credit summary strip ------------------------- */

/** The minimal available-credit summary that rides under the identity
    header — one number, one honest action, nothing else. */
export function CreditStrip({
  label,
  value,
  sub,
  action,
}: {
  label: ReactNode;
  value: ReactNode;
  sub?: ReactNode;
  action?: ReactNode;
}) {
  return (
    <div className="flex items-center justify-between gap-4 rounded-xl border border-[var(--mg-edge-ink)] bg-[var(--mg-inset)] px-4 py-3">
      <div className="min-w-0">
        <p className="text-[12.5px] text-[var(--mg-ink-faint)]">{label}</p>
        <p className="mt-0.5 text-[18px] font-semibold leading-tight text-[var(--mg-ink)]">
          {value}
        </p>
        {sub ? <p className="mt-0.5 truncate text-[12px] text-[var(--mg-ink-faint)]">{sub}</p> : null}
      </div>
      {action ? <div className="shrink-0">{action}</div> : null}
    </div>
  );
}
