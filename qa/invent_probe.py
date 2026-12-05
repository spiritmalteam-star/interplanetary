"""Invent probe: the laboratory is one crystal — the plate is the drafting table, the six stones are real instruments.
Real taps through the mosaic; every engine (the forge's words, the instruments, the coil strike) is intercepted at the
network edge, so nothing is generated and no credit is spent. The device's keep is pre-seeded with a LONG thread so the
reading space, the blueprint index and the publication hand are verified against saved content.
Usage: python qa/invent_probe.py BASE OUTDIR"""
import sys, json, os
from playwright.sync_api import sync_playwright

base, out = sys.argv[1].rstrip("/"), sys.argv[2]
os.makedirs(out, exist_ok=True)

REPLY = "A copper coil, wound around a glass spine, hums at the frequency of a sleeping bird.\n\nStart with a table-top model: wire, a nail, a battery. If the nail warms, the idea breathes."
MYSTERY = {"name": "The Lantern Loom", "essence": "A loom that weaves daylight into thread for dim rooms.", "purpose": "It lets a dark room keep a small sun.", "first_stroke": "Wind one copper wire around a glass jar.", "whisper": "Light is only patient weather."}
TOOL = {"title": "The Crucible", "lines": [{"key": "Strength", "text": "It solves a real, daily irritation.", "highlight": True}, {"key": "Weak point", "text": "The first model may be fragile."}]}

