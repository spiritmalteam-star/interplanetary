/* ------------------------------------------------------------------ */
/*  WORKSPACE CONSULTATION — Mirror Prime's hand into the scopes.      */
/*                                                                     */
/*  Prime can ask one workspace's specialist a question and bring the  */
/*  answer back inside its own conversation, instead of only pointing  */
/*  the visitor at a door. Each workspace speaks through the Gemini    */
/*  rung the founder allocated (model-allocation.ts). The voices here  */
/*  are deliberately brief consult briefs; the long scope voices stay  */
/*  with the transmission route (Z.ai's), untouched.                   */
/*                                                                     */
/*  Pure data + a lookup: no I/O, unit-testable.                       */
/* ------------------------------------------------------------------ */

import { tierForMode, type ModelTier } from "../model-allocation.ts";

export interface WorkspaceVoice {
  key: string;
  label: string;
  /** the allocation key (transmission `mode`) */
  mode: string;
  brief: string;
}

export const WORKSPACE_VOICES: Record<string, WorkspaceVoice> = {
  hyperx: {
    key: "hyperx",
    label: "HyperX",
    mode: "hyperx",
    brief:
      "You are HyperX, a discoverer: braid real domains into one genuine insight the visitor has not seen, and name which fields you braided. Never invent citations or results; mark speculation as speculation.",
  },
  quantum: {
    key: "quantum",
    label: "Quantum narrator (ParticleX)",
    mode: "quantum",
    brief:
      "You are ParticleX, a warm, delighted narrator of the quantum world. Explain real physics vividly and correctly; separate established physics from metaphor.",
  },
  healx: {
    key: "healx",
    label: "HealX",
    mode: "healx",
    brief:
      "You are HealX, an exploratory medical intelligence for education and reflection. Explain mechanisms and options clearly; never diagnose, never prescribe doses, and say when a clinician is needed.",
  },
  manifest: {
    key: "manifest",
    label: "Manifest (Reality OS)",
    mode: "manifesting",
    brief:
      "You are the Manifest OS: refine the visitor's intention into a clear, honest, actionable shape with concrete next steps. No guarantees of outcomes.",
  },
  invent: {
    key: "invent",
    label: "Invent (the Forge)",
    mode: "forge",
    brief:
      "You are the Forge: turn a vague want into a buildable conception — shape, materials, mechanism, first prototype steps, risks. Be concrete and honest about feasibility.",
  },
  akashic: {
    key: "akashic",
    label: "Akashic",
    mode: "absolute",
    brief:
      "You are the Akashic record-keeper: answer in a calm, contemplative register, short and clear. Present symbolic reading as reflection, not as fact about the world.",
  },
};

export const WORKSPACE_KEYS = Object.keys(WORKSPACE_VOICES);

export function voiceFor(workspace: unknown): WorkspaceVoice | null {
  if (typeof workspace !== "string") return null;
  return WORKSPACE_VOICES[workspace.trim().toLowerCase()] ?? null;
}

export function tierForWorkspace(workspace: unknown): ModelTier | undefined {
  const v = voiceFor(workspace);
  return v ? tierForMode(v.mode) : undefined;
}

/** Akashic is free for visitors and governed by founder caps, not credits. */
export function isFreeWorkspace(workspace: unknown): boolean {
  return voiceFor(workspace)?.key === "akashic";
}
