import { NextRequest, NextResponse } from "next/server";
import { randomUUID } from "crypto";
import { mkdir, writeFile } from "fs/promises";
import path from "path";
import { db } from "@/lib/db";
import { resolveVisitor, withAnonCookie } from "@/lib/server/access";
import { rateLimit } from "@/lib/server/rate-limit";

/* ------------------------------------------------------------------ */
/*  THE CARRIED OFFERING — an image or video may ride a gathering      */
/*  post. The file rests on the server's own disk (never in the        */
/*  webroot) and is served back through /api/gathering/media/[id]      */
/*  with byte-range support. Only a row this door minted may be hung   */
/*  on a post (the offering hand checks the row before it hangs).      */
/* ------------------------------------------------------------------ */

const IMAGE_MIMES: Record<string, string> = {
  "image/jpeg": ".jpg",
  "image/png": ".png",
  "image/webp": ".webp",
  "image/gif": ".gif",
};
const VIDEO_MIMES: Record<string, string> = {
  "video/mp4": ".mp4",
  "video/webm": ".webm",
  "video/quicktime": ".mov",
};
const IMAGE_MAX = 6 * 1024 * 1024; // 6 MB
const VIDEO_MAX = 24 * 1024 * 1024; // 24 MB

export const runtime = "nodejs";

export async function POST(req: NextRequest) {
  const visitor = await resolveVisitor(req);

  const flood = rateLimit(`gathering:media:${visitor.user.id}`, {
    limit: 12,
    windowMs: 10 * 60 * 1000,
  });
  if (!flood.ok) {
    return NextResponse.json(
      { error: "The hall asks for a breath — carry the offering again in a moment." },
      { status: 429, headers: { "Retry-After": String(flood.retryAfterSec) } }
    );
  }

  let form: FormData;
  try {
    form = await req.formData();
  } catch {
    return NextResponse.json({ error: "The offering did not arrive." }, { status: 400 });
  }
  const file = form.get("file");
  if (!(file instanceof File)) {
    return NextResponse.json({ error: "No file was carried." }, { status: 400 });
  }
  const mime = (file.type || "").toLowerCase();
  const isImage = mime in IMAGE_MIMES;
  const isVideo = mime in VIDEO_MIMES;
  if (!isImage && !isVideo) {
    return NextResponse.json(
      { error: "An image (jpg, png, webp, gif) or a video (mp4, webm, mov) may ride a post." },
      { status: 415 }
    );
  }
  const max = isImage ? IMAGE_MAX : VIDEO_MAX;
  if (file.size > max) {
    return NextResponse.json(
      {
        error: isImage
          ? "The image is heavier than 6 MB — a lighter one travels better."
          : "The video is heavier than 24 MB — a shorter one travels better.",
      },
      { status: 413 }
    );
  }
  try {
    const dir = path.join(process.cwd(), "db", "uploads", "gathering");
    await mkdir(dir, { recursive: true });
    const ext = (isImage ? IMAGE_MIMES[mime] : VIDEO_MIMES[mime]) ?? ".bin";
    const name = `${randomUUID()}${ext}`;
    await writeFile(path.join(dir, name), Buffer.from(await file.arrayBuffer()));
    const row = await db.gatheringMedia.create({
      data: {
        kind: isImage ? "image" : "video",
        mime,
        name: file.name.slice(0, 120) || `gathering${ext}`,
        size: file.size,
        path: path.join("db", "uploads", "gathering", name),
      },
    });
    return withAnonCookie(
      NextResponse.json({
        media: {
          id: row.id,
          kind: row.kind,
          mime: row.mime,
          name: row.name,
          size: row.size,
          url: `/api/gathering/media/${row.id}`,
        },
      }),
      visitor
    );
  } catch (err) {
    console.error("gathering media upload failed", err);
    return NextResponse.json({ error: "The offering could not be kept." }, { status: 500 });
  }
}
