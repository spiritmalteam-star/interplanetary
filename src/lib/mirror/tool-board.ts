/* THE TOOL BOARD — what each crystal tool does.

   A kit's tool fragment is one of three honest things:
     • a BOARD: a way of asking the SAME conversation (the landing's own
       thread), whose answer is read back into findings on a working
       plate — never a second model, never an invented finding;
     • a TAB: a hand to an existing workspace (the very handler the
       crown's hands already call);
     • the ROOM: the live conversation itself.
   A tool with no binding is not shown — no dead tiles. Pure data. */

import type { ToolTabKey } from "@/lib/mirror-store";
import type { KitId } from "@/lib/mirror/crystal-kit";
import { stagePrompt, type CarriedItem, type StageKey } from "@/lib/mirror/hyperx-board";

export interface Carry {
  /** the tool (kit:id) the finding came from */
  tool: string;
  /** the tool's visible name */
  label: string;
  text: string;
  tag: string | null;
}

export type Binding =
  | { kind: "room" }
  | { kind: "tab"; key: ToolTabKey }
  /** a real action of the open workplace, published through workspace-actions; no handler, no fragment */
  | { kind: "action"; id: string }
  | {
      kind: "board";
      purpose: string;
      ask: string;
      /** the working question's own prompt for this tool */
      prompt: (question: string, carried: Carry[]) => string;
      /** the trail tool compiles the board instead of asking */
      trail?: boolean;
    };

const STANDARD =
  "One per line. Begin each line with [Established], [Interpretation] or [Speculative] to say how well it is supported, then the finding.";

function carriedBlock(items: Carry[], label: string): string {
  const picked = items.slice(0, 5);
  return picked.length ? `\n${label}:\n${picked.map((c) => `- ${c.text.slice(0, 220)}`).join("\n")}` : "";
}

const HYPERX_STAGES: StageKey[] = ["question", "evidence", "hypotheses", "counterarguments", "experiments", "trail"];
const HYPERX_PURPOSE: Record<StageKey, [string, string]> = {
  question: ["Turn a hunch into questions that can actually be answered.", "Sharpen my question"],
  evidence: ["What is known, how well, and on what basis.", "Gather the evidence"],
  hypotheses: ["Competing explanations, side by side.", "Offer hypotheses"],
  counterarguments: ["The strongest objections to the leading views.", "Raise counterarguments"],
  experiments: ["Tests and observations that could tell the ideas apart.", "Propose experiments"],
  trail: ["Everything found so far, in one place you can keep.", "Ask HyperX to summarise"],
};

const hyperx: Record<number, Binding> = Object.fromEntries(
  HYPERX_STAGES.map((stage, i) => [
    i + 1,
    {
      kind: "board",
      purpose: HYPERX_PURPOSE[stage][0],
      ask: HYPERX_PURPOSE[stage][1],
      trail: stage === "trail",
      prompt: (q: string, carried: Carry[]) =>
        stagePrompt(stage, q, carried.map((c): CarriedItem => ({ stage: (c.tool.split(":")[1] as StageKey) ?? "evidence", text: c.text, tag: c.tag }))),
    } satisfies Binding,
  ])
);

const quantum: Record<number, Binding> = {
  1: {
    kind: "board",
    purpose: "The idea behind it, in plain words — physics kept apart from interpretation.",
    ask: "Explain the concept",
    prompt: (q) => `[Concept] Explain the quantum idea behind: ${q}\n${STANDARD} Keep what physics has measured apart from interpretations and speculation.`,
  },
  2: {
    kind: "board",
    purpose: "A simple model to think with. Every model here is labelled as a model, never as the thing itself.",
    ask: "Offer a model",
    prompt: (q, c) =>
      `[Model] Offer 2 or 3 simple models or analogies for: ${q}${carriedBlock(c, "Carried forward")}\nOne per line. Begin each line with [Simulation], [Analogy] or [Formal model], then the model and where it stops being true.`,
  },
  3: {
    kind: "board",
    purpose: "Experiments that have been done, and ones that could be.",
    ask: "Find the experiments",
    prompt: (q) => `[Experiments] Which experiments bear on: ${q}\nOne per line. Begin each line with [Performed] or [Proposed], then what it showed or would show.`,
  },
  4: {
    kind: "board",
    purpose: "Where to read further. Only works that are known to exist are named.",
    ask: "Point to sources",
    prompt: (q) =>
      `[Sources] Point to well-known published works (textbooks, papers, lectures) for: ${q}\nOne per line. Name only works you are confident exist; where you are not sure, say so plainly rather than naming one.`,
  },
};

const IMAGINED = "One per line. Begin each line with [Imagined], then the entry. Everything here is invention, offered as such.";
const codex: Record<number, Binding> = {
  1: { kind: "tab", key: "register" },
  2: {
    kind: "board",
    purpose: "A world that could hold the life you are imagining.",
    ask: "Imagine a world",
    prompt: (q, c) => `[World] Imagine 2 or 3 worlds for: ${q}${carriedBlock(c, "Carried forward")}\n${IMAGINED}`,
  },
  3: {
    kind: "board",
    purpose: "The technology such a civilisation might have built.",
    ask: "Imagine the technology",
    prompt: (q, c) => `[Technology] Imagine the technology of: ${q}${carriedBlock(c, "Carried forward")}\n${IMAGINED}`,
  },
  4: {
    kind: "board",
    purpose: "How life itself might look and live there.",
    ask: "Imagine the life",
    prompt: (q, c) => `[Life] Imagine forms of life for: ${q}${carriedBlock(c, "Carried forward")}\n${IMAGINED}`,
  },
  5: { kind: "tab", key: "register" },
};

const mirror: Record<number, Binding> = {
  1: { kind: "room" },
  2: { kind: "tab", key: "scopes" },
  4: { kind: "tab", key: "dreambook" },
};

const actions = (ids: string[]): Record<number, Binding> => Object.fromEntries(ids.map((id, i) => [i + 1, { kind: "action", id } as Binding]));
const akashic = actions(["visualize", "copy", "share", "listen"]);
const books = actions(["reader", "create-book", "library", "narration", "structure", "progress"]);
const aetherMusic = actions(["compose", "studio", "library", "player", "export"]);
const invent = actions(["bench", "archive", "instruments", "fresh", "strike", "publish"]);
const indream = actions(["planetary", "inner", "livinglight", "xenomedia", "multi", "interdimensional"]);
const manifest = actions(["intention", "branches", "plan", "reflect"]);
const interplanetary = actions(["civilizations", "worlds", "technology", "life", "systems", "discovery"]);

/** tool number (1-based, as in the kit) → what it does. Missing = not shown. */
export const BINDINGS: Partial<Record<KitId, Record<number, Binding>>> = { hyperx, quantum, codex, mirror, akashic, books, "aether-music": aetherMusic, interplanetary, invent, indream, manifest };

export function bindingOf(kit: KitId, n: number): Binding | null {
  return BINDINGS[kit]?.[n] ?? null;
}
