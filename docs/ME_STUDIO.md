# M.E. Studio: the founders' Claude connector

Founder request, 2026-12-24: let Claude use every world of reflectme.space for content and ads without going around login or payment.

## Who
- **Founder:** gentikoltraka28@gmail.com. Google session, ADMIN role, Google identity bound.
- **Co-founders:** `COFOUNDER_EMAILS`, default `spiritmalteam@gmail.com`.
  - Google session only.
  - Every world and door open, no credits drawn (usage still recorded at cost).
  - No founder console, admin routes, finances or settings: `isFounderSession`, `isAdminRequest` and `isKeeperFree` are unchanged.

## Connect (once, in claude.ai)
1. Settings → Connectors → Add custom connector.
2. URL: `https://www.reflectme.space/api/studio/mcp`.
3. Sign in with Google on reflectme.space and press **Allow**.

## Tools
- `list_worlds`
- `ask_world`: 11 worlds through `/api/mirror-scope`. Quantum maps to ParticleX.
- `codex_search` and `codex_profile`
- `speak_with_civilisation`: through `/api/codex-chat`
- `illustrate`: through `/api/mirror/illustrate`
- `start_mini_book`, `continue_mini_book`, `read_mini_book`: a 3–20 minute story written by the Book's own loom (`/api/dream-book`)
  - kept in a private `ProcessJob` row (kind `studio-book`), left out of `/api/processes`, never on a shelf
- `narrate`: the Book's Reader voice through `/api/tts`, returned as MP3
- `paint_scene`: one full-size picture through `/api/studio/paint` (founders only)

Every tool walks the website's own route as the connected person, so all its laws and meters apply.

Daily limits per person: 200 answers, 25 paintings and 120 readings. Every one of them is a real Gemini cost on the house's key.

## Security
- **OAuth 2.1:**
  - dynamic client registration, limited to Claude's callbacks `https://claude.ai|claude.com/api/mcp/auth_callback`
  - PKCE S256 required
  - HMAC-signed, typed passes: code 5 min, access 1 h, refresh 30 days
  - no table holds them
- **Revocation:**
  - Every pass carries the user's session version, so **sign out everywhere disconnects Claude**.
  - Losing the role or the Google binding ends it at the next call.
- **Kill switch:** `ME_STUDIO_ENABLED=true` turns it on. Anything else turns it off.
- **Discovery:** `/.well-known/oauth-authorization-server` and `/.well-known/oauth-protected-resource/api/studio/mcp` are rewrites to `/api/studio/oauth/{metadata,resource}`.
