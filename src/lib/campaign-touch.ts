/* CAMPAIGN TRACKING (founder, 2026-12-17) — privacy-conscious first touch.
   A visitor who arrives from one of our videos carries ?utm_source/medium/campaign in the link. We note the campaign (never
   any personal data) once per visit, keep the FIRST campaign on this device for 90 days, and — only once that person signs
   in — tell the server which campaign brought them, once. No cookies, no third parties, no fingerprinting. */

const KEY = "rm.utm.v1";
const DAYS90 = 90 * 86_400_000;
const clean = (v: string | null) => (v ?? "").toLowerCase().replace(/[^a-z0-9_.-]+/g, "-").slice(0, 64);

interface Touch { source: string; medium: string; campaign: string; at: number; account?: 1 }

function send(body: Record<string, string>) {
  return fetch("/api/marketing/touch", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body), keepalive: true });
}

export function bootCampaignTouch() {
  try {
    const q = new URLSearchParams(window.location.search);
    const campaign = clean(q.get("utm_campaign"));
    if (campaign) {
      const t: Touch = { source: clean(q.get("utm_source")), medium: clean(q.get("utm_medium")), campaign, at: Date.now() };
      const seen = `rm.utm.sent.${campaign}`;
      if (!sessionStorage.getItem(seen)) {
        sessionStorage.setItem(seen, "1");
        void send({ kind: "visit", source: t.source, medium: t.medium, campaign }).catch(() => undefined);
      }
      const prev = JSON.parse(localStorage.getItem(KEY) ?? "null") as Touch | null;
      if (!prev || Date.now() - prev.at > DAYS90) localStorage.setItem(KEY, JSON.stringify(t));
    }
    const first = JSON.parse(localStorage.getItem(KEY) ?? "null") as Touch | null;
    if (first && !first.account && Date.now() - first.at < DAYS90) {
      /* the server answers 401 while nobody is signed in: we simply try again on a later page */
      void send({ kind: "account", source: first.source, medium: first.medium, campaign: first.campaign })
        .then((r) => (r.ok ? r.json() : null))
        .then((j: { recorded?: boolean } | null) => {
          if (j?.recorded) localStorage.setItem(KEY, JSON.stringify({ ...first, account: 1 }));
        })
        .catch(() => undefined);
    }
  } catch {
    /* storage unavailable: nothing is tracked */
  }
}
