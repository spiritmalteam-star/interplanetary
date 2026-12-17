import { NextResponse } from "next/server";
import { WALLET_COSTS, servicePrices } from "@/lib/server/wallet";
import { perPageCredits } from "@/lib/book-pricing";
import { pricingFor } from "@/lib/server/me-api/core";
import { topUpOffers } from "@/lib/server/payments/topups";

/* GET /api/wallet/prices — the public price list: what each kind of creation costs in credits (the same numbers the
   server charges, read live), what credits cost in money, and BridgeX's per-token prices. Never how a price is made. */
export const dynamic = "force-dynamic";

export async function GET() {
  const [svc, bridge, topups] = await Promise.all([
    servicePrices(),
    pricingFor("api").catch(() => null),
    topUpOffers().catch(() => []),
  ]);
  const items = [
    { key: "mirror", label: "Mirror conversation", credits: 0, unit: "message", note: "Free" },
    { key: "akashic", label: "Akashic reading", credits: WALLET_COSTS.AKASHIC ?? 0, unit: "reading" },
    { key: "artx", label: "ArtX image", credits: WALLET_COSTS.ART_X ?? 0, unit: "image" },
    { key: "music_preview", label: "Aether music · preview", credits: svc.musicPreview, unit: "song" },
    { key: "music_full", label: "Aether music · full song", credits: svc.musicFull, unit: "song" },
    { key: "music_loop", label: "Aether music · endless journey", credits: svc.musicLoop, unit: "journey" },
    { key: "book_light", label: "Book · lightest depth", credits: perPageCredits("d1"), unit: "page" },
    { key: "book_deep", label: "Book · deepest depth", credits: perPageCredits("d5"), unit: "page" },
    { key: "illustrate_1k", label: "Illustrated answer · 1K", credits: svc.illustrate1k, unit: "answer" },
    { key: "illustrate_2k", label: "Illustrated answer · 2K", credits: svc.illustrate2k, unit: "answer" },
  ];
  /* what credits cost: the best rate among the one-time top-ups (memberships give the same rate or better) */
  const best = topups.length ? topups.reduce((a, b) => (b.credits / b.priceMinor > a.credits / a.priceMinor ? b : a)) : null;
  return NextResponse.json(
    {
      items,
      creditValue: best ? { currency: best.currency, minorPerThousand: Math.round((best.priceMinor * 1000) / Math.max(1, best.credits)) } : null,
      bridgex: bridge
        ? { inputCreditsPer1M: bridge.prices.input_credits_per_1m_tokens, outputCreditsPer1M: bridge.prices.output_credits_per_1m_tokens }
        : null,
      rules: [
        "Credits are taken only when a creation is made, at the price listed here.",
        "If a creation fails, its credits come back automatically.",
        "Gift credits are used before purchased credits.",
        "Book pages are charged as they are written, a few pages at a time, rounded up to whole credits.",
      ],
    },
    { headers: { "cache-control": "public, max-age=60" } }
  );
}
