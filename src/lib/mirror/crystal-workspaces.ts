/* THE CRYSTAL WORKSPACES (V2.1) — each fragment's working stages.

   A stage is a way of working with the SAME conversation, not a new
   backend: choosing one frames the visitor's next question in that
   stage's own discipline and places it in the composer, where the
   visitor reads, edits and sends it. Nothing is sent, spent or invented
   on a tap. The kit's frames and icons are ornament; the label and the
   starter are live, translated text. */

export const WORKSPACE_BASE = "/mirror-fragments/v2/workspace";

export interface WorkspaceStage {
  /** file stem in the kit, e.g. "02-evidence" */
  file: string;
  label: string;
  /** book bridge stage key, when the stage is a real action of the room */
  key?: string;
  /** the framed beginning placed in the composer; the visitor's own words follow */
  starter: string;
}

export interface WorkspaceDef {
  kit: string;
  /** stages are real actions of an existing room, registered by it (see book-bridge) */
  bridge?: "book";
  /** where the rail rests; rooms with their own top bar take the bottom */
  place?: "top" | "bottom";
  stages: WorkspaceStage[];
}

export const WORKSPACES: Record<string, WorkspaceDef> = {
  "book-waver": {
    kit: "book-waver",
    bridge: "book",
    place: "bottom",
    stages: [
      { file: "01-premise", label: "Premise", starter: "", key: "premise" },
      { file: "02-outline", label: "Outline", starter: "", key: "outline" },
      { file: "03-chapters", label: "Chapters", starter: "", key: "chapters" },
      { file: "04-continuity", label: "Continuity", starter: "", key: "continuity" },
      { file: "05-read", label: "Read", starter: "", key: "read" },
      { file: "06-export", label: "Export", starter: "", key: "export" },
    ],
  },
  hyperx: {
    kit: "hyperx",
    stages: [
      { file: "01-question", label: "Question", starter: "Sharpen this into a precise research question, and name what would count as an answer: " },
      { file: "02-evidence", label: "Evidence", starter: "What does the evidence actually say about this? Cite what is established, mark what is uncertain: " },
      { file: "03-hypotheses", label: "Hypotheses", starter: "Offer competing hypotheses for this, and label which are speculative: " },
      { file: "04-counterarguments", label: "Counterarguments", starter: "Give the strongest counterarguments to the leading view on this: " },
      { file: "05-experiments", label: "Experiments", starter: "Propose tests or observations that could separate these hypotheses: " },
      { file: "06-research-trail", label: "Research trail", starter: "Summarise the research trail so far — what we asked, what held up, what is still open: " },
    ],
  },
  quantum: {
    kit: "quantum",
    stages: [
      { file: "01-concept", label: "Concept", starter: "Explain the concept plainly, then precisely: " },
      { file: "02-model", label: "Model", starter: "What is the standard model of this, and what are its assumptions? " },
      { file: "03-equation", label: "Equation", starter: "Show the key equation and what each term means: " },
      { file: "04-visualization", label: "Visualization", starter: "Describe how this can be pictured, and where the picture misleads: " },
      { file: "05-evidence", label: "Evidence", starter: "Which experiments support this, and what is established versus interpretive? " },
      { file: "06-open-questions", label: "Open questions", starter: "What remains unresolved about this? " },
    ],
  },
  healing: {
    kit: "healx",
    stages: [
      { file: "01-check-in", label: "Check-in", starter: "I'd like to check in with how I am. Right now I notice: " },
      { file: "02-grounding", label: "Grounding", starter: "Guide me through a short grounding practice for: " },
      { file: "03-breathing", label: "Breathing", starter: "Offer a gentle breathing practice for: " },
      { file: "04-rest", label: "Rest", starter: "Help me find rest around: " },
      { file: "05-practices", label: "Practices", starter: "Suggest a few gentle practices I could try for: " },
      { file: "06-journal", label: "Journal", starter: "Give me a reflective prompt to journal about: " },
    ],
  },
  interplanetary: {
    kit: "interplanetary",
    stages: [
      { file: "01-being", label: "Being", starter: "Describe the being of this civilisation — how it lives and perceives: " },
      { file: "02-description", label: "Description", starter: "Describe this civilisation and its world in detail: " },
      { file: "03-world", label: "World", starter: "Tell me about the world this civilisation inhabits: " },
      { file: "04-technology", label: "Technology", starter: "What technologies does this civilisation keep? " },
      { file: "05-life", label: "Life", starter: "What is daily life like for this civilisation? " },
      { file: "06-related-profiles", label: "Related profiles", starter: "Which other civilisations are kin to this one, and how? " },
    ],
  },
  "mirror-core": {
    kit: "mirror",
    stages: [
      { file: "01-reflect", label: "Reflect", starter: "Reflect back what you hear in this: " },
      { file: "02-conversation", label: "Conversation", starter: "Let's explore this in conversation: " },
      { file: "03-perspective", label: "Perspective", starter: "Show me another perspective on this: " },
      { file: "04-patterns", label: "Patterns", starter: "What patterns do you notice across what I've shared? " },
      { file: "05-next-steps", label: "Next steps", starter: "What small next steps could follow from this? " },
      { file: "06-saved-reflections", label: "Saved reflections", starter: "Gather what we have reflected on so far into a short summary: " },
    ],
  },
};

export const stageArt = (kit: string, file: string, role: "frame" | "icon") =>
  `${WORKSPACE_BASE}/${kit}/${file}-${role}.webp`;

/** frame the visitor's own words with a stage's starter — never lose their draft */
export function frameDraft(starter: string, draft: string): string {
  const d = draft.trim();
  return d ? `${starter}${d}` : starter;
}

/** the workplaces already rebuilt as assembled crystals (the rest still wear the stage rail) */
export const CRYSTAL_READY: Record<string, string> = { hyperx: "hyperx" };
