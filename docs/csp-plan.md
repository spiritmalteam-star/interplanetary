# Content-Security-Policy — verification and staged enforcement

Status 2026-12-05 (CLAUDE-42, PR #84). Principle: **a stricter policy is enforced only after compatibility is demonstrated** — by a
probe on a real build, by reading the code for what the browser could be asked to load, and (for what neither can reach) by
real-traffic reports.

## What ships

| Header | Value | Mode |
| --- | --- | --- |
| `Content-Security-Policy` | `object-src 'none'; base-uri 'self'; form-action 'self'; frame-ancestors 'self'` | **enforced** (new in PR #84) |
| `Content-Security-Policy-Report-Only` | policy A: `default-src 'self'; script-src 'self' 'unsafe-inline' 'unsafe-eval'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob: https:; font-src 'self' data:; connect-src 'self' ws: wss: https://api.stripe.com; frame-src 'self' https://js.stripe.com https://hooks.stripe.com; media-src 'self' blob: data:; worker-src 'self' blob:; …structural…` → reports to `/api/csp-report?p=eval` | report only (since ZAI-25) |
| | policy B: the same **without `'unsafe-eval'`** → `/api/csp-report?p=noeval` | report only (new) |

## Evidence that the enforced directives are safe

1. **Probe** (`qa/csp_probe.py`, workflow `csp-probe.yml`; 24 routes + all 11 mosaic rooms + corner controls + house sheet, at 390 px touch and 1440 px, on the PR build): `enforced_violations: 0`, `page_errors: []`. Re-run on every commit that touches `next.config.ts`.
2. **Reading the code** — there is nothing for the four directives to refuse: no `<object>`, `<embed>`, `<base>` or `<iframe>` anywhere in `src`; no `<form action=…>` / `method=…` (every form is handled in JS); payments and portals leave the page by `window.location.href = data.url` (a navigation, which `form-action` does not govern); Google sign-in is `window.location.href = /api/auth/google…`.
3. `frame-ancestors 'self'` matches the `X-Frame-Options: SAMEORIGIN` that already shipped.

## Evidence for the next step (dropping `'unsafe-eval'`) — demonstrated on what the probe reaches

- The same probe: **0 violations under policy B** (no `unsafe-eval`) across the same 24 routes and 11 rooms at both sizes; no `eval` / `new Function` anywhere in `src` (grep).
- Client reach, by static reading: no client-side `fetch`/`EventSource`/`WebSocket`/`Audio`/`Worker` to an external host; no external `<script>`, `<img>`, `<link>`, `<audio>`, `<video>` in components; fonts are now our own files (`font_request_hosts` = our host only). Music audio is served same-origin (`/api/music-audio/…`, `/api/light-codes/audio`; the provider's URL is mirrored server-side), so `media-src 'self' blob: data:` and `connect-src 'self'` hold for playback and the quality analyser.
- The two Stripe allowances (`js.stripe.com`, `api.stripe.com`, `hooks.stripe.com`) are **unused today**: checkout is a redirect, Stripe.js is not loaded. They are kept only so a future embedded flow does not break; they can be removed.

## What is NOT demonstrated (why the full policy is still Report-Only)

- Paths a headless probe cannot or must not exercise: a live-mode payment round trip, a Google OAuth round trip, file uploads, real music/book/video generation (the probe never sends a message), long sessions, every browser (the probe is Chromium; Safari/Firefox treat some directives differently, e.g. `form-action` on redirects).
- `style-src 'unsafe-inline'` is required by the app (inline styles throughout) — removing it is a separate, large piece of work (nonces force dynamic rendering of every page; hashes cannot cover runtime styles).
- `script-src 'unsafe-inline'` is required by Next's inline bootstrap scripts without a nonce. A nonce/`strict-dynamic` policy would make every page dynamic (no static optimisation) — **not pursued**.

## Staged plan (each stage has its own go / no-go)

| Stage | Change | Go when | State |
| --- | --- | --- | --- |
| 0 | Report-Only trial (policy A) | — | shipped since ZAI-25 |
| 1 | Enforce structural directives; add policy B to the trial | probe: 0 violations; code reading above | **PR #84 — merge pending** |
| 2 | **Durable harvest** of real reports | Hobby keeps **1 hour** of runtime logs, so reports are lost before anyone reads them. Options, none applied: (a) a log drain (needs a plan that offers drains); (b) a tiny aggregated counter written by `/api/csp-report` — it would need a store; `PlatformConfig` also holds the prices/packs, so I did **not** put it there, and a new table needs a schema change; (c) a scheduled task that samples runtime logs every ~30 min for a week and keeps the distinct rows. **Founder choice.** | a week of reports with policy B showing nothing but known noise | not started |
| 3 | Enforce policy B's `script-src` (no `unsafe-eval`) | stage 2 clean; probe re-run on the release build | not before stage 2 |
| 4 | Tighten `img-src https:` / `connect-src` to the real hosts | stage 2 names them | optional |
| — | Remove the unused Stripe allowances | only if no embedded flow is planned | optional |

Reading a report: `disposition: "report"` + `?p=noeval` means *policy B would have blocked it*; any `enforce` row is a **real breakage** and must be empty.
