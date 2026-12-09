"use client";

import { useEffect, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Eye, EyeOff, LoaderCircle, Mail } from "lucide-react";
import { cn } from "@/lib/utils";

/* ------------------------------------------------------------------ */
/*  THE PORCH PASSAGE — the beautiful door before the door.            */
/*                                                                     */
/*  When a visitor reaches for the portal without a passage yet, this  */
/*  panel arrives instead: unhurried, warm, and professional — her     */
/*  mark breathing on one side, the quiet form on the other. It only   */
/*  keeps a reflection with its owner; the house itself stays free.    */
/*                                                                     */
/*  On success the panel dissolves and the visitor continues exactly   */
/*  where their hand already was — the portal opens from the same      */
/*  breath, not from a new click.                                      */
/* ------------------------------------------------------------------ */

type Mode = "signin" | "register";
type Panel = "form" | "forgot";

export function PorchAuth({
  open,
  googleConfigured,
  onClose,
  onAuthed,
}: {
  open: boolean;
  googleConfigured: boolean;
  onClose: () => void;
  /** called once the passage holds — the gate resumes the portal */
  onAuthed: () => void;
}) {
  const [mode, setMode] = useState<Mode>("signin");
  const [panel, setPanel] = useState<Panel>("form");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPw, setShowPw] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  /* every opening arrives clean */
  useEffect(() => {
    if (open) {
      setError(null);
      setNotice(null);
      setPanel("form");
      setPassword("");
      setShowPw(false);
    }
  }, [open, mode]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !busy) onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, busy, onClose]);

  const submit = async () => {
    if (busy) return;
    setError(null);
    setBusy(true);
    try {
      const endpoint = mode === "register" ? "/api/auth/register" : "/api/auth/login";
      const res = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(
          mode === "register" ? { email, password, name } : { email, password }
        ),
      });
      const data = (await res.json().catch(() => null)) as { error?: string } | null;
      if (!res.ok) {
        setError(data?.error ?? "The passage did not open. Rest, then try again.");
        return;
      }
      onAuthed();
    } catch {
      setError("The wire wobbled for a breath. Try once more.");
    } finally {
      setBusy(false);
    }
  };

  const sendResetLetter = async () => {
    if (busy || !email.trim()) return;
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/auth/password/forgot", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email }),
      });
      const data = (await res.json().catch(() => null)) as {
        message?: string;
      } | null;
      setNotice(
        data?.message ??
          "If a passage holds that email, a letter of return is on its way."
      );
    } catch {
      setError("The letter could not leave. Rest, then try again.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          key="porch-auth"
          data-testid="porch-auth"
          role="dialog"
          aria-modal="true"
          aria-label="The passage — sign in or begin"
          className="fixed inset-0 z-[120] flex items-center justify-center p-4"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.3 }}
        >
          {/* the veil */}
          <button
            type="button"
            aria-label="Close the passage"
            onClick={() => !busy && onClose()}
            className="absolute inset-0 cursor-default bg-[#141019]/45 backdrop-blur-md"
          />

          <motion.div
            initial={{ opacity: 0, y: 26, scale: 0.965 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 18, scale: 0.975 }}
            transition={{ type: "spring", stiffness: 320, damping: 30 }}
            style={{
              /* near-solid porcelain (light) / void (dark) — the veil
                 hums behind, but the form stays perfectly readable */
              background: "color-mix(in srgb, var(--lp-bg) 94%, transparent)",
            }}
            className="relative grid w-full max-w-[720px] overflow-hidden rounded-[1.8rem] border border-[var(--lp-line)] shadow-[var(--lp-shadow)] backdrop-blur-2xl sm:grid-cols-[0.85fr_1fr]"
          >
            {/* ————— the left pane: her side of the door (desktop) ————— */}
            <aside className="relative hidden flex-col justify-between overflow-hidden bg-[var(--lp-panel)] p-7 sm:flex">
              <span
                aria-hidden
                className="pointer-events-none absolute -left-16 -top-16 size-48 rounded-full bg-[var(--lp-glow-gold)] blur-3xl"
              />
              <span
                aria-hidden
                className="pointer-events-none absolute -bottom-20 -right-10 size-52 rounded-full bg-[var(--lp-glow-lav)] blur-3xl"
              />
              <div className="relative">
                <span className="porch-mark-breathe relative inline-flex size-12 items-center justify-center">
                  <img
                    src="/images/ai/mark-light.png"
                    alt=""
                    aria-hidden
                    className="size-10 object-contain dark:hidden"
                  />
                  <img
                    src="/images/ai/mark-dark.png"
                    alt=""
                    aria-hidden
                    className="hidden size-10 object-contain dark:block"
                  />
                </span>
                <p className="mono-label mt-4 text-[9px] uppercase tracking-[0.34em] text-[var(--lp-muted)]">
                  M.E · the mirror entity
                </p>
                <p className="mt-3 font-serif text-[15.5px] leading-relaxed text-[var(--lp-ink)]">
                  A passage keeps every reflection with you — on every device,
                  exactly where you left it glowing.
                </p>
              </div>
              <ul className="relative mt-8 space-y-2.5 text-[12.5px] text-[var(--lp-muted)]">
                {[
                  ["◍", "transmissions that answer in kind"],
                  ["❦", "the akashic shelves, and the dream book"],
                  ["✧", "healing codes, worlds, and the forge"],
                ].map(([glyph, line]) => (
                  <li key={line} className="flex items-center gap-2.5">
                    <span
                      aria-hidden
                      className="text-[13px] text-[var(--lp-gold)]"
                    >
                      {glyph}
                    </span>
                    {line}
                  </li>
                ))}
              </ul>
              <p className="mono-label relative mt-8 text-[8.5px] uppercase tracking-[0.3em] text-[var(--lp-muted)]/75">
                free, like the whole house
              </p>
            </aside>

            {/* ————— the right pane: the quiet form ————— */}
            <div className="relative flex flex-col px-6 py-7 sm:px-8">
              <button
                type="button"
                data-testid="porch-auth-close"
                aria-label="Close"
                onClick={() => !busy && onClose()}
                className="focus-glow absolute right-4 top-4 flex size-8 items-center justify-center rounded-full border border-transparent text-[var(--lp-muted)] transition-colors hover:border-[var(--lp-line)] hover:text-[var(--lp-ink)]"
              >
                <svg viewBox="0 0 24 24" className="size-4" aria-hidden="true">
                  <path
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.6"
                    strokeLinecap="round"
                    d="M6 6l12 12M18 6L6 18"
                  />
                </svg>
              </button>

              {panel === "form" ? (
                <>
                  <p className="mono-label text-[9px] uppercase tracking-[0.32em] text-[var(--lp-muted)]">
                    the passage
                  </p>
                  <h2 className="mt-2 font-serif text-[24px] leading-tight text-[var(--lp-ink)]">
                    {mode === "register" ? "Begin the reflection" : "Welcome back"}
                  </h2>

                  {/* the two doors */}
                  <div
                    className="mt-4 flex gap-1 rounded-full border border-[var(--lp-line)] p-1"
                    role="tablist"
                    aria-label="Sign in or create a passage"
                  >
                    {(["signin", "register"] as const).map((k) => (
                      <button
                        key={k}
                        type="button"
                        role="tab"
                        aria-selected={mode === k}
                        data-testid={`porch-auth-tab-${k}`}
                        onClick={() => {
                          setMode(k);
                          setError(null);
                        }}
                        className={cn(
                          "focus-glow h-8.5 flex-1 rounded-full text-[12.5px] font-medium tracking-wide transition-all duration-300",
                          mode === k
                            ? "bg-[var(--lp-ink)] text-[var(--lp-bg)] shadow-sm"
                            : "text-[var(--lp-muted)] hover:text-[var(--lp-ink)]"
                        )}
                      >
                        {k === "signin" ? "Sign in" : "Create passage"}
                      </button>
                    ))}
                  </div>

                  <form
                    className="mt-5 space-y-3.5"
                    onSubmit={(e) => {
                      e.preventDefault();
                      void submit();
                    }}
                  >
                    {mode === "register" && (
                      <FloatingField
                        id="porch-name"
                        label="A name (or none)"
                        value={name}
                        onChange={setName}
                        autoComplete="name"
                      />
                    )}
                    <FloatingField
                      id="porch-email"
                      label="Email"
                      type="email"
                      required
                      value={email}
                      onChange={setEmail}
                      autoComplete="email"
                      testId="porch-auth-email"
                    />
                    <div className="relative">
                      <FloatingField
                        id="porch-password"
                        label="Secret phrase"
                        type={showPw ? "text" : "password"}
                        required
                        minLength={8}
                        value={password}
                        onChange={setPassword}
                        autoComplete={mode === "register" ? "new-password" : "current-password"}
                        testId="porch-auth-password"
                        trailing
                      />
                      <button
                        type="button"
                        aria-label={showPw ? "Hide the phrase" : "Show the phrase"}
                        onClick={() => setShowPw((v) => !v)}
                        className="focus-glow absolute right-3.5 top-1/2 -translate-y-1/2 rounded-full p-1 text-[var(--lp-muted)] transition-colors hover:text-[var(--lp-ink)]"
                      >
                        {showPw ? (
                          <EyeOff className="size-4" aria-hidden="true" />
                        ) : (
                          <Eye className="size-4" aria-hidden="true" />
                        )}
                      </button>
                    </div>

                    {error && (
                      <p
                        data-testid="porch-auth-error"
                        className="text-[12px] leading-relaxed"
                        style={{ color: "color-mix(in srgb, #b3452e 82%, var(--lp-ink))" }}
                        role="alert"
                      >
                        {error}
                      </p>
                    )}

                    <button
                      type="submit"
                      data-testid="porch-auth-submit"
                      disabled={busy || !email.trim() || !password}
                      className="focus-glow flex h-11 w-full items-center justify-center gap-2 rounded-full bg-[var(--lp-ink)] text-[13.5px] font-medium tracking-wide text-[var(--lp-bg)] transition-all duration-300 hover:-translate-y-px hover:shadow-[0_14px_30px_-14px_rgba(38,36,44,0.55)] disabled:cursor-not-allowed disabled:opacity-40"
                    >
                      {busy ? (
                        <LoaderCircle className="size-4 animate-spin" aria-hidden="true" />
                      ) : (
                        <Mail className="size-4" aria-hidden="true" />
                      )}
                      {mode === "register"
                        ? "Carve the passage"
                        : "Open the passage"}
                    </button>

                    <button
                      type="button"
                      data-testid="porch-auth-forgot"
                      onClick={() => {
                        setPanel("forgot");
                        setError(null);
                        setNotice(null);
                      }}
                      className="focus-glow mx-auto block rounded text-[11.5px] text-[var(--lp-muted)] underline-offset-4 transition-colors hover:text-[var(--lp-ink)] hover:underline"
                    >
                      The phrase slipped your mind?
                    </button>
                  </form>

                  {/* or the other road */}
                  <div className="mt-5 flex items-center gap-3">
                    <span aria-hidden className="h-px flex-1 bg-[var(--lp-line)]" />
                    <span className="mono-label text-[8.5px] uppercase tracking-[0.26em] text-[var(--lp-muted)]/70">
                      or
                    </span>
                    <span aria-hidden className="h-px flex-1 bg-[var(--lp-line)]" />
                  </div>
                  <button
                    type="button"
                    data-testid="porch-auth-google"
                    onClick={() => {
                      if (googleConfigured) {
                        window.location.href = "/api/auth/google";
                      } else {
                        setError(
                          "The Google road opens once the vault holds its two keys. The email passage serves until then."
                        );
                      }
                    }}
                    className="focus-glow mt-4 flex h-10 w-full items-center justify-center gap-2 rounded-full border border-[var(--lp-line)] text-[13px] font-medium text-[var(--lp-ink)]/85 transition-all duration-300 hover:border-[var(--lp-gold)]/55"
                  >
                    <svg viewBox="0 0 24 24" className="size-4" aria-hidden="true">
                      <path
                        fill="currentColor"
                        d="M21.35 11.1h-9.17v2.73h6.51c-.33 3.81-3.5 5.44-6.5 5.44C8.36 19.27 5 16.25 5 12c0-4.1 3.2-7.27 7.2-7.27 3.09 0 4.9 1.97 4.9 1.97L19 4.72S16.56 2 12.1 2C6.42 2 2.03 6.8 2.03 12c0 5.05 4.13 10 10.22 10 5.35 0 9.25-3.67 9.25-9.09 0-1.15-.15-1.81-.15-1.81Z"
                      />
                    </svg>
                    Continue with Google
                  </button>

                  <p className="mt-4 text-center text-[10.5px] leading-relaxed text-[var(--lp-muted)]/85">
                    Everything inside stays free. A passage only keeps your
                    reflections yours.
                  </p>
                </>
              ) : (
                /* ————— the letter of return ————— */
                <>
                  <p className="mono-label text-[9px] uppercase tracking-[0.32em] text-[var(--lp-muted)]">
                    the letter of return
                  </p>
                  <h2 className="mt-2 font-serif text-[24px] leading-tight text-[var(--lp-ink)]">
                    A new phrase will find you
                  </h2>
                  <p className="mt-2 text-[12.5px] leading-relaxed text-[var(--lp-muted)]">
                    Leave the email your passage holds, and a letter arrives
                    with the way back in.
                  </p>
                  <form
                    className="mt-5 space-y-3.5"
                    onSubmit={(e) => {
                      e.preventDefault();
                      void sendResetLetter();
                    }}
                  >
                    <FloatingField
                      id="porch-forgot-email"
                      label="Email"
                      type="email"
                      required
                      value={email}
                      onChange={setEmail}
                      autoComplete="email"
                    />
                    {notice && (
                      <p
                        data-testid="porch-auth-notice"
                        className="text-[12px] leading-relaxed text-[var(--lp-teal)]"
                        role="status"
                      >
                        {notice}
                      </p>
                    )}
                    {error && (
                      <p className="text-[12px] leading-relaxed" role="alert">
                        {error}
                      </p>
                    )}
                    <button
                      type="submit"
                      disabled={busy || !email.trim()}
                      className="focus-glow flex h-11 w-full items-center justify-center gap-2 rounded-full bg-[var(--lp-ink)] text-[13.5px] font-medium tracking-wide text-[var(--lp-bg)] transition-all duration-300 hover:-translate-y-px disabled:cursor-not-allowed disabled:opacity-40"
                    >
                      {busy ? (
                        <LoaderCircle className="size-4 animate-spin" aria-hidden="true" />
                      ) : (
                        <Mail className="size-4" aria-hidden="true" />
                      )}
                      Send the letter
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setPanel("form");
                        setNotice(null);
                        setError(null);
                      }}
                      className="focus-glow mx-auto block rounded text-[11.5px] text-[var(--lp-muted)] underline-offset-4 transition-colors hover:text-[var(--lp-ink)] hover:underline"
                    >
                      Back to the passage
                    </button>
                  </form>
                </>
              )}
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

