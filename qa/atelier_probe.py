"""Atelier probe: ArtX is one crystal — the plate is the reading column of studies, the six stones are the atelier's six real windows.
Real taps through the mosaic; /api/artx is intercepted at the network edge (so nothing is generated and no credit is spent), and
the probe checks that choosing a window really changes the `window` the atelier is spoken to in. A long saved thread (verse included)
is pre-seeded in the device's keep to test reading, carrying to the hall, copy, listen and clearing against saved content.
Usage: python qa/atelier_probe.py BASE OUTDIR"""
import sys, json, os
from playwright.sync_api import sync_playwright

base, out = sys.argv[1].rstrip("/"), sys.argv[2]
os.makedirs(out, exist_ok=True)
WINDOWS = ["planetary", "inner", "livinglight", "xenomedia", "multi", "interdimensional"]
VERSE = "Salt on the speaker's skin,\nthe figure rises, rings of frost,\nand every ring remembers wind."
REPLY = "Begin with a shallow tray, a thin plate and fine salt.\n\n" + VERSE

LONG = [{"q": f"Study number {i + 1}", "tag": WINDOWS[i % 6], "a": "\n\n".join(["Paragraph %d of study %d: the light sets down its brush and the room keeps the colour of a held breath, long enough to read at leisure." % (k + 1, i + 1) for k in range(4)] + [VERSE])} for i in range(12)]

