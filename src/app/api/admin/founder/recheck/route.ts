import { NextRequest, NextResponse } from "next/server";
import { isAdminRequest } from "@/lib/server/admin";
import { clearSignals } from "@/lib/server/house-signals";

/* POST — the founder recharged: forget the "resting" notes, so the makers are tried again at once (a new refusal marks them again) */
export const dynamic = "force-dynamic";
const H = { "cache-control": "private, no-store" };

export async function POST(req: NextRequest) {
  if (!(await isAdminRequest(req))) return NextResponse.json({ error: "Not found" }, { status: 404, headers: H });
  try {
    await clearSignals();
    return NextResponse.json({ ok: true }, { headers: H });
  } catch {
    return NextResponse.json({ error: "Not cleared — try again." }, { status: 503, headers: H });
  }
}
