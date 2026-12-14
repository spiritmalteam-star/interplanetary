"use client";

/* COPY AND SHARE — two small crystal hands at the end of every finished transmission. Share uses the device's own share sheet where
   there is one (phones), otherwise it copies. Nothing leaves the device unless the visitor chooses where to send it. */

import { useState } from "react";
import { Check, Copy, Flag, GitBranch, Lock, Share2 } from "lucide-react";
import { useT } from "@/lib/i18n";

async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    return false;
  }
}

/* REPORT (founder, 2026-12-13; the stores' AI-content law): any reflection can be flagged from inside the app — offensive, harmful
   or wrong. Only the reason and the reported words are sent, for the founder to review and improve the Mirror. */
function ReportButton({ text, scope }: { text: string; scope?: string | null }) {
  const t = useT();
  const [open, setOpen] = useState(false);
  const [sent, setSent] = useState<"no" | "sending" | "yes" | "failed">("no");
  const send = async (reason: string) => {
    setSent("sending");
    try {
      const r = await fetch("/api/report", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ reason, excerpt: text, scope }) });
      setSent(r.ok ? "yes" : "failed");
    } catch {
      setSent("failed");
    }
    window.setTimeout(() => setOpen(false), 1800);
  };
  return (
    <span className="mq-report">
      <button type="button" className="mq-act" onClick={() => { setOpen((o) => !o); setSent("no"); }} aria-expanded={open} aria-label={t("Report this reflection")} title={t("Report this reflection")} data-testid="rc-report">
        <Flag aria-hidden="true" />
      </button>
      {open && (
        <span className="mq-report__menu" role="menu">
          {sent === "yes" ? (
            <em>{t("Thank you — it was reported.")}</em>
          ) : sent === "failed" ? (
            <em>{t("The report could not be sent just now.")}</em>
          ) : (
            <>
              <em>{t("Why are you reporting this?")}</em>
              {(
                [
                  ["offensive", "Offensive"],
                  ["harmful", "Harmful or unsafe"],
                  ["wrong", "Wrong or misleading"],
                  ["other", "Something else"],
                ] as const
              ).map(([id, label]) => (
                <button key={id} type="button" role="menuitem" disabled={sent === "sending"} onClick={() => void send(id)}>
                  {t(label)}
                </button>
              ))}
            </>
          )}
        </span>
      )}
    </span>
  );
}

export function TurnActions({ text, branches, onBranches, scope, branchesLocked }: { text: string; branches?: boolean; onBranches?: () => void; scope?: string | null; branchesLocked?: boolean }) {
  const t = useT();
  const [copied, setCopied] = useState(false);
  const copy = async () => {
    if (await copyText(text)) {
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1600);
    }
  };
  const share = async () => {
    const nav = navigator as Navigator & { share?: (d: ShareData) => Promise<void> };
    if (nav.share) {
      try {
        await nav.share({ text, title: t("The Living Mirror") });
        return;
      } catch (err) {
        if (err instanceof DOMException && err.name === "AbortError") return; // the visitor closed the sheet
      }
    }
    await copy();
  };
  return (
    <div className="mq-acts">
      <button type="button" className="mq-act" onClick={() => void copy()} aria-label={t("Copy the reflection")} title={copied ? t("Copied") : t("Copy")} data-testid="rc-copy">
        {copied ? <Check aria-hidden="true" /> : <Copy aria-hidden="true" />}
        <span>{copied ? t("Copied") : t("Copy")}</span>
      </button>
      <button type="button" className="mq-act" onClick={() => void share()} aria-label={t("Share the reflection")} title={t("Share")} data-testid="rc-share">
        <Share2 aria-hidden="true" />
        <span>{t("Share")}</span>
      </button>
      {onBranches && (
        <button type="button" className="mq-act" onClick={onBranches} aria-pressed={!!branches} aria-label={branches ? t("Close the branches") : t("Branches")} title={branches ? t("Close the branches") : t("Branches")} data-testid="rc-branches">
          <GitBranch aria-hidden="true" />
          <span>{t("Branches")}</span>
          {branchesLocked && <Lock className="mq-act__lock" aria-label={t("Members only")} />}
        </button>
      )}
      <ReportButton text={text} scope={scope} />
    </div>
  );
}
