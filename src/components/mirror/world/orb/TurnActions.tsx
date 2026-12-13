"use client";

/* COPY AND SHARE — two small crystal hands at the end of every finished transmission. Share uses the device's own share sheet where
   there is one (phones), otherwise it copies. Nothing leaves the device unless the visitor chooses where to send it. */

import { useState } from "react";
import { Check, Copy, GitBranch, Share2 } from "lucide-react";
import { useT } from "@/lib/i18n";

async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    return false;
  }
}

export function TurnActions({ text, branches, onBranches }: { text: string; branches?: boolean; onBranches?: () => void }) {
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
        </button>
      )}
    </div>
  );
}
