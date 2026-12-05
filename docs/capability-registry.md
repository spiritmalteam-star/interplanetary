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
| HyperX | **Done** (crystal room) | DIF integration pending (engine is **Local**) |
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

## DIF — the Dynamic Information Fragment engine

| Piece | State |
| --- | --- |
| Validated schemas, bounded math, trusted renderers (never executes generated code), 73 unit tests, `docs/dif-engine.md` | **Local** — commit `e981fafb`, bundle delivered privately; branch push waits for the repository to be made private |
| Wiring into HyperX (server law behind a flag, extraction before crystal splitting, fragment stack under the anchored paragraph, mode switch, probe) | **Pending** |
| Extension through Quantum, ParticleX, Invent, Manifest, Fusion, System | **Pending** |
| Rule | procedural crystalline artwork is for contextual support (simulations, diagrams, dynamic fragments) — never the permanent category mosaics |

## Hardening (branch `agent/claude/hardening-1`, PR #84 — not merged)

| Item | State | Evidence |
| --- | --- | --- |
| Fonts self-hosted (`next/font/local`, SHA-256-verified latin woff2) | **Built, previewed READY** | no Google fetch at build; font requests only to our own host (CSP probe) — same families/variables/swap as before |
| CSP: structural directives enforced (`object-src`, `base-uri`, `form-action`, `frame-ancestors`) | **Built** | probe: 0 violations of the enforced header on 24 routes + 11 rooms at 390 and 1440 |
| CSP: full policy (`script-src` without `unsafe-eval`, etc.) | **Report-Only, measured** | 0 violations in the probe; **not enforced** — Stripe/checkout, uploads and real-traffic paths are not exercised by the probe; enforce only after a harvest of real reports |
| First-load weight | **Built, measured** | lazy rooms mount on first opening; store sheds ~300 KB of archives. Like for like (both built in CI, same probe, mobile, CPU ×4, cold cache): scripts at first paint 41 files / 945 KB → 26 files / 639 KB; long tasks 8 → 7 (1,508 → 1,200 ms); blocking time 1,181 → 927 ms; DOM nodes 315 → 300. The single worst task (~425 ms at ×4, React rendering the chamber) is unchanged — next levers: the in-chat artifact renderer (`ChatArtifacts`, 400 KB chunk with the Book instrument) and the music-genre data (158 KB) are still in the chamber's static graph |
| Five unexplained runtime warnings | **Explained** | AUTH_SECRET unset → falls back to the DB vault (cold-start warning); `glm-4.6` → `glm-4.5-flash` fallback. Setting AUTH_SECRET would sign everyone out — **founder decision** |
| QA evidence migration | **Phase 0–1 built** | `docs/qa-evidence.md`; nothing deleted, nothing rewritten |

## Verification coverage (applies to every "Done")

Headless Chromium (Playwright) in CI and from the agent — real touch events are emulated, not a physical device. **Not
covered**: Safari/WebKit, real iOS/Android hardware, assistive-technology screen readers, long real-world sessions, real
payment flows in live mode. Translations of newly added strings fall back to English.
