import { NextRequest, NextResponse } from "next/server";
import type { Prisma } from "@prisma/client";
import { db } from "@/lib/db";
import { isAdminRequest } from "@/lib/server/admin";
import { getSessionUser } from "@/lib/server/access";
import { getExchangeConfig, saveExchangeConfig } from "@/lib/server/exchange-config";
import { dayIn } from "@/lib/server/exchange-rules";
import { forgetSpendRules, spendLedger, spendRules } from "@/lib/server/spend/guard";
import type { Sql } from "@/lib/server/spend/ledger";
import { cleanPolicy } from "@/lib/server/spend/policy";
import { billsBeside, perPerson, sumsBy } from "@/lib/server/spend/report";

/* /api/admin/founder/spend — WHAT THE HOUSE PAYS (founder only, 404 to everyone else).
   GET ?days=1|7|30 → today's limit and what was spent. PUT → the limits and the switch (off / watch / enforce).
   POST → a provider's real bill, the only confirmed cost. No customer credit is read or moved here. */
export const dynamic = "force-dynamic";
const noStore = { "cache-control": "private, no-store" };
const gone = () => NextResponse.json({ error: "Not found" }, { status: 404, headers: noStore });
const DAY = /^\d{4}-\d{2}-\d{2}$/;

export async function GET(req: NextRequest) {
  if (!(await isAdminRequest(req))) return gone();
  const days = [1, 7, 30].includes(Number(req.nextUrl.searchParams.get("days"))) ? Number(req.nextUrl.searchParams.get("days")) : 1;
  try {
    const { policy, dailyUsd, tz } = await spendRules(true);
    const ledger = await spendLedger();
    await ledger.sweep();
    const today = dayIn(tz);
    const from = dayIn(tz, new Date(Date.now() - (days - 1) * 86_400_000));
    const sql = db as unknown as Sql;
    const [now, provider, model, category, kind, channel, people, bills] = [
      await ledger.day(today), await sumsBy(sql, "provider", from, today), await sumsBy(sql, "model", from, today), await sumsBy(sql, "category", from, today),
      await sumsBy(sql, "kind", from, today), await sumsBy(sql, "channel", from, today), await perPerson(sql, from, today), await billsBeside(sql),
    ];
    return NextResponse.json({ policy, dailyUsd, days, from, today: now, by: { provider, model, category, kind, channel }, people, bills }, { headers: noStore });
  } catch (err) {
    console.error("[founder/spend]", err instanceof Error ? err.message.slice(0, 160) : "unknown");
    return NextResponse.json({ error: "The spending could not be read just now." }, { status: 503, headers: noStore });
  }
}

export async function PUT(req: NextRequest) {
  if (!(await isAdminRequest(req))) return gone();
  const body = (await req.json().catch(() => null)) as { policy?: unknown; dailyUsd?: unknown } | null;
  const user = await getSessionUser(req).catch(() => null);
  const by = user?.email ?? "founder";
  try {
    if (typeof body?.dailyUsd === "number" && Number.isFinite(body.dailyUsd) && body.dailyUsd >= 0)
      await saveExchangeConfig({ ...(await getExchangeConfig()), dailyProviderBudget: body.dailyUsd }, by);
    if (body?.policy && typeof body.policy === "object") {
      const value = cleanPolicy(body.policy) as unknown as Prisma.InputJsonObject;
      await db.platformConfig.upsert({ where: { key: "spend_policy" }, create: { key: "spend_policy", value, updatedBy: by }, update: { value, updatedBy: by } });
    }
    forgetSpendRules();
    const { policy, dailyUsd } = await spendRules(true);
    return NextResponse.json({ policy, dailyUsd }, { headers: noStore });
  } catch {
    return NextResponse.json({ error: "Not saved. Try again." }, { status: 503, headers: noStore });
  }
}

export async function POST(req: NextRequest) {
  if (!(await isAdminRequest(req))) return gone();
  const b = (await req.json().catch(() => null)) as Record<string, unknown> | null;
  const provider = typeof b?.provider === "string" ? b.provider.trim().toLowerCase() : "";
  const from = String(b?.from ?? "");
  const to = String(b?.to ?? "");
  const usd = Number(b?.usd);
  if (!["gemini", "zai", "openai", "modal"].includes(provider) || !DAY.test(from) || !DAY.test(to) || from > to || !Number.isFinite(usd) || usd < 0 || usd > 1_000_000)
    return NextResponse.json({ error: "A provider, two dates and the amount in dollars are needed." }, { status: 400, headers: noStore });
  const user = await getSessionUser(req).catch(() => null);
  await db.providerBill.create({ data: { provider, periodStart: from, periodEnd: to, amountMicro: BigInt(Math.round(usd * 1e6)), note: typeof b?.note === "string" ? b.note.slice(0, 200) : null, enteredBy: user?.email ?? "founder" } });
  return NextResponse.json({ ok: true }, { headers: noStore });
}