# a long saved bench — 14 plates of real-looking paragraphs, so reading is tested at length
LONG = [{"q": f"Sketch idea number {i + 1}", "a": "\n\n".join(f"Paragraph {k + 1} of plate {i + 1}: " + REPLY.replace("\n\n", " ") for k in range(5))} for i in range(14)]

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
        pg.route("**/api/transmission", lambda route: route.fulfill(status=200, content_type="application/json", body=json.dumps({"transmission": REPLY})))
        pg.route("**/api/forge", lambda route: route.fulfill(status=200, content_type="application/json", body=json.dumps({"mystery": MYSTERY})))
        pg.route("**/api/invent-tool", lambda route: route.fulfill(status=200, content_type="application/json", body=json.dumps({"result": TOOL})))
        try:
            # first visit: an empty bench (nothing saved)
            pg.goto(f"{base}/?mosaic=1", wait_until="domcontentloaded", timeout=60000)
            pg.wait_for_selector('[data-testid="fragments-mosaic"]', timeout=45000)
            pg.evaluate("window.localStorage.removeItem('mirror:room-invent')")
            pg.wait_for_timeout(600)
            pg.click('[data-testid="fragment-invent"]', force=True)
            pg.wait_for_selector('[data-testid="invent-lab"]', timeout=20000)
            pg.wait_for_timeout(800)
            r["studio"] = pg.locator('[data-testid="crystal-studio"]').count() == 1
            r["old_header_gone"] = pg.locator('[data-testid="tool-workspace"] [data-testid="workspace-tab"]').count() == 0
            r["blank_sheet"] = pg.locator(".in-blank").count() == 1
            r["sparks"] = pg.locator('[data-testid="simple-room-seed"]').count()
            tools = pg.evaluate("[...document.querySelectorAll('[data-testid=\"cs-tool\"]')].map(e=>e.getAttribute('data-tool'))")
            r["stones"] = tools
            r["stones_labelled"] = pg.evaluate("[...document.querySelectorAll('[data-testid=\"cs-tool\"]')].every(e=>(e.getAttribute('aria-label')||'').length>3)")
            r["room_fill_pct"] = pg.evaluate("(()=>{const w=document.querySelector('.cs-win[data-open=\"true\"]').getBoundingClientRect();const e=document.querySelector('[data-testid=\"invent-lab\"]').getBoundingClientRect();return [Math.round(e.width/w.width*100),Math.round(e.height/w.height*100)]})()")
            r["h_scroll"] = pg.evaluate("document.documentElement.scrollWidth > window.innerWidth + 1")
            r["small_targets"] = pg.evaluate("""() => [...document.querySelectorAll('[data-testid="invent-lab"] button, [data-testid="invent-lab"] a')]
              .filter(e => { const b = e.getBoundingClientRect(); return b.width > 0 && b.height > 0 && (b.height < 43.5 || b.width < 43.5); })
              .map(e => (e.className || e.tagName) + ':' + Math.round(e.getBoundingClientRect().width) + 'x' + Math.round(e.getBoundingClientRect().height)).slice(0, 8)""")
            pg.screenshot(path=f"{out}/{w}-1-bench-empty.png")

            # speak a spark to the forge (mocked) — a numbered plate stands on the bench
            pg.fill('[data-testid="simple-room-input"]', "A lamp that stores the day")
            tap('[data-testid="simple-room-send"]')
            pg.wait_for_selector('[data-testid="in-plate"] .in-plate__body', timeout=10000)
            r["plate_reply"] = "copper coil" in pg.locator('[data-testid="in-plate"] .in-plate__body').first.inner_text()
            r["proceed_chips"] = pg.locator('[data-testid="simple-room-proceed-chip"]').count()
            pg.screenshot(path=f"{out}/{w}-2-bench-plate.png")

            # instruments: the real tool wall, mocked at the edge
            if pg.locator('[data-testid="cs-tool"][data-tool="instruments"]').count():
                tap('[data-testid="cs-tool"][data-tool="instruments"]')
                pg.wait_for_selector('[data-testid="tool-wall"]', timeout=5000)
                pg.click('[data-testid="tool-chip-crucible"]', force=True)
                pg.fill('[data-testid="tool-input"]', "A kettle that sings when it boils")
                tap('[data-testid="work-tool"]')
                pg.wait_for_selector('[data-testid="tool-result"]', timeout=10000)
                r["instrument_result"] = "real, daily irritation" in pg.locator('[data-testid="tool-result"]').inner_text()
                pg.screenshot(path=f"{out}/{w}-3-instruments.png")

            # the coil: three dials, a strike, a creation
            if pg.locator('[data-testid="cs-tool"][data-tool="strike"]').count():
                tap('[data-testid="cs-tool"][data-tool="strike"]')
                pg.wait_for_selector('[data-testid="mystery-chamber"]', timeout=5000)
                pg.screenshot(path=f"{out}/{w}-4-coil-idle.png")
                tap('[data-testid="strike-forge"]')
                pg.wait_for_selector('[data-testid="mystery-card"]', timeout=10000)
                r["mystery_name"] = pg.locator('[data-testid="mystery-card"] .in-name').inner_text()
                r["draft_figure"] = pg.locator('[data-testid="mystery-card"] figure').count()
                pg.screenshot(path=f"{out}/{w}-5-coil-struck.png")

            # saved content: a LONG bench from the device's keep — read, index, publish
            pg.evaluate("(v)=>window.localStorage.setItem('mirror:room-invent', JSON.stringify(v))", LONG)
            # a refresh lands INSIDE the crystal (the address carries the room; the fragment follows it) — never the old tab interface
            pg.reload(wait_until="domcontentloaded")
            pg.wait_for_selector('[data-testid="in-plate"]', timeout=45000)
            r["reload_keeps_crystal"] = pg.locator('[data-testid="crystal-studio"]').count() == 1
            r["reload_old_header_gone"] = pg.locator('[data-testid="tool-workspace"] [data-testid="workspace-tab"]').count() == 0
            pg.wait_for_timeout(700)
            r["long_plates"] = pg.locator('[data-testid="in-plate"]').count()
            canvas = pg.evaluate("(()=>{const c=document.querySelector('.in-canvas');const b=c.getBoundingClientRect();return {w:Math.round(b.width),h:Math.round(b.height),scrollable:c.scrollHeight>c.clientHeight+4}})()")
            r["canvas"] = canvas
            r["reading_measure"] = pg.evaluate("(()=>{const p=document.querySelector('.in-plate__body p');const b=p.getBoundingClientRect();return {w:Math.round(b.width),font:parseFloat(getComputedStyle(p).fontSize),line:getComputedStyle(p).lineHeight}})()")
            pg.screenshot(path=f"{out}/{w}-6-long-bench.png")
            pg.evaluate("document.querySelector('.in-canvas').scrollTop = 1e6")
            pg.wait_for_timeout(300)
            pg.screenshot(path=f"{out}/{w}-7-long-bench-end.png")
            r["h_scroll_long"] = pg.evaluate("document.documentElement.scrollWidth > window.innerWidth + 1")

            tap('[data-testid="cs-tool"][data-tool="archive"]')
            pg.wait_for_selector('[data-testid="in-blueprints"]', timeout=5000)
            r["blueprints"] = pg.locator('[data-testid="in-blueprint"]').count()
            pg.screenshot(path=f"{out}/{w}-8-blueprints.png")
            tap('[data-testid="in-blueprint"] >> nth=3')
            pg.wait_for_selector('[data-testid="simple-room-thread"]', timeout=5000)
            r["blueprint_opens_bench"] = pg.locator('[data-testid="invent-lab"]').get_attribute("data-station") == "bench"

            # publish: the hand opens the hall's own sheet for the latest finished plate
            tap('[data-testid="cs-tool"][data-tool="publish"]')
            pg.wait_for_timeout(900)
            r["publish_opens"] = pg.evaluate("!!document.querySelector('[role=\"dialog\"], [data-testid^=\"publish\"]')")
            pg.screenshot(path=f"{out}/{w}-9-publish.png")
            pg.keyboard.press("Escape")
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
