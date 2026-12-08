"""CSP probe: what would a stricter Content-Security-Policy break, on the real pages?
The house ships one ENFORCED policy (structural directives only) and a Report-Only trial with two policies
(standing: 'unsafe-eval' allowed; candidate: no 'unsafe-eval'). This walks the routes and every mosaic piece at
phone and desktop size and records every `securitypolicyviolation` the browser raises, tagged by which policy spoke.
It never sends a message (no AI call) and writes nothing — safe against production.
Reading it: any disposition=="enforce" entry is a REAL breakage (must be empty). "report" entries are the trial's
harvest: candidate=="noeval" entries say what dropping 'unsafe-eval' would break.
Usage: python qa/csp_probe.py BASE OUTDIR"""
import sys, json, os, re
from collections import defaultdict
from playwright.sync_api import sync_playwright

base, out = sys.argv[1].rstrip("/"), sys.argv[2]
os.makedirs(out, exist_ok=True)

PIECES = ["hyperx", "quantum", "interplanetary", "book-waver", "akashic", "invent", "manifest", "aether-melody", "artx", "mirror-core", "healing"]
ROUTES = ["/", "/?landing=1", "/about", "/faq", "/principles", "/how-it-works", "/mirror-entity", "/coherence-intelligence",
          "/universal-intelligence", "/fragments", "/journal", "/updates", "/contact", "/codex", "/interplanetary", "/quantum",
          "/hyperx", "/gathering", "/akashic", "/invent", "/manifest", "/healx", "/book-waver", "/aether-melody"]

INIT = """
window.__csp = [];
document.addEventListener('securitypolicyviolation', e => {
  window.__csp.push({
    disp: e.disposition, dir: e.effectiveDirective || e.violatedDirective,
    blocked: String(e.blockedURI || '').split('?')[0].slice(0, 140),
    src: String(e.sourceFile || '').split('?')[0].slice(-70), line: e.lineNumber,
    sample: String(e.sample || '').slice(0, 50),
    candidate: /unsafe-eval/.test(e.originalPolicy || '') ? 'eval' : (/script-src/.test(e.originalPolicy || '') ? 'noeval' : 'enforced')
  });
}, true);
"""

found = []          # (viewport, where, violation)
errs = []
headers = {}
font_hosts = {}     # host -> count of font-file requests (self-hosted type means only our own host appears)
fonts_loaded = []   # document.fonts after load: [family, weight, style, status]


def drain(pg, vp, where):
    try:
        for v in pg.evaluate("() => { const a = window.__csp || []; window.__csp = []; return a; }"):
            found.append((vp, where, v))
    except Exception:
        pass


with sync_playwright() as p:
    b = p.chromium.launch()
    for w, h, touch in [(390, 844, True), (1440, 900, False)]:
        vp = f"{w}"
        ctx = b.new_context(viewport={"width": w, "height": h}, device_scale_factor=1, has_touch=touch, is_mobile=touch)
        ctx.add_init_script(INIT)
        pg = ctx.new_page()
        pg.on("pageerror", lambda e: errs.append(str(e)[:160]))
        pg.on("request", lambda r: font_hosts.__setitem__(r.url.split("/")[2], font_hosts.get(r.url.split("/")[2], 0) + 1) if r.resource_type == "font" else None)
        for route in ROUTES:
            try:
                resp = pg.goto(base + route, wait_until="domcontentloaded", timeout=60000)
                if route == "/" and resp and not headers:
                    hh = resp.headers
                    headers = {k: hh.get(k) for k in ("content-security-policy", "content-security-policy-report-only", "x-frame-options")}
                try:
                    pg.wait_for_load_state("networkidle", timeout=15000)
                except Exception:
                    pass
                pg.wait_for_timeout(1500)
                drain(pg, vp, route)
                if route == "/?landing=1" and not fonts_loaded:
                    fonts_loaded.extend(pg.evaluate("() => [...document.fonts].map(f => [f.family, f.weight, f.style, f.status])"))
            except Exception as e:
                errs.append(f"{route}: {str(e)[:100]}")
        # every mosaic piece, as a visitor opens it (no typing, no sending)
        try:
            pg.goto(base + "/?mosaic=1", wait_until="domcontentloaded", timeout=60000)
            pg.wait_for_selector('[data-testid="fragments-mosaic"]', timeout=45000)
            pg.wait_for_timeout(1200)
            for pid in PIECES:
                try:
                    pg.click(f'[data-testid="fragment-{pid}"]', force=True)
                    pg.wait_for_selector('[data-testid="fragment-back"]', timeout=6000)
                    pg.wait_for_timeout(1500)
                    drain(pg, vp, f"piece:{pid}")
                    pg.click('[data-testid="fragment-back"]')
                    pg.wait_for_selector('[data-testid="fragments-mosaic"]', timeout=6000)
                except Exception as e:
                    errs.append(f"piece {pid}@{w}: {str(e)[:90]}")
                    try:
                        pg.goto(base + "/?mosaic=1", wait_until="domcontentloaded", timeout=60000)
                        pg.wait_for_selector('[data-testid="fragments-mosaic"]', timeout=45000)
                    except Exception:
                        pass
            # the corner controls and the house sheet
            for tid, sheet in (("fragments-controls", "fragments-tray"), ("house-index", "house-sheet")):
                try:
                    pg.click(f'[data-testid="{tid}"]')
                    pg.wait_for_selector(f'[data-testid="{sheet}"]', timeout=4000)
                    pg.wait_for_timeout(600)
                    drain(pg, vp, f"corner:{tid}")
                    pg.keyboard.press("Escape")
                except Exception as e:
                    errs.append(f"{tid}@{w}: {str(e)[:80]}")
        except Exception as e:
            errs.append(f"mosaic@{w}: {str(e)[:100]}")
        ctx.close()
    b.close()

# aggregate: (candidate, disposition, directive, blocked-or-sample) -> count, pages
agg = defaultdict(lambda: {"count": 0, "where": set()})
for vp, where, v in found:
    key = (v["candidate"], v["disp"], v["dir"], v["blocked"] or ("sample:" + v["sample"]))
    agg[key]["count"] += 1
    agg[key]["where"].add(where)
rows = [{"policy": k[0], "disposition": k[1], "directive": k[2], "blocked": k[3],
         "count": a["count"], "where": sorted(a["where"])[:12]} for k, a in sorted(agg.items(), key=lambda kv: -kv[1]["count"])]
res = {
    "base": base,
    "headers": headers,
    "enforced_header_present": bool(headers.get("content-security-policy")),
    "enforced_violations": sum(r["count"] for r in rows if r["disposition"] == "enforce"),
    "trial_noeval_violations": sum(r["count"] for r in rows if r["policy"] == "noeval"),
    "trial_eval_violations": sum(r["count"] for r in rows if r["policy"] == "eval"),
    "distinct": rows,
    "font_request_hosts": font_hosts,
    "fonts_loaded": sorted(fonts_loaded),
    "page_errors": errs[:20],
}
json.dump(res, open(f"{out}/csp.json", "w"), indent=1)
print(json.dumps(res, indent=1))
