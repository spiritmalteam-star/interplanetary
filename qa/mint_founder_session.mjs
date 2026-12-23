// CI ONLY — on a THROWAWAY local sqlite database (refuses anything else). Stands in for Google's verified arrival:
// carves the founder's row exactly as the Google callback leaves it (provider google, a bound Google subject, role ADMIN)
// and prints a session token signed the way the app signs one opened through Google (m: "google").
// Nothing in the application changes: the founder's door still opens only for a Google session of the bound founder.
import { createHmac } from "node:crypto";
import { PrismaClient } from "@prisma/client";
if (!String(process.env.DATABASE_URL || "").startsWith("file:")) { console.error("refusing: not a local sqlite db"); process.exit(2); }
if (process.env.VERCEL || process.env.VERCEL_ENV) { console.error("refusing: not on a Vercel deployment"); process.exit(2); }
const email = String(process.argv[2] || "").toLowerCase();
if (!email) { console.error("usage: node qa/mint_founder_session.mjs <founder email>"); process.exit(2); }
const db = new PrismaClient();
let secret = process.env.AUTH_SECRET || process.env.NEXTAUTH_SECRET || "";
if (secret.length < 16) {
  const row = await db.platformConfig.findUnique({ where: { key: "auth_secret" } });
  secret = row?.value?.secret ? String(row.value.secret) : "";
}
if (secret.length < 16) { console.error("no session secret available"); process.exit(3); }
const user = await db.user.upsert({
  where: { email },
  create: { email, provider: "google", passwordHash: null, emailVerifiedAt: new Date(), googleSub: "100000000000000000001", role: "ADMIN" },
  update: { provider: "google", passwordHash: null, googleSub: "100000000000000000001", role: "ADMIN" },
});
const b64url = (b) => Buffer.from(b).toString("base64").replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
const payload = b64url(JSON.stringify({ uid: user.id, v: user.sessionVersion ?? 0, exp: Date.now() + 3600_000, m: "google", t: Date.now() }));
process.stdout.write(`${payload}.${b64url(createHmac("sha256", secret).update(payload).digest())}`);
await db.$disconnect();
