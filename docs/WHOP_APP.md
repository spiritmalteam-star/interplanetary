# ReflectMe as a Whop app — architecture, App Store preparation and the founder's configuration guide

Status: **built and unit-tested; not live-verified** (no Whop credentials here). Nothing is submitted, published or enabled. The app's flag `WHOP_APP_ENABLED` defaults to `false`.

Whop facts below come from Whop's docs as of 2026-12-23 (authentication, iframe, app views, permissions, App Store listing requirements). Anything those pages do not state is marked **(confirm in Whop)**.

---

## 1. Architecture

```
whop.com ──iframe──▶ Whop's app proxy ──▶ https://www.reflectme.space/whop-app/…   (our Next.js app, same deployment)
                        │ adds x-whop-user-token (short-lived ES256 JWT) to every same-origin request
                        ▼
   /whop-app/experiences/[experienceId]   Experience view (members and visitors of the Reflect Me whop)
   /whop-app/dashboard/[companyId]        Dashboard view (admins of the Reflect Me business)
   /whop-app/discover                     Discover view (public)
   /api/whop-app/me | manage | checkout | dashboard   (the app's own API, same origin → the token rides along)

"Open the Mirror" ─ iframe SDK openExternalUrl ─▶ https://www.reflectme.space/api/auth/whop/enter
     already signed in on reflectme.space → straight into the Mirror
     otherwise → Continue with Whop (OAuth 2.1 + PKCE), back into the Mirror
```

### Identity inside Whop

- Whop passes a short-lived JWT in `x-whop-user-token` on every same-origin request. The token is attached only to requests to the iframe's own origin.
- `verifyUserToken` is not in the current `@whop/sdk`. ReflectMe verifies the token itself, exactly as Whop's published verifier does (`@whop/api`): ES256 with Whop's public key, issuer `urn:whopcom:exp-proxy`, a single audience equal to our app id, and a subject `user_…`.
  - Code: `src/lib/server/whop/app-core.ts`.
  - Whop's key can be replaced with `WHOP_USER_TOKEN_JWK` if Whop rotates it.
  - With no app id configured, nothing is trusted.
- The token is checked on every request, used for that request only, never stored, never put in a URL, and never turned into a ReflectMe session.

### Seamless sign-in (investigated)

- The iframe token proves who is looking **inside Whop's frame**. It cannot set a session on reflectme.space: it lives on Whop's proxy origin, and browsers block third-party cookies.
- The only way to carry it would be a token in the URL, which the brief forbids.
- So "Open the Mirror" uses the official, supported route:
  - `openExternalUrl` sends the viewer to our entrance (no parameters).
  - A visitor already signed in goes straight in.
  - Otherwise "Continue with Whop" (OAuth with PKCE) runs. Whop remembers the consent, so it is usually one tap.
  - The 30-day ReflectMe session then avoids repeated sign-ins.

### What the app shows (real data, never a promotional wrapper)

All of it comes from OUR records, for the verified viewer:

