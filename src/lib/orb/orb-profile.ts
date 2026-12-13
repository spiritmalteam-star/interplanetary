/* THE ORB PROFILE — who is standing before the Mirror, and what the Orb may open for them.

   One shape for the whole Orb workspace: the calm default (Pasqyra, free reflection moments) and the member layer (the HUD, the cables,
   HyperX fusion). Pure data and pure functions: the client and the server read the same rules.

   Where the truth lives:
   - membership comes from the existing plans and subscriptions (any plan id maps to a tier here; nothing new is stored);
   - free reflection moments come from the wallet's free credits (the existing credit system; nothing is charged here);
   - the visitor's own choices (HUD on or off, ducking, fused scopes) live on the device in the Orb's settings store.

   No video in this phase: the cable kinds are idea cards, the mini-book, audio and guidance. */

import type { MiniMirrorKey } from "@/lib/mirror/mini-mirrors";

/** the ten scopes of the Orb (Quantum and Codex have left; their work lives in ParticleX and Interplanetary) */
export const ORB_SCOPES = [
  "healx",
  "evolvemed",
  "particlex",
  "interplanetary",
  "manifest",
  "invent",
  "aether",
  "book",
  "akashic",
  "artx",
] as const satisfies readonly MiniMirrorKey[];
export type OrbScope = (typeof ORB_SCOPES)[number];

/** free = the Mirror only · basic = the first paid step · member = the middle · member_plus = the most advanced */
export type MembershipTier = "free" | "basic" | "member" | "member_plus";
export const TIER_ORDER: readonly MembershipTier[] = ["free", "basic", "member", "member_plus"];

/** what the Orb shows: the calm Mirror, or the HUD with cables */
export type OrbMode = "pasqyra" | "hud";

/** 0 = the bare Mirror · 1–3 = rings and threads as scopes open · 4 = fusion (HyperX) */
export type OrbStage = 0 | 1 | 2 | 3 | 4;

/** idea = a small card of points · suggest = new paths to ask · book · audio · guidance = another scope or a fusion */
export type CableKind = "idea" | "suggest" | "book" | "audio" | "guidance";

export interface OrbPreferences {
  /** the visitor's wish; it only takes effect when the tier allows the HUD */
  hudModeEnabled: boolean;
  /** lower the music while the Mirror speaks or the visitor speaks */
  audioDuckingEnabled: boolean;
  /** music volume when nothing is ducking it, 0..1 */
  musicVolume: number;
  /** how far ducking lowers the music, 0..1 of musicVolume (0.2 = down to a fifth) */
  duckLevel: number;
  /** scopes chosen for HyperX fusion (2 or 3) */
  fusedScopes: OrbScope[];
  /** the darker hall (the light hall is the default) */
  darkHall?: boolean;
  /** music in the hall: off, the house's own frequencies, or the visitor's own songs (founder, 2026-12-13) */
  hallMusic?: "off" | "house" | "mine";
}

export interface OrbProfileInput {
  userId: string | null;
  displayName: string | null;
  preferredLocale: string;
  /** any plan id the house uses (FREE, PRO, SEEKER, explorer, …) — mapped by tierFromPlan */
  planId: string | null;
  /** the wallet's free credits left (the existing credit system) */
  freeCreditsRemaining: number;
  /** what one Mirror reflection costs in credits today (from the cost table) */
  reflectionCost: number;
  preferences: OrbPreferences;
}

export interface OrbProfile {
  userId: string | null;
  displayName: string | null;
  preferredLocale: string;
  membershipTier: MembershipTier;
  /** the lowest tier for each locked scope of the ring, for the "Unlocks with membership" hint */
  lockedScopes: OrbScope[];
  /** the mode actually shown: "hud" only when the tier allows it AND the visitor turned it on */
  mode: OrbMode;
  /** may the visitor turn the HUD on at all */
  hudAvailable: boolean;
  unlockedScopes: OrbScope[];
  fusionAvailable: boolean;
  /** fused scopes that are really usable now (unlocked, 2–3, no repeats); empty when fusion is not available */
  activeFusedScopes: OrbScope[];
  orbStage: OrbStage;
  /** how many more free reflections the free credits cover */
  freeReflectionMoments: number;
  cables: CableKind[];
  audio: { duckingEnabled: boolean; musicVolume: number; duckedVolume: number };
}

export const DEFAULT_PREFERENCES: OrbPreferences = {
  /* on by default: a member sees the cables at once and may turn them off (a free visitor still gets the calm Mirror) */
  hudModeEnabled: true,
  audioDuckingEnabled: true,
  musicVolume: 0.6,
  duckLevel: 0.2,
  fusedScopes: [],
};

/* THE STAGES — the founder's word (2026-12-12). Each tier keeps everything below it.
   free         the Mirror only
   basic        + Aether (music), HealX, ParticleX (which now carries the quantum work)
   member       + Interplanetary, Manifest, Invent, Akashic, ArtX
   member_plus  + Evolve Med, Book, and HyperX (fusion)
   Enforced only when the founder turns on ORB_TIERS=on (see src/lib/server/orb-tier.ts); until then every scope stays open. */
const BASIC_SCOPES: readonly OrbScope[] = ["aether", "healx", "particlex"];
const MEMBER_SCOPES: readonly OrbScope[] = [...BASIC_SCOPES, "interplanetary", "manifest", "invent", "akashic", "artx"];
const ALL_CABLES: readonly CableKind[] = ["idea", "suggest", "book", "audio", "guidance"];

