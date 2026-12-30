import { NextResponse } from "next/server";
import { getExchangeConfig } from "@/lib/server/exchange-config";
import { houseSignals } from "@/lib/server/house-signals";
import { restingNow } from "@/lib/server/house-signals-core";
import { houseMakerOn } from "@/lib/server/music/house-maker";

/* GET /api/house — what every page may say about the house right now: is the Mirror resting, can new things be created, are
   payments paused. Public; no numbers, no provider names, no secrets. */
export const dynamic = "force-dynamic";

export async function GET() {
  const [conf, signals] = await Promise.all([getExchangeConfig(), houseSignals()]);
  const r = restingNow(signals);
  return NextResponse.json(
    { mirror: r.mirror ?? "open", makers: r.makers ? "resting" : "open", songs: r.makers && !houseMakerOn() ? "resting" : "open", paymentsPaused: conf.paymentsPaused, openToMembers: conf.openToMembers, guestFirst: conf.freeTaste ? conf.tasteDaily : conf.openToMembers ? conf.guestFirstAnswers : 0, freeTaste: conf.freeTaste },
    { headers: { "cache-control": "no-store" } }
  );
}
