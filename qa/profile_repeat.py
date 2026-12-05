"""Repeated first-load samples: a single CI sample of the same code swings by ~25 % (795 vs 1,002 ms blocking on identical bytes), so a
before/after claim needs several cold loads and the median, not one number. Read-only: it loads the front page N times (new context each time =
cold cache; mobile 390x844, CPU x4) and records long tasks, long-animation-frame blocking time and the time until the mosaic stands.
Usage: python qa/profile_repeat.py BASE OUTDIR [N=7] [PATH=/]      -> OUTDIR/profile_repeat.json (min / median / max per measure)"""
import sys, json, os, statistics
from playwright.sync_api import sync_playwright

base, out = sys.argv[1].rstrip("/"), sys.argv[2]
n = int(sys.argv[3]) if len(sys.argv) > 3 else 7
path = sys.argv[4] if len(sys.argv) > 4 else "/"
if path == "/":
    path = "/?mosaic=1"   # the probe waits for the mosaic; the default entrance is now the open chat (the mosaic opens by ?mosaic=1)
os.makedirs(out, exist_ok=True)

OBS = """
window.__loaf = []; window.__lt = [];
try { new PerformanceObserver(l => { for (const e of l.getEntries()) window.__loaf.push({ dur: Math.round(e.duration), block: Math.round(e.blockingDuration || 0) }); })
  .observe({ type: 'long-animation-frame', buffered: true }); } catch (e) {}
try { new PerformanceObserver(l => { for (const e of l.getEntries()) window.__lt.push(Math.round(e.duration)); })
  .observe({ type: 'longtask', buffered: true }); } catch (e) {}
"""

samples = []
with sync_playwright() as p:
    b = p.chromium.launch()
    for i in range(n):
        ctx = b.new_context(viewport={"width": 390, "height": 844}, device_scale_factor=2, has_touch=True, is_mobile=True)
        ctx.add_init_script(OBS)
        pg = ctx.new_page()
        cdp = ctx.new_cdp_session(pg)
        cdp.send("Emulation.setCPUThrottlingRate", {"rate": 4})
        cdp.send("Network.enable")
        scripts = {"n": 0, "bytes": 0}
        rid_type = {}
        cdp.on("Network.responseReceived", lambda e: rid_type.__setitem__(e["requestId"], e.get("type")))
        def fin(e, rid_type=rid_type, scripts=scripts):
            if rid_type.get(e["requestId"]) == "Script":
                scripts["n"] += 1; scripts["bytes"] += e.get("encodedDataLength", 0)
        cdp.on("Network.loadingFinished", fin)
        row = {"i": i}
        try:
            pg.goto(base + path, wait_until="domcontentloaded", timeout=90000)
            pg.wait_for_selector('[data-testid="fragments-mosaic"]', timeout=60000)
            row["mosaic_ms"] = pg.evaluate("() => Math.round(performance.now())")
            pg.wait_for_timeout(4000)
            snap = pg.evaluate("() => ({ lt: window.__lt || [], loaf: window.__loaf || [] })")
            row.update({
                "long_tasks": len(snap["lt"]), "long_task_ms": sum(snap["lt"]), "worst_task_ms": max(snap["lt"], default=0),
                "blocking_ms": sum(f["block"] for f in snap["loaf"]), "scripts": scripts["n"], "script_kb": round(scripts["bytes"] / 1024),
            })
        except Exception as e:
            row["error"] = str(e)[:140]
        samples.append(row)
        ctx.close()
    b.close()

def spread(key):
    v = [s[key] for s in samples if key in s]
    return {"min": min(v), "median": statistics.median(v), "max": max(v)} if v else None

res = {"base": base, "path": path, "samples": n, "throttle": "mobile 390x844, CPU x4, cold cache each",
       "summary": {k: spread(k) for k in ("mosaic_ms", "long_tasks", "long_task_ms", "worst_task_ms", "blocking_ms", "scripts", "script_kb")},
       "per_sample": samples}
json.dump(res, open(f"{out}/profile_repeat.json", "w"), indent=1)
print(json.dumps(res, indent=1))
