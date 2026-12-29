// lets node run the app's own TypeScript outside Next: "@/x" -> src/x, extensionless imports -> .ts, and (only when QA_DB is set) another database client
import { existsSync } from "node:fs";
import { fileURLToPath, pathToFileURL } from "node:url";
import { dirname, resolve as path } from "node:path";
const root = path(dirname(fileURLToPath(import.meta.url)), "..");
const file = (p) => [p, `${p}.ts`, `${p}.tsx`, `${p}/index.ts`].find((x) => existsSync(x) && /\.(tsx?|m?js|json)$/.test(x));
export async function resolve(spec, ctx, next) {
  if (spec === "@/lib/db" && process.env.QA_DB) return next(pathToFileURL(path(root, process.env.QA_DB)).href, ctx);
  if (spec === "next/server") return next("next/server.js", ctx);
  const at = spec.startsWith("@/") ? path(root, "src", spec.slice(2)) : /^\.\.?\//.test(spec) && ctx.parentURL?.startsWith("file:") && !ctx.parentURL.includes("node_modules") ? path(dirname(fileURLToPath(ctx.parentURL)), spec) : null;
  const hit = at && file(at);
  return hit ? next(pathToFileURL(hit).href, ctx) : next(spec, ctx);
}
