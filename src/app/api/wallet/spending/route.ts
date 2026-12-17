import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getSessionUser } from "@/lib/server/access";
import { ensureWallet } from "@/lib/server/wallet";
import { summarizeSpending } from "@/lib/wallet-spending";

/* GET /api/wallet/spending?days=30 — the person's own spending by category, what came back automatically, what was added,
   and the balance split into gift and purchased credits. Only their own rows; nothing internal. */
export const dynamic = "force-dynamic";
const H = { "cache-control": "private, no-store" };

export async function GET(req: NextRequest) {
  const user = await getSessionUser(req);
  if (!user || user.email.startsWith("anon:")) return NextResponse.json({ error: "Sign in first." }, { status: 401, headers: H });
  const asked = Number.parseInt(req.nextUrl.searchParams.get("days") ?? "30", 10);
  const days = [7, 30, 90, 365].includes(asked) ? asked : 30;
  try {
    const since = new Date(Date.now() - (days - 1) * 86_400_000);
    since.setUTCHours(0, 0, 0, 0);
    const [rows, wallet] = await Promise.all([
      db.creditLedger.findMany({
        where: { userId: user.id, createdAt: { gte: since } },
        orderBy: { createdAt: "asc" },
        take: 20_000,
        select: { actionType: true, creditsDeducted: true, metadata: true, createdAt: true },
      }),
      ensureWallet(user.id),
    ]);
    return NextResponse.json(
      {
        ...summarizeSpending(rows, days),
        balance: { total: wallet.freeCreditsRemaining + wallet.paidCreditsRemaining, gift: wallet.freeCreditsRemaining, purchased: wallet.paidCreditsRemaining },
      },
      { headers: H }
    );
  } catch (err) {
    console.error("[wallet/spending]", err instanceof Error ? err.message : err);
    return NextResponse.json({ error: "Your spending could not be read just now." }, { status: 503, headers: H });
  }
}
