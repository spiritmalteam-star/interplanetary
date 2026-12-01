# CHATGPT-01 — Interactive Vessel preview handoff

Base: 5d88827ec0fc14e75258759d40a287f69bbb728e
Branch: agent/chatgpt/vessel-preview

An isolated /vessel-preview route demonstrates the existing validated eight-kind
renderer in Manifest and Invent samples. Selection, slider and colour changes
drive a local SVG concept. Browser storage uses the canonical vessel store.
Contextual actions prepare a copyable continuation draft; no provider is invoked.
The route is marked noindex and is not linked from the normal navigation.
The sample copy is English only.

No modifications to the shared renderer/spec/store, BranchCanopy, transmission
route, prompts, provider selection, authentication, billing, database or
existing rooms. No new dependencies. Z.ai remains the live feeder.

This is a preview, not ZAI-38 integration or live M.E. generation. The reported
ZAI-38 commit 2fc0dc14 could not be fetched from GitHub; obtain the actual patch
and reconcile it with PR #45. Claude retains responsibility for that integration.

Verification still required: CI TypeScript, lint, build, Vercel preview; desktop
and mobile checks for both tabs, controls, persisted slider/card/palette choices,
continuation copy and absence of sideways scrolling. No browser or build was run
by ChatGPT before opening this review. Do not merge until verified.
