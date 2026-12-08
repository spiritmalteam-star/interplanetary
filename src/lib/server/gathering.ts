import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import {
  resolveVisitor,
  withAnonCookie,
  STATELESS_PREFIX,
  type Visitor,
} from "@/lib/server/access";
import { KEY_PREFIX_LEN, keyMatches } from "@/lib/server/api-key";
import { regionName } from "@/lib/gathering-regions";

/* ------------------------------------------------------------------ */
/*  THE GATHERING'S KEEPERS — one identity shape for every gathering   */
/*  endpoint. An actor is either the visitor's own passage (cookie —   */
/*  signed in or anonymous, both real rows) or an outside hand: a      */
/*  `mir_live_` key spoken by an agent, a bridge, a WhatsApp or        */
/*  Telegram servant — the gathering is built to be reached from       */
/*  anywhere, not only from its own door.                              */
/* ------------------------------------------------------------------ */

export interface GatheringActor {
  /** The stable key under which this actor's posts, resonances and
      profile rest — a User row id in every case. */
  key: string;
  /** The display name the gathering shows for this actor. */
  name: string;
  /** True when the actor holds a signed-in account. */
  signedIn: boolean;
  /** True when the actor arrived through an API key (an outside hand). */
  bridge: boolean;
  /** The anon id, when the actor passes as an anonymous visitor. */
  anonId: string;
}

/* --------------------- the astral naming fountain ------------------- */

const ASTRAL_FIRST = [
  "Vel",
  "Astra",
  "Noor",
  "Solenne",
  "Kaia",
  "Orin",
  "Lumen",
  "Seri",
  "Vael",
  "Auren",
  "Nyra",
  "Isil",
  "Thara",
  "Elowen",
  "Sorin",
  "Alia",
  "Zephyr",
  "Nova",
  "Ithra",
  "Miren",
  "Cael",
  "Lyra",
  "Auriel",
  "Seren",
  "Onyx",
  "Vesper",
  "Indira",
  "Ravan",
  "Selene",
  "Amaru",
];
const ASTRAL_SECOND = [
  "of the Nine Fields",
  "Starwalker",
  "of the Quiet Gate",
  "Dawnkeeper",
  "of the Silver Web",
  "Echoholder",
  "of the First Garden",
  "Rivershaper",
  "of the Long Dawn",
  "Stonelistener",
  "of the Inner Sky",
  "Windsinger",
  "of the Deep Well",
  "Lightcarrier",
  "of the Turning Wheel",
  "Dreamender",
  "of the Open Hand",
  "Truthsinger",
  "of the Living Field",
  "Wayopener",
];

function hashString(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

/** A deterministic astral name — the same key always gathers under the
    same name until the actor chooses their own. */
export function astralName(key: string): string {
  const h = hashString(key);
  const first = ASTRAL_FIRST[h % ASTRAL_FIRST.length];
  const second = ASTRAL_SECOND[(h >>> 9) % ASTRAL_SECOND.length];
  return `${first} ${second}`;
}

/** The avatar's own seed — a stable number the sigil is woven from. */
export function avatarSeedOf(key: string): number {
  return hashString(key) % 100000;
}

/* -------------------------- the actor -------------------------------- */

async function actorFromApiKey(req: NextRequest): Promise<GatheringActor | null> {
  const header = req.headers.get("authorization") ?? "";
  const raw = header.startsWith("Bearer ") ? header.slice(7).trim() : "";
  if (!raw.startsWith("mir_live_") || raw.length < 20 || raw.length > 200) {
    return null;
  }
  try {
    const key = await db.apiKey.findFirst({
      where: { revokedAt: null, prefix: raw.slice(0, KEY_PREFIX_LEN) },
    });
    if (!key || !keyMatches(raw, key.keyHash)) return null;
    const owner = await db.user.findFirst({
      where: { workspaces: { some: { id: key.workspaceId } } },
    });
    if (!owner) return null;
    return {
      key: owner.id,
      name: owner.name ?? astralName(owner.id),
      signedIn: true,
      bridge: true,
      anonId: "",
    };
  } catch {
    return null;
  }
}

export interface ResolvedActor {
  actor: GatheringActor;
  /** The visitor passage behind a cookie actor (null for a bridge) —
      needed so a freshly minted anon cookie can ride home. */
  visitor: Visitor | null;
}

/**
 * The gathering's own door-keeper: an API key (an outside hand) is
 * honoured first; otherwise the visitor's passage speaks — signed in
 * or anonymous, both are real identities the gathering can rest on.
 */
export async function resolveActor(
  req: NextRequest
): Promise<ResolvedActor> {
  const bridge = await actorFromApiKey(req);
  if (bridge) return { actor: bridge, visitor: null };
  const visitor: Visitor = await resolveVisitor(req);
  const signedIn = !visitor.user.anon;
  const name = signedIn
    ? visitor.user.name ?? astralName(visitor.user.id)
    : astralName(visitor.user.id);
  return {
    actor: {
      key: visitor.user.id,
      name,
      signedIn,
      bridge: false,
      anonId: visitor.anonId,
    },
    visitor,
  };
}

/** Wraps a response so a freshly minted anon cookie rides home. */
export function keepActorCookie<T extends Response>(
  res: T,
  resolved: ResolvedActor
): T {
  if (resolved.visitor) return withAnonCookie(res, resolved.visitor);
  return res;
}

/** True when the actor is stateless — the database rests, the
    gathering still shows, but writes are kept gently aside. */
export function isStateless(actor: GatheringActor): boolean {
  return actor.key.startsWith(STATELESS_PREFIX);
}

/* --------------------------- the sigil ------------------------------ */

/* The sigil itself lives in lib/gathering-sigil.ts — pure functions
   shared by the server and the client, no storage, no network. */

/* ------------------------- the regions ------------------------------ */

/* The regions themselves live in lib/gathering-regions.ts — one list,
   one truth, shared by the server and the client. */
export { REGIONS, regionNameOf } from "@/lib/gathering-regions";

/* --------------------- the stream's algorithm ----------------------- */

/**
 * THE STREAM'S OWN LAW — the gathering's scroll is an algorithm of
 * resonance, not an algorithm of outrage. A making rises when the
 * gathering has touched it (resonance, echoes), when it carries
 * weight (an image, a video, a creation) and while it is still warm
 * (hours pass, the field relaxes). Freshness is honoured with a
 * gentle tide, never a flood; every maker's work gets its hour.
 */
export function streamScore(post: {
  resonance: number;
  echoes: number;
  kind: string;
  createdAt: Date | string;
  id: string;
}): number {
  const created = new Date(post.createdAt).getTime();
  const hours = Math.max(0, (Date.now() - created) / 3_600_000);
  const kindBoost =
    post.kind === "image" || post.kind === "video" || post.kind === "creation"
      ? 6
      : post.kind === "vision"
        ? 4
        : 0;
  const tide = hashString(post.id) % 5;
  return (
    post.resonance * 3 +
    post.echoes * 2 +
    kindBoost +
    tide -
    hours * 0.35
  );
}
