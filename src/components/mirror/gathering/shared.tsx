"use client";

import { useId } from "react";
import { BookOpen, Heart, ImageIcon, Sparkles, Video } from "lucide-react";
import { sigilPaths, sigilHues } from "@/lib/gathering-sigil";
import { cn } from "@/lib/utils";

/* ------------------------------------------------------------------ */
/*  THE GATHERING'S SHARED GRAIN — types, the sigil, the small         */
/*  helpers every part of the gathering speaks.                        */
/* ------------------------------------------------------------------ */

export interface GatheringIdentity {
  key: string;
  name: string;
  signedIn: boolean;
  avatarSeed: number;
  bio: string;
  region: string | null;
  showRegion: boolean;
  radioAutoplay: boolean;
}

export interface GatheringStats {
  posts: number;
  resonanceReceived: number;
  resonanceGiven: number;
  echoes: number;
  since: string;
}

export interface RegionInfo {
  id: string;
  name: string;
  glyph: string;
  intention: string | null;
  count: number;
}

export type PostKind = "intention" | "image" | "video" | "creation" | "vision";

export interface GatheringPostData {
  id: string;
  authorKey: string;
  authorName: string;
  kind: PostKind;
  body: string;
  mediaUrl: string | null;
  mediaType: string | null;
  region: string | null;
  resonance: number;
  echoes: number;
  mine: boolean;
  voted: boolean;
  score: number;
  createdAt: string;
}

export interface EchoData {
  id: string;
  authorName: string;
  body: string;
  createdAt: string;
}

/** The kinds a gatherer may offer — the words they wear in the UI. */
export const KIND_META: Record<
  PostKind,
  { label: string; icon: typeof Heart; tone: string }
> = {
  intention: { label: "Intention", icon: Sparkles, tone: "text-amber-500/90" },
  image: { label: "Painting", icon: ImageIcon, tone: "text-emerald-500/90" },
  video: { label: "Moving image", icon: Video, tone: "text-sky-500/90" },
  creation: { label: "Creation", icon: BookOpen, tone: "text-violet-500/90" },
  vision: { label: "Vision", icon: Sparkles, tone: "text-amber-500/90" },
};

/* --------------------------- the sigil ------------------------------ */

/** A gatherer's woven seal — deterministic SVG, no network. */
export function Sigil({
  name,
  seed,
  className,
}: {
  name: string;
  seed: number;
  className?: string;
}) {
  const uid = useId().replace(/[:]/g, "");
  const paths = sigilPaths(name, seed);
  const [h1, h2] = sigilHues(name, seed);
  return (
    <svg
      viewBox="0 0 32 32"
      className={cn("size-8 shrink-0 rounded-full", className)}
      aria-hidden="true"
    >
      <defs>
        <linearGradient id={`sg-${uid}`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor={`hsl(${h1} 45% 55%)`} />
          <stop offset="100%" stopColor={`hsl(${h2} 60% 42%)`} />
        </linearGradient>
      </defs>
      <circle cx="16" cy="16" r="15.2" fill={`url(#sg-${uid})`} opacity="0.22" />
      <circle
        cx="16"
        cy="16"
        r="15.2"
        fill="none"
        stroke={`url(#sg-${uid})`}
        strokeWidth="1"
      />
      <circle cx="16" cy="16" r="2.4" fill={`hsl(${h1} 55% 55%)`} opacity="0.9" />
      {paths.map((d, i) => (
        <path
          key={i}
          d={d}
          fill="none"
          stroke={`hsl(${i % 2 === 0 ? h1 : h2} 55% 58%)`}
          strokeWidth="0.8"
          strokeLinecap="round"
          opacity="0.75"
        />
      ))}
    </svg>
  );
}

/* -------------------------- small helpers --------------------------- */

export function timeAgo(iso: string): string {
  const s = Math.max(1, Math.floor((Date.now() - new Date(iso).getTime()) / 1000));
  if (s < 60) return `${s}s`;
  const m = Math.floor(s / 60);
  if (m < 60) return `${m}m`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h}h`;
  const d = Math.floor(h / 24);
  if (d < 30) return `${d}d`;
  return new Date(iso).toLocaleDateString(undefined, { month: "short", day: "numeric" });
}

export async function gatherJson<T>(
  url: string,
  init?: RequestInit
): Promise<{ ok: true; data: T } | { ok: false; error: string }> {
  try {
    const res = await fetch(url, {
      ...init,
      headers: { "Content-Type": "application/json", ...(init?.headers ?? {}) },
    });
    const data = (await res.json().catch(() => null)) as (T & { error?: string }) | null;
    if (!res.ok) {
      return { ok: false, error: data?.error ?? `The field is momentarily quiet (${res.status}).` };
    }
    return { ok: true, data: data as T };
  } catch {
    return { ok: false, error: "The line to the field is quiet. Rest, then try again." };
  }
}
