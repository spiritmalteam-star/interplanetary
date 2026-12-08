/* Pure decision: may a destructive database command run against this URL?
   Local files and localhost databases: yes. Anything remote (a hosted
   Postgres such as production): no, unless the operator types the exact
   host into CONFIRM_DESTRUCTIVE_HOST. Unparseable or missing: no. */
export function destructiveVerdict(databaseUrl, confirmHost) {
  const url = (databaseUrl || "").trim();
  if (!url) return { ok: false, reason: "DATABASE_URL is not set" };
  if (/^file:/i.test(url)) return { ok: true, host: "local-file" };
  let host;
  try {
    host = new URL(url).hostname.toLowerCase();
  } catch {
    return { ok: false, reason: "DATABASE_URL could not be parsed" };
  }
  if (["localhost", "127.0.0.1", "::1", "[::1]"].includes(host)) return { ok: true, host };
  if (confirmHost && confirmHost.trim().toLowerCase() === host) return { ok: true, host, confirmed: true };
  return {
    ok: false,
    host,
    reason: `refusing to run a destructive command against remote host "${host}". If you truly intend it (and a verified backup exists), set CONFIRM_DESTRUCTIVE_HOST=${host}`,
  };
}
