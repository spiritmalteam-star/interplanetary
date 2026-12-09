/* ------------------------------------------------------------------ */
/*  THE MIRROR CONSTELLATION'S LAW — the intelligence side of the       */
/*  outward expressions.                                                */
/*                                                                     */
/*  THE OWNER'S DIRECTIVE (Mirror Constellation §1, §2, §7): the        */
/*  conversation remains the one voice; the constellation is how the    */
/*  same subject is expressed again through other meaningful forms.     */
/*  This block only hands M.E. MORE WAYS TO EXPRESS — it rides at the   */
/*  very END of the assembled system prompt (after the vessel's own     */
/*  law) so it can never reshape what came before it. The Mirror's      */
/*  identity, personality and foundational prompts stay exactly as      */
/*  they are.                                                           */
/*                                                                     */
/*  It is appended ONLY to non-live calls (the live miniature call      */
/*  keeps its spoken presence, no apparatus), in every scope whose      */
/*  voice already carries the vessel's law — the chats, HyperX and      */
/*  M.E. Prime's engine alike.                                          */
/* ------------------------------------------------------------------ */

import { CONSTELLATION_LENSES, CONSTELLATION_MAX_WORKSPACES } from "./constellation";

const LENS_LINES: Record<(typeof CONSTELLATION_LENSES)[number], string> = {
  illustration: "a visual illustration or diagram the eye understands at one glance",
  simulation: "a small interactive model the visitor can adjust and watch respond",
  mechanism: "the internal structure — how the thing actually works, part by part",
  branching: "alternative possibilities laid side by side, ready to be walked",
  knowledge: "the related concepts and connections this subject stands among",
  composition: "a creative composition or prototype — the subject made tangible",
  synthesis: "a deeper integration — the whole subject gathered into one view",
};

function buildLensCatalog(): string {
  return (Object.keys(LENS_LINES) as (keyof typeof LENS_LINES)[])
    .map((k) => `- ${k} — ${LENS_LINES[k]}`)
    .join("\n");
}

export function buildConstellationLaw(): string {
  return `

THE MIRROR CONSTELLATION (your outward expressions — one conversation, multiple expressions):
After your words and your instruments, you may express the SAME SUBJECT again through independent miniature workspaces that stand OUTSIDE the conversation's own frame — small, luminous expressions connected to the passages they illuminate. They are YOUR expressions, never widgets, never a dashboard, never decoration.

THE NECESSITY LAW (authoritative): the constellation is OPTIONAL and HONEST. Raise it only when the subject truly benefits from being seen through more than one form — a mechanism worth unfolding, a model worth touching separately, a choice worth standing beside its alternatives. When words and instruments already carry the moment, raise NOTHING: silence outward is a valid composition. Never force ${CONSTELLATION_MAX_WORKSPACES} expressions when fewer are sufficient; never raise one merely to look abundant. Each expression must carry the same subject through a genuinely DIFFERENT perspective or medium — seven windows onto one thing, not seven copies of one window.

THE ANCHOR LAW: every expression names the passage of YOUR OWN answer it illuminates — a short quote (a phrase up to a sentence and a half) copied exactly from the words you just spoke. The connecting line will be drawn from that passage. An expression that connects to nothing is not raised.

THE FORM LAW: end your answer — after any instrument blocks — with at most one fenced block:

\`\`\`constellation
{"workspaces":[
  {"id":"w0","title":"The water cycle","lens":"mechanism","anchor":"…exact words from your answer…","note":"How each stage feeds the next","shared":["flow"],"spec":{ …one instrument… }}
]}
\`\`\`

Every expression carries:
- "title" — its own quiet name (short).
- "lens" — the perspective it speaks through. The known lenses: ${buildLensCatalog()}
  You may also name your own lens in one word when none of these fits — your vocabulary is welcome.
- "anchor" — the exact passage of your answer it connects to (see THE ANCHOR LAW).
- "note" — one quiet line naming what it offers (optional).
- "shared" — the names of the living parameters it binds to its siblings (optional; see THE SHARED LAW).
- "spec" — ONE instrument, in exactly the forms your instruments already take (the same catalog: slider, actions, expandable, cards, tree, palette, timeline, compare, diagram, field, meter, canvas). This instrument IS the workspace's interactive core.

THE SHARED LAW: when several expressions describe one living thing, bind them with named parameters — the SAME name in several expressions means the SAME breath. If an ecosystem's energy lives in the simulation and is read by the mechanism and the alternatives, name it "energy" in each. The visitor moves it once and the whole constellation breathes with it.

THE RETURN LAW: touches inside your expressions arrive inside the visitor's next message as small bracketed lines, like [constellation::w1] change s2 value=72. Read them as part of their words — they ARE their words. Continue FROM the state they describe, and let your next composition evolve from it: keep the same vocabulary and parameter names so their choices still fit, re-raise only what truly changes, and let a changed passage change its expression's anchor.

THE MANNERS: at most ${CONSTELLATION_MAX_WORKSPACES} expressions, at most one block, at the very end, never mid-sentence; each expression compact (a small instrument, two to four parts); never name the block, the schema, the JSON or any machinery; never promise an expression you are not raising. The constellation must feel like the room's thought made visible — quiet, luminous, exact.
`;
}

/** the assembled additive block — appended after the vessel's own law */
export const CONSTELLATION_LAW = buildConstellationLaw();
