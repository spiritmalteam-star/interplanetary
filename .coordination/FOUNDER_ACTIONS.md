# Founder action register
Single list of everything only the founder can do. **Never put a secret in GitHub, chat or a file** — secrets live only in the places named below. Last updated 2026-12-03 (Claude).

| # | Action | Where to configure | Why | Costs money? |
|---|---|---|---|---|
| 1 | **Activate Gemini as primary** (Z.ai stays fallback): set `LLM_PRIMARY=gemini` and `GEMINI_TEXT_MODEL=gemini-3.5-flash`. `GEMINI_API_KEY` is already carried. Optional rungs: `GEMINI_LIGHT_MODEL=gemini-3.1-flash-lite` (live miniature, tiny replies), `GEMINI_DEEP_MODEL` (HyperX; see note), `GEMINI_FALLBACK_MODEL`. Redeploy after saving. | Vercel → Project → Settings → Environment Variables → Production | Without it Z.ai keeps answering exactly as before. Off-by-default is deliberate. | Yes — Gemini bills per token (below). Z.ai Lite fallback is already paid. |
| 2 | **Record provider prices** so margin is verified, not estimated: provider `gemini`, one row per model, USD per 1M tokens. | Founder desk → price registry (insert-only, versioned) | Cost per feature and the 2× target cannot be computed without them. | No |
| 3 | **Credins Bank e-commerce**: obtain the official merchant documentation, API credentials, sandbox access, callback/IP allow-list and refund/dispute rules. | Credins merchant onboarding (outside the repo); credentials later in Vercel env | I will not invent endpoints. Live charging stays OFF until sandbox tests, backups and security review pass. | Possibly (bank setup / per-transaction fees — ask Credins) |
| 4 | **Email verification**: create a Resend account, verify the sending domain, set `RESEND_API_KEY` (and `APP_URL=https://www.reflectme.space`). | Resend dashboard; Vercel env | Registration letters and verification links only send when the messenger stands. | Resend has a free tier; check its current limits |
| 5 | **Production database backups**: add GitHub secrets `PRODUCTION_DATABASE_URL` and `BACKUP_PASSPHRASE`. | GitHub → Repo → Settings → Secrets and variables → Actions | Needed before any live money or irreversible migration. | Storage only |
| 6 | **Refund policy review**: approve or change the proportional recovery policy (default OFF). | Founder desk → refunds | Policy is a founder decision. | No |
| 7 | *(optional)* `STRIPE_READONLY_KEY` | Vercel env | Real Stripe fees in reconciliation. Stripe is not mandatory. | No |
| 8 | Confirm jurisdiction and provider-sandbox payment credentials | — | Compliance for Albania | — |

## Verified Gemini facts (read from ai.google.dev on 2026-12-03)
Standard tier, USD per 1M tokens (input / output):
- `gemini-3.5-flash` — stable — $1.50 / $9.00 (page: "our most intelligent model built for speed")
- `gemini-3.1-flash-lite` — stable — $0.25 / $1.50 (page: "most cost-efficient")
- `gemini-3.1-pro-preview` — **preview** — $2.00 / $12.00 up to 200k tokens, $4.00 / $18.00 above
- `gemini-2.5-pro` — stable — $1.25 / $10.00 up to 200k; `gemini-2.5-flash` — $0.30 / $2.50; `gemini-2.5-flash-lite` — $0.10 / $0.40
- OpenAI-compatible base URL: `https://generativelanguage.googleapis.com/v1beta/openai/`, streaming supported (page says the OpenAI-library support is still in beta).
- Google's docs also mention newer models (`gemini-4-argon`, `gemini-3.8-flash`, `gemini-3.6-flash`). I did **not** verify their prices or OpenAI-compat behaviour, and Argon's migration notes (temperature ignored, larger output budget, its own interactions flow) mean it should not be switched on blindly. Pricing pages disagree on what is "latest" — re-check before choosing a deep rung.
- Recommended start: standard `gemini-3.5-flash`, light `gemini-3.1-flash-lite`, deep unset (uses standard) until a stable deep model and its price are confirmed.
