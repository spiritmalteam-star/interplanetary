# QA evidence storage

Where verification evidence (screenshots, probe JSON, server logs) lives, why, and what to change next.

## Today

| Store | What | Reach |
| --- | --- | --- |
| `qa-captures` branch, `runs/<label>/` | every capture of every `chat-verify`, `visual-capture`, `prod-capture` run | browsable on GitHub by anyone with repo access, permanent |
| Workflow artifact (30 days) | the full capture set of the same run (`chat-verify`, `prod-capture` since 2026-12-05; `visual-capture` already) | one zip per run, needs a GitHub login, expires |

Measured on 2026-12-05: `qa-captures` has 114 run folders, 14,356 files and **about 11 GB at its tip**; the whole
repository is about 7 GB on GitHub (PNG does not compress). Every QA run does `git fetch origin qa-captures`, so every
run downloads that history, and Vercel's Git integration cloned the same history (~6 min) before failing on the
branch — which is why the branch is now excluded from Vercel (see below).

## Vercel

`qa-captures` carries no application, so a Vercel build can only fail (`NEXT_NO_VERSION`). The branch's own root
`vercel.json` sets `git.deploymentEnabled: false` (Vercel reads the file from the commit being pushed, so it has to live
on that branch). All three publishing workflows re-write that file on every QA commit, so it survives future commits and
a re-created branch. Application branches, PR previews and production keep deploying and failing visibly.

## Recommendation (not applied — it would delete evidence)

Keep both, but stop growing the branch without bound:

1. **Artifacts are the long-term store for bulk evidence.** 30 days is enough for review-and-merge; raise
   `retention-days` (max 90) for release candidates. Cheap, no repository growth, already uploaded.
2. **The branch is the index.** Keep only what a reviewer (or another agent) needs to open from a link: the latest run
   per PR plus anything cited in a handoff. Everything else can be pruned.
3. **Prune by orphaning, never by force-pushing `main`.** When the founder agrees: export the older runs as a release
   asset or zip, then re-create `qa-captures` as an orphan containing the guard files plus the runs to keep, and
   force-push **that branch only**. Do not do this without the founder's word; it is the one irreversible step.
4. Make the probes' JSON (small) the committed evidence and keep PNGs in artifacts where the JSON can link to them.

Accessibility trade-off: artifacts need a GitHub login and expire; the branch is browsable and permanent. Keeping the
latest run per PR on the branch preserves the "open a commit and look" workflow reviewers and GPT already use.

## Migration plan (2026-12-05, founder directive) — nothing below deletes or rewrites anything until you say so

The goal: stop the `qa-captures` branch from growing without bound while losing no evidence and keeping the
"open a commit and look" workflow. Four phases; **only Phase 0 and 1 are in place. Phases 2–3 are yours to approve.**

| Phase | What | Irreversible? | Status |
| --- | --- | --- | --- |
| 0 | **Inventory.** `evidence-index.yml` (manual) builds a ledger of the whole branch from GitHub's tree API — one call, sizes included, **no clone and no blob download** (a blobless clone is not enough: `git ls-tree -l` fetches every blob to read its size, which is the whole 11 GB; the first attempt of this job did exactly that and was cancelled): `manifest.tsv` (path, blob SHA-1, bytes) + `index.json` (per-run files/bytes/images/JSON, newest/oldest, largest). A copy is *verified* when `qa/evidence_index.py verify` finds every ledger SHA in it. | no | built; run it, keep the artifact (90 days) |
| 1 | **Stop the growth.** New bulk captures go to workflow artifacts (already true for chat-verify, prod-capture, visual-capture: 30 days, raise to 90 for release candidates) and the branch receives only the small JSON + the handful of images cited in a handoff. Probes added since 2026-12-05 (profile, csp, evidence-index) already follow this: artifact only. | no | in place for new probes; the three older publishers still push PNGs to the branch — switch them after you approve the policy |
| 2 | **Preserve.** Copy the whole history somewhere durable and prove it: (a) `git bundle` of `qa-captures` split by era, attached to GitHub Release assets (2 GiB each), or (b) a mirror into a private archive repository. Then run `verify` against the copy — every ledger SHA must be present. Keep the original untouched. | no | needs your choice of (a) or (b) and a private place for it |
| 3 | **Compact.** Only after Phase 2 verifies and you approve in writing: re-create `qa-captures` as an orphan branch holding the guard files + the runs to keep (latest per PR, anything cited), force-push **that branch only** (never `main`, never a release branch). The old objects stay in the archive. | **yes** | not started; not to be done without your approval |

Why not "just delete old runs": a git branch keeps every blob in history, so deleting files does not shrink the
repository (and GitHub keeps the objects reachable from the old tip until a re-create). Only a re-created orphan branch
(Phase 3) reduces the clone size, which is why preservation (Phase 2) has to be proven first.

What the probes already emit as small JSON (the evidence worth keeping on the branch): `profile.json`, `csp.json`,
`auth_e2e` results, `observatory`/`codex`/`seo`/`perf` summaries. The PNGs they refer to are the bulk.

## Phase 0 result (2026-12-05, workflow run 47520081852 and later)

Read-only inventory of `qa-captures` through GitHub's tree API, one recursive call per run folder (one call for the whole branch returns a broken body): **118 run folders, 16,627 files, 13.63 GB; 10,273 distinct files, 8.76 GB** (identical screenshots are one blob in git); 99.8 % of the bytes are images. The largest runs are ≈717 MB each (693 files). The manifest (`manifest.tsv`: path, blob SHA, bytes) and `index.json` are the run's workflow artifact (kept 90 days). Nothing was downloaded, deleted or rewritten. The self-check compares distinct blob ids in the ledger with distinct blob ids in the listing (equal: 10,273).
