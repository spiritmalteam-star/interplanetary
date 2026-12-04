"""Fragments probe: mosaic -> zoom into a piece -> typing still works -> back.
Usage: python qa/fragments_probe.py BASE OUTDIR   (BASE may be a preview url)"""
import sys, json, os
from playwright.sync_api import sync_playwright

base, out = sys.argv[1].rstrip("/"), sys.argv[2]
os.makedirs(out, exist_ok=True)
VIEWS = [(320, 640), (375, 812), (390, 844), (768, 1024), (1024, 768), (1440, 900)]
PIECES = ["hyperx", "akashic", "healing", "interplanetary", "book-waver"]
res = []
with sync_playwright() as p:
    b = p.chromium.launch()
    for w, h in VIEWS:
        ctx = b.new_context(viewport={"width": w, "height": h}, device_scale_factor=1)
        pg = ctx.new_page()
        errs = []
        pg.on("pageerror", lambda e: errs.append(str(e)[:200]))
        r = {"w": w, "h": h}
        try:
            resp = pg.goto(f"{base}/", wait_until="domcontentloaded", timeout=60000)
            r["status"] = resp.status if resp else None
            r["title"] = pg.title()[:80]
            pg.wait_for_selector('[data-testid="portal-lens"]', timeout=45000)
            pg.wait_for_selector('[data-testid="fragments-mosaic"]', timeout=20000)
            r["mosaic_open_by_default"] = True
            pg.wait_for_timeout(900)
            bb = pg.locator('[data-testid="portal-lens"]').bounding_box()
            r["fullscreen_default"] = bool(bb and bb["width"] >= w - 2 and bb["height"] >= h * 0.9)
            r["lens_box"] = [round(bb["width"]), round(bb["height"])] if bb else None
            r["h_scroll"] = pg.evaluate("document.documentElement.scrollWidth > window.innerWidth + 1")
            pg.screenshot(path=f"{out}/{w}-0-default.png")
            r["pieces"] = pg.locator('[data-testid^="fragment-"][aria-label]').count()
            r["whole_mosaic_visible"] = pg.evaluate("""() => {
              const els=[...document.querySelectorAll('[data-testid^="fragment-"][aria-label]')];
              return els.length>0 && els.every(e=>{const b=e.getBoundingClientRect();return b.left>=-1&&b.top>=-1&&b.right<=innerWidth+1&&b.bottom<=innerHeight+1&&b.width>8});
            }""")
            r["names_listed"] = pg.locator('[data-testid^="fragment-name-"]:visible').count()
            pg.screenshot(path=f"{out}/{w}-1-mosaic.png")
            r["old_nav_visible"] = pg.locator('[data-testid="landing-nav-indream"]').is_visible()
            sb = pg.locator('[data-testid="fragments-sound"]').first
            before = sb.get_attribute("aria-pressed")
            sb.click()
            r["sound_toggles"] = sb.get_attribute("aria-pressed") != before
            sb.click()
            for pid in PIECES:
                pg.click(f'[data-testid="fragment-{pid}"]', force=True)
                pg.wait_for_selector('[data-testid="fragment-back"]', timeout=5000)
                pg.wait_for_timeout(800)
                pg.screenshot(path=f"{out}/{w}-2-{pid}.png")
                if pid == "hyperx":
                    r["rail_stages"] = pg.locator('[data-testid="workspace-stage"]').count()
                    if r["rail_stages"]:
                        pg.locator('[data-testid="workspace-stage"]').nth(1).click(force=True)
                        pg.wait_for_timeout(300)
                        ta0 = pg.locator('[data-testid="portal-lens"] textarea, [data-testid="portal-lens"] input[type=text]').first
                        r["rail_fills_draft"] = bool(ta0.count() and "evidence" in ta0.input_value().lower())
                        pg.screenshot(path=f"{out}/{w}-2d-rail-hyperx.png")
                        if ta0.count(): ta0.fill("")
                if pid == "interplanetary":
                    pg.wait_for_timeout(1200)
                    r["crystal_suggestions"] = pg.locator('[data-testid="crystal-suggestion"]').count()
                    r["crystal_label_text_len"] = len((pg.locator('[data-testid="crystal-suggestion"]').first.inner_text() if r["crystal_suggestions"] else ""))
                    pg.screenshot(path=f"{out}/{w}-2b-crystal-suggestions.png")
                    tg = pg.locator('[data-testid="crystal-toggle"]').first
                    tg.click(); pg.wait_for_timeout(300)
                    r["normal_view_marks"] = pg.locator('[data-testid="crystal-suggestions"][data-crystal="off"]').count() > 0 or pg.locator('[data-testid="fragment-frame"][data-crystal="off"]').count() > 0
                    pg.screenshot(path=f"{out}/{w}-2c-normal-view.png")
                    tg.click(); pg.wait_for_timeout(300)
                ta = pg.locator('[data-testid="portal-lens"] textarea, [data-testid="portal-lens"] input[type=text]').first
                if ta.count():
                    ta.fill("hello")
                    r[f"typing_{pid}"] = ta.input_value() == "hello"
                    ta.fill("")
                pg.click('[data-testid="fragment-back"]')
                pg.wait_for_selector('[data-testid="fragments-mosaic"]', timeout=5000)
                pg.wait_for_timeout(600)
            try:
                pg.click('[data-testid="fragments-close"]')
                pg.wait_for_selector('[data-testid="fragments-launch"]', timeout=5000)
                pg.screenshot(path=f"{out}/{w}-3-fullscreen-closed.png")
                pg.click('[data-testid="fragments-launch"]')
                pg.wait_for_selector('[data-testid="fragments-mosaic"]', timeout=8000)
                pg.wait_for_timeout(700)
                pg.screenshot(path=f"{out}/{w}-4-fullscreen-mosaic.png")
                pg.click('[data-testid="fragment-quantum"]', force=True)
                pg.wait_for_selector('[data-testid="fragment-back"]', timeout=5000)
                pg.wait_for_timeout(800)
                pg.screenshot(path=f"{out}/{w}-5-fullscreen-quantum.png")
                r["fullscreen_ok"] = True
            except Exception as e2:
                r["fullscreen_error"] = str(e2)[:200]
        except Exception as e:
            r["error"] = str(e)[:300]
        r["page_errors"] = errs[:3]
        res.append(r)
        ctx.close()
    b.close()
json.dump(res, open(f"{out}/result.json", "w"), indent=1)
print(json.dumps(res, indent=1))
