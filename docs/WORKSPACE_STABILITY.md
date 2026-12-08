# Workspace Stability — Root Cause and Operating Procedure

> Status: living document. Written 2026-12-08 after the second full workspace reset.

## What happened (evidence-based)

1. **The workspace loses uncommitted files between sessions.**
   Between the 2026-12-07 session (ended ~11:48, everything verified working) and
   the 2026-12-08 session, the project directory was restored to its last COMMITTED
   state (`git HEAD = c873b47`, dated content from 2026-10-20). Every uncommitted
   source file vanished — 576 files that the running site imported were simply gone
   (`StreamReveal.tsx`, `speak-client.ts`, `LivingNetwork.tsx`, the whole
   `crystal-worlds` support tree, public asset directories, …). Nothing in the
   sandbox deleted them by name: the platform itself materializes the workspace
   from the git commit on session start (and from a partial snapshot of files it
   kept). This is the process responsible for "resetting HEAD and modifying the
   workspace".

2. **The recovery source was `/tmp/my-project`** — an out-of-tree full copy of the
   project (mtime 2026-12-07 11:48, i.e. the END of the previous session, four
   minutes after Claude's copy-review commit `d03b686b` was landed on main).
   576 missing files were restored from it, and 117 files whose workspace copies
   had been reverted to old git-HEAD versions were replaced by the newer backup
   versions.

3. **Memory instability (OOM)**: the sandbox has ~4 GB. `next-server` reaches
   ~2.0–2.4 GB RSS when compiling the heavy routes while a test browser holds its
   own share, and the kernel OOM-kills it (dmesg: `Out of memory: Killed process …
   (next-server)`). Two dev-server deaths were observed in one session; both
   followed heavy parallel compiles.

## The standing procedure (every session, in order)

1. **Commit early, commit often.** Anything not committed is not assumed to exist
   tomorrow. End every verified work step with a commit on the session branch.
2. **Keep the out-of-tree copy fresh.** After significant verified work, refresh
   the out-of-tree backup (outside the reset's reach):
   `rsync -a --delete --exclude node_modules --exclude .next --exclude .git /home/z/my-project/ /tmp/my-project/`
3. **Restore by comparison, never wholesale.** When files are missing after a
   reset, restore each missing file from the backup; for files that exist in both
   places, take the NEWER content (compare against `origin/main` first — a newer
   remote file always wins over a backup copy).
4. **Never resurrect dead files.** Before committing a restoration, diff the added
   set against the remote mainline: files the mainline deleted deliberately stay
   deleted (this session removed 100 such resurrected old-version files, commit
   after `0e76a6bd`'s cleanup).
5. **Branches and worktrees for isolation.** Session work rides its own branch
   (`agent/claude/<topic>`); integration happens only into a verified mainline,
   reviewed, and never force-pushed. A second worktree
   (`git worktree add ../reflectme-integration integration-branch`) gives a
   session its own checkout when two lines of work must run in parallel.
6. **Dependencies are reproducible from the committed lockfile.** `bun.lock` is
   committed and matches `package.json` (tiptap v3.35.2 + wavesurfer v8 as of this
   session). After any `bun add`, commit both files together. Never edit versions
   by hand in `node_modules`.
7. **Memory:**
   - start the dev server with `NODE_OPTIONS="--max-old-space-size=2048"`;
   - never run the test browser AND a cold compile of the heaviest routes at the
     same moment — warm routes with `curl` first, then open the browser;
   - close the browser between test rounds (`agent-browser close`);
   - if the server dies with `ERR_CONNECTION_REFUSED`, check
     `dmesg | grep -i oom` before anything else — it is almost always the OOM.
8. **TypeScript**: the mainline runs with `typescript.ignoreBuildErrors: true`
   (its own setting, pre-existing). A strict `tsc --noEmit` reports ~928 findings
   on the BASELINE ITSELF (verified byte-identical files, e.g.
   `src/lib/server/wallet.ts`, produce the same findings on remote `main`).
   These belong to Claude's backend coordination queue (financial/wallet schema
   evolution) — not to a front-end session's quick fix.

## Lint register (investigated 2026-12-08)

`bun run lint` reports 30 errors + 40 warnings, all in files restored from the
previous session's state (pre-existing, none introduced by the 12-08 session):

| File | Rule | Nature |
| --- | --- | --- |
| `src/components/mirror/world/MusicSanctuary.tsx` | react-hooks/refs | refs read during render (works, strictness) |
| `src/components/mirror/studio/CrystalStudio.tsx` | react-hooks/refs | same pattern |
| `src/components/mirror/world/ReflectChamber.tsx` | react-hooks/set-state-in-effect | state write in mount effect |
| `src/components/mirror/AkashicView.tsx` | react-hooks/refs | same pattern |
| `src/components/mirror/atelier/ArtXAtelier.tsx` | react-hooks/refs | same pattern |
| `src/components/mirror/manifest/ManifestCompass.tsx` | react-hooks/refs | same pattern |
| `src/components/mirror/admin/FounderPaypal.tsx` | react-hooks | same pattern |
| `src/components/landing/CodexExobiologica.tsx` | react-hooks | same pattern |
| `src/lib/mirror/workspace-actions.ts` | react-hooks/refs | deliberate render-time ref write (established pattern) |

These are strictness violations in WORKING components (all flows verified in a
real browser). They are coordinated fixes for Claude's queue — refactoring nine
large working components in the same pass as a stabilization round would risk
regressions the founder forbids.

## Session 2026-12-08 — what was done

- Root cause identified (platform reset materializes the git commit; uncommitted
  files are lost; `/tmp` survives).
- 576 files restored from the out-of-tree copy; 117 reverted-to-old files updated
  to their newer versions; 100 deliberately-deleted files re-removed after
  verifying zero live imports.
- Route conflict healed: `api/gathering/media/[file]` merged into `[id]` (slug
  conflict had crashed startup).
- tiptap v3.35.2 / wavesurfer v8 installed and lockfile committed.
- Integration audit against `origin/main` performed file-by-file; the only remote
  commit newer than the backup (`a56f823b`) touched two files — one identical
  after restore, one superseded by the founder's final Mosaic-first decision.
- Founder directives document created (`docs/founder-directives.md`).
