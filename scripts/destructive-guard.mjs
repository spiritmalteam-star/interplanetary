#!/usr/bin/env node
/* Runs a destructive database command only when the target is local or
   explicitly confirmed. Usage: node scripts/destructive-guard.mjs <cmd...> */
import { spawnSync } from "node:child_process";
import { destructiveVerdict } from "./destructive-guard-lib.mjs";

const v = destructiveVerdict(process.env.DATABASE_URL, process.env.CONFIRM_DESTRUCTIVE_HOST);
if (!v.ok) {
  console.error(`[destructive-guard] ${v.reason}`);
  process.exit(2);
}
const [cmd, ...args] = process.argv.slice(2);
const r = spawnSync(cmd, args, { stdio: "inherit", shell: process.platform === "win32" });
process.exit(r.status ?? 1);
