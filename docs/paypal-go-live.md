# PayPal: going live (founder runbook)

Nothing in this document is switched on by code. Live money starts only when the founder sets the variables below in
Vercel **and** approves the deployment.

## 1. Merchant eligibility (Albania): check this first, in your own PayPal Business account

What PayPal's own Albania agreements say (checked 2026-12-17):

- Albania is listed among PayPal's **"Receive Funds and Automatic Transfer"** countries
  (paypal.com/al/legalhub/recpymt-full). Its terms:
  - To receive payments, the account must link a **US bank account or a Visa credit card**.
  - Received payments sit in an **initial 30-day hold** (pending balance) before release.
  - Balances are **transferred out automatically** each period: free to a US bank, **$5 per transfer** to a Visa card
    (Visa limits: $500 per day manual, $10,000 per transfer automatic).
  - Fees: the standard rate is 4.9% + a fixed fee. The reduced "merchant rate" **excludes Albania**, whose fees follow
    the User Agreement.
- Third-party reports conflict: some say receiving works and settles in USD, others say it is not possible. Only your
  account can answer.

Before going live, log in to the **Kind X PayPal Business account** (paypal.com) and confirm:

1. Account settings show that the account **can receive payments**, with a US bank account or Visa card linked as PayPal
   requires.
2. **EUR**: our prices are in EUR. Check the payment receiving preferences. If PayPal is set to ask before accepting
   another currency, captures arrive as `PENDING` (reason `RECEIVING_PREFERENCE_MANDATES_MANUAL_ACTION`). The site will
   **not** credit them until they complete; the monitor lists them. Set it to accept and convert automatically, or change
   the price currency.
3. Under Apps & Credentials, **Live REST API** credentials can be created, and the account can use Checkout (Orders v2)
   and Subscriptions.

If any of these fail, stay in sandbox and consider another processor before launch.

## 2. Environment variables (Vercel → Settings → Environment Variables, Production only)

| Name | Sandbox (now) | Live |
|---|---|---|
| `PAYMENTS_V2_MODE` | `sandbox` | `live` |
| `PAYPAL_MODE` | `sandbox` | `live` |
| `PAYPAL_ENV` | unset (or `sandbox`) | **delete it**, or set `live`. It must never disagree with `PAYPAL_MODE` |
| `PAYPAL_CLIENT_ID` / `PAYPAL_CLIENT_SECRET` | sandbox keys | leave them; **live never reads these names** |
| `PAYPAL_LIVE_CLIENT_ID` / `PAYPAL_LIVE_CLIENT_SECRET` | not needed | the **live** REST app keys (mark them *Sensitive*) |
| `PAYPAL_LIVE_APPROVED` | not needed | `true`: your explicit approval |
| `PAYPAL_LIVE_WEBHOOK_ID` / `PAYPAL_LIVE_MERCHANT_ID` | not needed | optional; **Connect PayPal** finds and stores both |
| `PAYPAL_PAYMENTS_ENABLED` / `PAYPAL_MEMBERSHIPS_ENABLED` | `true` | `true` |
| `PAYPAL_SANDBOX_OPEN` | `true` (anyone may test) | **delete it** |
| `PAYPAL_SANDBOX_TESTERS` | your email | may stay (ignored in live) |

The monitor's checklist turns every line green only when these agree. The switch is all or nothing: the checkout, the
capture, the webhook, memberships and refunds all read the same mode and keys.

## 3. Webhook

- Endpoint: **`https://www.reflectme.space/api/webhooks/paypal`**. The apex `reflectme.space` answers with a 308
  redirect, and PayPal does not follow redirects. **Connect PayPal** now detects the redirect and registers the final
  address.
- Events: checkout approved, capture completed / pending / denied / refunded / reversed, sale completed / refunded /
  reversed, subscription lifecycle, and disputes (created / updated / resolved). **Connect PayPal** creates or updates
  the webhook with all of them. Press it once after each deploy that adds events.
- Every event's signature is verified with PayPal (`verify-webhook-signature`) before anything is read. Unverified
  events are refused with 400.

## 4. End-to-end tests (sandbox, before going live)

Run them on the live site while it is still in sandbox mode, with a PayPal **sandbox buyer** account
(developer.paypal.com → Sandbox accounts). After each step, check **Founder → Payments monitor**.

1. **Normal top-up**: buy €4.99, approve, and return. Expect the "Payment successful" screen, +399 credits, the receipt
   email with the PDF attached, the purchase showing *Paid · credits added*, and an audit row `purchase_credited` via
   `return`.
2. **Closed tab**: buy, approve on PayPal, and close the tab before it returns. Within a minute the webhook
   (`CHECKOUT.ORDER.APPROVED`) captures it. Expect the credits once and the audit row via `webhook`.
3. **Double return**: reload the return link. Expect "already added" and no second credit.
4. **Declined card**: use a sandbox card that declines. Expect nothing credited and the purchase shown as *Not
   completed*.
5. **Refund**: request a refund in Purchases, then approve it in the founder desk. Expect the PayPal refund, the unused
   credits taken back once, the refund email, and the purchase shown as *Refunded*.
6. **Dispute**: open a dispute from the sandbox buyer's PayPal account, then resolve it in the buyer's favour from the
   seller side. Expect the purchase shown as *disputed*, then *reversed*, with the credit recovery made once.
7. **Membership**: subscribe to Explorer. Expect the credits on `PAYMENT.SALE.COMPLETED`, plus a receipt.
8. **Monitor**: confirm there are no failed events and no attention items left over.

## 5. Switching to live (after your approval)

1. Set the live variables (section 2). Leave `PAYPAL_LIVE_APPROVED` for last.
2. Press **Connect PayPal**. Check that the monitor shows the webhook URL as `www`, with every event present.
3. Make one real €4.99 purchase yourself, then refund it. Check the receipt and the refund email.
4. Watch the monitor for 24 hours.

**Sandbox credits:** credits bought with sandbox play money while `PAYPAL_SANDBOX_OPEN=true` are real credits in the
production database. The monitor counts them. Decide whether they stay before announcing live payments.
