import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

/* the pure URL rule, copied from src/lib/db.ts (that file imports @prisma/client, which the unit runner does not load) */
const src = readFileSync(new URL("../../src/lib/db.ts", import.meta.url), "utf8");
const body = src.slice(src.indexOf("export function pooledUrl"), src.indexOf("\nconst url"));
const pooledUrl = new Function("process", `${body.replace("export function pooledUrl(raw: string | undefined): string | undefined", "return function pooledUrl(raw)")}`)({ env: {} });

test("a postgres URL gets one connection per instance and a short pool wait", () => {
  const u = new URL(pooledUrl("postgres://u:p@db.example.com:5432/x?sslmode=require"));
  assert.equal(u.searchParams.get("connection_limit"), "1");
  assert.equal(u.searchParams.get("pool_timeout"), "15");
  assert.equal(u.searchParams.get("sslmode"), "require");
});

test("values already in the URL win, and other URLs are left as they are", () => {
  assert.equal(new URL(pooledUrl("postgresql://h/x?connection_limit=3")).searchParams.get("connection_limit"), "3");
  assert.equal(pooledUrl("file:./dev.db"), "file:./dev.db");
  assert.equal(pooledUrl("prisma+postgres://accelerate.prisma-data.net/?api_key=k"), "prisma+postgres://accelerate.prisma-data.net/?api_key=k");
  assert.equal(pooledUrl(undefined), undefined);
});
