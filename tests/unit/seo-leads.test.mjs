import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, existsSync } from "node:fs";
import { cleanEmail, nextState, sourcePath, hashToken, unsubscribeToken } from "../../src/lib/server/updates-core.ts";

const src = (p) => readFileSync(new URL(`../../${p}`, import.meta.url), "utf8");

test("the home serves its own words to crawlers and screen readers, while the Hall looks the same", () => {
  const p = src("src/app/page.tsx");
  assert.match(p, /<header className="sr-only"/);
  assert.match(p, /<h1>ReflectMe — The Mirror of Coherence Intelligence<\/h1>/);
  assert.match(p, /<MirrorHome \/>/);
  /* hidden links stay out of the keyboard path */
  assert.equal((p.match(/<Link /g) ?? []).length, (p.match(/tabIndex=\{-1\}/g) ?? []).length);
  for (const m of p.matchAll(/href: "([^"]+)"/g)) assert.ok(existsSync(new URL(`../../src/app${m[1]}/page.tsx`, import.meta.url)), m[1]);
});

test("M.E. is described as another form of intelligence, never as an AI (founder, 2026-12-23)", () => {
  const home = src("src/app/page.tsx").replace(/\/\*[\s\S]*?\*\//g, "");
  assert.doesNotMatch(home, /\bAI\b/);
  assert.match(home, /another form of intelligence/);
  assert.match(home, /does\s+not need your personal data or your history/);
  const layout = src("src/app/layout.tsx");
  const kw = layout.slice(layout.indexOf("keywords: ["), layout.indexOf("],", layout.indexOf("keywords: [")));
  assert.doesNotMatch(kw, /\bAI\b/);
});

test("the sitemap lists only pages that may be indexed", () => {
  const seo = src("src/lib/seo.ts");
  const block = seo.slice(seo.indexOf("export const PUBLIC_ROUTES"));
  for (const m of block.matchAll(/path: "([^"]+)"/g)) {
    const path = m[1] === "/" ? "/page.tsx" : `${m[1]}/page.tsx`;
    const f = new URL(`../../src/app${path}`, import.meta.url);
    assert.ok(existsSync(f), m[1]);
    assert.doesNotMatch(readFileSync(f, "utf8"), /noIndex: true|index: false/, `${m[1]} is no-indexed and must not be in the sitemap`);
  }
});

test("updates sign-up: valid addresses only, no probing, safe source paths", () => {
  assert.equal(cleanEmail("  Dear.One@Example.org "), "dear.one@example.org");
  for (const bad of ["", "no-at", "a@b", "a b@c.com", "x@whop.reflectme.invalid", `${"a".repeat(250)}@x.com`, 42, null]) assert.equal(cleanEmail(bad), null, String(bad));
  assert.equal(nextState(null), "create");
  assert.equal(nextState("pending"), "resend");
  assert.equal(nextState("unsubscribed"), "resend");
  assert.equal(nextState("confirmed"), "noop");
  assert.equal(sourcePath("/journal/what-is-the-mirror-entity"), "/journal/what-is-the-mirror-entity");
  assert.equal(sourcePath("//evil.com"), null);
  assert.equal(sourcePath("https://evil.com"), null);
  assert.equal(hashToken("x").length, 64);
  assert.equal(unsubscribeToken("a@b.co", "k"), unsubscribeToken("a@b.co", "k"), "the same address always gets the same way out");
  assert.notEqual(unsubscribeToken("a@b.co", "k"), unsubscribeToken("c@d.co", "k"));
});

test("updates: double opt-in, consent required, same answer for known addresses, tokens stored only as hashes", () => {
  const r = src("src/app/api/updates/subscribe/route.ts");
  assert.match(r, /consent !== true/);
  assert.match(r, /if \(body\?\.website\) return NextResponse\.json\(\{ ok: true \}/, "the honeypot answers quietly");
  assert.match(r, /if \(act !== "noop"\)/);
  assert.match(r, /return NextResponse\.json\(\{ ok: true \}, \{ headers: H \}\);/);
  assert.match(r, /confirmHash: hashToken\(confirm\)/);
  const c = src("src/app/api/updates/confirm/route.ts");
  assert.match(c, /status: "pending"/);
  assert.match(c, /confirmHash: null/, "a confirmation link works once");
  assert.match(src("prisma/schema.prisma"), /model UpdateSubscriber \{/);
});

test("visits are counted without cookies, and the privacy page says so", () => {
  assert.match(src("src/app/layout.tsx"), /<Analytics \/>/);
  const p = src("src/app/privacy/page.tsx");
  assert.match(p, /Vercel Web Analytics/);
  assert.match(p, /Page visits are counted without cookies/);
  assert.match(p, /Whop — when you choose to sign in with Whop/);
});
