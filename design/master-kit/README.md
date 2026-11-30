# ReflectMe — Quiet Intelligence master kit

## NEW — Luminous v3 (start with `07-luminous-v3/LUMINOUS-V3-BRIEF.md`)
Photo-matched mobile + desktop look: `07-luminous-v3/preview.html`, `luminous-v3.css`, and screenshots in `07-luminous-v3/screens/`. It supplements the master prompt below.

## Start here
1. Give the entire extracted folder to Claude and Z.ai, not just the screenshots.
2. Read `01-guidance/MASTER-PROMPT.md` first. It is the implementation directive; `FEATURE-PRESERVATION.csv` is a starting checklist, not a repository audit.
3. Open `05-preview/index.html` locally in a browser; click the navigation and use the sample composer. `05-preview/gallery.html` shows all individual assets. The preview works offline after extraction, with no provider or network calls.
4. Use `03-assets/icons/` and `artwork/` in code; the button/field SVGs are design references, never substitutes for accessible controls. `02-design-tokens/` and `04-frontend/` contain reusable starter code. `05-preview/screens/` has separate mobile/desktop screenshots. `06-reference/` contains earlier concept art, not binding implementation or verified facts.

## Boundaries
This is a self-contained frontend design prototype, not the production app or a repository patch. No live app source, database or account was accessed or changed. Preview labels, example records, project progress and stats are illustrative; never seed them into production. The original artwork references may contain older naming or inaccurate sample labels; use the master prompt's M.E. naming and provenance rules instead. The independent HTML preview uses real native controls and responsive CSS; some actions open a labelled placeholder dialog rather than performing real work. TSX components need integration/build tests in your existing project. No fonts or proprietary dependencies are bundled. Keep all current capabilities, data, auth, billing, source attribution and provider contracts. Use version control and staged acceptance.
