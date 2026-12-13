"use client";

/* the web door to delete an account (Google Play's account-deletion link): a visitor signed in on this browser can delete their
   account right here; anyone else is shown how to sign in first, or how to ask by email. */

import { useEffect, useState } from "react";

type Me = { email: string; provider?: string } | null;

export function DeletionPanel() {
  const [me, setMe] = useState<Me | undefined>(undefined);
  const [word, setWord] = useState("");
  const [state, setState] = useState<"idle" | "busy" | "done" | "error" | "membership">("idle");
  useEffect(() => {
    void fetch("/api/auth/me", { cache: "no-store", credentials: "same-origin" })
      .then((r) => r.json())
      .then((d: { user?: Me }) => setMe(d.user && d.user.provider !== "anon" && !d.user.email.startsWith("anon:") ? d.user : null))
      .catch(() => setMe(null));
  }, []);
  const go = async () => {
    setState("busy");
    try {
      const r = await fetch("/api/account/delete", { method: "POST", headers: { "content-type": "application/json" }, credentials: "same-origin", body: JSON.stringify({ confirm: "DELETE" }) });
      const d = (await r.json().catch(() => ({}))) as { code?: string };
      setState(r.ok ? "done" : d.code === "membership_active" ? "membership" : "error");
    } catch {
      setState("error");
    }
  };
  const box = "mt-6 rounded-2xl border border-foreground/15 bg-foreground/[0.03] p-5 text-[15px] leading-relaxed text-foreground/85";
  if (me === undefined) return <p className={box}>Checking whether you are signed in…</p>;
  if (state === "done") return <p className={box}>Your account was deleted. Thank you for the time you spent with the Mirror.</p>;
  if (!me)
    return (
      <div className={box}>
        <p>You are not signed in on this browser.</p>
        <p className="mt-2">
          <a className="underline underline-offset-4" href="/">
            Sign in at reflectme.space
          </a>
          , then return to this page — or open <strong>Profile → Security → Delete my account</strong>.
        </p>
      </div>
    );
  return (
    <form
      className={box}
      onSubmit={(e) => {
        e.preventDefault();
        if (word.trim().toUpperCase() === "DELETE") void go();
      }}
    >
      <p>
        Signed in as <strong>{me.email}</strong>. To delete this account, type <strong>DELETE</strong> and confirm.
      </p>
      <input
        className="mt-3 w-full rounded-xl border border-foreground/20 bg-transparent px-3 py-2"
        value={word}
        onChange={(e) => setWord(e.target.value)}
        autoComplete="off"
        aria-label="Type DELETE to confirm"
      />
      <button
        type="submit"
        disabled={state === "busy" || word.trim().toUpperCase() !== "DELETE"}
        className="mt-3 rounded-full bg-red-600 px-5 py-2 font-semibold text-white disabled:opacity-50"
      >
        {state === "busy" ? "Deleting…" : "Delete my account forever"}
      </button>
      {state === "membership" && <p className="mt-3">Please cancel your membership first (Profile → Membership), then delete the account.</p>}
      {state === "error" && <p className="mt-3">The account could not be deleted just now. Please try again, or write to support@reflectme.space.</p>}
    </form>
  );
}
