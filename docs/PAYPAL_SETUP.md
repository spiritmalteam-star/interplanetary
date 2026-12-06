# PayPal — founder handoff (DISABLED by default)

Nothing here takes money until you configure credentials AND approve a verified sandbox run.

## 1. Environment (enter directly in Vercel → Settings → Environment Variables; never in chat or GitHub)
| Name | Purpose |
|---|---|
| `PAYPAL_MODE` | `sandbox` or `live` (default sandbox) |
| `PAYPAL_SANDBOX_CLIENT_ID` / `_CLIENT_SECRET` / `_WEBHOOK_ID` / `_MERCHANT_ID` | sandbox app credentials |
| `PAYPAL_LIVE_CLIENT_ID` / `_CLIENT_SECRET` / `_WEBHOOK_ID` / `_MERCHANT_ID` | live app credentials |
| `PAYPAL_PAYMENTS_ENABLED` | `true` opens one-time credit purchases |
| `PAYPAL_MEMBERSHIPS_ENABLED` | `true` opens memberships |
| `PAYPAL_LIVE_APPROVED` | must be `true` before live mode works at all |

All flags default off. Closing `PAYPAL_PAYMENTS_ENABLED` stops NEW purchases only; the webhook, cancellations, refunds and reconciliation keep working.

## 2. Webhook
URL: `https://<your-domain>/api/webhooks/paypal`. Events: `PAYMENT.CAPTURE.COMPLETED|PENDING|DENIED|REFUNDED|REVERSED`, `BILLING.SUBSCRIPTION.ACTIVATED|RE-ACTIVATED|CANCELLED|SUSPENDED|EXPIRED|PAYMENT.FAILED`, `PAYMENT.SALE.COMPLETED|REFUNDED|REVERSED`. Copy the webhook ID into `PAYPAL_*_WEBHOOK_ID`.

## 3. Database (blocker)
The production Postgres schema does not yet contain the payment models. Apply `prisma/migrations/paypal_disabled_kernel/migration.sql` (additive) and add the five `Paypal*` models plus `PaymentLedger`/`RefundReconciliation` to `schema.postgres.prisma` before activation. Until then the webhook answers 503 and nothing is written.

## 4. Check
`GET /api/admin/founder/paypal` (founder only) shows what is set (never values) and whether tables exist; `?test=1` does one read-only credential check.

## 5. Merchant eligibility (Albania)
Confirm with PayPal that your business account can receive payments and subscriptions. Do not promise embedded card or guest checkout; PayPal-account checkout only.

## 6. Sandbox test plan (before any live step)
Buy credits → capture credited once → replay webhook (no second credit) → partial refund → full refund → reversal → subscribe → period allowance once per billing transaction → cancel (access stays through the paid period). Refunds/clawbacks open a founder review row; nothing is taken from a user automatically.

## 7. Activation / rollback
Activate: tables → credentials → sandbox test plan → your approval → flags. Rollback: set the flags to `false` (instant, no deploy of code needed beyond env redeploy).

## Not yet built (deferred, reported honestly)
User-facing plan/credit/refund screens, subscribe/cancel/refund-request routes and the Founder Control Center panel. Plan prices in `subscriptions.ts` are proposals and not sellable until approved.

## Memberships — plan desk (added; still DISABLED)

What exists: versioned plans (`PaypalPlan`, migration `prisma/migrations/paypal_plans`, additive), the founder's approve/provision controls (Admin → PayPal),
the public `GET /api/payments/paypal/offers`, the consent-gated `POST /api/payments/paypal/subscribe`, the member's own history/refund-request/cancel, and the webhook engine.

Order of activation (each step is the founder's):
1. Apply both additive migrations (`paypal_disabled_kernel`, then `paypal_plans`) to the target database. Production Postgres does NOT have them today.
2. Enter sandbox credentials + webhook id in Vercel (Preview only) and register `/api/webhooks/paypal` in the PayPal sandbox dashboard.
3. Admin → PayPal → "Approve this version" for each plan (state the price; each approval is a new immutable version), then "Provision with PayPal".
4. Set `PAYPAL_MEMBERSHIPS_ENABLED=true` (sandbox) and run a real sandbox subscription: approve in PayPal, see the `BILLING.SUBSCRIPTION.ACTIVATED` event, the first `PAYMENT.SALE.COMPLETED` grant exactly one allowance, a cancel, a refund.
5. Live needs `PAYPAL_MODE=live`, live credentials, `PAYPAL_LIVE_APPROVED=true` and the founder's explicit go-ahead. Nothing in the code path opens it earlier.

Verified by unit tests with an injected fetch (NOT PayPal): approval versioning, provisioning once, consent, one membership at a time, only a paypal.com approval address is followed, no snapshot recorded for a refused approval.
NOT verified (needs the sandbox): real PayPal responses, webhook signature verification against PayPal, renewal and refund round-trips, reconciliation against a real ledger.
Not yet reconciled: the older `/api/billing/checkout` + purse stack and this kernel both exist; one-time credit packs still go through the older path.

## How the credit-pack checkout and the membership desk fit together (reviewed, no balance logic changed)

- One credential set: the kernel reads `PAYPAL_SANDBOX_*`/`PAYPAL_LIVE_*` and falls back to the older `PAYPAL_CLIENT_ID`/`PAYPAL_CLIENT_SECRET`/`PAYPAL_ENV`, so nothing is entered twice.
- Credit packs: `POST /api/payments/checkout` → `/api/payments/capture` (ledger, idempotent wallet grant, `PAYMENTS_V2_MODE` switch). On capture the ledger stores the PayPal capture id (`PaypalCapture`), so a later refund or reversal arriving at `/api/webhooks/paypal` finds the same ledger row — the refund path is shared, not duplicated.
- Memberships: the plan desk above (`PAYPAL_MEMBERSHIPS_ENABLED`). Credits per period are granted by the verified webhook only.
- Two independent doors on purpose: credit packs need `PAYMENTS_V2_MODE=sandbox` (+ credentials), memberships need `PAYPAL_MEMBERSHIPS_ENABLED=true`. Opening one never opens the other. Both stay OFF.
- Prices: the 2x provider-cost mechanism prices what a generation COSTS in lights (the per-track quote); it is untouched. Pack amounts are fixed in `src/lib/server/payments/catalog.ts` (not yet founder-editable — a known gap). Plan prices are set by the founder at approval time (a new version), never edited in place.
