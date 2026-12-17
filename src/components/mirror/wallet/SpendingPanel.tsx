"use client";

import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useT } from "@/lib/i18n";
import { Skeleton } from "@/components/ui/skeleton";

/* ------------------------------------------------------------------ */
/*  WHERE YOUR CREDITS WENT — the person's own spending by category,   */
/*  what came back automatically, and the balance split into gift and */
/*  purchased credits (GET /api/wallet/spending). Beside it, the      */
/*  price list: what each creation costs, read live from the server   */
/*  (GET /api/wallet/prices) — the same numbers it charges.            */
/* ------------------------------------------------------------------ */

interface Spending {
  days: number;
  spent: number;
  returned: number;
  added: number;
  categories: { key: string; label: string; credits: number; count: number; returned: number }[];
  daily: { date: string; credits: number }[];
  balance: { total: number; gift: number; purchased: number };
}

interface Prices {
  items: { key: string; label: string; credits: number; unit: string; note?: string }[];
  creditValue: { currency: string; minorPerThousand: number } | null;
  bridgex: { inputCreditsPer1M: number; outputCreditsPer1M: number } | null;
  rules: string[];
}

const PERIODS = [7, 30, 90] as const;
const num = (n: number) => new Intl.NumberFormat().format(Math.round(n * 100) / 100);

function money(minor: number, currency: string): string {
  try {
    return new Intl.NumberFormat(undefined, { style: "currency", currency, maximumFractionDigits: minor < 100 ? 3 : 2 }).format(minor / 100);
  } catch {
    return `${(minor / 100).toFixed(2)} ${currency}`;
  }
}

/** the money value of some credits at the top-up rate — "< €0.01" when it rounds to nothing */
function worth(credits: number, v: Prices["creditValue"]): string | null {
  if (!v || credits <= 0) return null;
  const minor = (credits * v.minorPerThousand) / 1000;
  if (minor < 0.1) return `< ${money(0.1, v.currency)}`;
  return `≈ ${money(minor, v.currency)}`;
}

export function SpendingPanel() {
  const t = useT();
  const [days, setDays] = useState<(typeof PERIODS)[number]>(30);
  const { data, isPending, isError, refetch } = useQuery({
    queryKey: ["wallet-spending", days],
    queryFn: async (): Promise<Spending> => {
      const r = await fetch(`/api/wallet/spending?days=${days}`, { cache: "no-store" });
      if (!r.ok) throw new Error("spending");
      return r.json();
    },
  });
  const prices = useQuery({
    queryKey: ["wallet-prices"],
    queryFn: async (): Promise<Prices> => {
      const r = await fetch("/api/wallet/prices");
      if (!r.ok) throw new Error("prices");
      return r.json();
    },
    staleTime: 60_000,
  });
  useEffect(() => {
    const bell = () => void refetch();
    window.addEventListener("wallet:refresh", bell);
    return () => window.removeEventListener("wallet:refresh", bell);
  }, [refetch]);

  const top = Math.max(1, ...(data?.categories.map((c) => c.credits) ?? [1]));
  const peak = Math.max(1, ...(data?.daily.map((d) => d.credits) ?? [1]));
  const value = prices.data?.creditValue ?? null;

  return (
    <div className="space-y-4" data-testid="spending-panel">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-[13.5px] text-[var(--mg-ink-faint)]">{t("Where your credits went")}</p>
        <div className="flex gap-1" role="tablist" aria-label={t("Period")}>
          {PERIODS.map((p) => (
            <button key={p} type="button" role="tab" aria-selected={days === p} onClick={() => setDays(p)} className="rm-pill" data-active={days === p || undefined} style={days === p ? { borderColor: "var(--cy)", color: "var(--mg-ink)" } : undefined}>
              {t("{n} days", { n: p })}
            </button>
          ))}
        </div>
      </div>

      {isPending ? (
        <div className="space-y-2">
          <Skeleton className="h-14 w-full" />
          <Skeleton className="h-24 w-full" />
        </div>
      ) : isError || !data ? (
        <p className="text-[13.5px] text-[var(--mg-ink-faint)]">
          {t("Your spending could not be read just now.")}{" "}
          <button type="button" className="underline" onClick={() => void refetch()}>{t("Try again")}</button>
        </p>
      ) : (
        <>
          <dl className="grid grid-cols-3 gap-2">
            {[
              { k: t("Spent"), v: data.spent, sub: worth(data.spent, value) },
              { k: t("Returned automatically"), v: data.returned, sub: data.returned ? t("from creations that failed") : null },
              { k: t("Added"), v: data.added, sub: null },
            ].map((x) => (
              <div key={x.k} className="rounded-2xl border hairline bg-[var(--glass-bg-soft)] p-3">
                <dt className="text-[12px] text-[var(--mg-ink-faint)]">{x.k}</dt>
                <dd className="text-[18px] font-semibold tabular-nums text-[var(--mg-ink)]">{num(x.v)}</dd>
                {x.sub && <dd className="text-[11.5px] text-[var(--mg-ink-faint)]">{x.sub}</dd>}
              </div>
            ))}
          </dl>

          <div className="flex h-12 items-end gap-[2px]" aria-label={t("Credits spent per day")} role="img">
            {data.daily.map((d) => (
              <span key={d.date} title={`${d.date} · ${num(d.credits)}`} className="flex-1 rounded-sm" style={{ height: `${d.credits ? Math.max(6, (d.credits / peak) * 100) : 3}%`, background: d.credits ? "var(--cy)" : "var(--hairline)", opacity: d.credits ? 0.85 : 0.5 }} />
            ))}
          </div>

          {data.categories.length === 0 ? (
            <p className="text-[13.5px] text-[var(--mg-ink-faint)]">{t("Nothing spent in this period.")}</p>
          ) : (
            <ul className="space-y-2" data-testid="spending-categories">
              {data.categories.map((c) => (
                <li key={c.key}>
                  <div className="flex items-baseline justify-between gap-3 text-[13.5px]">
                    <span className="text-[var(--mg-ink)]">{t(c.label)}</span>
                    <span className="tabular-nums text-[var(--mg-ink-soft)]">
                      {num(c.credits)} <span className="text-[var(--mg-ink-faint)]">· {t("{n} times", { n: c.count })}</span>
                    </span>
                  </div>
                  <div className="mt-1 h-1.5 rounded-full bg-[var(--glass-bg)]">
                    <div className="h-1.5 rounded-full bg-[var(--cy)]" style={{ width: `${Math.max(2, (c.credits / top) * 100)}%` }} />
                  </div>
                  {c.returned > 0 && <p className="mt-0.5 text-[11.5px] text-[var(--mg-ink-faint)]">{t("{n} returned automatically", { n: num(c.returned) })}</p>}
                </li>
              ))}
            </ul>
          )}

          <p className="text-[12.5px] text-[var(--mg-ink-faint)]">
            {t("Balance")}: {num(data.balance.total)} · {t("gift")} {num(data.balance.gift)} · {t("purchased")} {num(data.balance.purchased)}
          </p>
        </>
      )}
    </div>
  );
}

