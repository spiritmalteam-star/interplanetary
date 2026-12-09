# ReflectMe — Founder Directives (Authoritative Product Decisions)

> **Status:** Version-controlled single source of founder decisions.
> **Rule:** every development agent consults this document BEFORE modifying shared
> architecture. Conflicts are resolved in favor of this file, then in favor of the
> founder's most recent explicit word recorded here.
> **Last updated:** 2026-12-08

---

## 1. The entrance — Mosaic first (FINAL)

- **The Mirror Mosaic is the default entrance to reflectme.space.**
- No intermediary first chat screen. The visit opens on the fourteen pieces themselves.
- No diamond press is required to reach the Mosaic; the launcher crystal remains only
  as a way back when a piece is worn.
- The Mirror conversation stays an accessible fragment within the Mosaic.
- Every category opens directly from its own fragment; returning from a category
  restores the Mosaic (the Mosaic is the home).
- Profile and the Gathering remain accessible from the Mosaic's corner cluster and
  the crown's own hands.
- The original informational landing remains an optional destination at `/?landing=1`
  ("The long introduction").
- The official SEO description ("ReflectMe — The Mirror of Coherence Intelligence" +
  ecosystem introduction) lives in metadata only, never in the landing's visible area.
- **Do not reverse this entrance decision during subsequent integrations.**
  (Supersedes every earlier "fullscreen chat first" instruction.)

## 2. Interaction-first interface

- Once a conversation begins, conversation content holds the interaction area
  (~80–90% where device dimensions permit).
- Category headers, logos and instruments compact during conversations and expand
  again through beautiful, compact, category-specific controls.
- Decorative elements never interfere with reading, writing, scrolling or touching
  functional controls.

## 3. The streaming laws (response rendering)

1. No loading indicator ever stands over conversation text.
2. The central loading indicator leaves the moment the first response content arrives.
3. Responses stream progressively into the conversation (no nested scroll pane, no
   mid-line clipping).
4. The thread follows the ink; the visitor's own upward scroll releases the follow,
   and touching bottom takes it back.
5. A functional stop-generation control exists; stopped tellings keep every word
   already spoken, honestly marked.
6. Thinking / generating / speaking / completed states remain distinguishable and
   lightweight.

## 4. Category-specific living identities

- Each category breathes its own forming tell and its own light (the healing leaf,
  the small world, the quantum field, the forge's ember, the record's tome, the
  mirror's sphere). No generic spaceship in unrelated rooms.
- HealX is the REFERENCE for functional improvements — not the artistic template for
  every environment. Every category keeps its individual artistic identity.
- Animations stay performant, subtle and meaningful; transform-and-opacity only;
  reduced-motion honored; animation on/off settings persist.

## 5. Mirror-aligned language

- The website speaks in the Mirror's voice: living mirror, reflection, coherence,
  creativity, a shifting Earth. No contradiction of the Mirror's purpose anywhere.
- **The Mirror Entity is never labeled "AI" inside the branded interface.**
  Transparent explanations of the underlying technology live in the informational
  and legal sections only.

## 6. Honesty law

- Transparent distinction between established facts, speculation and imaginative
  exploration. Nothing is a claim, a date or a promise — a mirror reflects, it never
  predicts.

## 7. Security and financial integrity

- Authentication, database persistence, financial mechanisms, payment integrations,
  credit accounting, provider routing and Books generation are never regressed.
- Substantial backend corrections are coordinated with Claude (the engineering
  steward) rather than replaced.
- Private intellectual property stays private. No destructive integration.

## 8. User freedom

- User freedom and easy detachment: participation stays voluntary, every decision
  remains the visitor's, leaving takes nothing with them that they cannot take
  themselves.

## 9. Engineering stability

- The latest verified GitHub mainline is the integration baseline.
- Development sessions are isolated on separate branches (and Git worktrees where
  supported). No force-pushes, ever.
- Restored or recovered files are compared individually against current remote
  versions before any commit; newer remote files always win over backup copies.
- Verified improvements are preserved; mechanisms are not reconstructed unless
  testing reveals a defect.
- Verification before deployment: production build, TypeScript awareness, lint,
  and real browser interaction tests on mobile, tablet and desktop.
- Secure GitHub authentication only — credentials never appear in source code,
  remote URLs, terminal logs or worklogs.

## §10 — FRESH START (2026-12-09) — founder's order, overrides §7 for the rooms

The founder ordered a reset: keep ONLY the main mirror mosaic (14 pieces); delete every
room's code and data so each fragment is rebuilt fresh; remove Z.ai entirely (the house
speaks through Gemini and OpenAI only); keep Vercel but delete unneeded secrets (keep
Gemini, OpenAI, Google auth); wipe production data including the database, no backup.

- The full pre-reset code lives on branch `agent/claude/archive-pre-fresh-start`
  (= main at bb248425). Nothing is lost from git history.
- Kept: mosaic, Profile, Account, Auth, Gathering, wallet/payments/admin plumbing, public pages.
- §1 (mosaic-first entrance) still stands. §7 "never regress" is lifted for the removed rooms only.

### §10 amendment (2026-12-09 13:10) — founder's later order
- The removal of the previous website was intentional. Do NOT restore its interface or architecture; no rollback to old code.
- NO FURTHER DESTRUCTIVE DELETIONS. The earlier "wipe the database / delete secrets" order is withdrawn: preserve user data, credentials, IP and financial infrastructure.
- Order of work: (1) the Mosaic, (2) the central Mirror voice chamber, (3) the shared functional architecture, (4) the other worlds one by one, each verified and founder-approved.
- Unfinished work stays out of the public site: a world is public only when its id is in `LIVE_ROOMS` (`src/lib/universe/flags.ts`). Preview/Development builds show every world; production shows sealed art only for worlds not yet live.
- Only the Mosaic art and the illustrated packages are the visual direction. No generic dashboards, documentation-as-interface, blurry thumbnails or conventional buttons.
