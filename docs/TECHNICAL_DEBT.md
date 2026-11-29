# Technical debt register (verified items only)

1. ~~Destructive schema sync on deploy~~ — **mitigated** (CLAUDE-22): build uses the additive-only guard; baseline migration checked in; see `docs/DISASTER_RECOVERY.md`. Remaining: production not yet on `migrate deploy`; no production backup until founder adds the backup secrets; orphan legacy columns/tables stay until reviewed.
2. **Type errors hidden at build** — `typescript.ignoreBuildErrors: true` still set in `next.config.ts` (Vercel does not fail on type errors). CI `tsc` ratchet is the gate: baseline is now **0** errors (verified in CI on PR #32). Remaining: remove the flag once a production build is proven clean, and keep CI required.
3. **God files** — `BranchCanopy.tsx` (7.9k lines), `mirror-store.ts` (6k lines), `gathering/*` (22k lines).
4. **No CSP / Permissions-Policy** — needs report-only trial (voice features need microphone).
   ~~RESOLVED 2026-11-27 (ZAI-25):~~ CSP-Report-Only trial + Permissions-Policy live on every
   route with a braked `/api/csp-report` ear (query strings stripped); real pages harvested zero
   violations. Remaining: graduate to enforcing mode after the owner reviews the harvest.
5. **Thin automated tests** — 6 unit files; no API/auth/e2e/a11y/visual tests in CI.
6. **No request tracing / usage-per-model record** — ~~RESOLVED 2026-11-27 (ZAI-25):~~ every
   metered door now carries `x-request-id` (+ `x-served-model` when known at response time),
   writes one structured secret-free `ai_door` log line, and `UsageEvent` rows record the true
   serving rung (AsyncLocalStorage trace in the bridge; streamed answers witnessed in `after()`).
7. **Duplicate address strings** — ~~RESOLVED 2026-11-27 (ZAI-25):~~ `ProfilePage.tsx` server
   fallback now uses `SITE_URL` (`src/lib/site.ts`); no stray apex twin remains in the share path.

## Added by CLAUDE-23..26 (verified in CI, not in production)
- `MusicGenerationJob/Track` and `PaymentLedger` now exist (migration `2_music_jobs_payment_ledger`). They are tested only by schema/typecheck CI; no sandbox payment or music end-to-end run yet. Production DB receives them only through the additive schema guard on deploy — confirm after deploy.
- Payment stack is OFF (`PAYMENTS_V2_MODE`, default off). Sandbox E2E with Stripe test keys / PayPal sandbox is pending credentials.
- Refund / dispute / failed-payment events are now recorded (`PaymentEvent`, migration 6). Fees come from a read-only Stripe sync (`PaymentFee`, migration 7) once `STRIPE_READONLY_KEY` is set; until then they read **unavailable**. Credit recovery on refunds is a proposal queue with policy **off** by default. `PaymentLedger` is still a checkout record and must be unified with `Payment`/`CreditLedger` (avoid a second source of truth). Dispute-time *restriction* of remaining credits is not implemented (needs a held-credits field respected by every spend path).
- Credit reservations (`CreditReservation`, migration 4) are tested on real Postgres but wired into **no** live charging path yet.
- Refund recovery treats the paid pool as fungible (no per-purchase lots); founder review of each proposal is the safeguard.
- Stripe webhook handler (`handleStripeEvent`) is not integration-tested against a DB (only the pure parser is).
- `MusicGenerationJob.visitorId` has no FK to `User`: account deletion does not remove music jobs. Needs a deletion hook.
- Music cost/charge accounting per track exists via wallet refs; provider cost not yet recorded.
