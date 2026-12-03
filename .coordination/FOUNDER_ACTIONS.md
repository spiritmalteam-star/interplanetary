# Founder action register
Single list of everything only the founder can do. **Never put a secret in GitHub, chat or a file** — secrets live only in the places named below. Last updated 2026-12-03 (Claude).

| # | Action | Where to configure | Why | Costs money? |
|---|---|---|---|---|
| 1 | **Activate Gemini** (Z.ai stays fallback): set `LLM_PRIMARY=gemini` in Vercel and redeploy. `GEMINI_API_KEY` is already carried. The model allocation you authorized is built in: `gemini-3.1-flash-lite` for Mirror (and Prime's ordinary talk) and Akashic; `gemini-3.5-flash` for HyperX, Books, Invent, Quantum, HealX and Manifest; every other workspace keeps Z.ai. Optional overrides if Google renames a rung: `GEMINI_LITE_MODEL`, `GEMINI_FLASH_MODEL`. | Vercel → Project → Settings → Environment Variables → Production | Without the switch Z.ai keeps answering exactly as before. | Yes — Gemini bills per token (below); mandatory for Gemini to answer |
| 2 | **Record provider prices** so margin is verified, not estimated: provider `gemini`, one row per model, USD per 1M tokens. | Founder desk → price registry (insert-only, versioned) | Cost per feature and the 2× target cannot be computed without them. | No |
| 3 | **Credins Bank e-commerce**: obtain the official merchant documentation, API credentials, sandbox access, callback/IP allow-list and refund/dispute rules. | Credins merchant onboarding (outside the repo); credentials later in Vercel env | I will not invent endpoints. Live charging stays OFF until sandbox tests, backups and security review pass. | Possibly (bank setup / per-transaction fees — ask Credins) |
| 4 | **Email verification**: create a Resend account, verify the sending domain, set `RESEND_API_KEY` (and `APP_URL=https://www.reflectme.space`). | Resend dashboard; Vercel env | Registration letters and verification links only send when the messenger stands. | Resend has a free tier; check its current limits |
| 5 | **Production database backups**: add GitHub secrets `PRODUCTION_DATABASE_URL` and `BACKUP_PASSPHRASE`. | GitHub → Repo → Settings → Secrets and variables → Actions | Needed before any live money or irreversible migration. | Storage only |
| 6 | **Refund policy review**: approve or change the proportional recovery policy (default OFF). | Founder desk → refunds | Policy is a founder decision. | No |
| 7 | *(optional)* `STRIPE_READONLY_KEY` | Vercel env | Real Stripe fees in reconciliation. Stripe is not mandatory. | No |
| 8 | Confirm jurisdiction and provider-sandbox payment credentials | — | Compliance for Albania | — |
| 9 | **Akashic spending caps** (free for users, bounded for the house). Safe defaults already apply: 60 requests per visitor per day; 2,000 requests/day and 40,000/month for everyone; $3/day and $60/month estimated provider spend; unknown cost counted at an assumed $0.003 per request (never as free). Change any number by writing JSON to the PlatformConfig key `akashic_policy` (fields: `perUserDaily`, `dailyRequestsCap`, `monthlyRequestsCap`, `dailyBudgetMicro`, `monthlyBudgetMicro`, `assumedCostPerRequestMicro`; money in micro-USD). | Founder desk → platform config (or database `PlatformConfig`) | Public operation is never unbounded. | The caps limit spend; Akashic's own provider cost is founder-funded |

## Verified Gemini facts (read from ai.google.dev on 2026-12-03)
Standard tier, USD per 1M tokens (input / output):
- `gemini-3.5-flash` — stable — $1.50 / $9.00 (page: "our most intelligent model built for speed")
- `gemini-3.1-flash-lite` — stable — $0.25 / $1.50 (page: "most cost-efficient")
- `gemini-3.1-pro-preview` — **preview** — $2.00 / $12.00 up to 200k tokens, $4.00 / $18.00 above
- `gemini-2.5-pro` — stable — $1.25 / $10.00 up to 200k; `gemini-2.5-flash` — $0.30 / $2.50; `gemini-2.5-flash-lite` — $0.10 / $0.40
- OpenAI-compatible base URL: `https://generativelanguage.googleapis.com/v1beta/openai/`, streaming supported (page says the OpenAI-library support is still in beta).
- Google's docs also mention newer models (`gemini-4-argon`, `gemini-3.8-flash`, `gemini-3.6-flash`). I did **not** verify their prices or OpenAI-compat behaviour, and Argon's migration notes (temperature ignored, larger output budget, its own interactions flow) mean it should not be switched on blindly. Pricing pages disagree on what is "latest" — re-check before choosing a deep rung.
- Allocation is fixed by your directive of 3 Dec 2026 (see row 1). Prices above match the figures you quoted; they were re-read from ai.google.dev, but record them in the price registry before relying on margin numbers.

| 10 | **Fix `PRODUCTION_DATABASE_URL` secret** (2026-12-03): the first verified backup runs reached the secret but its value is not a Postgres connection string (no `postgresql://` scheme, no `user@host`). Re-enter the full URL, e.g. `postgresql://USER:PASSWORD@HOST:5432/DBNAME?sslmode=require`, from your database provider (a read-only role is enough). Do not paste it anywhere but the GitHub secret box. Then re-run **Actions → DB backup (daily)**. | GitHub → Repo → Settings → Secrets and variables → Actions | Blocks backup, restore drill, and commercial activation |
