"use client";

import { useCallback, useEffect, useId, useRef, type CSSProperties, type KeyboardEvent } from "react";
import { createPortal } from "react-dom";
import { X } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import { useCrystalHost, useCrystalKit } from "@/lib/mirror/crystal-context";
import { useT } from "@/lib/i18n";
import { cn } from "@/lib/utils";

/**
 * THE ROOM SHEET — inside a crystal, a sheet is a faceted leaf of the room itself (laid into the
 * crystal window, clipped by it), never a rectangle floating over the page. Same contract as the
 * dialog (title, description, ESC, outside touch, focus kept and returned, Tab kept inside); only
 * the body changes. Outside a crystal the shared dialog below stands exactly as before.
 */
function RoomSheet({
  host,
  open,
  onOpenChange,
  title,
  description,
  widthClass,
  children,
}: {
  host: HTMLElement;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description?: string;
  widthClass: string;
  children: React.ReactNode;
}) {
  const t = useT();
  const titleId = useId();
  const descId = useId();
  const sheetRef = useRef<HTMLElement | null>(null);
  const returnTo = useRef<HTMLElement | null>(null);

  useEffect(() => {
    if (!open) return;
    returnTo.current = (document.activeElement as HTMLElement | null) ?? null;
    const raf = requestAnimationFrame(() => {
      sheetRef.current?.querySelector<HTMLElement>("[data-rs-close]")?.focus({ preventScroll: true });
    });
    return () => {
      cancelAnimationFrame(raf);
      const back = returnTo.current;
      if (back && document.contains(back)) back.focus({ preventScroll: true });
    };
  }, [open]);

  /* ESCAPE IS HEARD ON THE WINDOW, not only inside the sheet — a menu that handed the sheet its door returns focus to its
     own trigger, outside the sheet, and the key would otherwise go nowhere. Capture phase, so it speaks before the room's way back. */
  useEffect(() => {
    if (!open) return;
    const onEscape = (e: globalThis.KeyboardEvent) => {
      if (e.key !== "Escape") return;
      e.preventDefault();
      e.stopPropagation();
      onOpenChange(false);
    };
    window.addEventListener("keydown", onEscape, true);
    return () => window.removeEventListener("keydown", onEscape, true);
  }, [open, onOpenChange]);

  const onKeyDown = useCallback(
    (e: KeyboardEvent<HTMLElement>) => {
      if (e.key !== "Tab" || !sheetRef.current) return;
      const els = [...sheetRef.current.querySelectorAll<HTMLElement>('a[href], button:not([disabled]), input:not([disabled]), textarea:not([disabled]), select:not([disabled]), [tabindex]:not([tabindex="-1"])')].filter(
        (el) => el.offsetParent !== null
      );
      if (els.length === 0) return;
      const first = els[0];
      const last = els[els.length - 1];
      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first.focus();
      }
    },
    [onOpenChange]
  );

  if (!open) return null;
  /* the Tailwind max-width the caller names (sm:max-w-[420px]) becomes the leaf's own measure */
  const m = /max-w-\[(\d+)px\]/.exec(widthClass);
  const measure = m ? Number(m[1]) : 580;
  return createPortal(
    <div
      className="rs-layer"
      onPointerDown={(e) => {
        if (e.target === e.currentTarget) onOpenChange(false);
      }}
      onKeyDown={onKeyDown}
    >
      <section
        ref={sheetRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        aria-describedby={description ? descId : undefined}
        className="rs-gem"
        style={{ "--rs-measure": `${measure}px` } as CSSProperties}
        data-testid="room-sheet"
      >
        <div className="rs-gem__in">
          <header className="rs-head">
            <span aria-hidden="true" className="rs-orn">❖</span>
            <h2 id={titleId} className="rs-title">{title}</h2>
            <button type="button" data-rs-close className="rm-pill rm-pill--icon rs-close" onClick={() => onOpenChange(false)} aria-label={t("Close")}>
              <X className="size-4" aria-hidden="true" />
            </button>
          </header>
          {description && <p id={descId} className="rs-desc">{description}</p>}
          <div className="rs-body nice-scroll">{children}</div>
        </div>
      </section>
    </div>,
    host
  );
}

/**
 * ModalShell — shared glassmorphic dialog shell.
 * Centered, backdrop-blurred, fade+scale entrance, ESC/backdrop close,
 * body scroll lock (Radix), near-fullscreen sheet on mobile.
 */
export function ModalShell({
  open,
  onOpenChange,
  title,
  description,
  widthClass = "sm:max-w-[580px]",
  children,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description?: string;
  widthClass?: string;
  children: React.ReactNode;
}) {
  const kit = useCrystalKit();
  const host = useCrystalHost();
  if (kit && host) {
    return (
      <RoomSheet host={host} open={open} onOpenChange={onOpenChange} title={title} description={description} widthClass={widthClass}>
        {children}
      </RoomSheet>
    );
  }
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        showCloseButton
        className={cn(
          "glass-strong top-[50%] gap-0 overflow-y-auto overscroll-contain rounded-2xl border hairline p-0 lift-modal duration-300 nice-scroll",
          "data-[state=open]:animate-in data-[state=open]:fade-in-0 data-[state=open]:zoom-in-95 data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=closed]:zoom-out-95",
          // Mobile: full-screen sheet
          "max-md:inset-x-0 max-md:top-0 max-md:h-dvh max-md:w-full max-md:max-w-none max-md:translate-x-0 max-md:translate-y-0 max-md:rounded-none max-md:border-0",
          // THE DESKTOP'S OWN CEILING — a tall door (the passage's register
          // side, the ledger rooms) is never allowed to ride above the
          // screen: the dialog keeps inside the viewport's breath and
          // scrolls kindly within itself, so the title and the submit
          // always stand where the eye expects them.
          "sm:max-h-[min(88dvh,760px)]",
          widthClass
        )}
      >
        <div className="pr-12 pl-5 pt-5 pb-4 sm:pl-6">
          <DialogTitle className="text-[18px] font-semibold leading-snug tracking-[0.01em] text-foreground">
            {title}
          </DialogTitle>
          {description && (
            <DialogDescription className="mt-1.5 text-[15px] leading-relaxed text-muted-foreground">
              {description}
            </DialogDescription>
          )}
        </div>
        {children}
      </DialogContent>
    </Dialog>
  );
}
