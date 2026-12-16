import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const read = (f) => readFileSync(f, "utf8");

test("forgot password: email accounts get the code, Google accounts are told they sign in with Google", () => {
  const f = read("src/app/api/auth/forgot-password/route.ts");
  assert.match(f, /user\.provider === "email" && user\.passwordHash && mailConfigured\(\)\) \{\s*await sendCodeEmail\(email, "password_code"/);
  assert.match(f, /googleAccount\(mailContext\(req, body\)\)/);
  assert.match(f, /founderEmailGoogleOnly\(email\)/);
});

test("two steps: the code is checked without being spent, then the new password signs the visitor in", () => {
  const check = read("src/app/api/auth/check-reset-code/route.ts");
  assert.match(check, /await checkCode\(email, "password_code", code\)/);
  const codes = read("src/lib/server/codes.ts");
  const peek = codes.slice(codes.indexOf("export async function checkCode"), codes.indexOf("export interface CodeMailOptions"));
  assert.doesNotMatch(peek, /usedAt: new Date\(\)/, "checking never spends the code");
  const reset = read("src/app/api/auth/reset-password/route.ts");
  assert.match(reset, /setSessionCookie\(res, updated\.id, updated\.sessionVersion, req, "email"\)/);
  const modal = read("src/components/mirror/PassageModal.tsx");
  assert.match(modal, /data-testid="passage-new-password2"/);
  assert.match(modal, /closeAuth\(\);\s*toast\(t\("Your password is updated and you're signed in\."\)\);/);
});
