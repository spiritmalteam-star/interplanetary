# CURRENT_STATE.md — ReflectMe shared state of truth

_Last updated: 2026-11-28 by Z.ai (sandbox session web-6fefa0f9, ZAI-26)_

## Commits and environments

| Environment | State |
|---|---|
| GitHub `main` | @ `1598a265` — carries the whole joint line: ZAI-23/24/25 (veil law, codex rebirth, witness rung), CLAUDE-19 (Gathering editorial #22), CLAUDE-20 (SEO foundations #24), CLAUDE-21 (Founder Control Center step 1 #27), CLAUDE-22 (DB protection #29), CLAUDE-23 (Stage B + type ratchet #30/#32), CLAUDE-25 (usage trace #31), CLAUDE-27 (intelligence accounting #33) |
| Local sandbox (`/home/z/my-project`) | realigned to origin/main @ `1598a265` on 2026-11-28 (rollback protocol, zero unique content lost); dev :3000 HTTP 200; mirror answers; witness chain verified live |
| Production www.reflectme.space | CURRENT at `1598a265` (/api/health reports the commit); full prod_ai_probe pass — mirror/absolute/hyperx/omni/hyperx-stream/mirror-os all 200 with real prose; Z.ai account funded; payments disabled by design |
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
