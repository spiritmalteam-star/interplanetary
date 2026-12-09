import { NextRequest, NextResponse } from "next/server";

/* ------------------------------------------------------------------ */
/*  THE UNIFIED API GATEWAY ENVELOPE.                                  */
/*                                                                     */
/*  Every new surface of the ecosystem speaks one response shape:      */
/*                                                                     */
/*    { ok: true,  data, page? }                                       */
/*    { ok: false, error: { code, message, details? } }                */
/*                                                                     */
/*  Stable codes, stable shape, cursor pagination — the contracts      */
/*  the Unified API Gateway law asks for, without touching the         */
/*  existing routes (they keep their own voices).                      */
/* ------------------------------------------------------------------ */

export interface PageInfo {
  /** opaque cursor — pass it back as ?cursor= to continue */
  cursor: string | null;
  hasMore: boolean;
  limit: number;
}

export type ApiOk<T> = { ok: true; data: T; page?: PageInfo };
export type ApiErr = {
  ok: false;
  error: { code: string; message: string; details?: unknown };
};

/** Machine-readable codes — clients branch on these, never on prose. */
export const ERR = {
  UNAUTHENTICATED: "UNAUTHENTICATED",
  FORBIDDEN: "FORBIDDEN",
  NOT_FOUND: "NOT_FOUND",
  VALIDATION: "VALIDATION",
  CONFLICT: "CONFLICT",
  RATE_LIMITED: "RATE_LIMITED",
  INTERNAL: "INTERNAL",
} as const;

export type ErrCode = (typeof ERR)[keyof typeof ERR];

export function ok<T>(
  data: T,
  init?: { status?: number; page?: PageInfo; headers?: Record<string, string> }
): NextResponse<ApiOk<T>> {
  const body: ApiOk<T> = { ok: true as const, data };
  if (init?.page) body.page = init.page;
  return NextResponse.json(body, {
    status: init?.status ?? 200,
    headers: init?.headers,
  });
}

export function fail(
  code: ErrCode,
  message: string,
  status: number,
  details?: unknown
): NextResponse<ApiErr> {
  return NextResponse.json(
    { ok: false as const, error: { code, message, ...(details !== undefined ? { details } : {}) } },
    { status }
  );
}

/* --------------------------- pagination --------------------------- */

/** Read cursor pagination params (?cursor=&limit=, limit ≤ 50). */
export function readPageParams(req: NextRequest): {
  cursor: string | null;
  limit: number;
} {
  const rawLimit = Number(req.nextUrl.searchParams.get("limit") ?? "20");
  const limit = Number.isFinite(rawLimit)
    ? Math.min(Math.max(Math.trunc(rawLimit), 1), 50)
    : 20;
  const cursor = req.nextUrl.searchParams.get("cursor");
  return { cursor: cursor && cursor.length > 0 ? cursor : null, limit };
}

/** Build the next page descriptor from a fetched batch. */
export function pageInfo<T extends { id: string }>(
  rows: T[],
  limit: number
): PageInfo {
  return {
    cursor: rows.length === limit ? rows[rows.length - 1].id : null,
    hasMore: rows.length === limit,
    limit,
  };
}

/* --------------------------- guard rails -------------------------- */

export function jsonError(e: unknown, fallback = "The request stumbled."): NextResponse<ApiErr> {
  const message = e instanceof Error ? e.message : fallback;
  console.error("[api]", e);
  return fail(ERR.INTERNAL, message.slice(0, 300), 500);
}

/** Parse + validate a JSON body against a zod schema, gently. */
export async function readJson<T>(
  req: NextRequest,
  schema: { safeParse: (v: unknown) => { success: boolean; data: T; error?: { issues: unknown[] } } }
): Promise<{ ok: true; data: T } | { ok: false; res: NextResponse<ApiErr> }> {
  let raw: unknown;
  try {
    raw = await req.json();
  } catch {
    return { ok: false, res: fail(ERR.VALIDATION, "The body is not valid JSON.", 400) };
  }
  const parsed = schema.safeParse(raw);
  if (!parsed.success) {
    return {
      ok: false,
      res: fail(ERR.VALIDATION, "The body does not match the contract.", 400, parsed.error?.issues ?? []),
    };
  }
  return { ok: true, data: parsed.data };
}
