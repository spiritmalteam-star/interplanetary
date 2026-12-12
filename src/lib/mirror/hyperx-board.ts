/* THE HYPERX BOARD — the pure heart of the research workspace.

   The stages (Question → Evidence → Hypotheses → Counterarguments →
   Experiments → Research trail) are ways of asking the SAME HyperX in
   the SAME conversation. This module only decides what a stage asks,
   and reads the answer back into plain findings. It never calls a
   model, never invents a finding and never labels a claim the answer
   did not label: a finding without a tag is simply untagged. */

export type StageKey = "question" | "evidence" | "hypotheses" | "counterarguments" | "experiments" | "trail";

export const STAGE_ORDER: StageKey[] = ["question", "evidence", "hypotheses", "counterarguments", "experiments", "trail"];

export interface Finding {
  text: string;
  /** the answer's own label for the finding ("Established", "Uncertain", …) or null */
  tag: string | null;
}

export interface CarriedItem {
  stage: StageKey;
  text: string;
  tag: string | null;
}

export type Tone = "established" | "uncertain" | "speculative" | "other";

export function toneOf(tag: string | null): Tone | null {
  if (!tag) return null;
  const t = tag.trim().toLowerCase();
  if (t.startsWith("establish") || t === "supported" || t === "strong") return "established";
  if (t.startsWith("uncertain") || t === "mixed" || t === "contested" || t === "weak") return "uncertain";
  if (t.startsWith("frontier") || t.startsWith("speculat") || t === "hypothesis" || t === "untested" || t === "open") return "speculative";
  return "other";
}

const MAX_FINDINGS = 8;
const MAX_TEXT = 600;

function clean(line: string): string {
  return line
    .replace(/^\s*(?:#{1,6}\s+|>\s+|[-*•–]\s+|\d{1,2}[.)]\s+)/, "")
    .replace(/\*\*/g, "")
    .replace(/__/g, "")
    .trim();
}

/** Lines of an answer → findings. Headings and lead-in lines are dropped. */
export function parseFindings(answer: string): Finding[] {
  const out: Finding[] = [];
  for (const raw of (answer ?? "").split(/\r?\n/)) {
    const line = clean(raw);
    if (line.length < 8) continue;
    const m = line.match(/^\[([^\]]{2,24})\]\s*[:—–-]?\s*(.*)$/);
    const tag = m ? m[1].trim() : null;
    const text = (m ? m[2] : line).trim();
    if (!tag && line.endsWith(":") && line.length < 70) continue; // a lead-in, not a finding
    if (text.length < 8) continue;
    out.push({ tag, text: text.slice(0, MAX_TEXT) });
    if (out.length >= MAX_FINDINGS) break;
  }
  return out;
}

const TAGGING =
  "One per line. Begin each line with [Established], [Uncertain] or [Frontier] to say how well it is supported, then the finding.";

function carriedBlock(items: CarriedItem[], label: string): string {
  const picked = items.slice(0, 5);
  if (!picked.length) return "";
  return `\n${label}:\n${picked.map((c) => `- ${c.text.slice(0, 220)}`).join("\n")}`;
}

function fromStage(items: CarriedItem[], ...stages: StageKey[]): CarriedItem[] {
  return items.filter((c) => stages.includes(c.stage));
}

/** What a stage asks HyperX. The visitor's own question leads; carried items follow. */
export function stagePrompt(stage: StageKey, question: string, carried: CarriedItem[]): string {
  const q = question.trim();
  switch (stage) {
    case "question":
      return `[Question] Sharpen this into 3 precise, researchable questions, and for each say what would count as an answer. One per line: ${q}`;
    case "evidence":
      return `[Evidence] What does the evidence say about: ${q}\n${TAGGING} Name the basis for each, and where a basis is not known, say that plainly.`;
    case "hypotheses":
      return `[Hypotheses] Offer 3 to 5 competing hypotheses for: ${q}${carriedBlock(fromStage(carried, "evidence"), "Evidence carried forward")}\n${TAGGING}`;
    case "counterarguments":
      return `[Counterarguments] Give the strongest counterarguments to the leading views on: ${q}${carriedBlock(fromStage(carried, "hypotheses", "evidence"), "Views carried forward")}\n${TAGGING}`;
    case "experiments":
      return `[Experiments] Propose tests or observations that could separate these hypotheses for: ${q}${carriedBlock(fromStage(carried, "hypotheses", "counterarguments"), "Carried forward")}\nOne per line. Begin each with [Feasible], [Difficult] or [Thought experiment], then the test and which result would favour which hypothesis.`;
    case "trail":
      return `[Research trail] Summarise our research trail on: ${q}${carriedBlock(carried, "Carried forward")}\nSay what held up, what did not, and what is still open.`;
  }
}

export interface TrailRun {
  stage: StageKey;
  question: string;
  at: number;
  findings: Finding[];
}

/** The trail as plain markdown — compiled locally from what is on the board. */
export function trailMarkdown(
  question: string,
  runs: TrailRun[],
  carried: CarriedItem[],
  names: Record<StageKey, string>
): string {
  const lines: string[] = [`# ${question.trim() || "Research trail"}`, ""];
  if (carried.length) {
    lines.push("## Carried forward", "");
    for (const c of carried) lines.push(`- (${names[c.stage]}${c.tag ? ` · ${c.tag}` : ""}) ${c.text}`);
    lines.push("");
  }
  for (const r of runs) {
    lines.push(`## ${names[r.stage]}`, "");
    if (r.question.trim() && r.question.trim() !== question.trim()) lines.push(`_Question: ${r.question.trim()}_`, "");
    for (const f of r.findings) lines.push(`- ${f.tag ? `[${f.tag}] ` : ""}${f.text}`);
    lines.push("");
  }
  return lines.join("\n").trim() + "\n";
}
