# Founder action register

Only actions that cannot be done safely by engineering. Never send credentials in chat; set them only in the dashboards named below.

| # | Action | Where | Why | Unlocks |
|---|--------|-------|-----|---------|
| 1 | Add repository secret `PRODUCTION_DATABASE_URL` (a **read-only** Postgres role is enough for backups) | GitHub → repo → Settings → Secrets and variables → Actions | Lets `db-backup.yml` take an encrypted `pg_dump` of production. Today **no production backup exists**. | Phase A: backups, restore drill, RPO ≤ 24 h |
| 2 | Add repository secret `BACKUP_PASSPHRASE` (long random string; store a copy in your password manager — without it backups cannot be restored) | same | Encrypts the dump before it is stored | Phase A |
| 3 | Approve the production migration baseline (`prisma migrate resolve --applied 0_baseline`, then `migrate deploy`) after the first verified backup | decision, then Claude runs it | Moves production from additive guard to versioned migrations. Non-destructive, but marks history in the live DB. | Phase A completion |
| 4 | Enter provider prices (per model, per 1M tokens, from the provider's own price page) via the founder price book | Founder Control Center (admin) | No prices ship with the code; estimated costs stay "unavailable" until you do. | Phase D cost, Phase E margins |
| 5 | PayPal and card sandbox credentials (`PAYMENTS_V2_MODE=sandbox`) | Vercel → Project → Environment Variables (Preview only) | Sandbox end-to-end payment tests. Live charging stays off. | Phase E payments |
| 6 | Confirm business jurisdiction and payment-provider eligibility | you / accountant | Needed before any live activation | Phase J |

Nothing above authorises live charging or external spend; those need a separate explicit approval.

## Policy decisions needed (no code can decide these)

| # | Decision | Why | Current behaviour |
|---|----------|-----|-------------------|
| 7 | When a purchase is **refunded** or **disputed**, should the credits it granted be clawed back (fully, only the unspent part, or never)? | It changes what customers keep; it is a financial commitment. | Facts are recorded in `PaymentEvent` (refund / dispute / failed payment). **No balance is moved.** |
| 8 | Processing-fee accounting: allow the webhook to call Stripe once per charge to read the real fee? | One extra API read per payment; no spend. | Fees show as **unavailable**, never zero. |

## Authorised implementations (decisions #7 and #8)

- **#8 Stripe fees (read-only):** create a **restricted** Stripe key with *read* permission only on Charges, Checkout Sessions, Disputes and Balance transactions (Stripe Dashboard → Developers → API keys → *Create restricted key*), then add it as `STRIPE_READONLY_KEY` in Vercel → Project → Settings → Environment Variables (Production). Never paste it in chat. Unlocks: the `sync` action in `/api/admin/founder/reconciliation`; until then fees read **unavailable**.
- **#7 Refund recovery:** policy defaults to **off**. Proposals are computed and recorded; nothing is applied. Before setting `review`, have counsel/accountant confirm the recovery rules against customer rights and Stripe terms (the policy is *not* customer-facing until then).
