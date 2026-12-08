"""Entrance probe: the Main Mirror chat is the door.
/ shows the open Main Mirror chat at first paint (no landing page, no extra tap to begin), the mosaic of worlds one touch away at the corner crystal (and open by ?mosaic=1), the approved Profile shard opens the profile page,
the House index carries the ordinary rooms (real links, 44px targets), the semantic heading and metadata stay in
the HTML, and /?landing=1 is still the long introduction.
Usage: python qa/entrance_probe.py BASE OUTDIR"""
import sys, json, os
from playwright.sync_api import sync_playwright

base, out = sys.argv[1].rstrip("/"), sys.argv[2]
os.makedirs(out, exist_ok=True)
res = []
with sync_playwright() as p:
    b = p.chromium.launch()
    for w, h, touch in [(390, 844, True), (768, 1024, True), (1440, 900, False)]:
        ctx = b.new_context(viewport={"width": w, "height": h}, device_scale_factor=1, has_touch=touch, is_mobile=touch)
        pg = ctx.new_page()
        errs = []
        pg.on("pageerror", lambda e: errs.append(str(e)[:200]))
        r = {"w": w, "touch": touch}
        tap = (lambda sel: pg.tap(sel)) if touch else (lambda sel: pg.click(sel))
        try:
            resp = pg.goto(f"{base}/", wait_until="domcontentloaded", timeout=60000)
            r["status"] = resp.status if resp else None
            html = resp.text() if resp else ""
            r["html_has_h1"] = "ReflectMe — The Mirror of Coherence Intelligence" in html
            r["html_has_meta_description"] = 'name="description"' in html
            r["html_has_jsonld"] = "application/ld+json" in html
            pg.wait_for_selector('[data-testid="portal-lens"]', timeout=45000)
            # THE CHAT IS THE DOOR: the open Main Mirror chat stands at first paint, the mosaic does not cover it
            pg.wait_for_selector('[data-testid="mirror-ask"]', timeout=30000)
            pg.wait_for_timeout(900)
            r["chat_open_first_paint"] = pg.locator('[data-testid="mirror-ask"]').first.is_visible()
            r["mosaic_closed_first_paint"] = pg.locator('[data-testid="fragments-mosaic"]').count() == 0
            r["launcher_present"] = pg.locator('[data-testid="fragments-launch"]').count() == 1
            ib = pg.locator('[data-testid="mirror-ask"]').first.bounding_box()
            r["chat_input_in_viewport"] = bool(ib and ib["y"] >= 0 and ib["y"] + ib["height"] <= h + 1)
            pg.screenshot(path=f"{out}/{w}-0a-chat-first-paint.png")
            # the mosaic of worlds, one touch away
            tap('[data-testid="fragments-launch"]')
            pg.wait_for_selector('[data-testid="fragments-mosaic"]', timeout=10000)
            r["mosaic_opens_from_launcher"] = True
            pg.wait_for_timeout(900)
            r["landing_root_present"] = pg.locator('[data-testid="landing-root"]').count() > 0
            bb = pg.locator('[data-testid="portal-lens"]').bounding_box()
            r["lens_fullscreen"] = bool(bb and bb["width"] >= w - 2 and bb["height"] >= h * 0.95)
            r["h_scroll"] = pg.evaluate("document.documentElement.scrollWidth > window.innerWidth + 1")
            r["semantic_h1"] = pg.locator('[data-testid="house-semantic"] h1').count() == 1
            r["semantic_links"] = pg.locator('[data-testid="house-semantic"] a').count()
            pg.screenshot(path=f"{out}/{w}-0-first-paint.png")

            # the profile shard — a real tap, a real page
            sh = pg.locator('[data-testid="mosaic-profile"]')
            r["profile_shard_present"] = sh.count() == 1
            if sh.count():
                pg.evaluate("document.querySelector('[data-testid=\"fragments-mosaic\"] .overflow-x-auto').scrollLeft = 0")
                pg.wait_for_timeout(250)
                pb = sh.bounding_box()
                r["profile_shard_box"] = [round(pb["x"]), round(pb["y"]), round(pb["width"]), round(pb["height"])] if pb else None
                r["profile_shard_target_ok"] = bool(pb and pb["width"] >= 44 and pb["height"] >= 44)
                pg.screenshot(path=f"{out}/{w}-1-profile-shard.png")
                tap('[data-testid="mosaic-profile"]')
                try:
                    pg.wait_for_selector('[data-testid="profile-page"]', timeout=20000)
                    r["profile_opens"] = True
                    pg.wait_for_timeout(500)
                    pg.screenshot(path=f"{out}/{w}-2-profile-page.png")
                    pg.keyboard.press("Escape")
                    pg.wait_for_timeout(600)
                except Exception as e:
                    r["profile_opens"] = False
                    r["profile_err"] = str(e)[:120]
                if pg.locator('[data-testid="profile-page"]').count():
                    pg.goto(f"{base}/?mosaic=1", wait_until="domcontentloaded")
                    pg.wait_for_selector('[data-testid="fragments-mosaic"]', timeout=45000)
                    pg.wait_for_timeout(600)

            # the house index
            hi = pg.locator('[data-testid="house-index"]')
            r["house_index_present"] = hi.count() == 1
            if hi.count():
                hb = hi.bounding_box()
                r["house_chip_target_ok"] = bool(hb and hb["width"] >= 44 and hb["height"] >= 44)
                tap('[data-testid="house-index"]')
                pg.wait_for_selector('[data-testid="house-sheet"]', timeout=5000)
                pg.wait_for_timeout(500)
                r["house_links"] = pg.locator('[data-testid="house-sheet"] a[href]').count()
                small = pg.evaluate("""() => [...document.querySelectorAll('[data-testid="house-sheet"] button, [data-testid="house-sheet"] a')].filter(e => { const b = e.getBoundingClientRect(); return b.height > 0 && (b.height < 43.5 || b.width < 43.5); }).map(e => (e.textContent||e.getAttribute('aria-label')||'').trim().slice(0,30))""")
                r["house_small_targets"] = small
                sb = pg.locator('[data-testid="house-sheet"]').bounding_box()
                r["house_sheet_inside_viewport"] = bool(sb and sb["x"] >= -1 and sb["y"] >= -1 and sb["x"] + sb["width"] <= w + 1 and sb["y"] + sb["height"] <= h + 1)
                pg.screenshot(path=f"{out}/{w}-3-house-index.png")
                pg.keyboard.press("Escape")
                pg.wait_for_timeout(300)
                r["house_closes_on_escape"] = pg.locator('[data-testid="house-sheet"]').count() == 0

            # the long introduction is still there, on request
            pg.goto(f"{base}/?landing=1", wait_until="domcontentloaded", timeout=60000)
            pg.wait_for_selector('[data-testid="landing-root"]', timeout=30000)
            pg.wait_for_timeout(1200)
            r["landing_on_request"] = pg.locator('[data-testid="landing-root"]').count() == 1
            r["landing_mosaic_open"] = pg.locator('[data-testid="fragments-mosaic"]').count() > 0
            pg.screenshot(path=f"{out}/{w}-4-landing-on-request.png")
        except Exception as e:
            r["error"] = str(e)[:240]
        r["page_errors"] = errs[:3]
        res.append(r)
        ctx.close()
    b.close()
json.dump(res, open(f"{out}/entrance.json", "w"), indent=1)
print(json.dumps(res, indent=1))
