"use client";

/* THE FOUNDER'S PRICING — the measuring glass before "2x real cost" is switched on.
   1. The price book: what each provider charges per million tokens. Suggested prices (from the providers' pricing pages) wait for
      the founder's Save; nothing counts until saved (insert-only, versioned).
   2. The measurement: per operation, what the providers really cost, what 2x would charge, and what today's fixed prices charge.
   Read-only apart from Save: no credit moves here. */

import { useCallback, useEffect, useState } from "react";
import { Check, LoaderCircle } from "lucide-react";
import { useT } from "@/lib/i18n";
import { FounderSpend } from "./FounderSpend";

interface PriceRow {
  id: string;
  provider: string;
  model: string;
  version: number;
  inputPerMtokMicro: number;
  outputPerMtokMicro: number;
  cachedInputPerMtokMicro: number | null;
  effectiveFrom: string;
}
interface Suggested {
  provider: string;
  model: string;
  inputPerMtokMicro: number;
  outputPerMtokMicro: number;
  cachedInputPerMtokMicro: number | null;
  source: string;
  note: string;
}
interface ReportRow {
  operation: string;
  calls: number;
  pricedCalls: number;
  providerCostUsd: number;
  price2xUsd: number;
  price2xNewCredits: number;
  chargedNowCredits: number;
  chargedNowUsd: number;
}
interface Report {
  days: number;
  rows: ReportRow[];
  totals: { calls: number; pricedCalls: number; providerCostUsd: number; price2xUsd: number; chargedNowUsd: number };
  models: { provider: string; model: string | null; calls: number; providerCostUsd: number }[];
}

const perM = (micro: number | null) => (micro == null ? "—" : `$${(micro / 1e6).toFixed(micro % 10000 === 0 ? 2 : 3)}`);
const usd = (v: number) => (v < 0.01 && v > 0 ? `$${v.toFixed(4)}` : `$${v.toFixed(2)}`);

