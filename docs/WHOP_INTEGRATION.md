# Whop integration — ReflectMe

Status: **implemented, unit-tested with mocks, not live-verified.** Every flag defaults to `false`. Nothing is sold and no one can sign in with Whop until the founder turns the flags on.

## What it does

- **Continue with Whop** — OAuth 2.1 + OIDC with PKCE (S256), `state` and `nonce`. Endpoints come from Whop's discovery document (`/.well-known/openid-configuration`). The ID token is verified against Whop's JWKS (ES256), issuer, audience (our client id), expiry and nonce; userinfo must return the same `sub`. Whop's tokens are used once and dropped; nothing goes to localStorage.
- **One person, one account** — `ExternalIdentity(provider "whop", subject user_…)` is unique per Whop user and per ReflectMe account.
  - No merge by email alone. If a new Whop user's verified email already has an account, the sign-in is refused: "sign in there first, then link Whop in Profile → Account" (proof of both identities).
  - New Whop users get an account with a mailbox that never exists (`user_…@whop.reflectme.invalid`). No letter is sent there, and it can never match the founder's email.
- **Founder lock** — the founder's door still needs a Google session (`isFounderSession` is unchanged).
  - Whop sessions are signed `m: "whop"`.
  - Whop refuses any arrival carrying the founder's email, any Whop id bound to an ADMIN account, and any link to an ADMIN account.
  - The Whop callback never writes `role` or `googleSub`.
- **Flow A (buy on Whop first)** — the membership and its payments are kept unclaimed (`userId = null`). When that Whop user signs in or links, `claimForUser` binds them and credits each paid period once.
- **Flow B (choose on ReflectMe)** — `POST /api/payments/whop/checkout` creates a Whop checkout configuration on the server. Metadata `rm_c` (correlation id) and `rm_u` ride along, and the server keeps its own `WhopCheckout` row.
  - A membership binds to that account only when both match our row.
  - The return page polls `/api/payments/whop/status`; success shows only after the webhook has landed.
- **Webhook** — `POST /api/webhooks/whop`. The raw body is verified with Whop's own `unwrapWebhook` (Standard Webhooks, 5-minute tolerance), then deduplicated by `webhook-id`.
  - Every fact is read back from the Whop API (membership, payment, refund, dispute) before anything moves.
  - The webhook does not depend on the checkout flag.
