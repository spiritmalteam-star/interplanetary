/* ================================================================== */
/*  THE AGENT MANIFESTS — who M.E. is, declared before it acts.        */
/*                                                                     */
/*  An agent is a DECLARATION, not a daemon: identifier, name, the     */
/*  capabilities it may wield, the tasks it is for, the exact tools    */
/*  it may touch, and its permissions. The orchestration core enforces */
/*  these lists — an agent NEVER auto-gains a capability or a tool      */
/*  beyond what its manifest carries. New agents are declarations      */
/*  too: add to AGENTS or register at runtime, nothing else changes.   */
/* ================================================================== */

export interface AgentManifest {
  identifier: string;
  name: string;
  version: string;
  description: string;
  capabilities: string[];
  tasks: string[];
  tools: string[];
  permissions: string[];
  modelConfig: { provider: string; notes?: string };
  status: "registered" | "active" | "disabled";
}

const READ_ONLY_TOOLS = [
  "search_public_creations",
  "search_people",
  "search_circles",
  "search_projects",
  "search_knowledge",
  "get_public_profile",
  "get_publication",
  "recall_memory",
  "get_task_status",
];

export const AGENTS: AgentManifest[] = [
  {
    identifier: "me.curator",
    name: "Gathering Curator",
    version: "1.0.0",
    description:
      "Orders discovery candidates for the Gathering by the seeker's own declared weights — kinship, freshness, serendipity (DiscoveryPref). Deterministic v1: pure ordering over the read-only search tools, no model calls, no hidden scoring.",
    capabilities: ["me.search_gathering"],
    tasks: ["gathering.discovery.order"],
    tools: [
      "search_public_creations",
      "search_people",
      "search_circles",
      "search_projects",
      "search_knowledge",
    ],
    permissions: ["gathering:read:public"],
    modelConfig: {
      provider: "none",
      notes: "deterministic v1 — ordering by declared weights; no LLM calls",
    },
    status: "registered",
  },
  {
    identifier: "me.companion",
    name: "Mirror Companion",
    version: "1.0.0",
    description:
      "The conversational presence of M.E. — reflects, recalls what its keeper chose to keep, searches the public Gathering when asked, and summarizes. A gentle companion: read-only tool set, no writes to anything but its own words.",
    capabilities: ["me.orchestrate", "me.search_gathering", "me.summarize"],
    tasks: ["companion.converse", "companion.assist"],
    tools: READ_ONLY_TOOLS,
    permissions: ["tools:read-only", "provider:text"],
    modelConfig: {
      provider: "zai",
      notes: "conversational breaths ride the house provider bridge",
    },
    status: "registered",
  },
  {
    identifier: "me.archivist",
    name: "Library & Knowledge Indexer",
    version: "1.0.0",
    description:
      "Keeps the library: stores and recalls its keeper's memory shelves, indexes knowledge items, and summarizes what passes through. The only agent trusted with the memory-write tool — and only for its own keeper's shelf.",
    capabilities: ["me.remember", "me.recall", "me.summarize"],
    tasks: ["library.index", "library.remember", "library.recall"],
    tools: ["store_memory", "recall_memory", "search_knowledge", "search_public_creations"],
    permissions: ["memory:own:read", "memory:own:write", "gathering:read:public"],
    modelConfig: {
      provider: "zai",
      notes: "summarization rides the house provider bridge; indexing is deterministic",
    },
    status: "registered",
  },
];

const agentRegistry = new Map<string, AgentManifest>();
for (const agent of AGENTS) {
  agentRegistry.set(agent.identifier, agent);
}

export function getAgent(identifier: string): AgentManifest | undefined {
  return agentRegistry.get(identifier);
}

export function listAgents(): AgentManifest[] {
  return Array.from(agentRegistry.values());
}

/** New agents are declarations too — no architecture changes. */
export function registerAgent(agent: AgentManifest): void {
  agentRegistry.set(agent.identifier, agent);
}
