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
