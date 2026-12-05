"""Parked-workspace probe: what does a room cost the device while it is hidden?
The persistence law keeps every opened room MOUNTED in the hidden frame when the visitor walks back to the chat (the book keeps
weaving, the music keeps its sequencer, downloads continue). That must stay. But a room that is only being KEPT should be nearly
free: no paint loops, no polling that nobody can see. This probe measures, per room, an idle window while the room is ON STAGE and
another while it is PARKED (opened, then 'back to chat'), against a never-opened baseline, and names the call sites that keep
firing. Read-only: it never sends a message and writes nothing.
  per window: requestAnimationFrame callbacks/s, setInterval ticks/s, setTimeout fires/s, script CPU ms/s and task CPU ms/s
  (Chrome's own Performance metrics), the hottest rAF / interval call sites (top frame of the creating stack).
Usage: python qa/parked_probe.py BASE OUTDIR [room ...]"""
import sys, json, os, re
from collections import Counter
from playwright.sync_api import sync_playwright

base, out = sys.argv[1].rstrip("/"), sys.argv[2]
# the mosaic pieces (fragment ids), opened the way a visitor opens them: by the door, then 'back' lays the workplace down (parks it)
rooms = sys.argv[3:] or ["hyperx", "quantum", "interplanetary", "book-waver", "akashic", "invent", "manifest", "aether-melody", "artx", "mirror-core", "healing"]
os.makedirs(out, exist_ok=True)

INIT = """
(() => {
  const S = window.__pk = { raf: 0, iv: 0, to: 0, rafSites: {}, ivSites: {}, on: false };
  const site = () => { try { const l = (new Error().stack || '').split('\\n').slice(3, 6).map(x => x.trim());
    const f = l.find(x => !/node_modules|react-dom|scheduler|framer-motion/.test(x)) || l[0] || '?';
    return f.replace(/^at /, '').replace(/https?:\\/\\/[^/]+\\/_next\\/static\\/chunks\\//, '').slice(0, 110); } catch (e) { return '?'; } };
  const raf = window.requestAnimationFrame.bind(window);
  window.requestAnimationFrame = (cb) => { const s = site(); return raf((t) => { if (S.on) { S.raf++; S.rafSites[s] = (S.rafSites[s] || 0) + 1; } return cb(t); }); };
  const si = window.setInterval.bind(window);
  window.setInterval = (cb, ms, ...a) => { const s = site(); return si((...x) => { if (S.on) { S.iv++; S.ivSites[s + ' @' + ms + 'ms'] = (S.ivSites[s + ' @' + ms + 'ms'] || 0) + 1; } return cb(...x); }, ms, ...a); };
  const st = window.setTimeout.bind(window);
  window.setTimeout = (cb, ms, ...a) => st((...x) => { if (S.on) S.to++; return typeof cb === 'function' ? cb(...x) : undefined; }, ms, ...a);
})();
"""


def metrics(cdp):
    return {m["name"]: m["value"] for m in cdp.send("Performance.getMetrics")["metrics"]}


def window_cost(pg, cdp, secs):
    pg.evaluate("() => { const S = window.__pk; S.raf = 0; S.iv = 0; S.to = 0; S.rafSites = {}; S.ivSites = {}; S.on = true; }")
    m0 = metrics(cdp)
    pg.wait_for_timeout(int(secs * 1000))
    m1 = metrics(cdp)
    r = pg.evaluate("() => { const S = window.__pk; S.on = false; return { raf: S.raf, iv: S.iv, to: S.to, rafSites: S.rafSites, ivSites: S.ivSites }; }")
    top = lambda d: [[k, round(v / secs, 1)] for k, v in sorted(d.items(), key=lambda kv: -kv[1])[:4]]
    return {
        "raf_per_s": round(r["raf"] / secs, 1), "interval_ticks_per_s": round(r["iv"] / secs, 1), "timeouts_per_s": round(r["to"] / secs, 1),
        "script_ms_per_s": round((m1["ScriptDuration"] - m0["ScriptDuration"]) * 1000 / secs, 1),
        "task_ms_per_s": round((m1["TaskDuration"] - m0["TaskDuration"]) * 1000 / secs, 1),
        "top_raf": top(r["rafSites"]), "top_intervals": top(r["ivSites"]),
    }


res = {"base": base, "window_s": 5, "baseline": None, "rooms": []}
with sync_playwright() as p:
    b = p.chromium.launch()
    for vp, (w, h, touch) in {"390": (390, 844, True)}.items():
        # never-opened baseline
        ctx = b.new_context(viewport={"width": w, "height": h}, device_scale_factor=1, has_touch=touch, is_mobile=touch)
        ctx.add_init_script(INIT)
        pg = ctx.new_page(); cdp = ctx.new_cdp_session(pg); cdp.send("Performance.enable")
        pg.goto(base + "/?mosaic=1", wait_until="domcontentloaded", timeout=60000)
        pg.wait_for_selector('[data-testid="fragments-mosaic"]', timeout=45000)
        pg.wait_for_timeout(4000)
        res["baseline"] = window_cost(pg, cdp, 5)
        ctx.close()
        for room in rooms:
            row = {"room": room}
            ctx = b.new_context(viewport={"width": w, "height": h}, device_scale_factor=1, has_touch=touch, is_mobile=touch)
            ctx.add_init_script(INIT)
            pg = ctx.new_page(); cdp = ctx.new_cdp_session(pg); cdp.send("Performance.enable")
            try:
                pg.goto(base + "/?mosaic=1", wait_until="domcontentloaded", timeout=60000)
                pg.wait_for_selector('[data-testid="fragments-mosaic"]', timeout=45000)
                pg.wait_for_timeout(1500)
                pg.click(f'[data-testid="fragment-{room}"]', force=True)
                pg.wait_for_selector('[data-testid="fragment-back"]', timeout=15000)
                pg.wait_for_timeout(4000)
                row["has_workspace"] = pg.locator('[data-testid="tool-workspace"]').count() > 0
                row["on_stage"] = window_cost(pg, cdp, 5)
                pg.click('[data-testid="fragment-back"] button', force=True)
                pg.wait_for_selector('[data-testid="fragments-mosaic"]', timeout=8000)
                pg.wait_for_timeout(2500)
                row["parked_frame_hidden"] = pg.evaluate("""() => { const f = document.querySelector('[data-testid="tool-workspace"]'); return !f ? null : (f.dataset.parked === 'true' && getComputedStyle(f).display === 'none'); }""")
                row["parked"] = window_cost(pg, cdp, 5)
                row["parked_over_baseline"] = {
                    k: round(row["parked"][k] - res["baseline"][k], 1)
                    for k in ("raf_per_s", "interval_ticks_per_s", "timeouts_per_s", "script_ms_per_s", "task_ms_per_s")
                }
            except Exception as e:
                row["error"] = str(e)[:200]
            res["rooms"].append(row)
            ctx.close()
    b.close()

# a short verdict list: rooms whose PARKED state still runs paint loops or costs script time above the baseline
res["costly_when_parked"] = [
    {"room": r["room"], **{k: v for k, v in r["parked_over_baseline"].items()}, "top_raf": r["parked"]["top_raf"][:2], "top_intervals": r["parked"]["top_intervals"][:2]}
    for r in res["rooms"] if "parked_over_baseline" in r and (r["parked_over_baseline"]["raf_per_s"] > 5 or r["parked_over_baseline"]["script_ms_per_s"] > 15)
]
json.dump(res, open(f"{out}/parked.json", "w"), indent=1)
print(json.dumps(res, indent=1))
