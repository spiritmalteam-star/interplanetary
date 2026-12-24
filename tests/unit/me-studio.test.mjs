import { test } from "node:test";
import assert from "node:assert/strict";
import { createHash, randomBytes } from "node:crypto";
import fs from "node:fs";
import { mint, read, pkceOk, checkAuthorize, redirectAllowed, TTL } from "../../src/lib/server/studio/tokens.ts";
import { isCofounderEmail, isCofounderSession, cofounderEmails } from "../../src/lib/server/cofounder.ts";

const KEY = "k".repeat(43);
const src = (p) => fs.readFileSync(p, "utf8");

test("studio passes: typed, signed, expiring", () => {
  const a = mint(KEY, "access", { uid: "u1", v: 3 });
  assert.ok(a.startsWith("mes_"));
  assert.equal(read(KEY, "access", a).uid, "u1");
  assert.equal(read(KEY, "refresh", a), null, "an access pass is not a refresh pass");
  assert.equal(read("other-key-xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx", "access", a), null, "another key cannot read it");
  const [body, sig] = a.slice(4).split(".");
  const forged = "mes_" + Buffer.from(JSON.stringify({ uid: "admin", v: 3, exp: Date.now() + 1e9 })).toString("base64url") + "." + sig;
  assert.equal(read(KEY, "access", forged), null, "a changed body fails");
  assert.ok(body);
  const old = mint(KEY, "code", { uid: "u1" }, Date.now() - TTL.code - 1);
  assert.equal(read(KEY, "code", old), null, "a code lives 5 minutes");
  const client = mint(KEY, "client", { ru: ["https://claude.ai/api/mcp/auth_callback"] });
  assert.deepEqual(read(KEY, "client", client).ru, ["https://claude.ai/api/mcp/auth_callback"], "a client id never expires");
});

test("PKCE S256 and the authorize checks", () => {
  const verifier = randomBytes(32).toString("base64url");
  const challenge = createHash("sha256").update(verifier).digest("base64url");
  assert.ok(pkceOk(verifier, challenge));
  assert.ok(!pkceOk(verifier + "x", challenge));
  assert.ok(!pkceOk("short", challenge));
  const client_id = mint(KEY, "client", { ru: ["https://claude.ai/api/mcp/auth_callback"] });
  const q = { response_type: "code", client_id, redirect_uri: "https://claude.ai/api/mcp/auth_callback", code_challenge: challenge, code_challenge_method: "S256", state: "s" };
  assert.equal(checkAuthorize(KEY, q).ok, true);
  assert.equal(checkAuthorize(KEY, { ...q, redirect_uri: "https://evil.example/cb" }).ok, false, "only Claude's callback");
  assert.equal(checkAuthorize(KEY, { ...q, code_challenge_method: "plain" }).ok, false, "S256 only");
  assert.equal(checkAuthorize(KEY, { ...q, client_id: "mesc_bad.sig" }).ok, false);
  assert.ok(redirectAllowed("https://claude.com/api/mcp/auth_callback"));
  assert.ok(!redirectAllowed("https://claude.ai.evil.com/api/mcp/auth_callback"));
});

test("the co-founder: Google session + listed email, never the founder", () => {
  assert.ok(cofounderEmails().includes("spiritmalteam@gmail.com"));
  assert.ok(!cofounderEmails().includes("gentikoltraka28@gmail.com"), "the founder is never a co-founder");
  assert.ok(isCofounderEmail("SpiritMalTeam@gmail.com"));
  assert.ok(isCofounderSession({ email: "spiritmalteam@gmail.com", role: "user", via: "google" }));
  assert.ok(!isCofounderSession({ email: "spiritmalteam@gmail.com", role: "user", via: "email" }), "a password session is an ordinary member's");
  assert.ok(!isCofounderSession({ email: "someone@gmail.com", role: "user", via: "google" }));
  assert.ok(!isCofounderSession({ email: "anon:x", via: "google" }));
});

test("the co-founder walks free but never through the founder's doors", () => {
  assert.match(src("src/lib/server/meter.ts"), /const keeperFree = isKeeperFree\(visitor\.user\) \|\| isCofounderSession\(visitor\.user\);/);
  assert.match(src("src/lib/server/orb-tier.ts"), /if \(isFounderSession\(user\) \|\| isCofounderSession\(user\)\) return "member_plus";/);
  assert.equal((src("src/lib/server/allowance.ts").match(/if \(await isCofounderRequest\(req\)\)/g) ?? []).length, 2, "questions and voice");
  const admin = src("src/lib/server/admin.ts");
  assert.doesNotMatch(admin, /cofounder/i, "the founder's lock is untouched");
  assert.doesNotMatch(src("src/lib/server/access.ts"), /cofounder/i, "isKeeperFree (admin agents, timelines) stays the founder's");
});

test("the Studio connector: OAuth discovery, founders only, house doors", () => {
  const cfg = src("next.config.ts");
  assert.match(cfg, /\/\.well-known\/oauth-authorization-server.*\/api\/studio\/oauth\/metadata/);
  assert.match(cfg, /\/\.well-known\/oauth-protected-resource\/:path\*.*\/api\/studio\/oauth\/resource/);
  const server = src("src/lib/server/studio/server.ts");
  assert.match(server, /if \(!u \|\| !u\.googleSub\) return null;/, "a Google-bound row only");
  assert.match(server, /ME_STUDIO_ENABLED === "true"/, "kill switch");
  const authz = src("src/app/api/studio/oauth/authorize/route.ts");
  assert.match(authz, /user\.via !== "google"/, "Google sessions only");
  assert.match(authz, /me\.kind === "refused"/);
  assert.match(authz, /consent\.ph !== hash\(pendingPass!\)/, "the Allow proof is bound to this request");
  const mcp = src("src/app/api/studio/mcp/route.ts");
  assert.match(mcp, /www-authenticate/);
  assert.match(mcp, /"\/api\/mirror-scope"/);
  assert.doesNotMatch(mcp, /\/api\/admin/, "no founder data through the Studio");
  assert.doesNotMatch(mcp, /\bis an AI\b|M\.E\. is an AI/);
});

test("the Studio's key waits for the shared secret (Claude's calls carry no cookie to draw it)", () => {
  const server = src("src/lib/server/studio/server.ts");
  assert.match(server, /export async function studioKey\(\)[^{]*\{\s*await ensureSteadySecret\(\);/);
  const files = ["src/lib/server/studio/server.ts", ...["authorize", "register", "token"].map((r) => `src/app/api/studio/oauth/${r}/route.ts`)];
  for (const f of files) {
    for (const m of src(f).matchAll(/(\w+\s+)?studioKey\(\)/g)) assert.match(m[0], /^(await|function) /, `${f}: ${m[0]}`);
  }
  const access = src("src/lib/server/access.ts");
  assert.match(access, /steadySecretDraw \?\?= drawSteadySecret\(\)/, "requests arriving mid-draw wait for the same draw");
});
