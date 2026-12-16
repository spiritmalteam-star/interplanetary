import { NextResponse } from "next/server";
import { ME_MODEL, ME_NAME } from "@/lib/me-api/pricing";

/* GET /api/v1/models — the one model M.E offers (OpenAI-compatible list) */
export async function GET() {
  return NextResponse.json({
    object: "list",
    data: [{ id: ME_MODEL, object: "model", created: 1797379200, owned_by: "reflectme", name: ME_NAME }],
  });
}
