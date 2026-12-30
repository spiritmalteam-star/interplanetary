/* THE EXCHANGE'S PURE RULES (founder, 2026-12-13) — the settings' shape, the founder's defaults, the cleaning that keeps every value
   in bounds, the day in the founder's time zone and the one name of each category. No database here, so it can be tested alone. */

export type ExchangeConfig = {
  /** price multipliers over the metered cost (applied by the unified ledger, Stage 2) */
  websiteMultiplier: number;
  mcpMultiplier: number;
  apiMultiplier: number;
  /** free questions per day in each category a guest may enter */
  guestDailyAllowancePerEligibleCategory: number;
  /** free questions per day in each standard category, for signed-in members */
  memberDailyAllowancePerEligibleCategory: number;
  registeredVoiceEnabled: boolean;
  mcpEnabled: boolean;
  apiEnabled: boolean;
  /** outside callers (API, MCP) may reach Gemini-powered tools — OFF until the founder confirms Google's terms allow it */
  externalGeminiAllowed: boolean;
  /** the platform's daily spend on intelligence providers, in US dollars (the emergency limit, Stage 2) */
  dailyProviderBudget: number;
  /** the only categories a guest may enter */
  guestCategories: string[];
  /** categories outside every free allowance (credits or a gift needed) */
  paidOnlyCategories: string[];
  /** no new money is taken (purchases, memberships); signed-in creations are free meanwhile. Refunds, cancelling and payments already
      approved go on working (founder, 2026-12-26) */
  paymentsPaused: boolean;
  /** every category open to every signed-in account, whatever its plan; guests sign in first (founder, 2026-12-26) */
  openToMembers: boolean;
  /** answers of the central Mirror a guest may have each day before the sign-in room, while the house is open to accounts only
      (founder, 2026-12-28) — 0 closes it */
  guestFirstAnswers: number;
  /** every category open to everyone with a few free tries; plans continue the journey (founder, 2026-12-30). While on, it stands in
      place of the open house: openToMembers reads false */
  freeTaste: boolean;
  /** free answers a day of the central Mirror and of HealX */
  tasteDaily: number;
  /** free tries, in all, of every other Mirror and of the Aether's songs */
  tasteEach: number;
  /** the IANA time zone in which each day's allowance begins anew */
  resetTimeZone: string;
};

export const EXCHANGE_DEFAULTS: ExchangeConfig = {
  websiteMultiplier: 2,
  /* BridgeX (founder, 2026-12-16): programs pay 1.8× the Gemini list rate by real tokens; the website stays at 2× */
  mcpMultiplier: 1.8,
  apiMultiplier: 1.8,
  guestDailyAllowancePerEligibleCategory: 10,
  memberDailyAllowancePerEligibleCategory: 86,
  registeredVoiceEnabled: true,
  mcpEnabled: true,
  apiEnabled: true,
  externalGeminiAllowed: false,
  dailyProviderBudget: 100,
  guestCategories: ["mirror", "healx"],
  paidOnlyCategories: ["hyperx", "evolvemed", "akashic", "book"],
  paymentsPaused: true,
  openToMembers: true,
  guestFirstAnswers: 1,
  freeTaste: true,
  tasteDaily: 10,
  tasteEach: 3,
  resetTimeZone: "Europe/Tirane",
};

const num = (v: unknown, fb: number, min: number, max: number) => (typeof v === "number" && Number.isFinite(v) ? Math.min(max, Math.max(min, v)) : fb);
const bool = (v: unknown, fb: boolean) => (typeof v === "boolean" ? v : fb);
const keys = (v: unknown, fb: string[]) =>
  Array.isArray(v) ? v.filter((x): x is string => typeof x === "string" && /^[a-z]{2,24}$/.test(x)).slice(0, 40) : fb;

/** every value cleaned and bounded — a typo can never open the doors wide or set a negative price */
export function cleanExchange(raw: unknown): ExchangeConfig {
  const r = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
  const d = EXCHANGE_DEFAULTS;
  let tz = typeof r.resetTimeZone === "string" ? r.resetTimeZone : d.resetTimeZone;
  try {
    new Intl.DateTimeFormat("en-CA", { timeZone: tz });
  } catch {
    tz = d.resetTimeZone;
  }
  /* the old placeholder prices (MCP 4.1×, API 4.5×) were saved with every settings save before BridgeX priced anything; an untouched
     pair is read as unset, so the founder's 1.8× stands until the founder chooses otherwise (2026-12-16) */
  const freeTaste = bool(r.freeTaste, d.freeTaste);
  const legacyPair = r.mcpMultiplier === 4.1 && r.apiMultiplier === 4.5;
  return {
    websiteMultiplier: num(r.websiteMultiplier, d.websiteMultiplier, 1, 20),
    mcpMultiplier: legacyPair ? d.mcpMultiplier : num(r.mcpMultiplier, d.mcpMultiplier, 1, 20),
    apiMultiplier: legacyPair ? d.apiMultiplier : num(r.apiMultiplier, d.apiMultiplier, 1, 20),
    guestDailyAllowancePerEligibleCategory: Math.round(num(r.guestDailyAllowancePerEligibleCategory, d.guestDailyAllowancePerEligibleCategory, 0, 1000)),
    memberDailyAllowancePerEligibleCategory: Math.round(num(r.memberDailyAllowancePerEligibleCategory, d.memberDailyAllowancePerEligibleCategory, 0, 10000)),
    registeredVoiceEnabled: bool(r.registeredVoiceEnabled, d.registeredVoiceEnabled),
    mcpEnabled: bool(r.mcpEnabled, d.mcpEnabled),
    apiEnabled: bool(r.apiEnabled, d.apiEnabled),
    externalGeminiAllowed: bool(r.externalGeminiAllowed, d.externalGeminiAllowed),
    dailyProviderBudget: num(r.dailyProviderBudget, d.dailyProviderBudget, 0, 1_000_000),
    guestCategories: keys(r.guestCategories, d.guestCategories),
    paidOnlyCategories: keys(r.paidOnlyCategories, d.paidOnlyCategories),
    paymentsPaused: bool(r.paymentsPaused, d.paymentsPaused),
    openToMembers: !freeTaste && bool(r.openToMembers, d.openToMembers),
    freeTaste,
    tasteDaily: Math.round(num(r.tasteDaily, d.tasteDaily, 0, 100)),
    tasteEach: Math.round(num(r.tasteEach, d.tasteEach, 0, 50)),
    guestFirstAnswers: Math.round(num(r.guestFirstAnswers, d.guestFirstAnswers, 0, 20)),
    resetTimeZone: tz,
  };
}


export function dayIn(tz: string, at = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: tz, year: "numeric", month: "2-digit", day: "2-digit" }).format(at);
}

/** the categories' own names, so a scope alias can never open a second allowance */
export function categoryOf(scopeOrMode: string | null | undefined): string {
  const k = (scopeOrMode ?? "").toLowerCase();
  if (!k || k === "mirror" || k === "interplanetary" || k === "central") return "mirror";
  if (k === "healing") return "healx";
  return k;
}
