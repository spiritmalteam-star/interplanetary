/* ------------------------------------------------------------------ */
/*  THE KEEPER'S KEY — the one account the pearl app answers to.       */
/*  The mobile app shell opens only for this passage; the switch       */
/*  lives nowhere else.                                                */
/* ------------------------------------------------------------------ */

export const OWNER_EMAIL = "gentikoltraka28@gmail.com";

/** True only for the keeper's own passage. */
export function isOwnerEmail(email?: string | null): boolean {
  return Boolean(email) && email === OWNER_EMAIL;
}
