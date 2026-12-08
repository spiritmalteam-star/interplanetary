import { NextRequest, NextResponse } from "next/server";
import { stat, readFile } from "fs/promises";
import path from "path";
import { db } from "@/lib/db";

/* ------------------------------------------------------------------ */
/*  THE CARRIED OFFERING, SERVED — an uploaded image or video read     */
/*  back by its id, with byte-range support so videos seek on every    */
/*  device. The id is unique, so the answer may cache forever.         */
/*  THE KEPT NAME — an older post's url carries the file's own name    */
/*  instead of an id: when the record lookup fails, the same room      */
/*  serves it from the gathering's media dir by name, so no kept       */
/*  offering ever breaks (one room, two kinds of address).             */
/* ------------------------------------------------------------------ */

export const runtime = "nodejs";

const MEDIA_DIR = path.join(process.cwd(), ".gathering-media");

const LEGACY_TYPES: Record<string, string> = {
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".webp": "image/webp",
  ".gif": "image/gif",
  ".mp4": "video/mp4",
  ".webm": "video/webm",
  ".mov": "video/quicktime",
};

/* one serving room — the id path's own body, given where a file stands */
async function serveFile(
  abs: string,
  mime: string,
  size: number
): Promise<NextResponse> {
  const baseHeaders: Record<string, string> = {
    "Content-Type": mime,
    "Cache-Control": "public, max-age=31536000, immutable",
    "Accept-Ranges": "bytes",
  };
  const range = rangeRef;
  if (range) {
    const m = range.match(/bytes=(\d*)-(\d*)/);
    if (m) {
      const start = m[1] ? parseInt(m[1], 10) : 0;
      const end = m[2] ? Math.min(parseInt(m[2], 10), size - 1) : size - 1;
      if (start <= end && start < size) {
        const buf = await readFile(abs);
        const slice = buf.subarray(start, end + 1);
        return new NextResponse(new Uint8Array(slice), {
          status: 206,
          headers: {
            ...baseHeaders,
            "Content-Range": `bytes ${start}-${end}/${size}`,
            "Content-Length": String(end - start + 1),
          },
        });
      }
    }
  }
  const buf = await readFile(abs);
  return new NextResponse(new Uint8Array(buf), {
    status: 200,
    headers: { ...baseHeaders, "Content-Length": String(size) },
  });
}

let rangeRef: string | null = null;

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  if (!id || id.length > 255) {
    return new NextResponse("Not found", { status: 404 });
  }
  rangeRef = req.headers.get("range");
  try {
    const media = await db.gatheringMedia.findUnique({ where: { id } });
    if (media) {
      const abs = path.join(process.cwd(), media.path);
      const info = await stat(abs).catch(() => null);
      if (info && info.isFile()) {
        return await serveFile(abs, media.mime, info.size);
      }
      return new NextResponse("Not found", { status: 404 });
    }
    /* the kept name — an older address: the file's own name on the
       gathering's disk (a strict shape, never a traversal) */
    if (/^[a-f0-9-]{36}\.(png|jpe?g|webp|gif|mp4|webm|mov)$/i.test(id)) {
      const ext = path.extname(id).toLowerCase();
      const mime = LEGACY_TYPES[ext];
      const abs = path.join(MEDIA_DIR, id);
      const info = await stat(abs).catch(() => null);
      if (mime && info && info.isFile()) {
        return await serveFile(abs, mime, info.size);
      }
    }
    return new NextResponse("Not found", { status: 404 });
  } catch (err) {
    console.error("gathering media serve failed", err);
    return new NextResponse("Not found", { status: 404 });
  }
}
