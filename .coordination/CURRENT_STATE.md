# CURRENT_STATE.md — ReflectMe shared state of truth

_Last updated: 2026-11-29 by Z.ai (sandbox session web-6fefa0f9, ZAI-29)_

## Commits and environments

| Environment | State |
|---|---|
| GitHub `main` | @ `15677508` — carries the joint line through ZAI-29 (frontier workspace + codex trio). Preceded by CLAUDE-27..32 (intelligence accounting, credit reservations, refund/fee reconciliation, schema witness, founder desk) at `b2965f1b` |
| Local sandbox (`/home/z/my-project`) | realigned to origin/main @ `b2965f1b` on 2026-11-29 (fourth rollback healed, protocol verbatim, zero unique content lost); ZAI-29 committed on top; dev :3000 HTTP 200; mirror answers (mirror-os 200 in 833ms witnessed) |
| Production www.reflectme.space | **CURRENT at `08204ea4`** (Crystal rollout 1, PR #83; Vercel `dpl_5CxriMDNK7XFcwuQg1BiQ1zfwb2r`; the schema witness reported commit `08204ea4` with all 9 migrations on 2026-12-05 ~10:30Z; previous production `51e11290` = `dpl_4zxqRdKsDqh2MtvSPzSiKqoFfXqz`, rollback candidate). _Updated by Claude (CLAUDE-41); the other rows of this table and the date below were last written 2026-11-29 and are stale — see HANDOFF.md for the newer entries._ |
| z.ai hosted sandbox URL | reflectme.space-z.ai → Caddy :81 → localhost:3000 |

## Governing directives

- **ACTIVE (2026-11-28): "REFLECTME — GLOBAL INTELLIGENCE ECOSYSTEM"** (founder upload,
  sections 01–40, execution Phases A–L). All prior directives remain unless superseded.
  Phase map: A foundation protection → B engineering integrity → C security/identity →
  D intelligence accounting → E financial infrastructure → F service completeness →
  G Founder Control Center → H experience/localization → I performance/scalability →
  J commercial readiness → K launch readiness → L controlled expansion.
- Division of labour (§31): Claude = architecture/DB/financial/security/localization infra/deployment;
  Z.ai = Mirror inference & expression, Albanian linguistic improvement, intelligence behavior,
  knowledge integration, assigned visual/feature development.
- The founder's words' law (ZAI-13) stands: every word rides a Z.ai sky; Gemini keeps only
  paintings and music.

## Active architecture

- Next.js 16.1.3 (App Router, Turbopack dev), TypeScript 5, Tailwind CSS 4, shadcn/ui (New York).
- Prisma ORM, SQLite at `db/custom.db` (canonical schema `prisma/schema.prisma`; postgres twin derived
  by `scripts/select-schema.mjs` when `DATABASE_URL` is postgres).
- Intelligence bridge `src/lib/zai-client.ts`: THE WORDS' LAW (founder decree, ZAI-13) — every word
  rides a Z.ai sky only: integrated SDK atelier in dev, Z.ai cloud (api.z.ai) key on Vercel.
  Gemini is banished from chat entirely (no fallback, no Albanian primary, no mercy) — it keeps
  only the paintings (image engines) and the music (Lyria) through its own doors. Voice (TTS/ASR) rides Z.ai only.
- Chat model default: `glm-4.6` (upgraded from `glm-4.5-flash`; re-fixed after a platform checkout silently reverted it; env `ZAI_MODEL` overrides).
- Vision model: `glm-4.6v`. Image generation: `@google/genai` via `src/lib/image-engine.ts`.
- Mini services under `mini-services/` (own ports, started by `.zscripts/dev.sh`).

## Working features (verified 2026-11-25, browser)

- Homepage renders, HTTP 200, landing gate loads.
- Publications viewable end-to-end: gallery tile → stream (back/prev/next + count) → mine wall → own stream.
- Retroactive painter heals faceless publications on hall reads (keeper fallback local; CogView/Gemini in production).
- Possibilities realm: featured publications, TikTok-true walk, gaze counter (Eye) verified 0→1.
- Download works: beforeunload guard, tray-cancelled only, Library carries resilient, resume re-kindles all presses.
- Workplace Labs: flask hand on the portal crown opens each room's own lab; tools navigate/open real surfaces.

## Known technical limitations

- Sandbox memory ceiling ~3.9GB silently kills `next-server`; rogue `next build` processes steal memory.
  Dev server must run in background (`bun run dev`), never `next build` casually.
- Browser cannot keep downloads alive after tab close; book PDFs must remain recoverable from Library.
- `ignoreBuildErrors` is not used; lint via `bun run lint` (single-file tsc has false positives).

## Recent history of note

- 2026-11-25: external restore dumped a damaged tree (conflict markers from a botched merge against
  `a0260ef7`) into the sandbox; preserved on branch `backup/damaged-merge-20261125`, then main was
  aligned to origin `a0260ef7` (documented, recoverable, human-informed).
- PR #17 (Claude): Transmission AI failure classification (code/retryable/upstream), read-only production
  AI probe, mirror-intelligence fixes. Preserved and built upon.

## Interplanetary Codex entity-profile restoration (ChatGPT, 2026-12-19)

Prepared on `agent/chatgpt/interplanetary-entity-profiles` from main `c584f28f`; **ready for review only**. All 80 existing textual entity records are preserved, including their original provenance. Their 320 original JPEG artworks and 80 symbols are restored from archived Git objects, and the active Codex exposes four correctly labeled entity views. See HANDOFF for tests and limitations. No change to integration or production state.
