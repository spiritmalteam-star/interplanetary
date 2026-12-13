import { NextRequest, NextResponse } from "next/server";
import { isAdminRequest } from "@/lib/server/admin";
import { getSessionUser } from "@/lib/server/access";
import { getExchangeConfig, saveExchangeConfig } from "@/lib/server/exchange-config";

/* /api/admin/exchange — THE FOUNDER'S EXCHANGE SETTINGS (founder only; checked on the server, never by the browser).
   GET → the settings every door obeys. PUT → saved, cleaned and bounded; effective within seconds across the platform. */
export const dynamic = "force-dynamic";
const noStore = { "cache-control": "no-store" };

export async function GET(req: NextRequest) {
  if (!(await isAdminRequest(req))) return NextResponse.json({ error: "Founder only." }, { status: 403, headers: noStore });
  return NextResponse.json({ config: await getExchangeConfig() }, { headers: noStore });
}

export async function PUT(req: NextRequest) {
  if (!(await isAdminRequest(req))) return NextResponse.json({ error: "Founder only." }, { status: 403, headers: noStore });
  const body = (await req.json().catch(() => null)) as { config?: unknown } | null;
  if (!body?.config || typeof body.config !== "object") return NextResponse.json({ error: "No settings sent." }, { status: 400, headers: noStore });
  const user = await getSessionUser(req).catch(() => null);
  try {
    const config = await saveExchangeConfig({ ...(await getExchangeConfig()), ...(body.config as object) }, user?.email ?? "founder");
    return NextResponse.json({ config }, { headers: noStore });
  } catch {
    return NextResponse.json({ error: "The settings could not be saved just now." }, { status: 503, headers: noStore });
  }
}