- **Credits** — 800 / 1,700 / 4,500 per paid period. `WHOP_PLANS` is derived from the house membership plans (the same list PayPal sells), so Whop has no plans of its own; the code never creates, publishes or edits a plan on Whop.
  - Granted only for `status: paid`, our business, our product and a mapped plan, and only when the currency and amount match the plan version. Otherwise the payment goes to review.
  - Granted once per payment id (unique `grantLock`, plus the wallet's own replay guard), through the existing wallet, CreditLot (plan credits end with the membership) and the PaymentLedger (`provider "whop"`).
  - Activation never grants credits.
- **Refunds and disputes** — `refund.*` with status succeeded takes back the proportional unspent credits, through the existing `refundReconciliation` and `applyRefundRecovery`. A balance never goes below zero; the spent part is recorded as an exception. A partial refund is counted cumulatively.
  - Open disputes take nothing. A lost dispute recovers credits like a refund. A won dispute clears the flag.
- **Tier** — `orbTierFor` adds an active or trialing Whop membership through `tierFromPlan`: explorer → basic, expansion → member, infinite-explorer → member_plus. It counts only when `WHOP_MEMBERSHIPS_ENABLED=true`.
  - Cancel-at-period-end keeps access, because Whop keeps the status `active`.
- **One recurring membership across providers** — Whop checkout refuses when PayPal is active, and PayPal subscribe refuses when Whop is active. If both are active anyway (Flow A after PayPal), the case is flagged `duplicate_recurring` for the founder. Nothing is cancelled automatically.
- **Legacy plans** `plan_yy9k9l1AjPAmG` and `plan_dRYkG6svV5MRj` are refused in the plan map and never grant access. Their events are flagged `legacy_plan`.
- **Other businesses** (for example the separate Mirror Entity business) are ignored by envelope `account_id`.
- **Member UI**
  - The "Continue with Whop" button, shown only when the door is open.
  - Plan cards with "Pay with PayPal" (calendar month) and "Pay with Whop" (every 30 days; tax shown by Whop).
  - **Manage membership**: plan, provider, status, next billing or access-until date, payment history, Cancel / Keep renewing (Whop's `cancel_at_period_end`) and Open in Whop (Whop's `manage_url`). There is no retention flow.
  - **Connected accounts** in Profile → Account: link Whop, or unlink it. Unlinking needs another way in and a sign-in within the last 15 minutes. Unlinking never cancels a membership or erases a record.
- **Founder Control Center → Whop desk**
  - Shows: key names set or missing (never values); doors; webhook health and failed events (with retry); members by plan; scheduled cancellations, past due, ended and unclaimed counts; gross, fees and refunds per currency; renewals, failures, disputes, in review and awaiting claim; credits issued and recovered; PayPal and Whop side by side from the one PaymentLedger (no double counting, currencies kept apart); review items.
  - Controls: reconcile by `mem_` / `pay_` id, and emergency switches. The switches only **close** sign-in or checkout; they can never open what the env keeps shut. Every action is audited (`SystemEvent` type `whop.*`).

## Files

- `src/lib/server/payments/whop/config.ts` — env, flags, the versioned plan map, legacy ids, masked status (pure)
- `src/lib/server/payments/whop/engine.ts` — the event engine (pure, store and API injected)
- `src/lib/server/payments/whop/client.ts` — `@whop/sdk` wrapper (memberships, payments, refunds, disputes, checkoutConfigurations)
- `src/lib/server/payments/whop/prisma-store.ts`, `gate.ts`
- `src/lib/server/whop/oauth-core.ts` — PKCE, the signed handoff cookie, ID-token verification, the sign-in decision and the unlink rule (pure); `oauth.ts` — discovery/JWKS cache and the switches
- Routes:
  - `api/auth/whop`, `api/auth/whop/callback`, `api/auth/whop/available`
  - `api/payments/whop/{offers,checkout,status,manage}`
  - `api/webhooks/whop`
  - `api/account/connections`
  - `api/admin/founder/whop`
- UI: `WhopMembershipPanel.tsx` (Manage membership + Connected accounts), `admin/FounderWhop.tsx`, plus small additions in `PassageModal.tsx`, `PaypalPlansPanel.tsx`, `MirrorHome.tsx`, `ProfilePage.tsx` and `AdminConsole.tsx`
- Touched shared code:
  - `access.ts`: session via `"whop"`, and an issued-at `t` carried across renewals.
  - `orb-tier.ts`
  - `credit-lots.ts`: a Whop membership keeps plan credits alive.
  - `paypal/prisma-store.ts`: the cross-provider duplicate guard.
  - `mail.ts`: never mails a `.invalid` address.
- Tests: `tests/unit/whop.test.mjs` (39 cases)

## Database (additive only — db-guard applies on deploy)

- **ExternalIdentity** — unique on `[provider, subject]` and on `[userId, provider]`.
- **WhopCheckout** — unique `correlationId`.
- **WhopMembership** — unique `membershipId`.
- **WhopPayment** — unique `paymentId` and unique `grantLock`.
- **WhopRefund** — `refundId` is the primary key.
- **WhopWebhookEvent** — `webhookId` is the primary key; payloads are stored with personal data stripped.
- **WhopReview** — unique on `[kind, ref]`.

No existing table or column changes.

## Environment variables (Vercel — founder enters them; never paste secrets in chat)

| Name | Notes |
|---|---|
| `WHOP_ENVIRONMENT` | `sandbox` (default) or `production` |
| `WHOP_API_KEY` | company API key: read memberships/payments/refunds/disputes, create checkout configurations, update memberships (`member:basic:read`, `payment:basic:read`, `payment:dispute:read`, `checkout_configuration:create`, `membership:update` / `member:manage`) |
| `WHOP_CLIENT_ID` | the OAuth app id (`app_…`) |
| `WHOP_CLIENT_SECRET` | optional; sent as `client_secret_post` only when set (Whop's guide shows PKCE without a secret) |
| `WHOP_WEBHOOK_SECRET` | the `ws_…` secret exactly as Whop shows it once |
| `WHOP_ACCOUNT_ID` | `biz_oNXnrK7m1W5jvS` in production (default there); the sandbox business id in sandbox |
| `WHOP_PRODUCT_ID` | `prod_cMOXeG4z3lwit` in production (default there) |
| `WHOP_EXPLORER_PLAN_ID` / `WHOP_EXPANSION_PLAN_ID` / `WHOP_INFINITE_EXPLORER_PLAN_ID` | production defaults: `plan_zE3g5izTwBraE` / `plan_voirT2eb4CbMV` / `plan_Exaa2UteIBvX5`; required in sandbox |
| `WHOP_OAUTH_REDIRECT_URI` | exactly `https://www.reflectme.space/api/auth/whop/callback` (preview: that preview's own host) |
| `WHOP_AUTH_ENABLED` / `WHOP_CHECKOUT_ENABLED` / `WHOP_MEMBERSHIPS_ENABLED` | `false` until activation |
| `WHOP_SANDBOX_OPEN` / `WHOP_SANDBOX_TESTERS` | optional: in sandbox on the live site only the founder (Google) or the named testers can open a checkout |

Keep production values in the Production scope only. Previews use sandbox values and the preview database.

## Whop dashboard setup (founder)

1. Developer → create an app (OAuth) for the **Reflect Me** business. Add the redirect URI above, exactly. Scopes: `openid profile email`.
2. Webhooks → add an endpoint: `https://www.reflectme.space/api/webhooks/whop`. Events:
   - `membership.activated`, `membership.updated`, `membership.trial_ending_soon`
   - `payment.succeeded`, `payment.failed`, `payment.pending`, `payment.requires_action`
   - `refund.created`, `refund.updated`
   - `dispute.created`, `dispute.updated`

   Copy the `ws_…` secret into Vercel.
3. Create an API key with the permissions above.
4. Do not publish the three plans or add stock until the sandbox tests pass and you authorize activation. Do not touch the legacy plans or the Mirror Entity business.

## Sandbox test plan (before any live purchase)

1. On a preview: set the sandbox env values, with `WHOP_AUTH_ENABLED=true` and `WHOP_CHECKOUT_ENABLED=true`.
2. Sign in with a Whop sandbox user. A new account is created, and the founder's email is refused.
3. Link Whop from an existing Google account. Try the same Whop user on a second account: it is refused (linked elsewhere).
4. Flow B: pick Explorer → Pay with Whop → pay with a sandbox card. The return shows "Confirming…", then "active". The wallet gains 800 once (send the webhook again from Whop's dashboard and check the balance does not change).
5. Flow A: buy in the Whop sandbox directly with a fresh Whop user, then sign in with Whop. The membership is claimed and 800 credited once.
6. Cancel from Manage membership: access stays until the date. Then Keep renewing.
7. Refund part, then all, from Whop: the unspent credits go back, the balance never goes negative, and the founder desk shows the exception.
8. Founder desk: check the webhook health, reconcile a `mem_`, and close sign-in with the emergency switch (the button disappears).

## Activation checklist (founder) — corrected order (2026-12-23)

Checkout cannot open ahead of the steps it depends on (enforced in code and tested). Full step-by-step guide with dashboard locations: `docs/WHOP_APP.md` §4.

- [ ] Sandbox plan above passed on a preview.
- [ ] Production keys, ids, webhook and redirect URI set in Vercel (Production scope).
- [ ] **1 Authentication** — `WHOP_AUTH_ENABLED=true` (needs client id, the exact redirect URI and the tables).
- [ ] **2 Membership recognition and fulfilment** — `WHOP_MEMBERSHIPS_ENABLED=true` (needs webhook secret, API key, business, product and all three plan ids). Set `ORB_TIERS=on` when tiers are enforced.
- [ ] **3 Checkout** — `WHOP_CHECKOUT_ENABLED=true`. It opens only while 1 and 2 are open now; an emergency close of sign-in also closes checkout.
- [ ] **4 Purchasable plans** — add stock to the three plans in Whop. The legacy $29.99 plans stay hidden and disabled.
- [ ] Production deploy approved.

## Rollback

- Turn the flags off in Vercel, or use the emergency switches in the Control Center. The webhook stays on, so reconciliation continues.
- Code: revert the PR. The new tables are additive and can stay. Nothing in the existing tables was changed, so PayPal, Google, email login and the wallet are unaffected.

## Not verified live / open points

- No real Whop credentials were available: OAuth, checkout, webhooks and API reads are verified only with mocks (signature verification uses Whop's real helper with locally computed signatures).
- Sandbox OAuth: the sandbox discovery document currently names the production OAuth endpoints (`https://api.whop.com/oauth/...`). The code follows whatever discovery returns; confirm on the first sandbox sign-in.
- Plan prices must be tax-inclusive €9.99 / €19.99 / €49.99 (the amount check accepts a match on either `subtotal` or `total`; anything else goes to review with no credits).
- AI cost and margin per Whop member are not computed in the Whop desk; the existing Cost report covers the provider spend.
