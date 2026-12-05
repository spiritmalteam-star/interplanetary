# qa-captures

Evidence branch. Screenshots, probe logs and verification captures published by the QA workflows
(`chat-verify`, `visual-capture`, `prod-capture`) under `runs/`. It holds no application code.

`vercel.json` at the root turns Vercel's Git deployments off for this branch
(`git.deploymentEnabled: false`) — there is no Next.js app here, so a build can only fail
(`NEXT_NO_VERSION`) and would clone this whole history first. Keep that file. The publishing
workflows re-assert it on every commit. Application branches, previews and production are unaffected.
