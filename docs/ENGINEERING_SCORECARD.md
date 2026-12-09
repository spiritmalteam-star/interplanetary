# ReflectMe — Engineering Scorecard

Owner: Claude (principal engineering). Last updated: 2026-12-03. Reviewer: GPT. Governance: founder.

Scores are **verified-evidence** scores on the directive's 0–10 scale, not targets.
"Unverified" means the claim exists in code but has not been demonstrated.
No dimension is scored 10. Any unresolved P0 (security / financial / data-loss) blocks commercial readiness regardless of average.

## Baseline inventory (measured on `main`, 2026-12-03)

| Item | Measured |
|---|---|
| Source files under `src/` | 619 |
| TS/TSX lines under `src/` | ~269,600 |
| API routes (`route.ts`) | 149 |
| Prisma models | 85 |
| SQL migrations in `prisma/migrations` | 10 (additive schema guard applies the rest) |
| Unit test files | 21 (116+ passing cases at time of writing) |
| `@ts-ignore` / `@ts-expect-error` | 0 |
| `any` occurrences in `src/` | ~21 |
| CI workflows | ci, db-safety, db-backup, auth-e2e, chat-verify, stress-chat, perf-chat, perf-probe, prod-ai-probe, seo-probe, visual-capture |
| `.git` size | ~1.6 GB (repo ~1.2 GiB per preliminary audit; visibility = founder decision) |

## Findings register (verified against code, not assumed)

| ID | Sev | Finding | Evidence | Status |
|---|---|---|---|---|
| F-1 | P0 | Akashic budget check failed **open** on any DB error | old `checkAkashicAllowance` `catch { return { ok: true } }` | **Fixed in this PR** — fails closed (503 "resting" message) |
| F-2 | P0 | Akashic caps judged by a read *before* generation → concurrent requests could overshoot | read-then-generate, no reservation | **Fixed in this PR** — hold row written inside an advisory-locked transaction; holds count at the assumed price |
| F-3 | P1 | `db:push` shipped `--accept-data-loss`; `db:reset` unguarded; either could hit a remote DB if `DATABASE_URL` points there | `package.json` | **Fixed in this PR** — `scripts/destructive-guard.mjs` refuses remote hosts unless `CONFIRM_DESTRUCTIVE_HOST=<host>`; unit-tested. Production build path was already additive-only (`db-guard.mjs`, tested) |
| F-4 | P1 | Model assignment hardcoded; change needs a redeploy | `model-allocation.ts` | **Fixed in this PR** — validated PlatformConfig override `model_allocation`, 60 s cache, defaults preserved. **Admin UI for it not yet built** (Founder Control Center) |
| F-5 | P0 (commercial gate) | Production DB backups not configured | `FOUNDER_ACTIONS` #5: secrets `PRODUCTION_DATABASE_URL`, `BACKUP_PASSPHRASE` absent; `db-backup.yml` exists | **Open — founder action.** No restore drill has ever run |
| F-6 | P2 | Repository ~1.2–1.6 GB | `git count-objects` | Open — audit of large blobs pending; no history rewrite without authorization |
| F-7 | P1 | CSP is Report-Only, not enforcing | `next.config.ts` | Open |
| F-8 | P2 | Akashic hold leaks (never released) only over-count; early-return paths between reserve and handler are not individually released | by design: safe side | Accepted; monitor |
| F-9 | P2 | Credits are not yet reserved/settled per request across all metered tools; live charging is OFF | `meter.ts` flat wallet draw + refund | Open (Stage F) |

## Dimension scores

| Dimension (weight) | Verified | Evidence | Unverified / deficiencies | Owner | Next acceptance criterion |
|---|---:|---|---|---|---|
| Security (10%) | 5 | Server-side admin roles, CSP in report-only, additive DB guard, new destructive guard, no secrets in repo scan (manual) | No OWASP review done; no CI secret/dependency scan; CSP not enforcing; no pen-test | Claude | CI secret + dependency scan; enforcing CSP; authorization test suite |
| Architecture (8%) | 6 | One provider bridge, one meter, modular `lib/`; vessel spec contract versioned | Large components (BranchCanopy etc.); no boundary lint | Claude | Boundary rules + component size budget |
| Financial integrity (8%) | 4 | Wallet draw/refund in meter; price registry insert-only; Akashic now atomic | No reserve→settle lifecycle, no reconciliation, no integer-only audit of ledger, charging OFF | Claude | F-9 + reconciliation report + concurrency tests on real Postgres |
| Code quality (7%) | 6 | 0 ts-ignore; typecheck ratchet in CI; lint | ~21 `any`; typecheck ratchet not yet zero | Claude | Zero-error typecheck |
| AI infrastructure (7%) | 5 | Gemini primary/Z.ai fallback chain coded; tier allocation; usage trace of actual provider; founder overrides | **Gemini never exercised live** (`LLM_PRIMARY` unset); no circuit breaker/backoff-with-jitter audit; no eval suite | Claude/Z.ai | Live probe on Gemini; eval suite; breaker |
| Performance (7%) | 4 | Freeze fix, bounded `pickFollowUps`; perf workflows exist | ~507 ms long tasks on Mirror; no numeric budget gate; no RUM | Claude | Budgets enforced in CI |
| Testing (7%) | 5 | 21 unit files; auth-e2e, chat-verify, stress workflows | No real-DB integration tests; no coverage tracking | Claude | Postgres integration tests for ledger/reservation |
| Reliability (6%) | 5 | Auth retry, fallback chain, fail-closed Akashic | Auth state machine not formalized; multi-tab/mobile-backgrounding unverified | Claude | State-machine tests |
| Scalability (6%) | 2 | Stateless serverless | No capacity test run at any tier | Claude | 10→100 user controlled test on simulated provider |
| Database integrity (6%) | 5 | 85 models, additive-only prod schema guard | No index/N+1 audit; no constraint audit for ledger | Claude | Schema audit report |
| User experience (5%) | 6 | Identity preserved, Albanian pass, vessel | Real-device unverified | Z.ai/Claude | Device matrix |
| Deployment (4%) | 6 | Vercel, probes, commit-traceable deployments | No rollback drill; no staged rollout | Claude | Rollback runbook + drill |
| Disaster recovery (4%) | 1 | Backup workflow written | **Never run; never restored** | Founder + Claude | Successful restore drill |
| Privacy & compliance (4%) | 3 | Auth-gated private data | No data inventory/export/deletion audit; no legal review | Founder + counsel | Data inventory + deletion test |
| Accessibility (3%) | unverified | — | No audit performed | Z.ai | axe + keyboard pass |
| Internationalization (2%) | 6 | 3,783 Albanian corrections merged | No placeholder/missing-key CI check; layout fit unverified | Claude | i18n CI check |
| SEO (2%) | 6 | SEO+smoke probe passing on production | No structured-data audit | Claude | Probe extension |
| Maintainability (2%) | 5 | Coordination docs, task registry | Large files | Claude | — |
| Observability (2%) | 4 | Usage events with request ids, deployment sha | No health/readiness endpoint audit, no alerts | Claude | Health endpoint + alerts |

Weighted average is intentionally **not** published: with F-5 open and charging unverified, commercial readiness is **blocked** irrespective of any average.

## Commercial-activation blockers (all must clear)

1. F-5: backups running + one successful restore drill (founder secrets needed).
2. F-9: reserve→settle credit lifecycle + reconciliation, tested on Postgres.
3. Credins merchant documentation and sandbox (founder).
4. Enforcing CSP + CI secret/dependency scans.
5. Privacy/legal review (founder + counsel).