export function PriceList() {
  const t = useT();
  const { data, isPending, isError } = useQuery({
    queryKey: ["wallet-prices"],
    queryFn: async (): Promise<Prices> => {
      const r = await fetch("/api/wallet/prices");
      if (!r.ok) throw new Error("prices");
      return r.json();
    },
    staleTime: 60_000,
  });
  if (isPending) return <Skeleton className="h-40 w-full" />;
  if (isError || !data) return <p className="text-[13.5px] text-[var(--mg-ink-faint)]">{t("The price list could not be read just now.")}</p>;
  const v = data.creditValue;
  return (
    <div className="space-y-3" data-testid="price-list">
      <ul className="divide-y divide-[var(--hairline)]">
        {data.items.map((i) => (
          <li key={i.key} className="flex items-baseline justify-between gap-3 py-2 text-[13.5px]">
            <span className="text-[var(--mg-ink)]">{t(i.label)}</span>
            <span className="text-right tabular-nums text-[var(--mg-ink-soft)]">
              {i.credits === 0 ? t("Free") : t("{n} credits per {unit}", { n: num(i.credits), unit: t(i.unit) })}
              {i.credits > 0 && worth(i.credits, v) && <span className="block text-[11.5px] text-[var(--mg-ink-faint)]">{worth(i.credits, v)}</span>}
            </span>
          </li>
        ))}
        {data.bridgex && (
          <li className="flex items-baseline justify-between gap-3 py-2 text-[13.5px]">
            <span className="text-[var(--mg-ink)]">{t("BridgeX API and MCP")}</span>
            <span className="text-right tabular-nums text-[var(--mg-ink-soft)]">
              {t("{a} credits per 1M input tokens", { a: num(data.bridgex.inputCreditsPer1M) })}
              <span className="block">{t("{a} credits per 1M output tokens", { a: num(data.bridgex.outputCreditsPer1M) })}</span>
            </span>
          </li>
        )}
      </ul>
      {v && <p className="text-[12.5px] text-[var(--mg-ink-faint)]">{t("1,000 credits cost {price} at the top-up price.", { price: money(v.minorPerThousand, v.currency) })}</p>}
      <ul className="list-disc space-y-1 pl-5 text-[12.5px] text-[var(--mg-ink-faint)]">
        {data.rules.map((r) => <li key={r}>{t(r)}</li>)}
      </ul>
    </div>
  );
}
