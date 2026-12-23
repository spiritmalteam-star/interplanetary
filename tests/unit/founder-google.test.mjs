import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const read = (p) => readFileSync(p, "utf8");

test("the founder's door opens only for a session opened through Google", () => {
  const admin = read("src/lib/server/admin.ts");
  assert.match(admin, /export function isFounderSession/);
  assert.match(admin, /user\.via !== "google"\) return false/);
  assert.match(admin, /return isFounderSession\(user\)/, "every admin route (isAdminRequest) uses the founder rule");
});

test("the Google callback signs the session as a Google session, and the token carries it signed", () => {
  assert.match(read("src/app/api/auth/google/callback/route.ts"), /setSessionCookie\(res, user\.id, user\.sessionVersion \?\? 0, req, "google"\)/);
  const access = read("src/lib/server/access.ts");
  assert.match(access, /m: via/);
  assert.match(access, /via: meta\.m \?\? null/);
  assert.match(access, /setSessionCookie\(res, meta\.uid, meta\.v, req, meta\.m(, meta\.t \?\? 0)?\)/, "renewal keeps how the session was opened");
});

test("password, register and code sign-ins never raise the founder flag", () => {
  for (const p of ["src/app/api/auth/login/route.ts", "src/app/api/auth/register/route.ts", "src/app/api/auth/verify-code/route.ts", "src/app/api/auth/verify/confirm/route.ts"]) {
    const src = read(p);
    assert.doesNotMatch(src, /admin: isAdminEmail/, p);
  }
  assert.match(read("src/app/api/auth/me/route.ts"), /admin: isFounderSession\(user\)/);
});
