import type { LanguageCode } from "./core";

/* THE SAVED LANGUAGE AND THE SPOKEN ONE (founder, 2026-12-29) — when a visitor speaks another language during a call the house follows
   for this visit only; their saved choice (device and account) changes only by their own hand on the language button.
   `homeLanguage` holds the saved choice while the house is following; null means the language in use IS the saved one. */
export interface LanguageState {
  language: LanguageCode;
  homeLanguage: LanguageCode | null;
}

/** the house follows a spoken language, keeping the saved one aside */
export function followSpoken(s: LanguageState, spoken: LanguageCode): LanguageState {
  const home = s.homeLanguage ?? s.language;
  return { language: spoken, homeLanguage: spoken === home ? null : home };
}

/** the language that may be written to the account */
export const savedLanguage = (s: LanguageState): LanguageCode => s.homeLanguage ?? s.language;