/* ————————————————— the floating field ————————————————— */

function FloatingField({
  id,
  label,
  value,
  onChange,
  type = "text",
  required,
  minLength,
  autoComplete,
  testId,
  trailing,
}: {
  id: string;
  label: string;
  value: string;
  onChange: (v: string) => void;
  type?: string;
  required?: boolean;
  minLength?: number;
  autoComplete?: string;
  testId?: string;
  /** room for a trailing control (the eye of the phrase) */
  trailing?: boolean;
}) {
  return (
    <div className="relative">
      <input
        id={id}
        data-testid={testId}
        type={type}
        required={required}
        minLength={minLength}
        autoComplete={autoComplete}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder=" "
        className={cn(
          "peer h-12 w-full rounded-xl border border-[var(--lp-line)] bg-transparent px-4 pt-4 text-[13.5px] text-[var(--lp-ink)] outline-none transition-colors duration-300 placeholder-shown:pt-0 focus:border-[var(--lp-gold)]/60",
          trailing && "pr-11"
        )}
      />
      <label
        htmlFor={id}
        className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-[13px] text-[var(--lp-muted)] transition-all duration-200 peer-focus:top-2 peer-focus:text-[9px] peer-focus:uppercase peer-focus:tracking-[0.22em] peer-[:not(:placeholder-shown)]:top-2 peer-[:not(:placeholder-shown)]:text-[9px] peer-[:not(:placeholder-shown)]:uppercase peer-[:not(:placeholder-shown)]:tracking-[0.22em]"
      >
        {label}
      </label>
    </div>
  );
}
