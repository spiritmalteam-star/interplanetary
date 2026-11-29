"use client";

import { useCallback, useEffect, useState } from "react";
import { cn } from "@/lib/utils";

/* THE FOUNDER'S RECONCILIATION DESK — refunds, fees, recovery policy.
   Only recorded facts. Stripe is READ (fees, disputes); nothing here
   issues a payment, refund or transfer. Recovery is OFF until the
   founder switches the policy to "review", and every proposal still
   needs an explicit approve → apply. */

interface Row { id: string; chargeId: string; userId: string | null; status: string; grantedCredits: number; purchaseCents: number; refundedCumulativeCents: number; owedCredits: number; recoverableCredits: number; exceptionCredits: number; note: string | null; createdAt: string }
interface Data {
  policy: { mode: "off" | "review"; note: string };
  refunds: { status: string; count: number; recoverableCredits: number; exceptionCredits: number }[];
  fees: { byStatus: { kind: string; status: string; count: number }[]; verifiedTotalsCents: { kind: string; settlementCurrency: string | null; _sum: { grossCents: number | null; feeCents: number | null; netCents: number | null } }[] };
  queue: Row[];
  nextCursor: string | null;
}
const usd = (c: number) => `$${(c / 100).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

export function FounderReconciliation() {
  const [d, setD] = useState<Data | null>(null);
  const [err, setErr] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    try {
      const r = await fetch("/api/admin/founder/reconciliation?limit=20", { cache: "no-store" });
      if (!r.ok) throw new Error(String(r.status));
      setD((await r.json()) as Data);
      setErr(false);
    } catch { setErr(true); }
  }, []);
  useEffect(() => { void load(); }, [load]);

  const post = async (body: Record<string, unknown>, ok: string) => {
    setBusy(true);
    try {
      const r = await fetch("/api/admin/founder/reconciliation", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
      const j = (await r.json().catch(() => ({}))) as { error?: string; reason?: string };
      setMsg(r.ok ? ok : j.error ?? (j.reason ? `Not done: ${j.reason.replace("_", " ")}` : "Not done."));
    } finally { setBusy(false); void load(); }
  };

  if (err) return <p className="p-3 text-[12px] text-muted-foreground" data-testid="founder-recon-error">The reconciliation desk is unavailable right now. Nothing is shown rather than a guess.</p>;
  if (!d) return <p className="p-3 text-[12px] text-muted-foreground">Reading the ledger…</p>;
  const pendingFees = d.fees.byStatus.filter((f) => f.status !== "verified").reduce((a, f) => a + f.count, 0);

  return (
    <section className="space-y-3" data-testid="founder-reconciliation">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="text-[13px] font-semibold">Refunds, fees and recovery</h3>
        <button type="button" disabled={busy} onClick={() => void post({ action: "sync" }, "Read from Stripe (read-only) and proposals refreshed.")} className="rounded-full border border-border/50 px-3 py-1 text-[11px] disabled:opacity-50" data-testid="founder-recon-sync">Sync from Stripe (read-only)</button>
      </div>
      {msg ? <p role="status" className="text-[11px] text-muted-foreground">{msg}</p> : null}

      <div className="rounded-xl border border-border/50 bg-card/40 p-3">
        <p className="text-[11.5px] font-medium">Credit recovery policy: <span data-testid="founder-recon-policy">{d.policy.mode}</span></p>
        <p className="text-[10.5px] text-muted-foreground">{d.policy.note}. Not customer-facing; review it against customer rights and Stripe terms before switching on.</p>
        <button type="button" disabled={busy} onClick={() => void post({ action: "set_policy", mode: d.policy.mode === "off" ? "review" : "off" }, "Policy updated.")} className="mt-2 rounded-full border border-border/50 px-3 py-1 text-[11px] disabled:opacity-50">{d.policy.mode === "off" ? "Switch to review" : "Switch off"}</button>
      </div>

      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        {d.refunds.length === 0 ? <p className="col-span-full text-[11px] text-muted-foreground">No refund proposals recorded.</p> : d.refunds.map((r) => (
          <p key={r.status} className="rounded-xl border border-border/50 bg-card/40 p-3 text-[11px]">
            <span className="block text-muted-foreground">{r.status}</span>
            <span className="block text-[15px] font-semibold tabular-nums">{r.count}</span>
            <span className="block text-muted-foreground tabular-nums">{r.recoverableCredits.toLocaleString()} recoverable · {r.exceptionCredits.toLocaleString()} consumed (exception)</span>
          </p>
        ))}
      </div>

      <div>
        <p className="mb-1 text-[11.5px] font-medium">Stripe fees read so far</p>
        {d.fees.verifiedTotalsCents.length === 0 ? (
          <p className="text-[11px] text-muted-foreground" data-testid="founder-recon-fees-none">Unavailable: no fees have been read. Add the restricted read-only key (see the founder action register), then sync.{pendingFees ? ` ${pendingFees} item(s) are pending or unavailable.` : ""}</p>
        ) : d.fees.verifiedTotalsCents.map((t) => (
          <p key={`${t.kind}|${t.settlementCurrency}`} className="text-[11px] tabular-nums">{t.kind} · {t.settlementCurrency ?? "?"}: gross {t._sum.grossCents === null ? "n/a" : usd(t._sum.grossCents)} · fee {t._sum.feeCents === null ? "n/a" : usd(t._sum.feeCents)} · net {t._sum.netCents === null ? "n/a" : usd(t._sum.netCents)}</p>
        ))}
      </div>

      {d.queue.length > 0 && (
        <div className="space-y-1.5">
          <p className="text-[11.5px] font-medium">Proposals (newest first)</p>
          {d.queue.map((r) => (
            <div key={r.id} className="rounded-lg border border-border/40 px-2.5 py-2 text-[11px]" data-testid="founder-recon-row">
              <p className="flex flex-wrap justify-between gap-x-3 tabular-nums">
                <span className="font-medium">{r.chargeId} · {r.status}</span>
                <span className="text-muted-foreground">refunded {usd(r.refundedCumulativeCents)} of {usd(r.purchaseCents)} · owed {r.owedCredits} · recoverable {r.recoverableCredits} · consumed {r.exceptionCredits}</span>
              </p>
              {r.note ? <p className="text-muted-foreground">{r.note}</p> : null}
              {(r.status === "proposed" || r.status === "approved") && (
                <span className="mt-1 flex gap-1.5">
                  {r.status === "proposed" && <>
                    <button type="button" disabled={busy} onClick={() => void post({ action: "approve", id: r.id }, "Approved.")} className="rounded-full border border-border/50 px-2.5 py-0.5 disabled:opacity-50">Approve</button>
                    <button type="button" disabled={busy} onClick={() => void post({ action: "dismiss", id: r.id }, "Dismissed.")} className="rounded-full border border-border/50 px-2.5 py-0.5 disabled:opacity-50">Dismiss</button>
                  </>}
                  {r.status === "approved" && <button type="button" disabled={busy || d.policy.mode !== "review"} onClick={() => void post({ action: "apply", id: r.id }, "Applied once.")} className={cn("rounded-full border border-border/50 px-2.5 py-0.5 disabled:opacity-50")}>Apply recovery</button>}
                </span>
              )}
            </div>
          ))}
          {d.nextCursor ? <p className="text-[10.5px] text-muted-foreground">More proposals exist; the list is paginated server-side.</p> : null}
        </div>
      )}
    </section>
  );
}
