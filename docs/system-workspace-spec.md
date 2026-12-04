# System — a dedicated desktop intelligence workspace (specification)

Status: **specification only. The fragment stays inactive until the real mechanism is built and verified.** No simulated or placeholder functionality is ever shown as working.

## Purpose
HyperX discovers, investigates and challenges knowledge. Fusion connects disciplines and perspectives into a coherent synthesis. **System analyses, models and improves complex human organisations and institutions.** The three complement each other and share no controls.

Domains: political and governmental systems; public institutions and governance; corporate structures; economic and resource-distribution models; education and social systems; organisational cooperation; long-term societal development.

## Capabilities (each is a tool plate with its own function)
1. **System map** — the actors, rules, flows (money, authority, information) and feedback loops of the organisation the visitor describes. Output: a structured map (nodes, relations, loops) rendered as real HTML/SVG, editable by the visitor.
2. **Stakeholders** — who gains, who bears cost, who holds veto or information; power and dependency, stated per stakeholder, with the basis for each claim.
3. **Alternative structures** — at least two genuinely different designs for the same purpose, each with its trade-offs.
4. **Scenarios** — what could follow from a change under stated assumptions. Every scenario is labelled **Scenario (assumption-driven)**, lists its assumptions and what would falsify it. Never presented as prediction.
5. **Inefficiencies** — where the map shows delay, duplication, perverse incentive or unaccountable power, each tied to the part of the map it comes from.
6. **Policy comparison** — options side by side on the visitor's own criteria; evidence shown next to each claim.
7. **Risk analysis** — failure modes, who is exposed, early indicators, mitigations.
8. **Reform proposals** — constructive, incremental where possible, each with prerequisites, costs, who must agree, and how to tell if it is working.

## Principles (enforced in the prompts, the UI labels and the verification)
- **Political neutrality.** No party or candidate advocacy. Contested questions show the strongest versions of the main positions side by side; the visitor chooses which perspectives to open, one at a time or together.
- **Evidence vs speculation.** Every statement carries a visible tag: `[Established]`, `[Contested]`, `[Model]`, `[Speculation]`. Sources are named only when known to exist; otherwise it says so plainly.
- **Multiple perspectives, independently.** A perspective switch (e.g. market, public-sector, community, institutional-design lenses) re-reads the same map; perspectives are never blended without the visitor asking.
- **No private data.** Nothing is shared or stored across categories unless the visitor explicitly chooses it (same rule as Fusion).
- **Humility.** Real institutions are complicated; the workspace asks what is missing before concluding.

## Mechanism (what must exist before activation)
- A real route/bridge for System requests built on the existing `/api/transmission` stream (no invented backend), with a System-specific prompt contract per tool and the tag vocabulary above.
- A structured output parser for the map and stakeholder tables, tested with fixtures (valid, malformed, long, Albanian and English).
- Persisted per-visitor maps through the existing journey memory only.
- A neutrality/evidence test-suite: a fixed set of contested prompts must yield multi-perspective output with tags; failures block activation.

## Interface (desktop workspace, >= 1200px, fine pointer; reading-first on narrower screens)
- Own geometry: a wide map plate (the visitor's system) with a stakeholder strip and a lower comparison/scenario plate; tools as large faceted fragments from the supplied System art, bound to the eight capabilities above. Does not reuse the HyperX three-column template.
- Adaptive crystal mechanism for the rim; content leads; 44px targets; native scroll; keyboard-safe composer.
- Acoustic: grounded, neutral voice (`system` in `KIT_VOICE`).

## Activation gate
All of: mechanism built, neutrality/evidence tests green, 8-width + real-tap probe green, founder approves the rendered result. Until then the supplied System art is not shown.
