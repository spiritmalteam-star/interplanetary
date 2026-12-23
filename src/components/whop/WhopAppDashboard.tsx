"use client";

import { useEffect, useState } from "react";

/* the Whop Dashboard view for the Reflect Me business's admins: readiness in activation order, members by plan, webhook health.
   No money and no personal data here — the founder's Control Center (Google session) keeps those. */
/* eslint-disable @typescript-eslint/no-explicit-any */
export function WhopAppDashboard({ companyId }: { companyId: string }) {
  const [d, setD] = useState<any>(null);
  const [err, setErr] = useState("");
  useEffect(() => {
    let live = true;
    fetch(`/api/whop-app/dashboard?companyId=${encodeURIComponent(companyId)}`, { cache: "no-store" })
      .then(async (r) => { const j = await r.json().catch(() => ({})); if (!live) return; if (r.ok) setD(j); else setErr(j.error ?? "Not available."); })
      .catch(() => { if (live) setErr("Not available."); });
    return () => { live = false; };
  }, [companyId]);
  return (
    <main className="wa" data-testid="whop-app-dashboard">
      <h1 className="wa-title">ReflectMe · Dashboard</h1>
      {err && <p className="wa-note wa-note--err" role="alert">{err}</p>}
      {d && (
        <section className="wa-card">
          <p className="wa-k">World</p>
          <p className="wa-v">{d.environment}</p>
          <p className="wa-k">Doors</p>
          <p className="wa-v">Sign-in {d.doors.signIn ? "open" : "closed"} · memberships {d.doors.memberships ? "recognized" : "off"} · checkout {d.doors.checkout ? "open" : "closed"} · tables {d.doors.tables ? "installed" : "missing"}</p>
          {d.checkoutBlockedBy.length > 0 && (
            <>
              <p className="wa-k">Checkout waits for</p>
              <ul className="wa-list">{d.checkoutBlockedBy.map((b: string) => <li key={b}>{b}</li>)}</ul>
            </>
          )}
          <p className="wa-k">Activation order</p>
          <ol className="wa-list">{d.activationOrder.map((s: string) => <li key={s}>{s}</li>)}</ol>
          <p className="wa-k">Members</p>
          <ul className="wa-list">{d.members.length ? d.members.map((m: any) => <li key={`${m.plan}:${m.status}`}>{m.plan} · {m.status} · {m.count}</li>) : <li>none yet</li>}</ul>
          <p className="wa-k">Webhook</p>
          <p className="wa-v">{d.webhook?.last ? `last ${d.webhook.last.type} (${d.webhook.last.status})` : "no deliveries yet"} · failed {d.webhook?.failed ?? 0}</p>
          <p className="wa-k">Linked Whop accounts</p>
          <p className="wa-v">{d.linkedWhopAccounts}</p>
        </section>
      )}
    </main>
  );
}