export const TIER_RULES: Record<
  MembershipTier,
  { scopes: readonly OrbScope[]; hud: boolean; fusion: boolean; cables: readonly CableKind[] }
> = {
  free: { scopes: [], hud: false, fusion: false, cables: ["suggest", "guidance"] },
  basic: { scopes: BASIC_SCOPES, hud: true, fusion: false, cables: ALL_CABLES },
  member: { scopes: MEMBER_SCOPES, hud: true, fusion: false, cables: ALL_CABLES },
  member_plus: { scopes: ORB_SCOPES, hud: true, fusion: true, cables: ALL_CABLES },
};

/* plan ids of the house → tier. One-time memberships set the wallet's planTier (SEEKER, OBSERVATORY_PRO); the PayPal plans
   use explorer / expansion / infinite-explorer; the older workspace plans use PRO / PRO_PLUS / BUSINESS. */
const BASIC_PLANS = new Set(["SEEKER", "EXPLORER", "PRO"]);
const MEMBER_PLANS = new Set(["OBSERVATORY_PRO", "EXPANSION", "PRO_PLUS"]);
const MEMBER_PLUS_PLANS = new Set(["INFINITE_EXPLORER", "INFINITE", "BUSINESS"]);

/** any plan id of the house → the Orb's tier (unknown or absent = free) */
export function tierFromPlan(planId: string | null | undefined): MembershipTier {
  const id = String(planId ?? "").trim().toUpperCase().replace(/[\s-]+/g, "_");
  if (MEMBER_PLUS_PLANS.has(id)) return "member_plus";
  if (MEMBER_PLANS.has(id)) return "member";
  if (BASIC_PLANS.has(id)) return "basic";
  return "free";
}

/** are the tiers enforced (the founder turns them on with ORB_TIERS=on) */
export function orbTiersOn(env: Record<string, string | undefined> = process.env): boolean {
  return env.ORB_TIERS === "on";
}

/** the highest of several tiers */
export function highestTier(tiers: MembershipTier[]): MembershipTier {
  return tiers.reduce<MembershipTier>((a, b) => (TIER_ORDER.indexOf(b) > TIER_ORDER.indexOf(a) ? b : a), "free");
}

/** the lowest tier that opens a scope of the Orb's ring (HyperX = fusion) */
export function tierNeededFor(key: string): MembershipTier | null {
  if (key === "hyperx") return "member_plus";
  if (!isOrbScope(key)) return null;
  return TIER_ORDER.find((t) => TIER_RULES[t].scopes.includes(key)) ?? null;
}

/** may this tier open this scope of the ring */
export function scopeOpenFor(tier: MembershipTier, key: string): boolean {
  const need = tierNeededFor(key);
  return need !== null && TIER_ORDER.indexOf(tier) >= TIER_ORDER.indexOf(need);
}

const clamp01 = (n: number) => (Number.isFinite(n) ? Math.min(1, Math.max(0, n)) : 0);

export function isOrbScope(k: unknown): k is OrbScope {
  return typeof k === "string" && (ORB_SCOPES as readonly string[]).includes(k);
}

/** the whole Orb state from the facts and the visitor's choices */
export function deriveOrbProfile(input: OrbProfileInput): OrbProfile {
  const membershipTier = tierFromPlan(input.planId);
  const rules = TIER_RULES[membershipTier];
  const prefs = { ...DEFAULT_PREFERENCES, ...input.preferences };
  const unlockedScopes = ORB_SCOPES.filter((s) => rules.scopes.includes(s));

  const fused = [...new Set(prefs.fusedScopes.filter(isOrbScope))].filter((s) => unlockedScopes.includes(s)).slice(0, 3);
  const activeFusedScopes = rules.fusion && fused.length >= 2 ? fused : [];

  const ratio = unlockedScopes.length / ORB_SCOPES.length;
  const orbStage: OrbStage =
    rules.fusion ? 4 : unlockedScopes.length === 0 ? 0 : ratio < 0.4 ? 1 : ratio < 1 ? 2 : 3;

  const cost = Math.max(1, Math.round(input.reflectionCost || 1));
  const musicVolume = clamp01(prefs.musicVolume);

  return {
    userId: input.userId,
    displayName: input.displayName,
    preferredLocale: input.preferredLocale || "en",
    membershipTier,
    mode: rules.hud && prefs.hudModeEnabled ? "hud" : "pasqyra",
    hudAvailable: rules.hud,
    lockedScopes: ORB_SCOPES.filter((s) => !rules.scopes.includes(s)),
    unlockedScopes,
    fusionAvailable: rules.fusion,
    activeFusedScopes,
    orbStage,
    freeReflectionMoments: Math.max(0, Math.floor((input.freeCreditsRemaining || 0) / cost)),
    /* the visitor's switch (Settings → Cables) turns every line off; on, the tier decides which kinds (free: new paths and guidance) */
    cables: prefs.hudModeEnabled ? [...rules.cables] : [],
    audio: {
      duckingEnabled: prefs.audioDuckingEnabled,
      musicVolume,
      duckedVolume: prefs.audioDuckingEnabled ? musicVolume * clamp01(prefs.duckLevel) : musicVolume,
    },
  };
}

/** the music volume right now: ducked while the Mirror or the visitor is speaking */
export function musicVolumeNow(p: OrbProfile, speaking: boolean): number {
  return speaking ? p.audio.duckedVolume : p.audio.musicVolume;
}
