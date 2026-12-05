"""Profile probe: where do the first-load long tasks come from, and what loads at first paint?
Read-only against a base URL. Mobile viewport, CPU throttled (4x), cold cache. Records:
  * long-animation-frame entries with per-script attribution (the browser's own blame: which file, which function)
  * a CPU profile (sampling) aggregated to self-time by file and by function
  * every script/stylesheet/font/image that loaded before the first idle, with transferred bytes
  * how much of the DOM is mounted and what testids are present at t+4s (what the first screen actually builds)
Usage: python qa/profile_probe.py BASE OUTDIR [PATH]"""
import sys, json, os, re
from collections import defaultdict
from playwright.sync_api import sync_playwright

base, out = sys.argv[1].rstrip("/"), sys.argv[2]
path = sys.argv[3] if len(sys.argv) > 3 else "/"
os.makedirs(out, exist_ok=True)

OBS = """
window.__loaf = []; window.__lt = [];
try { new PerformanceObserver(l => { for (const e of l.getEntries()) window.__loaf.push({
  start: Math.round(e.startTime), dur: Math.round(e.duration), block: Math.round(e.blockingDuration || 0),
  render: Math.round((e.renderStart || 0) ? e.renderStart - e.startTime : 0),
  scripts: (e.scripts || []).map(s => ({ url: String(s.sourceURL || '').split('?')[0].slice(-90), fn: String(s.sourceFunctionName || '').slice(0, 60),
    inv: String(s.invoker || '').slice(0, 70), type: s.invokerType, dur: Math.round(s.duration), forced: Math.round(s.forcedStyleAndLayoutDuration || 0) }))
  }); }).observe({ type: 'long-animation-frame', buffered: true }); } catch (e) { window.__loafErr = String(e); }
try { new PerformanceObserver(l => { for (const e of l.getEntries()) window.__lt.push({ start: Math.round(e.startTime), dur: Math.round(e.duration) }); })
  .observe({ type: 'longtask', buffered: true }); } catch (e) {}
"""

with sync_playwright() as p:
    b = p.chromium.launch()
    ctx = b.new_context(viewport={"width": 390, "height": 844}, device_scale_factor=2, has_touch=True, is_mobile=True)
    ctx.add_init_script(OBS)
    pg = ctx.new_page()
    cdp = ctx.new_cdp_session(pg)
    cdp.send("Emulation.setCPUThrottlingRate", {"rate": 4})
    cdp.send("Network.enable")
    cdp.send("Profiler.enable")
    cdp.send("Profiler.setSamplingInterval", {"interval": 200})
    reqs, sizes = {}, {}
    cdp.on("Network.responseReceived", lambda e: reqs.__setitem__(e["requestId"], (e["response"]["url"].split("?")[0], e.get("type"))))
    cdp.on("Network.loadingFinished", lambda e: sizes.__setitem__(e["requestId"], e.get("encodedDataLength", 0)))
    cdp.send("Profiler.start")
    pg.goto(base + path, wait_until="domcontentloaded", timeout=90000)
    try:
        pg.wait_for_selector('[data-testid="fragments-mosaic"]', timeout=60000)
    except Exception:
        pass
    pg.wait_for_timeout(4000)
    prof = cdp.send("Profiler.stop")["profile"]
    snap = pg.evaluate("""() => ({
      loaf: window.__loaf || [], longtasks: window.__lt || [], loafErr: window.__loafErr || null,
      nodes: document.querySelectorAll('*').length, canvases: document.querySelectorAll('canvas').length,
      images: document.querySelectorAll('img').length,
      testids: Object.entries([...document.querySelectorAll('[data-testid]')].reduce((a, e) => { const k = e.getAttribute('data-testid').split('-').slice(0, 2).join('-'); a[k] = (a[k] || 0) + 1; return a; }, {})).sort((a, b) => b[1] - a[1]).slice(0, 25)
    })""")
    b.close()

# CPU profile -> self time by file and by function (ms, at 4x throttle)
nodes = {n["id"]: n for n in prof["nodes"]}
self_us = defaultdict(float)
for nid, dt in zip(prof["samples"], prof["timeDeltas"]):
    self_us[nid] += dt
by_file, by_fn = defaultdict(float), defaultdict(float)
for nid, us in self_us.items():
    cf = nodes[nid]["callFrame"]
    url = (cf.get("url") or "").split("?")[0]
    short = url.split("/_next/")[-1][:90] if url else "(native/idle)"
    if cf["functionName"] in ("(idle)", "(program)", "(garbage collector)", "(root)") and not url:
        short = cf["functionName"]
    by_file[short] += us / 1000
    by_fn[(short, cf["functionName"] or "(anonymous)", cf.get("lineNumber"))] += us / 1000
top_files = sorted(by_file.items(), key=lambda kv: -kv[1])[:18]
top_fns = sorted(by_fn.items(), key=lambda kv: -kv[1])[:22]

# LoAF: blame by file
blame = defaultdict(lambda: {"ms": 0, "forced_ms": 0, "n": 0})
for fr in snap["loaf"]:
    for s in fr["scripts"]:
        k = s["url"] or "(inline/unknown)"
        blame[k]["ms"] += s["dur"]; blame[k]["forced_ms"] += s["forced"]; blame[k]["n"] += 1
blame_rows = sorted(({"file": k, **v} for k, v in blame.items()), key=lambda r: -r["ms"])[:15]

loaded = defaultdict(lambda: {"n": 0, "bytes": 0})
big = []
for rid, (url, typ) in reqs.items():
    loaded[typ]["n"] += 1
    loaded[typ]["bytes"] += sizes.get(rid, 0)
    if typ in ("Script", "Stylesheet"):
        big.append((sizes.get(rid, 0), typ, url.split("/_next/")[-1][:90]))
big.sort(reverse=True)

frames = sorted(snap["loaf"], key=lambda f: -f["dur"])[:8]
res = {
    "base": base, "path": path, "throttle": "mobile 390x844, CPU 4x, cold cache",
    "dom_nodes": snap["nodes"], "canvases": snap["canvases"], "images": snap["images"],
    "long_tasks": {"count": len(snap["longtasks"]), "total_ms": sum(t["dur"] for t in snap["longtasks"]),
                   "worst": sorted((t["dur"] for t in snap["longtasks"]), reverse=True)[:6]},
    "long_animation_frames": {"count": len(snap["loaf"]), "total_ms": sum(f["dur"] for f in snap["loaf"]),
                              "blocking_ms": sum(f["block"] for f in snap["loaf"]), "api_error": snap["loafErr"]},
    "worst_frames": frames,
    "script_blame_ms": blame_rows,
    "cpu_self_ms_by_file": [{"file": f, "ms": round(ms)} for f, ms in top_files],
    "cpu_self_ms_by_function": [{"file": f, "fn": fn, "line": ln, "ms": round(ms)} for (f, fn, ln), ms in top_fns],
    "loaded_by_type": {k: v for k, v in sorted(loaded.items())},
    "largest_scripts_and_styles": [{"kb": round(sz / 1024, 1), "type": t, "file": u} for sz, t, u in big[:14]],
    "testids_mounted_at_4s": snap["testids"],
}
json.dump(res, open(f"{out}/profile.json", "w"), indent=1)
print(json.dumps(res, indent=1))