export function FounderPricing({ suggested }: { suggested: Suggested[] }) {
  const t = useT();
  const [book, setBook] = useState<PriceRow[] | null>(null);
  const [report, setReport] = useState<Report | null>(null);
  const [days, setDays] = useState(7);
  const [saving, setSaving] = useState<string | null>(null);
  const [note, setNote] = useState<string | null>(null);

  const loadBook = useCallback(async () => {
    const r = await fetch("/api/admin/founder/provider-prices", { cache: "no-store" }).catch(() => null);
    const d = r && r.ok ? ((await r.json()) as { prices?: PriceRow[] }) : null;
    setBook(d?.prices ?? []);
  }, []);
  const loadReport = useCallback(async (n: number) => {
    setReport(null);
    const r = await fetch(`/api/admin/founder/cost-report?days=${n}`, { cache: "no-store" }).catch(() => null);
    setReport(r && r.ok ? ((await r.json()) as Report) : null);
  }, []);
  useEffect(() => {
    void loadBook();
  }, [loadBook]);
  useEffect(() => {
    void loadReport(days);
  }, [days, loadReport]);

  const latest = new Map<string, PriceRow>();
  for (const p of book ?? []) {
    const k = `${p.provider}|${p.model}`;
    if (!latest.has(k) || latest.get(k)!.version < p.version) latest.set(k, p);
  }

  const save = async (s: Suggested) => {
    const k = `${s.provider}|${s.model}`;
    setSaving(k);
    setNote(null);
    try {
      const r = await fetch("/api/admin/founder/provider-prices", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ ...s, source: "provider_docs", note: `${s.note} — ${s.source}` }),
      });
      const d = (await r.json().catch(() => null)) as { error?: string } | null;
      if (!r.ok) setNote(d?.error ?? t("The price could not be saved."));
      await loadBook();
    } finally {
      setSaving(null);
    }
  };

  return (
    <div className="ph-founder" data-testid="founder-pricing">
      <FounderSpend />
      <section className="ph-card">
        <h2 className="ph-card__title">{t("1 · The price book")}</h2>
        <p className="ph-muted">
          {t("What each provider charges per million tokens. Check the suggested prices and press Save — only saved prices are used to measure.")}
        </p>
        <div className="fp-table" role="table" aria-label={t("The price book")}>
          <div className="fp-row fp-row--head" role="row">
            <span>{t("Model")}</span>
            <span>{t("Input / 1M")}</span>
            <span>{t("Output / 1M")}</span>
            <span>{t("Status")}</span>
          </div>
          {suggested.map((s) => {
            const k = `${s.provider}|${s.model}`;
            const have = latest.get(k);
            const same = have && have.inputPerMtokMicro === s.inputPerMtokMicro && have.outputPerMtokMicro === s.outputPerMtokMicro;
            return (
              <div key={k} className="fp-row" role="row">
                <span>
                  <strong>{s.model}</strong>
                  <small>{s.note}</small>
                </span>
                <span>{perM(s.inputPerMtokMicro)}</span>
                <span>{perM(s.outputPerMtokMicro)}</span>
                <span>
                  {same ? (
                    <span className="ph-tag ph-tag--ok">
                      <Check className="h-3 w-3" aria-hidden="true" />
                      {t("Saved")}
                    </span>
                  ) : (
                    <button type="button" className="ph-mini" onClick={() => void save(s)} disabled={saving !== null} data-testid={`price-save-${s.model}`}>
                      {saving === k ? <LoaderCircle className="h-3.5 w-3.5 animate-spin" aria-hidden="true" /> : null}
                      {have ? t("Update") : t("Save")}
                    </button>
                  )}
                </span>
              </div>
            );
          })}
        </div>
        {note && <p className="ph-note">{note}</p>}
        <p className="ps-fine">{t("Prices come from the providers' own pricing pages (December 2026). Check them there before saving.")}</p>
      </section>

      <section className="ph-card">
        <h2 className="ph-card__title">{t("2 · Real cost vs. what you charge")}</h2>
        <div className="ph-seg" role="tablist" aria-label={t("Window")}>
          {[1, 7, 30].map((n) => (
            <button key={n} type="button" role="tab" aria-selected={days === n} className="ph-seg__btn" onClick={() => setDays(n)}>
              {n === 1 ? t("Today") : t("{n} days", { n })}
            </button>
          ))}
        </div>
        {!report ? (
          <p className="ph-muted">{t("Measuring…")}</p>
        ) : (
          <>
            <div className="ph-grid">
              <div className="ph-stat">
                <span className="ph-stat__label">{t("Provider cost")}</span>
                <span className="ph-stat__value">{usd(report.totals.providerCostUsd)}</span>
              </div>
              <div className="ph-stat" data-accent>
                <span className="ph-stat__label">{t("At 2× real cost")}</span>
                <span className="ph-stat__value">{usd(report.totals.price2xUsd)}</span>
              </div>
              <div className="ph-stat">
                <span className="ph-stat__label">{t("Charged today (fixed prices)")}</span>
                <span className="ph-stat__value">{usd(report.totals.chargedNowUsd)}</span>
              </div>
              <div className="ph-stat">
                <span className="ph-stat__label">{t("Calls measured")}</span>
                <span className="ph-stat__value">
                  {report.totals.pricedCalls} / {report.totals.calls}
                </span>
              </div>
            </div>
            {report.totals.pricedCalls === 0 && (
              <p className="ph-note">{t("No call carries a measurable cost yet. Save the prices above; new calls are measured from that moment.")}</p>
            )}
            <div className="fp-table fp-table--wide" role="table" aria-label={t("Per operation")}>
              <div className="fp-row fp-row--head" role="row">
                <span>{t("Operation")}</span>
                <span>{t("Calls")}</span>
                <span>{t("Real cost")}</span>
                <span>{t("2× (new credits)")}</span>
                <span>{t("Charged today")}</span>
              </div>
              {report.rows.map((r) => (
                <div key={r.operation} className="fp-row" role="row">
                  <span>{r.operation.replace(/_/g, " ")}</span>
                  <span>
                    {r.calls}
                    {r.pricedCalls < r.calls && <small> ({r.pricedCalls} {t("measured")})</small>}
                  </span>
                  <span>{r.pricedCalls ? usd(r.providerCostUsd) : "—"}</span>
                  <span>{r.pricedCalls ? `${usd(r.price2xUsd)} · ${new Intl.NumberFormat().format(r.price2xNewCredits)}` : "—"}</span>
                  <span>
                    {usd(r.chargedNowUsd)} <small>({r.chargedNowCredits})</small>
                  </span>
                </div>
              ))}
            </div>
          </>
        )}
      </section>
    </div>
  );
}