res = []
with sync_playwright() as p:
    b = p.chromium.launch()
    for w, h, touch in [(390, 844, True), (768, 1024, True), (1100, 700, False), (1440, 900, False), (1920, 1080, False)]:
        ctx = b.new_context(viewport={"width": w, "height": h}, device_scale_factor=1, has_touch=touch, is_mobile=touch)
        pg = ctx.new_page()
        errs, bodies = [], []
        pg.on("pageerror", lambda e: errs.append(str(e)[:200]))
        r = {"w": w, "h": h}
        tap = (lambda sel: pg.tap(sel)) if touch else (lambda sel: pg.click(sel, force=True))

        def artx(route):
            try:
                bodies.append(json.loads(route.request.post_data or "{}"))
            except Exception:
                pass
            route.fulfill(status=200, content_type="application/json", body=json.dumps({"reply": REPLY}))

        pg.route("**/api/artx", artx)
        try:
            pg.goto(f"{base}/?mosaic=1", wait_until="domcontentloaded", timeout=60000)
            pg.wait_for_selector('[data-testid="fragments-mosaic"]', timeout=45000)
            pg.evaluate("window.localStorage.removeItem('mirror:room-artx')")
            pg.wait_for_timeout(600)
            pg.click('[data-testid="fragment-artx"]', force=True)
            pg.wait_for_selector('[data-testid="atelier"]', timeout=20000)
            pg.wait_for_timeout(900)
            r["studio"] = pg.locator('[data-testid="crystal-studio"]').count() == 1
            r["old_header_gone"] = pg.locator('[data-testid="tool-workspace"] [data-testid="workspace-tab"]').count() == 0
            r["invite"] = pg.locator('[data-testid="at-invite"]').count() == 1
            tools = pg.evaluate("[...document.querySelectorAll('[data-testid=\"cs-tool\"]')].map(e=>e.getAttribute('data-tool'))")
            r["stones"] = tools
            r["stones_ok"] = sorted(tools) == sorted(WINDOWS)
            r["stones_labelled"] = pg.evaluate("[...document.querySelectorAll('[data-testid=\"cs-tool\"]')].every(e=>(e.getAttribute('aria-label')||'').length>3)")
            r["room_fill_pct"] = pg.evaluate("(()=>{const w=document.querySelector('.cs-win[data-open=\"true\"]').getBoundingClientRect();const e=document.querySelector('[data-testid=\"atelier\"]').getBoundingClientRect();return [Math.round(e.width/w.width*100),Math.round(e.height/w.height*100)]})()")
            r["h_scroll"] = pg.evaluate("document.documentElement.scrollWidth > window.innerWidth + 1")
            r["small_targets"] = pg.evaluate("""() => [...document.querySelectorAll('[data-testid="atelier"] button, [data-testid="atelier"] a')]
              .filter(e => { const b = e.getBoundingClientRect(); return b.width > 0 && b.height > 0 && (b.height < 43.5 || b.width < 43.5); })
              .map(e => (e.className || e.tagName) + ':' + Math.round(e.getBoundingClientRect().width) + 'x' + Math.round(e.getBoundingClientRect().height)).slice(0, 8)""")
            pg.screenshot(path=f"{out}/{w}-1-invite.png")

            # each window really is a different voice: speak one study through each, and read back the `window` the atelier was sent
            sent = {}
            for win in WINDOWS:
                st = pg.locator(f'[data-testid="cs-tool"][data-tool="{win}"]')
                if not st.count():
                    sent[win] = "no-stone"
                    continue
                st.first.scroll_into_view_if_needed()
                tap(f'[data-testid="cs-tool"][data-tool="{win}"]')
                pg.wait_for_function("(v)=>document.querySelector('[data-testid=\"atelier\"]')?.getAttribute('data-window')===v", arg=win, timeout=5000)
                n = len(bodies)
                pg.fill('[data-testid="simple-room-input"]', f"A study in {win}")
                tap('[data-testid="simple-room-send"]')
                pg.wait_for_function("(n)=>document.querySelectorAll('[data-testid=\"at-study-body\"]').length>=n", arg=len(WINDOWS) and (WINDOWS.index(win) + 1), timeout=10000)
                sent[win] = bodies[n]["window"] if len(bodies) > n else "none"
            r["windows_sent"] = sent
            r["windows_distinct"] = all(sent.get(x) == x for x in WINDOWS)
            r["studies"] = pg.locator('[data-testid="at-study"]').count()
            r["verse_breaks"] = pg.evaluate("(()=>{const p=[...document.querySelectorAll('.at-line')].pop();return getComputedStyle(p).whiteSpace})()")
            pg.screenshot(path=f"{out}/{w}-2-studies.png")

            # carry / copy / listen on the latest study
            r["actions"] = pg.locator('[data-testid="at-actions"]').count()
            tap('[data-testid="at-carry"] >> nth=-1')
            pg.wait_for_timeout(900)
            r["carry_opens"] = pg.evaluate("!!document.querySelector('[role=\"dialog\"]')")
            pg.screenshot(path=f"{out}/{w}-3-carry.png")
            pg.keyboard.press("Escape")
            pg.wait_for_timeout(300)
            # Escape closes the sheet — it must not also leave the room
            r["escape_closes_sheet_only"] = pg.evaluate("!document.querySelector('[role=\"dialog\"][aria-modal=\"true\"]')") and pg.locator('[data-testid="crystal-studio"]').count() == 1

            # saved content: a LONG thread from the device's keep
            pg.evaluate("(v)=>window.localStorage.setItem('mirror:room-artx', JSON.stringify(v))", LONG)
            # a refresh lands INSIDE the crystal (the address carries the room; the fragment follows it) — never the old tab interface
            pg.reload(wait_until="domcontentloaded")
            pg.wait_for_selector('[data-testid="at-study"]', timeout=45000)
            r["reload_keeps_crystal"] = pg.locator('[data-testid="crystal-studio"]').count() == 1
            r["reload_old_header_gone"] = pg.locator('[data-testid="tool-workspace"] [data-testid="workspace-tab"]').count() == 0
            pg.wait_for_timeout(700)
            r["long_studies"] = pg.locator('[data-testid="at-study"]').count()
            r["reading"] = pg.evaluate("(()=>{const p=document.querySelector('.at-line');const b=p.getBoundingClientRect();const s=document.querySelector('.at-scroll');return {measure:Math.round(b.width),font:parseFloat(getComputedStyle(p).fontSize),line:getComputedStyle(p).lineHeight,scrollable:s.scrollHeight>s.clientHeight+4}})()")
            pg.screenshot(path=f"{out}/{w}-4-long.png")
            pg.evaluate("document.querySelector('.at-scroll').scrollTop = 1e6")
            pg.wait_for_timeout(300)
            pg.screenshot(path=f"{out}/{w}-5-long-end.png")
            r["h_scroll_long"] = pg.evaluate("document.documentElement.scrollWidth > window.innerWidth + 1")
            tap('[data-testid="at-clear"]')
            pg.wait_for_selector('[data-testid="at-invite"]', timeout=5000)
            r["cleared"] = True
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
