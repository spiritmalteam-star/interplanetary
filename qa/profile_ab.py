"""Same-machine A/B of the first load. Two CI jobs on different machines differ by ~25 % on identical code, so a before/after claim has to be
measured on ONE machine: both builds are served side by side and the probe alternates A, B, B, A, A, B … (cold context every load, mobile
390x844, CPU x4), so machine drift lands on both equally. Reports each side's median and the paired difference B - A (median and range).
Usage: python qa/profile_ab.py URL_A URL_B OUTDIR [ROUNDS=9]        (read-only; writes OUTDIR/profile_ab.json)"""
import sys, json, os, statistics
from playwright.sync_api import sync_playwright

a_url, b_url, out = sys.argv[1].rstrip("/"), sys.argv[2].rstrip("/"), sys.argv[3]
rounds = int(sys.argv[4]) if len(sys.argv) > 4 else 9
os.makedirs(out, exist_ok=True)

OBS = """
window.__loaf = []; window.__lt = [];
try { new PerformanceObserver(l => { for (const e of l.getEntries()) window.__loaf.push({ dur: Math.round(e.duration), block: Math.round(e.blockingDuration || 0) }); })
  .observe({ type: 'long-animation-frame', buffered: true }); } catch (e) {}
try { new PerformanceObserver(l => { for (const e of l.getEntries()) window.__lt.push(Math.round(e.duration)); })
  .observe({ type: 'longtask', buffered: true }); } catch (e) {}
"""
KEYS = ("mosaic_ms", "long_tasks", "long_task_ms", "worst_task_ms", "blocking_ms", "scripts", "script_kb")


def measure(b, base):
    ctx = b.new_context(viewport={"width": 390, "height": 844}, device_scale_factor=2, has_touch=True, is_mobile=True)
    ctx.add_init_script(OBS)
    pg = ctx.new_page()
    cdp = ctx.new_cdp_session(pg)
    cdp.send("Emulation.setCPUThrottlingRate", {"rate": 4})
    cdp.send("Network.enable")
    scripts, kinds = {"n": 0, "bytes": 0}, {}
    cdp.on("Network.responseReceived", lambda e: kinds.__setitem__(e["requestId"], e.get("type")))
    def fin(e):
        if kinds.get(e["requestId"]) == "Script":
            scripts["n"] += 1; scripts["bytes"] += e.get("encodedDataLength", 0)
    cdp.on("Network.loadingFinished", fin)
    row = {}
    try:
        pg.goto(base + "/?mosaic=1", wait_until="domcontentloaded", timeout=90000)
        pg.wait_for_selector('[data-testid="fragments-mosaic"]', timeout=60000)
        row["mosaic_ms"] = pg.evaluate("() => Math.round(performance.now())")
        pg.wait_for_timeout(4000)
        snap = pg.evaluate("() => ({ lt: window.__lt || [], loaf: window.__loaf || [] })")
        row.update({"long_tasks": len(snap["lt"]), "long_task_ms": sum(snap["lt"]), "worst_task_ms": max(snap["lt"], default=0),
                    "blocking_ms": sum(f["block"] for f in snap["loaf"]), "scripts": scripts["n"], "script_kb": round(scripts["bytes"] / 1024)})
    except Exception as e:
        row["error"] = str(e)[:140]
    ctx.close()
    return row


A, B = [], []
with sync_playwright() as p:
    b = p.chromium.launch()
    measure(b, a_url); measure(b, b_url)           # one warm-up each (server and OS caches), not counted
    for i in range(rounds):
        order = ((a_url, A), (b_url, B)) if i % 2 == 0 else ((b_url, B), (a_url, A))
        for url, bucket in order:
            bucket.append(measure(b, url))
    b.close()

def col(rows, k): return [r[k] for r in rows if k in r]
summary = {}
for k in KEYS:
    pa, pb = col(A, k), col(B, k)
    n = min(len(pa), len(pb))
    diffs = [pb[i] - pa[i] for i in range(n)]
    summary[k] = {"A_median": statistics.median(pa) if pa else None, "B_median": statistics.median(pb) if pb else None,
                  "paired_diff_median": statistics.median(diffs) if diffs else None,
                  "paired_diff_min": min(diffs) if diffs else None, "paired_diff_max": max(diffs) if diffs else None,
                  "B_slower_in_rounds": sum(1 for d in diffs if d > 0), "rounds": n}
res = {"A": a_url, "B": b_url, "rounds": rounds, "order": "alternating A,B / B,A", "summary": summary, "A_samples": A, "B_samples": B}
json.dump(res, open(f"{out}/profile_ab.json", "w"), indent=1)
print(json.dumps({"summary": summary}, indent=1))
