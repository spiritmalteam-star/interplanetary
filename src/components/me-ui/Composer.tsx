"use client";

import * as React from "react";
import { MeIcon } from "./Icon";

/* THE QUIET CHAT DOCK — the kit's composer, carrying M.E.'s name.
   Real textarea + real buttons: attach, send, stop-while-busy.
   IME composition is honored (Enter never sends mid-composition);
   autosize rides the rows contract from the kit CSS (max 144px).
   The keyboard-visualViewport adaptation stays with the host surface
   (the house already owns its viewport strategy). */

export function MeComposer({
  value,
  onChange,
  onSend,
  onAttach,
  onStop,
  busy = false,
  disabled = false,
  placeholder = "Ask M.E. anything…",
  sendLabel = "Send message",
  stopLabel = "Stop generation",
  attachLabel = "Attach",
  className,
}: {
  value: string;
  onChange: (v: string) => void;
  onSend: () => void;
  onAttach?: () => void;
  onStop?: () => void;
  busy?: boolean;
  disabled?: boolean;
  placeholder?: string;
  sendLabel?: string;
  stopLabel?: string;
  attachLabel?: string;
  className?: string;
}) {
  const composingRef = React.useRef(false);

  const submit = () => {
    if (!busy && !disabled && value.trim()) onSend();
  };

  return (
    <form
      className={`me-composer${className ? ` ${className}` : ""}`}
      onSubmit={(e) => {
        e.preventDefault();
        submit();
      }}
    >
      {onAttach ? (
        <button
          type="button"
          className="me-button ghost me-icon-button"
          aria-label={attachLabel}
          title={attachLabel}
          onClick={onAttach}
          disabled={disabled || busy}
        >
          <MeIcon name="plus" />
        </button>
      ) : null}
      <textarea
        rows={1}
        aria-label={placeholder}
        placeholder={placeholder}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        onCompositionStart={() => {
          composingRef.current = true;
        }}
        onCompositionEnd={() => {
          composingRef.current = false;
        }}
        onKeyDown={(e) => {
          if (e.key === "Enter" && !e.shiftKey && !composingRef.current) {
            e.preventDefault();
            submit();
          }
        }}
        disabled={disabled}
      />
      {busy && onStop ? (
        <button
          type="button"
          className="me-button secondary me-icon-button"
          aria-label={stopLabel}
          title={stopLabel}
          onClick={onStop}
        >
          <MeIcon name="pause" />
        </button>
      ) : (
        <button
          type="submit"
          className="me-button primary me-icon-button"
          disabled={busy || disabled || !value.trim()}
          aria-label={sendLabel}
          title={sendLabel}
        >
          <MeIcon name="send" />
        </button>
      )}
    </form>
  );
}