- **My membership** — plan, price per 30 days, status, renews or access-until date, credits per period.
  - Cancel (keeps access until the paid-through date), Keep renewing, Open in Whop (Whop's own `manage_url`).
  - Only the viewer's own membership can be managed: their Whop id, or their linked ReflectMe account.
- **My credits** — available credits and the membership-credit part. Shown only once Whop is linked to a ReflectMe account; otherwise the app says how to connect.
- **Explore memberships** — the three house plans (Explorer, Expansion, Infinite Explorer; prices and credits from the one plan list).
  - "Join with Whop" uses Whop's own in-app payment modal: the server makes the checkout configuration, then the iframe SDK runs `inAppPurchase`.
  - It is shown only while the checkout door is open. Success is shown only after Whop's verified webhook.
  - An unlinked buyer's membership waits, unclaimed, and is credited once when they continue with Whop on reflectme.space.
- **Categories** — the eleven Mirrors with their colours and lines, open or locked for the viewer's tier (when `ORB_TIERS=on`).
- **Account** — whether Whop is connected to their ReflectMe account.
- **Dashboard view** (admins of the Reflect Me business only, by Whop's `users.checkAccess` returning `admin`):
  - Shows: doors, what checkout waits for, the activation order, members by plan and status, webhook health, and the linked accounts count.
  - No money and no personal data; those stay in the founder's Control Center, which needs the founder's Google session.

### Security

- **Framing:** only `/whop-app/*` may be framed, and only by `https://whop.com`, `https://*.whop.com` and `https://*.apps.whop.com` (CSP `frame-ancestors`). Every other page keeps `frame-ancestors 'self'` and `X-Frame-Options: SAMEORIGIN`. **(Confirm in Whop that the app loads; Whop's docs do not name the proxy host.)**
- **Founder lock:** unchanged. Whop never opens, links or creates the founder's account, and the founder's console still needs the bound Google session.
- **Sandbox vs production:**
  - On the production deployment, a Whop **sandbox** payment is recorded as `sandbox_hold` and never credited.
  - A sandbox membership never counts for a tier; tiers count only memberships of the current Whop world.
  - The app's in-Whop checkout refuses the sandbox on production.
  - Test on a preview, which uses the preview database.

---

## 2. The activation order (corrected)

Checkout can no longer be ready ahead of the doors it depends on:

| Step | What opens it | Ready only when |
|---|---|---|
| 1 Authentication | `WHOP_AUTH_ENABLED=true` | client id, the exact redirect URI and the Whop tables are present |
| 2 Membership recognition and fulfilment | `WHOP_MEMBERSHIPS_ENABLED=true` | webhook secret, business, product, API key, all three plan ids, and the tables are present |
| 3 Checkout | `WHOP_CHECKOUT_ENABLED=true` | steps 1 and 2 are **open now** (an emergency close of sign-in also closes checkout), plus the provider configuration and the tables |
| 4 Purchasable plans | the founder, in Whop: add stock to the three plans | — |

- The Control Center and the app's dashboard view list exactly what checkout still waits for (`checkoutBlockedBy`).
- Automated tests cover each dependency: `tests/unit/whop.test.mjs`, under "the activation order".
- The Whop app itself (`WHOP_APP_ENABLED`) can open at any point: it is useful (membership, credits, Mirror) even before checkout.

---

## 3. App Store preparation

**Official listing requirements** (Whop, "App Store Listing Requirements"):

- **App availability** — the experience or dashboard view loads inside Whop. It fails if the URL doesn't resolve, the server errors, or the deployment is off. A placeholder screen or a localhost production URL also fails.
- **Listing details** — icon, name, description, base URL, experience or dashboard path, **at least two gallery images**, and an app store description.
- **Permission reasons** — each permission has its own justification. Blank or copied justifications are refused.
- **Whop brand** — the app's name, icon and gallery images must not use the Whop name, logo or other Whop IP. The description may say it works with Whop, and gallery images may show the app running inside Whop.
- **Removal** — Whop removes a failing app and emails the owners. To relist, fix the issue, then use **Publish app** → **Submit for review** in the Developer dashboard.

**ReflectMe's prepared values**

| Setting | Value |
|---|---|
| App name | ReflectMe |
| Description (short) | The Mirror of Coherence Intelligence — enter the Mirror, see your membership and credits, and explore its eleven categories. |
| Base URL | `https://www.reflectme.space` |
| Experience path | `/whop-app/experiences/[experienceId]` |
| Dashboard path | `/whop-app/dashboard/[companyId]` |
| Discover path | `/whop-app/discover` |
| OAuth redirect URI (production) | `https://www.reflectme.space/api/auth/whop/callback` |
| OAuth redirect URI (a preview) | `https://<that-preview-host>/api/auth/whop/callback` |
| Webhook URL | `https://www.reflectme.space/api/webhooks/whop` |
| Webhook events | `membership.activated`, `membership.updated`, `membership.trial_ending_soon`, `payment.succeeded`, `payment.failed`, `payment.pending`, `payment.requires_action`, `refund.created`, `refund.updated`, `dispute.created`, `dispute.updated` |
| OAuth scopes | `openid profile email` |

**Permissions with their own justifications** (names as Whop's discovery document lists them; confirm on each endpoint's "Required permissions" in Whop's API reference):

| Permission | Justification |
|---|---|
| `member:basic:read` | Read the member's own membership (status, plan, renewal date) to show it in the app and to give the right access. |
| `payment:basic:read` | Read a payment Whop reports, to confirm it was paid and the amount matches the plan before adding credits. |
| `payment:dispute:read` | Read a dispute on a payment, so credits are only taken back when a dispute is actually lost. |
| `checkout_configuration:create` | Create the checkout for the plan a member chooses, so the payment is tied to their ReflectMe account. |
| `member:manage` | Get the member's own Whop manage page, so they can change or cancel their membership. |
| `membership:update` | Stop or restore renewal when the member asks for it in the app (access stays until the paid-through date). |
| `webhook_receive:*` (the membership, payment, refund and dispute events above) | Receive Whop's signed notifications of payments, renewals, cancellations and refunds to keep access and credits correct. |

**Promotional assets**

- Whop's listing page requires an **icon** and **at least two gallery images**, but publishes no pixel sizes.
- Prepare a square icon of at least 512 × 512 PNG, and 16:9 gallery images of at least 1920 × 1080. Use whatever sizes the upload form asks for. **(Confirm in Whop's upload form.)**
- Our own logo only, never Whop's. Suggested gallery shots:
  - the entrance with the living orb;
  - My membership;
  - Explore memberships;
  - the categories.

**Privacy and data handling** (for the listing and the review):

- **What is read:**
  - The viewer's Whop user id, from Whop's signed token.
  - Through OAuth: `sub`, name, username, picture and email (the email is shown only for display, never used to merge accounts).
  - Membership and payment facts from Whop's API.
- **What is kept** — the Whop user id bound to one ReflectMe account, memberships and payments (ids, amounts, status), and webhook events with names, emails, addresses, phone numbers and card details stripped.
- **What is not kept** — Whop's OAuth tokens and the iframe token are never stored.
- **Deletion** — unlinking Whop in Profile → Account removes the binding. Payment records are kept for accounting.
- **Privacy policy** — reflectme.space's privacy policy should name Whop as a payment and sign-in provider (founder to confirm the text).

**Support** — give a support email or page in the listing (founder's choice) **(confirm whether Whop asks for one in the form)**.

**Review instructions** (to paste when submitting, after founder authorization):

1. Install the app on a test account, then open the ReflectMe experience. The entrance loads with the orb.
2. Press **Open the Mirror**. reflectme.space opens; continue with Whop and you are in the Mirror.
3. **My membership** shows "No membership yet" for an account without one.
4. **Explore memberships** lists the three plans. The payment modal is Whop's own.
5. Open the dashboard view as an admin of the Reflect Me business to see readiness and member counts.

**Eligibility checklist**

- [ ] `WHOP_APP_ENABLED=true` on production, and the experience view loads inside Whop (not a placeholder, not localhost).
- [ ] Base URL and the three paths entered exactly as above.
- [ ] Icon and two or more gallery images, with no Whop branding.
- [ ] Every permission has its own justification (table above).
- [ ] Privacy policy names Whop; support contact given.
- [ ] Founder authorizes **Submit for review** (not done by Claude).

---

## 4. Founder configuration guide

Never paste a secret in chat. Enter secrets only in Vercel → Project **interplanetary** → **Settings** → **Environment Variables**, choosing the right **Environment** (Preview for sandbox, Production for live).

### A. Sandbox (on a preview deployment, the preview database)

| # | Where | Exact step | Value (non-secret) | Vercel variable (Preview scope) | Verify |
|---|---|---|---|---|---|
| A1 | Whop **sandbox** dashboard **(confirm the sandbox dashboard address in Whop)** | Create or choose the sandbox business, then a product with the three plans at €9.99, €19.99 and €49.99 every 30 days | — | `WHOP_ACCOUNT_ID` = sandbox `biz_…`, `WHOP_PRODUCT_ID` = sandbox `prod_…`, `WHOP_EXPLORER_PLAN_ID`, `WHOP_EXPANSION_PLAN_ID`, `WHOP_INFINITE_EXPLORER_PLAN_ID` = sandbox `plan_…` | The Control Center Whop desk shows the three plan ids |
| A2 | Developer dashboard → your sandbox app → OAuth | Add the redirect URI | `https://<preview-host>/api/auth/whop/callback` | `WHOP_CLIENT_ID` (app_…), `WHOP_OAUTH_REDIRECT_URI` (same value), optional secret `WHOP_CLIENT_SECRET` | `/api/auth/whop` redirects to Whop's consent |
| A3 | Developer dashboard → app → **Hosting** | Base URL = the preview origin; Experience path, Dashboard path and Discover path as in §3 | as §3 | `WHOP_APP_ENABLED=true`, optional `WHOP_APP_ID` if different from the client id | The experience view shows the orb inside Whop |
| A4 | Developer dashboard → app → **Permissions** → **Add permissions** | Add the permissions in §3 with their justifications; mark them Required | — | — | The install prompt lists them |
| A5 | Developer dashboard → Webhooks | Endpoint `https://<preview-host>/api/webhooks/whop`, the events in §3 | — | secret `WHOP_WEBHOOK_SECRET` (the `ws_…` value, exactly as shown once) | The desk shows "webhook ready"; send a test event and it appears under webhook health |
| A6 | Developer dashboard → API keys | Create a key with the permissions above | — | secret `WHOP_API_KEY` | Reconcile a `mem_` in the desk and it is read back |
| A7 | Vercel (Preview) | Flags in order | `WHOP_ENVIRONMENT=sandbox`, then `WHOP_AUTH_ENABLED=true`, then `WHOP_MEMBERSHIPS_ENABLED=true`, then `WHOP_CHECKOUT_ENABLED=true` | — | The desk's "Checkout waits for" list empties step by step |
| A8 | Install link `https://whop.com/apps/<app_id>/install` | Install on the sandbox business | — | — | The app appears in the whop |
| A9 | — | Run the sandbox test plan in `docs/WHOP_INTEGRATION.md` | — | — | Every step passes |

### B. Production (only after the sandbox passes and you authorize it)

| # | Where | Exact step | Value (non-secret) | Vercel variable (Production scope) | Verify |
|---|---|---|---|---|---|
| B1 | https://whop.com/dashboard/developer → **Create app** (for the **Reflect Me** business `biz_oNXnrK7m1W5jvS`) | Name it ReflectMe and use our own icon | — | `WHOP_CLIENT_ID` (app_…) | — |
| B2 | App → OAuth | Redirect URI | `https://www.reflectme.space/api/auth/whop/callback` | `WHOP_OAUTH_REDIRECT_URI` (same), optional secret `WHOP_CLIENT_SECRET` | The desk shows the redirect URI and no missing entries |
| B3 | App → **Hosting** | Base URL `https://www.reflectme.space`; paths as §3 | as §3 | `WHOP_APP_ENABLED=true` (when you want the app on) | The experience opens inside Whop |
| B4 | App → **Permissions** → **Add permissions** | As §3, each with its own justification | — | — | — |
| B5 | Developer dashboard → Webhooks | `https://www.reflectme.space/api/webhooks/whop`, events §3 | — | secret `WHOP_WEBHOOK_SECRET` | The desk shows the webhook healthy |
| B6 | Developer dashboard → API keys | Key with the permissions above | — | secret `WHOP_API_KEY` | Reconcile works |
| B7 | Vercel (Production) | `WHOP_ENVIRONMENT=production`. The business, product and plan ids default to `biz_oNXnrK7m1W5jvS`, `prod_cMOXeG4z3lwit`, `plan_zE3g5izTwBraE`, `plan_voirT2eb4CbMV` and `plan_Exaa2UteIBvX5` (set them explicitly if you prefer) | as written | `WHOP_ENVIRONMENT`, optional `WHOP_ACCOUNT_ID`, `WHOP_PRODUCT_ID`, `WHOP_*_PLAN_ID` | The desk lists the three plans with their ids |
| B8 | Vercel (Production) | Step 1: `WHOP_AUTH_ENABLED=true`, then redeploy | — | — | "Continue with Whop" appears; signing in with the founder's email is refused |
| B9 | Vercel (Production) | Step 2: `WHOP_MEMBERSHIPS_ENABLED=true`, then redeploy | — | — | Desk: memberships "recognized" |
| B10 | Vercel (Production) | Step 3: `WHOP_CHECKOUT_ENABLED=true`, then redeploy | — | — | Desk: checkout OPEN and "waits for" is empty |
| B11 | Whop business dashboard → Products → Mirror Intelligence → each plan | Step 4: add stock (currently 0). Leave the legacy $29.99 plans hidden and disabled; do not touch the Mirror Entity business | — | — | A test purchase by a tester shows "credited" in the desk |
| B12 | Developer dashboard → app → **Publish app** → **Submit for review** | Only when you decide | — | — | Whop's review email |

- **Optional:** `REPORT_EUR_PER_USD`, a USD→EUR rate you choose, so the finance report computes margins in EUR.
- **Optional:** `WHOP_USER_TOKEN_JWK`, only if Whop announces a new iframe-token key.

---

## 5. Per-member finances

Control Center → Whop desk → **Finances**, from `GET /api/admin/founder/whop/report?days=30`.

- **Per member:** revenue, Whop fees, refunds, net, paid periods, credits granted, taken back and consumed, AI cost, and margin.
- **In total:** MRR, retention (active of ever-paid, renewed at least once, ending, ended) and conversion (checkouts completed of created; linked Whop accounts that pay).
- **AI cost:** the recorded provider cost. Spends without a recorded cost are estimated from the house's 2× rule (1 credit = $0.001; cost = half) and flagged.
- **Currencies:** money is never converted between currencies. The margin in EUR is computed only when `REPORT_EUR_PER_USD` is set.
- **Pricing:** the 2× pricing policy itself is unchanged.
