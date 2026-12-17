import { NextRequest, NextResponse } from "next/server";
import { getSessionUser } from "@/lib/server/access";
import { receiptData, receiptPdf, receiptTokenOk } from "@/lib/server/payments/receipt-doc";

/* GET /api/payments/receipt/<purchase id>[?t=<signed token>] — the purchase's receipt as a PDF. The receipt email's signed
   link opens it without signing in; otherwise only the purchase's owner may. Anyone else is told it does not exist. */
export const dynamic = "force-dynamic";

export async function GET(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const token = req.nextUrl.searchParams.get("t") ?? "";
  const data = await receiptData(id).catch(() => null);
  const missing = () => NextResponse.json({ error: "No receipt here." }, { status: 404, headers: { "cache-control": "private, no-store" } });
  if (!data) return missing();
  let allowed = token ? await receiptTokenOk(id, token) : false;
  if (!allowed) {
    const user = await getSessionUser(req).catch(() => null);
    allowed = !!user && !!data.userId && user.id === data.userId;
  }
  if (!allowed) return missing();
  const bytes = await receiptPdf(data);
  return new NextResponse(Buffer.from(bytes), {
    headers: {
      "content-type": "application/pdf",
      "content-disposition": `${req.nextUrl.searchParams.get("download") ? "attachment" : "inline"}; filename="ReflectMe-receipt-${data.number}.pdf"`,
      "cache-control": "private, no-store",
      "x-robots-tag": "noindex",
    },
  });
}
