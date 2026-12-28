import type { NextRequest } from "next/server";
import { db } from "@/lib/db";
import { dayIn } from "@/lib/server/exchange-rules";
import { countryCode } from "@/lib/server/visits-core";

/* SIGN-UPS BY COUNTRY (founder, 2026-12-28: "just for stats", without touching anyone's privacy).
   One daily total per country, in the same table as the visit count. The country is never written on the account, and neither the
   account nor the address is written here. Counting can never stop a sign-up. */
export async function countSignup(req: NextRequest): Promise<void> {
  try {
    const subject = `c:${countryCode(req.headers.get("x-vercel-ip-country"))}`;
    const category = "signup-country";
    const day = dayIn("Europe/Tirane");
    await db.allowanceCounter.upsert({
      where: { subject_category_day: { subject, category, day } },
      create: { subject, category, day, count: 1 },
      update: { count: { increment: 1 } },
    });
  } catch {
    /* a missing count is better than a lost sign-up */
  }
}
