# Luminous v3 — brief for Z.ai and Claude

**What this is.** A presentation upgrade of the Master Kit that matches the founder's five reference photos (pearl and ivory glass, jade primary actions, champagne gold accents, amethyst for conceptual items, arched-sanctuary artwork). It covers mobile and a wider desktop layout. It supplements `01-guidance/MASTER-PROMPT.md`; where the two differ, the founder's photos set the look and the master prompt still sets the rules (data, auth, billing, provider, accessibility).

## Files
- `luminous-v3.css` — all styling, scoped under `.v3`. Adopt beside existing styles; map tokens to the repo's own theme.
- `preview.html` — offline interactive preview (open directly). Routes: `#create #space #explore #codex #mirror #gather`. All records are sample data and must never be seeded into production.
- `screens/` — real browser renders: mobile 390×844 @2x and desktop 1440×900 for each route.

## Layout contract
- **Mobile (≤899px):** header art band with wordmark, hamburger, notifications; floating five-item tab bar (Mirror, Explore, **Create raised in the centre**, Gather, My Space); one primary action per card; no horizontal overflow (verified 320–1920px, see below).
- **Desktop (≥900px):** 248px rail, wide canvas up to 1180px, art banner headers. At ≥1180px an optional context column (M.E. suggestions, recent activity, resume) appears; M.E. only suggests, the user approves every action.
- Create and My Space share the profile card and a segmented toggle, as in the photos.

## Performance rules (non-negotiable — see the freeze investigation)
No `backdrop-filter`, no large `filter: blur`, no canvas/WebGL, no scroll-linked effects. "Glass" is a translucent gradient, a 1px white edge and layered shadows. Only `transform`/`opacity` animate (one slow float on the Mirror orb, paused when the page is hidden and off under reduced motion). Artwork is static, lazy-loaded WebP; active chat should drop the hero art and stay quiet. Run the repo's stress and regression gates before and after adopting any of this.

## Deliberate departures from the Master Prompt (founder's photos win; confirm in review)
- Serif (Cormorant Garamond / Crimson fallback) is used for card titles, tab labels and chat text, wider than "selective". Display wordmark uses Cinzel, which the app already loads.
- Wide-tracked uppercase appears only on the wordmark, kickers and section labels.
- Tab labels show beside icons at 15.5px; targets are ≥44px.

## Content honesty
- The photo's Codex sample presented a speculative civilization under a "Verified" label. This kit uses neutral "Sample Entry" placeholders and keeps the three evidence labels (Verified · Hypothesis · Speculative) visible. Production must show each record's real label, source and authorship; never mark speculation as verified.
- Codex entries need real artwork; the kit only reuses its existing images as placeholders.
- Use "M.E." wording per the master prompt; keep the automated-assistant disclosure.

## Verification done on this kit (preview only, not the app)
- Chromium: zero page errors; no document horizontal overflow on all six routes at 320, 360, 390, 430, 600, 768, 899, 900, 1024, 1180, 1440, 1920px.
- NOT done: Safari/Firefox, real phones, keyboard-open Mirror, screen-reader pass, formal contrast audit, performance profiling of the integrated app. Fonts are not bundled (Cormorant Garamond and Cinzel must be self-hosted; fallbacks render in the screenshots).

## Integration order
1. Read-only inventory of routes and features (master prompt §1). 2. Add the CSS behind a flag. 3. Shell + Mirror first, keeping existing streaming, voice and persistence. 4. Explore/Codex, Gather, Create, My Space. 5. Parity map, tests, screenshots, rollback. Z.ai keeps the M.E. provider contract untouched.
