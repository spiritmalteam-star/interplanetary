"use client";

import { useEffect, useState } from "react";

/* RECEIVE THE MIRROR'S UPDATES — the one quiet sign-up of the public pages. Double opt-in (a confirmation letter first);
   only the address is kept; every letter can be left with one click. Also reads the ?subscribed / ?unsubscribed return. */
export function UpdatesSignup() {
  const [email, setEmail] = useState("");
  const [consent, setConsent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<{ ok: boolean; text: string } | null>(null);

  useEffect(() => {
    const p = new URLSearchParams(window.location.search);
    const n = p.get("subscribed") === "1" ? { ok: true, text: "Confirmed. The Mirror's updates will find you." } : p.get("subscribed") === "0" ? { ok: false, text: "That confirmation link has already been used or has expired." } : p.get("unsubscribed") === "1" ? { ok: true, text: "You will receive no more updates." } : null;
    /* after hydration, so the server and the first client paint agree */
    if (n) void Promise.resolve().then(() => setNote(n));
  }, []);

  const submit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setBusy(true);
    setNote(null);
    try {
      const website = (e.currentTarget.elements.namedItem("website") as HTMLInputElement | null)?.value ?? "";
      const r = await fetch("/api/updates/subscribe", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ email, consent, source: window.location.pathname, website }) });
      const j = (await r.json().catch(() => ({}))) as { error?: string };
      if (r.ok) { setNote({ ok: true, text: "Almost there — please confirm from the letter we just sent." }); setEmail(""); setConsent(false); }
      else setNote({ ok: false, text: j.error ?? "Something went wrong. Please try again." });
    } catch {
      setNote({ ok: false, text: "Something went wrong. Please try again." });
    } finally {
      setBusy(false);
    }
  };

  return (
    <section aria-labelledby="updates-signup-title" className="flex flex-col gap-2.5" data-testid="updates-signup">
      <p id="updates-signup-title" className="font-[family-name:var(--font-cinzel)] text-[14px] tracking-[0.06em] text-foreground">Receive the Mirror&apos;s updates</p>
      <p className="text-[13px] text-muted-foreground">New categories, journal pieces and news from M.E. — a few letters a month at most.</p>
      <form onSubmit={(e) => void submit(e)} className="flex flex-col gap-2.5 sm:flex-row sm:items-start" noValidate>
        <label className="sr-only" htmlFor="updates-email">Email address</label>
        <input id="updates-email" type="email" required autoComplete="email" inputMode="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@example.com" className="focus-glow h-11 w-full rounded-full border border-[color-mix(in_srgb,var(--hairline)_75%,transparent)] bg-transparent px-4 text-[14px] text-foreground sm:max-w-[300px]" />
        {/* left empty by people; robots fill it */}
        <input type="text" name="website" tabIndex={-1} autoComplete="off" aria-hidden="true" className="absolute -left-[9999px] h-0 w-0 opacity-0" />
        <button type="submit" disabled={busy || !email || !consent} className="focus-glow h-11 rounded-full border border-[color-mix(in_srgb,var(--hairline)_75%,transparent)] bg-[color-mix(in_srgb,var(--hairline)_14%,transparent)] px-5 text-[14px] font-medium text-foreground disabled:opacity-50">{busy ? "Sending…" : "Send me updates"}</button>
      </form>
      <label className="flex items-start gap-2 text-[12.5px] text-muted-foreground">
        <input type="checkbox" checked={consent} onChange={(e) => setConsent(e.target.checked)} className="mt-0.5 size-4" />
        <span>I agree to receive ReflectMe&apos;s updates by email. I can leave with one click in any letter. See the <a href="/privacy" className="underline">privacy policy</a>.</span>
      </label>
      {note && <p role={note.ok ? "status" : "alert"} className={`text-[13px] ${note.ok ? "text-foreground" : "text-[#f2b8a1]"}`}>{note.text}</p>}
    </section>
  );
}
