"""Observatory probe: Interplanetary is one crystal — the plate is the working room, the six fragments are its six views.
Real taps through the mosaic into the observatory; every view reads the real archive (public/chronoscope); the civilization
conversation is intercepted at the network edge, so nothing is generated and no credit is spent.
Usage: python qa/observatory_probe.py BASE OUTDIR"""
import sys, json, os
from playwright.sync_api import sync_playwright

base, out = sys.argv[1].rstrip("/"), sys.argv[2]
os.makedirs(out, exist_ok=True)
VIEWS = ["civilizations", "worlds", "technology", "life", "systems", "discovery"]
res = []
with sync_playwright() as p:
    b = p.chromium.launch()
    for w, h, touch in [(390, 844, True), (768, 1024, True), (1100, 700, False), (1440, 900, False), (1920, 1080, False)]:
        ctx = b.new_context(viewport={"width": w, "height": h}, device_scale_factor=1, has_touch=touch, is_mobile=touch)
        pg = ctx.new_page()
        errs = []
        pg.on("pageerror", lambda e: errs.append(str(e)[:200]))
        r = {"w": w, "h": h}
        tap = (lambda sel: pg.tap(sel)) if touch else (lambda sel: pg.click(sel, force=True))
        # the civilization conversation never leaves the browser
        pg.route("**/api/codex-chat", lambda route: route.fulfill(status=200, content_type="application/json", body=json.dumps({"reply": "We keep the quiet between stars as our oldest hymn."})))
        try:
            pg.goto(f"{base}/?mosaic=1", wait_until="domcontentloaded", timeout=60000)
            pg.wait_for_selector('[data-testid="fragments-mosaic"]', timeout=45000)
            pg.wait_for_timeout(800)
            pg.click('[data-testid="fragment-interplanetary"]', force=True)
            pg.wait_for_selector('[data-testid="observatory"]', timeout=20000)
            # the plate opens on a picture (the dossier); on a narrow plate the list stands behind a Back hand
            pg.wait_for_selector('[data-testid="ob-dossier"]', timeout=20000)
            r["opens_on_picture"] = pg.locator('[data-testid="ob-dossier"]').first.is_visible()
            if not pg.locator('[data-testid="ob-row"]').first.is_visible():
                r["list_behind_back"] = True
                tap('[data-testid="ob-back-list"]')
            pg.wait_for_selector('[data-testid="ob-row"]', state="visible", timeout=20000)
            pg.wait_for_timeout(900)
            r["studio"] = pg.locator('[data-testid="crystal-studio"]').count() == 1
            r["old_header_gone"] = pg.locator('[data-testid="tool-workspace"] [data-testid="workspace-tab"]').count() == 0
            r["hands"] = pg.locator('[data-testid="cs-tool"]').count()
            r["hands_labelled"] = pg.evaluate("[...document.querySelectorAll('[data-testid=\"cs-tool\"]')].map(e=>e.getAttribute('aria-label')).every(x=>x&&x.length>3)")
            r["h_scroll"] = pg.evaluate("document.documentElement.scrollWidth > window.innerWidth + 1")
            r["key"] = pg.locator('[data-testid="ob-key"] li').count()
            r["reference"] = pg.locator('[data-testid="ob-reference"] li').count()
            r["rows"] = pg.locator('[data-testid="ob-row"]').count()
            r["dossier"] = pg.locator('[data-testid="ob-dossier"]').count()
            r["imagined_badge"] = pg.locator('[data-testid="ob-dossier"] [data-epi="imagined"]').count()
            r["room_fill_pct"] = pg.evaluate("(()=>{const w=document.querySelector('.cs-win[data-open=\"true\"]').getBoundingClientRect();const e=document.querySelector('[data-testid=\"observatory\"]').getBoundingClientRect();return [Math.round(e.width/w.width*100),Math.round(e.height/w.height*100)]})()")
            r["room_box"] = pg.evaluate("(()=>{const b=document.querySelector('[data-testid=\"observatory\"]').getBoundingClientRect();return [Math.round(b.width),Math.round(b.height)]})()")
            # no tap target smaller than 44px among the room's own buttons
            r["small_targets"] = pg.evaluate("""() => [...document.querySelectorAll('[data-testid="observatory"] button, [data-testid="observatory"] a')]
              .filter(e => { const b = e.getBoundingClientRect(); return b.width > 0 && b.height > 0 && (b.height < 43.5 || b.width < 43.5) && !e.closest('.ob-chart'); })
              .map(e => (e.className || e.tagName) + ':' + Math.round(e.getBoundingClientRect().width) + 'x' + Math.round(e.getBoundingClientRect().height)).slice(0, 8)""")
            pg.screenshot(path=f"{out}/{w}-1-civilizations.png")
            # the four dimensions of one record
            first = pg.locator('[data-testid="ob-row"]').first
            first.scroll_into_view_if_needed()
            tap('[data-testid="ob-row"] >> nth=0')
            pg.wait_for_timeout(500)
            r["plates"] = pg.locator('[data-testid="ob-dossier"] .ob-plate').count()
            r["stage_img"] = pg.locator('[data-testid="ob-stage"] img').count()
            pg.wait_for_selector('[data-testid="ob-record"] .ob-prose', timeout=15000)
            r["record_opens"] = True
            pg.screenshot(path=f"{out}/{w}-2-record.png")
            # speak with this civilization (mocked at the edge)
            tap('[data-testid="ob-talk"]')
            pg.wait_for_selector('[data-testid="civ-chat-input"]', timeout=8000)
            tap('[data-testid="civ-chat-starter"] >> nth=0')
            pg.wait_for_selector('[data-testid="civ-chat-reply"]', timeout=10000)
            r["dialogue_reply"] = "quiet between stars" in pg.locator('[data-testid="civ-chat-reply"]').first.inner_text()
            pg.screenshot(path=f"{out}/{w}-3-dialogue.png")
            tap('[data-testid="civ-chat-close"]')
            pg.wait_for_selector('[data-testid="ob-dossier"]', timeout=5000)
            # the six views are the six fragments — each a real tap
            views = {}
            for v in VIEWS:
                tool = pg.locator(f'[data-testid="cs-tool"][data-tool="{v}"]')
                if not tool.count():
                    views[v] = "no-fragment"
                    continue
                tool.first.scroll_into_view_if_needed()
                tap(f'[data-testid="cs-tool"][data-tool="{v}"]')
                pg.wait_for_function("(v)=>document.querySelector('[data-testid=\"observatory\"]')?.getAttribute('data-view')===v", arg=v, timeout=5000)
                pg.wait_for_timeout(500)
                views[v] = {
                    "title": pg.locator('[data-testid="ob-view"]').inner_text(),
                    "reference": pg.locator('[data-testid="ob-reference"] li').count(),
                    "h_scroll": pg.evaluate("document.documentElement.scrollWidth > window.innerWidth + 1"),
                }
                if v in ("worlds", "technology", "life"):
                    views[v]["cards"] = pg.locator('[data-testid="ob-card"]').count()
                    views[v]["dossier"] = pg.locator('[data-testid="ob-dossier"]').count()
                if v == "systems":
                    views[v]["chart"] = pg.locator('[data-testid="ob-chart"]').count()
                    views[v]["systems"] = pg.locator('[data-testid="ob-systems"] li').count()
                    tap('[data-testid="ob-region"][data-region="arm"]')
                    pg.wait_for_timeout(300)
                    views[v]["arm_systems"] = pg.locator('[data-testid="ob-systems"] li').count()
                if v == "discovery":
                    pg.fill('[data-testid="ob-search"]', "centauri")
                    pg.wait_for_timeout(400)
                    views[v]["hits"] = pg.locator('[data-testid="ob-hits"] li').count()
                pg.screenshot(path=f"{out}/{w}-4-{v}.png")
            r["views"] = views
            pressed = pg.locator('[data-testid="cs-tool"][aria-pressed="true"]').count()
            r["active_hand_marked"] = pressed == 1
        except Exception as e:
            r["error"] = str(e)[:400]
            try:
                pg.screenshot(path=f"{out}/{w}-error.png")
            except Exception:
                pass
        r["page_errors"] = errs[:3]
        res.append(r)
        ctx.close()
    b.close()
print(json.dumps(res, indent=1))
json.dump(res, open(f"{out}/results.json", "w"), indent=1)
