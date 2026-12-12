"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Send, X } from "lucide-react";
import { useT, useUiLanguage } from "@/lib/i18n";
import type { CivRecord } from "./Chronoscope";

/* SPEAK WITH THIS CIVILIZATION — a direct, themed conversation with the
   collective energy of one Codex record. The words are generated from
   the record's own fields only (server: codex-chat-core.ts) and the room
   says it is channeled through the Mirror Intelligence. Typing, sending, closing and
   Escape all work; the thread lives only here (nothing is stored). */

interface Msg {
  role: "user" | "assistant";
  text: string;
}

const STARTERS = [
  "What do you hold most sacred?",
  "What of yourselves do you see in me?",
  "What would you ask of us?",
  "How do you meet a stranger?",
];

export default function CivilizationChat({
  civ,
  accent,
  beingFile,
  onClose,
}: {
  civ: CivRecord;
  accent: string;
  beingFile?: string;
  onClose: () => void;
}) {
  const t = useT();
  const language = useUiLanguage((s) => s.language);
  const [msgs, setMsgs] = useState<Msg[]>([]);
  const [draft, setDraft] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const endRef = useRef<HTMLDivElement>(null);
  const abort = useRef<AbortController | null>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    inputRef.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("keydown", onKey);
      abort.current?.abort();
    };
  }, [onClose]);

  useEffect(() => {
    endRef.current?.scrollIntoView({ block: "end" });
  }, [msgs, busy]);

  const send = useCallback(
    async (text: string) => {
      const message = text.trim();
      if (!message || busy) return;
      setError(null);
      setDraft("");
      const history = msgs;
      setMsgs((m) => [...m, { role: "user", text: message }]);
      setBusy(true);
      const ctl = new AbortController();
      abort.current = ctl;
      try {
        const res = await fetch("/api/codex-chat", {
          method: "POST",
          headers: { "content-type": "application/json" },
          signal: ctl.signal,
          body: JSON.stringify({
            record: {
              id: civ.i,
              name: civ.n,
              epithet: civ.e,
              star: civ.star,
              home: civ.home,
              development: civ.kard,
              biochemistry: civ.bio,
              morphology: civ.morph,
              communication: civ.comm,
              governance: civ.gov,
              thesis: civ.thesis,
              society: civ.society,
              quote: civ.q?.t,
            },
            message,
            history,
            language,
          }),
        });
        const data = (await res.json().catch(() => ({}))) as { reply?: string; error?: string; message?: string };
        if (!res.ok || !data.reply) {
          setError(data.message || data.error || t("The line is quiet just now — try again in a moment."));
        } else {
          setMsgs((m) => [...m, { role: "assistant", text: data.reply! }]);
        }
      } catch (e) {
        if ((e as Error)?.name !== "AbortError") setError(t("The line is quiet just now — try again in a moment."));
      } finally {
        setBusy(false);
      }
    },
    [busy, msgs, civ, language, t]
  );

  return createPortal(
    <div
      className="fixed inset-0 z-[96] flex flex-col bg-[color-mix(in_srgb,var(--lp-deep)_98%,#000)]"
      role="dialog"
      aria-modal="true"
      aria-label={`${t("Speak with")} ${civ.n}`}
      data-testid="civ-chat"
      style={{ ["--civ-a" as string]: accent }}
    >
      <header
        className="flex items-center gap-3 border-b px-3 py-2 sm:px-5"
        style={{ borderColor: `color-mix(in srgb, ${accent} 35%, var(--lp-edge))` }}
      >
        {beingFile && (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={`/chronoscope/art/${beingFile}`}
            alt=""
            aria-hidden="true"
            className="size-11 shrink-0 rounded-md object-cover"
            style={{ boxShadow: `0 0 0 1px ${accent}` }}
          />
        )}
        <div className="min-w-0 flex-1">
          <p className="mono-label truncate text-[9px] tracking-[0.2em]" style={{ color: accent }}>
            {civ.i} · {t("THE ENERGY OF")}
          </p>
          <h2 className="truncate font-serif text-[16px] text-[var(--lp-head)]">{civ.n}</h2>
        </div>
        <button
          type="button"
          onClick={onClose}
          data-testid="civ-chat-close"
          aria-label={t("Close the conversation")}
          className="focus-glow flex size-11 shrink-0 items-center justify-center rounded-full border border-[var(--lp-edge)] text-[var(--lp-mute)]"
        >
          <X className="size-4" aria-hidden="true" />
        </button>
      </header>

      <p className="px-4 pt-2 text-center text-[11.5px] text-[var(--lp-mute)]">
        {t("Channeled through the Mirror Intelligence, in this civilization's own light.")}
      </p>

      <div className="nice-scroll min-h-0 flex-1 overflow-y-auto px-3 py-3 sm:px-6" aria-live="polite" data-testid="civ-chat-log">
        <div className="mx-auto flex max-w-[720px] flex-col gap-3">
          {msgs.length === 0 && (
            <div className="flex flex-wrap justify-center gap-2 pt-6">
              {STARTERS.map((q) => (
                <button
                  key={q}
                  type="button"
                  data-testid="civ-chat-starter"
                  onClick={() => void send(t(q))}
                  className="focus-glow min-h-[44px] rounded-full border px-4 text-[13px] text-[var(--lp-head)]"
                  style={{ borderColor: `color-mix(in srgb, ${accent} 45%, var(--lp-edge))` }}
                >
                  {t(q)}
                </button>
              ))}
            </div>
          )}
          {msgs.map((m, i) => (
            <div
              key={i}
              className={m.role === "user" ? "self-end max-w-[85%] rounded-2xl rounded-br-sm px-3.5 py-2 text-[14px]" : "self-start max-w-[92%] whitespace-pre-wrap font-serif text-[15.5px] leading-relaxed text-[var(--lp-head)]"}
              style={m.role === "user" ? { background: `color-mix(in srgb, ${accent} 18%, transparent)`, color: "var(--lp-head)" } : { borderLeft: `2px solid ${accent}`, paddingLeft: 12 }}
              data-testid={m.role === "user" ? "civ-chat-user" : "civ-chat-reply"}
            >
              {m.text}
            </div>
          ))}
          {busy && <p className="self-start text-[13px] italic text-[var(--lp-mute)]">{t("The field gathers its words…")}</p>}
          {error && <p role="alert" className="self-start text-[13px] text-[#f0a5a5]">{error}</p>}
          <div ref={endRef} />
        </div>
      </div>

      <form
        className="border-t p-3 sm:px-6"
        style={{ borderColor: `color-mix(in srgb, ${accent} 30%, var(--lp-edge))` }}
        onSubmit={(e) => {
          e.preventDefault();
          void send(draft);
        }}
      >
        <div className="mx-auto flex max-w-[720px] items-end gap-2">
          <textarea
            ref={inputRef}
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey) {
                e.preventDefault();
                void send(draft);
              }
            }}
            rows={1}
            maxLength={1200}
            data-testid="civ-chat-input"
            aria-label={t("Your words to this civilization")}
            placeholder={t("Speak to this civilization…")}
            className="max-h-32 min-h-[44px] flex-1 resize-none rounded-xl border bg-transparent px-3 py-2.5 text-[15px] text-[var(--lp-head)] outline-none focus-visible:ring-2"
            style={{ borderColor: `color-mix(in srgb, ${accent} 40%, var(--lp-edge))` }}
          />
          <button
            type="submit"
            disabled={busy || !draft.trim()}
            data-testid="civ-chat-send"
            aria-label={t("Send")}
            className="focus-glow flex size-11 shrink-0 items-center justify-center rounded-full border disabled:opacity-40"
            style={{ borderColor: accent, color: accent }}
          >
            <Send className="size-4" aria-hidden="true" />
          </button>
        </div>
      </form>
    </div>,
    document.body
  );
}
