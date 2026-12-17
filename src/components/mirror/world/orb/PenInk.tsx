"use client";

/* THE PEN AND INK (founder, 2026-12-17) — a very small orb in the Book's and the Akashic's top corner: a real-time co-writer.
   It acts ONLY when the visitor holds it and asks, so nothing changes the story by accident:
     · hold it → it wakes (ink glows) and listens; speak the turn you want ("reveal that the king was her father")
     · let go → what you said goes to the Mirror as a pen request: it changes the trajectory from this moment
   If the browser cannot listen, or nothing was heard, letting go opens a tiny field to write the turn instead — sent only
   when you press the ink drop. A short tap only says how it works. */

import { useCallback, useEffect, useRef, useState, type CSSProperties } from "react";
import { useT } from "@/lib/i18n";
import { browserEarAvailable, listenWithBrowserEar, type BrowserEarHandle } from "@/lib/browser-voice";

const HOLD_MS = 420;

export function PenInk({ accent, busy, lang, onAsk }: { accent: string; busy: boolean; lang: string; onAsk: (words: string) => void }) {
  const t = useT();
  const [state, setState] = useState<"rest" | "listening" | "writing" | "hint">("rest");
  const [heard, setHeard] = useState("");
  const [draft, setDraft] = useState("");
  const timer = useRef<number | null>(null);
  const ear = useRef<BrowserEarHandle | null>(null);
  const held = useRef(false);
  const got = useRef("");
  const field = useRef<HTMLInputElement>(null);

  const stopEar = () => {
    ear.current?.stop();
    ear.current = null;
  };
  useEffect(() => () => {
    if (timer.current) window.clearTimeout(timer.current);
    ear.current?.stop();
  }, []);
  useEffect(() => {
    if (state === "writing") field.current?.focus();
    if (state !== "hint") return;
    const id = window.setTimeout(() => setState("rest"), 2600);
    return () => window.clearTimeout(id);
  }, [state]);

  const down = useCallback(
    (e: React.PointerEvent) => {
      if (busy) return;
      e.preventDefault();
      (e.currentTarget as HTMLElement).setPointerCapture?.(e.pointerId);
      held.current = false;
      got.current = "";
      timer.current = window.setTimeout(() => {
        held.current = true;
        setHeard("");
        setState("listening");
        if (browserEarAvailable()) {
          ear.current = listenWithBrowserEar({
            lang,
            onResult: (text) => {
              got.current = text;
              setHeard(text);
            },
            onError: () => undefined,
          });
        }
      }, HOLD_MS);
    },
    [busy, lang]
  );

  const up = useCallback(() => {
    if (timer.current) window.clearTimeout(timer.current);
    timer.current = null;
    if (!held.current) {
      /* a tap: only the explanation, never an action */
      setState((s) => (s === "writing" ? s : "hint"));
      return;
    }
    held.current = false;
    stopEar();
    /* the ear finishes a breath after it is stopped: give it that breath, then send what was heard — or open the field */
    window.setTimeout(() => {
      const words = got.current.trim();
      if (words) {
        setState("rest");
        onAsk(words);
      } else {
        setDraft("");
        setState("writing");
      }
    }, 450);
  }, [onAsk]);

  const cancel = useCallback(() => {
    if (timer.current) window.clearTimeout(timer.current);
    timer.current = null;
    if (held.current) {
      held.current = false;
      stopEar();
      setState("rest");
    }
  }, []);

  const send = () => {
    const words = draft.trim();
    if (!words) return;
    setState("rest");
    setDraft("");
    onAsk(words);
  };

  return (
    <div className="pen" data-state={state} style={{ "--pen-c": accent } as CSSProperties}>
      <button
        type="button"
        className="pen-orb"
        aria-label={t("Pen and ink: hold to change the story's course")}
        title={t("Hold the pen and ask: a twist, a revelation, a new history")}
        disabled={busy}
        onPointerDown={down}
        onPointerUp={up}
        onPointerCancel={cancel}
        onKeyDown={(e) => {
          /* keyboards: Enter opens the field directly (holding a key is not a gesture anyone can see) */
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            setState("writing");
          }
        }}
        onContextMenu={(e) => e.preventDefault()}
        data-testid="pen-ink"
      >
        <svg viewBox="0 0 24 24" aria-hidden="true" className="pen-ico">
          <path d="M14.5 3.5l6 6-9.2 9.2c-.6.6-1.4 1-2.3 1.1l-4 .5.5-4c.1-.9.5-1.7 1.1-2.3l7.9-7.9z" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" />
          <path d="M5.3 18.7l3-3" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
          <circle cx="19" cy="19.5" r="1.6" fill="currentColor" className="pen-drop" />
        </svg>
      </button>
      {state === "listening" && (
        <p className="pen-bubble" role="status" data-testid="pen-listening">
          {heard || t("Speak the turn you want… let go to write it in")}
        </p>
      )}
      {state === "hint" && (
        <p className="pen-bubble" role="status">
          {t("Hold the pen and ask: a twist, a revelation, a new history")}
        </p>
      )}
      {state === "writing" && (
        <form
          className="pen-field"
          onSubmit={(e) => {
            e.preventDefault();
            send();
          }}
        >
          <input
            ref={field}
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Escape") setState("rest");
            }}
            maxLength={600}
            placeholder={t("A twist, a revelation, a new path…")}
            aria-label={t("What should change in the story")}
            data-testid="pen-field"
          />
          <button type="submit" className="pen-send" disabled={!draft.trim()} aria-label={t("Write it into the story")} data-testid="pen-send">
            ✒
          </button>
          <button type="button" className="pen-close" onClick={() => setState("rest")} aria-label={t("Close")}>
            ×
          </button>
        </form>
      )}
    </div>
  );
}
