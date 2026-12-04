"""Fragments probe: mosaic -> zoom into a piece -> typing still works -> back.
Usage: python qa/fragments_probe.py BASE OUTDIR   (BASE may be a preview url)"""
import sys, json, os, re
from playwright.sync_api import sync_playwright

base, out = sys.argv[1].rstrip("/"), sys.argv[2]
os.makedirs(out, exist_ok=True)
VIEWS = [(320, 640), (375, 812), (390, 844), (768, 1024), (1024, 768), (1440, 900)]
PIECES = ["hyperx", "quantum", "interplanetary", "book-waver", "akashic", "invent", "manifest", "aether-melody", "artx", "mirror-core", "healing"]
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
                st = {}
                st["studio"] = pg.locator('[data-testid="crystal-studio"]').count() == 1
                if st["studio"]:
                    st["tiles"] = pg.locator('[data-testid="cs-tool"]').count()
                    st["old_frame_gone"] = pg.locator('[data-testid="fragment-frame"]').count() == 0 and pg.locator('[data-testid="fragment-crest"]').count() == 0
                    st["layout_ok"] = pg.evaluate("""() => {
                      const r=document.querySelector('[data-testid="crystal-studio"]').getBoundingClientRect();
                      const room=document.querySelector('[data-testid="cs-room"]').getBoundingClientRect();
                      const back=document.querySelector('[data-testid="scope-exit"]').getBoundingClientRect();
                      const sats=[...document.querySelectorAll('[data-testid="cs-tool"]')].map(e=>e.getBoundingClientRect());
                      const outside=sats.filter(b=>b.left<-2||b.right>innerWidth+2||b.bottom>innerHeight+2).length;
                      return {roomBelowControls: room.top >= back.bottom - 2, roomInside: room.left>=r.left-1 && room.right<=r.right+1 && room.bottom<=r.bottom+1, roomH: Math.round(room.height), roomW: Math.round(room.width), satsOutside: outside, hscroll: document.documentElement.scrollWidth > innerWidth+1};
                    }""")
                    pg.screenshot(path=f"{out}/{w}-2s-studio-{pid}.png")
                    st["mode"] = pg.locator('.cs-frame').first.get_attribute("data-mode")
                    fb = pg.locator('[data-testid="cs-focus"]')
                    if fb.count():
                        fb.first.click(); pg.wait_for_timeout(700)
                        st["focus_hides_sats"] = pg.locator('.cs-item[data-primary="false"]').evaluate_all("els=>els.every(e=>getComputedStyle(e).opacity==='0')")
                        pg.screenshot(path=f"{out}/{w}-2t-focus-{pid}.png")
                        fb.first.click(); pg.wait_for_timeout(700)
                r[f"studio_{pid}"] = st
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
                if pid in ("hyperx", "quantum") and st.get("tiles"):
                    ANSWER = "[Established] Sleep consolidates memory in measurable ways.\n[Interpretation] The size of the effect varies between studies.\n[Speculative] Dreaming may rehearse threat responses."
                    pg.route("**/api/transmission", lambda route: route.fulfill(status=200, content_type="application/json", body=json.dumps({"transmission": ANSWER})))
                    tool = "evidence" if pid == "hyperx" else "explain"
                    pg.locator(f'[data-testid="cs-tool"][data-tool="{tool}"]').first.click()
                    pg.wait_for_selector('[data-testid="cw-panel"]', timeout=5000)
                    pg.wait_for_timeout(600); pg.locator('[data-testid="cw-question"]').fill("Why do we dream?")
                    pg.screenshot(path=f"{out}/{w}-2u-{pid}-panel.png")
                    pg.locator('[data-testid="cw-run"]').click()
                    try:
                        pg.wait_for_selector('[data-testid="cw-finding"]', timeout=9000)
                    except Exception:
                        pass
                    pg.wait_for_timeout(400)
                    r[f"findings_{pid}"] = pg.locator('[data-testid="cw-finding"]').count()
                    pg.screenshot(path=f"{out}/{w}-2v-{pid}-run.png")
                    pg.locator('[data-testid="cw-back"]').click(); pg.wait_for_timeout(300)
                    r[f"room_back_{pid}"] = pg.locator('[data-testid="cs-room"][data-covered="false"]').count() == 1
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
