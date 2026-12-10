# AGENTS.md — read this first

All coding agents (Claude, Z.ai, or any future session) working on ReflectMe MUST read and follow the
permanent protocol and shared coordination documents in **`.coordination/`**:

- `.coordination/AGENTS.md` — the permanent multi-agent development protocol (identity, law, verification, integration).
- `.coordination/CURRENT_STATE.md` — commits, environments, active architecture, known limitations.
- `.coordination/TASK_REGISTRY.md` — claim a task before you overlap another intelligence.
- `.coordination/DEVELOPMENT_LOG.md` — chronological record of significant changes and decisions.
- `.coordination/ARCHITECTURE.md` — services, APIs, data models, component relationships.
- `.coordination/HANDOFF.md` — continue from here without guessing or repeating work.
- `.coordination/KNOWN_ISSUES.md` — confirmed bugs vs assumptions.
- `.coordination/DESIGN_SYSTEM.md` — the authoritative visual language.
- `.coordination/RELEASE_CHECKLIST.md` — mandatory validation before any production push.

Golden rules: fetch before you start; preserve uncommitted work; never force-push `main`; never leave
conflict markers; never claim unverified results; leave a handoff. Evolution without regression.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->
