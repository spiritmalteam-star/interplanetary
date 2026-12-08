"use client";

import { useEffect, useState } from "react";
import { useMirror } from "@/lib/mirror-store";
import { useT } from "@/lib/i18n";

/* THE PRICE BEFORE THE SONG — read from the server's own quote (/api/music/quote), the same number the generation charges once, server-side.
   Beside it, the person's own balance when they are signed in. If the quote cannot be read the line says so — a price is never guessed. */
export function ComposeCost() {
  const t = useT();
  const wallet = useMirror((s) => s.wallet);
  const [price, setPrice] = useState<number | null>(null);
  const [err, setErr] = useState(false);
  useEffect(() => {
    const ac = new AbortController();
    fetch("/api/music/quote", { signal: ac.signal })
      .then((r) => (r.ok ? r.json() : Promise.reject()))
      .then((d: { perTrack?: number }) => (typeof d.perTrack === "number" ? setPrice(d.perTrack) : setErr(true)))
      .catch(() => !ac.signal.aborted && setErr(true));
    return () => ac.abort();
  }, []);
  const short = price !== null && wallet !== null && wallet.total < price;
  return (
    <p className="ax-cost" data-testid="lc-cost" aria-live="polite">
      {price !== null ? (
        <>
          {t("One new track costs")} <b>{price}</b> {t("lights")}
          {wallet !== null && (
            <>
              {" · "}
              {t("You hold")} <b>{wallet.total}</b>
            </>
          )}
          {short && <span className="ax-cost-short"> — {t("not enough yet")}</span>}
        </>
      ) : err ? (
        t("The price could not be read right now.")
      ) : (
        t("Reading the price…")
      )}
    </p>
  );
}
