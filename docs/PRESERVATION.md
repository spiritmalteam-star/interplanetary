# Preservation & synchronization record

Written during the emergency preservation directive. GitHub is the only source of truth; a sandbox is never a store.

## Why work "disappears between sessions" (investigated, not guessed)
1. **Sandboxes are ephemeral.** Each session runs in a container that is reclaimed after inactivity. Anything not pushed is gone. Everything Claude pushed has survived; everything left only on a local disk has not.
2. **Clones were shallow and tracked only `main`.** The Claude clone was `shallow` with the fetch refspec `+refs/heads/main:...`, so branches and history looked missing locally even though 50+ branches exist on GitHub. Fixed here: unshallowed, refspec widened.
3. **Two agents, two sandboxes.** Z.ai works in its own clone (`.zscripts/expected-head`, ignored `download/` screenshots). Claude cannot see Z.ai's uncommitted files. Uncommitted work in either sandbox is at risk until pushed.
4. **The local stop-hook compares branch names, not remote truth,** and misreads squash-merged branches. It is advisory; `git ls-remote` is authoritative.

## Rules (adopt now)
- Commit and push to a named branch at the end of every unit of work. Never leave work only in a working tree.
- Always `git fetch --unshallow` and widen the refspec in a fresh clone.
- A task is not "done" until the commit exists on `origin` and CI is green. Record the remote SHA in `.coordination/TASK_REGISTRY.md`.
- Never run `reset --hard`, `clean` or `stash drop` before the work is pushed.
- Weekly `git bundle` and the database backup (needs the founder secrets in `docs/FOUNDER_ACTIONS.md`).

## What was preserved in this pass
- `recovery/fix-honest-errors` — the one local-only commit that existed in no remote branch.
- `design/master-kit/` — the founder's design kit (quiet v1 guidance, tokens, assets, previews) plus Luminous v3 (`07-luminous-v3/`). Design reference only: not imported by the app and not built.
- All other local-only branches were verified to have zero commits missing from the remote.

## Not found
"Quiet Intelligence" application code does not exist in any GitHub branch. Only the design kit above does. If Z.ai holds uncommitted Quiet Intelligence components, they must be pushed from Z.ai's sandbox (branch `agent/zai/quiet-intelligence` currently equals `main`).
