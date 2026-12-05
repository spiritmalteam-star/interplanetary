# Capability registry

One honest table of what the house can do, what is only partly there, and what is not started — so a green CI run is never
mistaken for a finished room. Updated 2026-12-05 (CLAUDE-42). Evidence is named for every "verified" line; "verified" always
means *headless Chromium against the named build*, not a real phone, Safari, or a human at a screen — that gap is listed once,
at the bottom, and applies to every row.

Legend: **Done** = built, merged, verified live as described · **Partial** = works but with a named gap · **Pending** = not built ·
**Local** = built, committed locally/on a branch, not in production.

## The entrance and the Mirror

| Capability | State | Evidence / gap |
| --- | --- | --- |
| Mirror-first entrance: full-viewport 14-piece mosaic, M.E. at the centre, Profile shard, universal Back fragment, corner controls | **Done** | production `a5a0498b`; entrance probe at 390 / 768 / 1440; touch + keyboard reach every fragment |
| Conventional landing outside the normal journey (`/?landing=1`) | **Done** | probe + SEO witness; server HTML carries the semantic h1/links |
| Eleven rooms open from the mosaic (HyperX, Quantum, Interplanetary, Book Waver, Akashic, Invent, Manifest, Aether Melody, ArtX, Main Mirror, Healing) | **Done** (they open and respond) / see rows below for how far each is *rebuilt* | fragments probe, 6 viewports |
| Main Mirror interior (own geometry, art, tools, atmosphere, sound) | **Partial** | plain chat dress; no crystal kit yet |
| Chat input open on first paint | **Founder decision** | currently one tap on M.E.; the input is mounted under the mosaic |

## Categories (founder directive 2026-12-05: each with its own geometry, artwork, tools, atmosphere and acoustic identity)

| Category | State | Gap |
| --- | --- | --- |
| HyperX | **Done** (crystal room) | further capability pending (held privately, see below) |
| Quantum | **Partial** | four satellites reuse HyperX art (compass / library / lab; Experiments = Sources) — needs its own scientific identity |
| Interplanetary / Codex Exobiologica | **Done** | observatory + codex probes; civilization archive preserved |
| Book Waver, Akashic, Invent, Manifest, Aether Melody, ArtX | **Done** (crystal rooms) | Ethermix deck hands measure 43.3 px against a 44 px rule (specificity) |
| Healing / HealX | **Partial** | plain dress; authentic botanical identity (leaves, flowers, nature) not built |
| EvolveMed | **Pending** | futuristic medical-laboratory identity not built |
| ParticleX | **Pending** | advanced particle-physics-laboratory identity not built |
| Fusion (nine-lens intelligence) | **Pending** | engine exists; its own room does not |
| System (governance / institutional / corporate / societal analysis) | **Pending** | spec `docs/system-workspace-spec.md` approved; not built |
| Gathering | **Partial** | works; authentic collaborative environment not rebuilt |
| My Space | **Pending** | personal crystalline environment not built |
| Profile | **Partial** | works (identity, account, preferences, admin for the keeper); its own crystalline identity not built |

## Intelligence and engines (preserve — never replaced to simplify visuals)

Book engine · Invisible Guardian · Aether Music · Ethermix · research mechanisms · creative engines · Interplanetary
civilization archive · credit accounting and the financial mechanisms · 2× pricing OFF. **All preserved, none touched** by
the rollout or by the hardening branch. Credit/financial integrity was re-checked in the auth/session probe; the
destructive-money paths are covered by the unit tests in CI (`economics-core`, `pricing-engine`, `refund-recovery`,
`stripe-financial-events`).

## Held privately

One engine under development is deliberately **not** described here and is not on any public branch of this repository; its
status, backups and integration plan are tracked in the founder's private notes. Nothing in production depends on it.

## Hardening (branch `agent/claude/hardening-1`, PR #84 — not merged)

| Item | State | Evidence |
| --- | --- | --- |
| Fonts self-hosted (`next/font/local`, SHA-256-verified latin woff2) | **Built, previewed READY** | no Google fetch at build; font requests only to our own host (CSP probe) — same families/variables/swap as before |
| CSP: structural directives enforced (`object-src`, `base-uri`, `form-action`, `frame-ancestors`) | **Built** | probe: 0 violations of the enforced header on 24 routes + 11 rooms at 390 and 1440 |
| CSP: full policy (`script-src` without `unsafe-eval`, etc.) | **Report-Only, measured** | 0 violations in the probe; **not enforced** — Stripe/checkout, uploads and real-traffic paths are not exercised by the probe; enforce only after a harvest of real reports |
| First-load weight (principle: only what the current experience needs is loaded) | **Built, measured** | scripts at first paint 41 files / 945 KB → 24 files / 568 KB (deterministic). Rooms mount on first opening; the artifact renderer wakes only when a reply carries an artifact (with a retry frame); the music taxonomy and the entity/archive data load only where used. Same-machine A/B vs main (9 alternating cold loads, mobile, CPU ×4): blocking 674 → 502 ms, long-task time 958 → 720 ms, worst task 292 → 265 ms (lower in 9/9 rounds); time to the mosaic not demonstrably changed (712 → 664 ms, slower in 2/9). **Open:** `suggestions-pools` (275 KB, read synchronously by several rooms), `BranchCanopy` (352 KB), the chamber's single worst task |
| Five unexplained runtime warnings | **Explained** | AUTH_SECRET unset → falls back to the DB vault (cold-start warning); `glm-4.6` → `glm-4.5-flash` fallback. Setting AUTH_SECRET would sign everyone out — **founder decision** |
| Lazy rooms: navigation, deep links, authentication, session | **Verified (headless Chromium)** | `qa/lazy_rooms_probe.py` 46/46 (door, 16 deep links, refresh, Back/Forward, no closed room's code at first load); `auth-e2e` passes on the lazy build |
| Hidden workspaces | **Partial** | idle parked rooms cost the same as never-opened (`qa/parked_probe.py`); the music visualizer, visualizer panel and scopes waveform now rest while unseen (unit-guarded). **Not verified:** a playing-audio / weaving room in the browser |
| QA evidence migration | **Phase 0 built and run; Phase 2 not started** | inventory of `qa-captures`: 118 runs, 16,627 files, 13.63 GB (8.76 GB distinct), 99.8 % images, ledger self-check passed. Nothing deleted, nothing rewritten; Phases 2–3 need your approval |

## Verification coverage (applies to every "Done")

Headless Chromium (Playwright) in CI and from the agent — real touch events are emulated, not a physical device. **Not
covered**: Safari/WebKit, real iOS/Android hardware, assistive-technology screen readers, long real-world sessions, real
payment flows in live mode. Translations of newly added strings fall back to English.
