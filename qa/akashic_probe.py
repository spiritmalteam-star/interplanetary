"""Akashic probe: a peaceful transparent reading sanctuary through a LONG transmission, with listening, copying, sharing and
visualization all reached through the room's own stones. The Librarian, the voice and the visualization atelier are
intercepted at the network edge, so nothing is generated and no credit is spent. The first ask is held open (the seeking
state) and then dropped (the quiet error and its retry); the retry is answered with a ~2,400-word record.
Usage: python qa/akashic_probe.py BASE OUTDIR"""
import sys, json, os, io, wave
from playwright.sync_api import sync_playwright

base, out = sys.argv[1].rstrip("/"), sys.argv[2]
os.makedirs(out, exist_ok=True)

LINES = [
    "Before the ice there was a city that kept time by the sound of its own rivers, and every bridge was tuned to a different hour.",
    "The archivists of that place wrote nothing down; they hummed the ledgers into the pillars and trusted the stone to remember.",
    "When the cold arrived it did not come as an enemy but as a slow guest, folding the water into glass, one street at a time.",
    "The old ones say the last bell rang under the surface for a full season, and that the children could hear it through their boots.",
    "What survives is not the city but the habit of listening, passed from hand to hand like a warm coin in a winter market.",
    "A traveller who kneels on the frozen canal at dusk may still feel the faint arithmetic of the bridges, counting toward morning.",
]


def para(i):
    return " ".join(LINES[(i + j) % len(LINES)] for j in range(3 + i % 3))


def record(tag):
    return {"title": f"The River City Beneath the Ice {tag}", "era": "Before the Long Winter · the age of tuned bridges",
            "record": "\n\n".join(para(i) for i in range(20)), "seal": "So the city slept, and the sleeping was a kind of keeping.", "entrance": "the cold guest"}


buf = io.BytesIO()
with wave.open(buf, "wb") as w:
    w.setnchannels(1); w.setsampwidth(1); w.setframerate(8000); w.writeframes(b"\x80" * 16000)
WAV = buf.getvalue()

SVG = "data:image/svg+xml;utf8," + "<svg xmlns='http://www.w3.org/2000/svg' width='1024' height='576'><defs><linearGradient id='g' x1='0' y1='0' x2='1' y2='1'><stop offset='0' stop-color='%23102a4a'/><stop offset='1' stop-color='%23c9b8ff'/></linearGradient></defs><rect width='1024' height='576' fill='url(%23g)'/><circle cx='512' cy='300' r='120' fill='none' stroke='white' stroke-width='3'/></svg>"
ARTIFACT = {"id": "viz-1", "mode": "illustration", "subject": "the river city beneath the ice", "title": "The Tuned Bridges", "subtitle": "A vision of the frozen city",
            "whisper": "Here is how the cold guest might have looked.", "explanation": "A speculative illustration drawn from the record above.",
            "discernment": "Imagined — no documented city of this kind is known.", "imageUrl": SVG, "downloadUrl": None, "prompt": "a frozen canal city with tuned bridges",
            "panels": [], "diagram": None, "annotations": [], "slides": [], "createdAt": "2026-12-04T10:00:00.000Z"}

res = []
with sync_playwright() as p:
    b = p.chromium.launch(args=["--autoplay-policy=no-user-gesture-required"])
    for w, h, touch in [(390, 844, True), (768, 1024, True), (1100, 700, False), (1440, 900, False), (1920, 1080, False)]:
        ctx = b.new_context(viewport={"width": w, "height": h}, device_scale_factor=1, has_touch=touch, is_mobile=touch, permissions=["clipboard-read", "clipboard-write"])
        ctx.add_init_script("navigator.share = async (d) => { window.__shared = d; }; navigator.canShare = () => true;")
        pg = ctx.new_page()
        errs, calls, held = [], {"akashic": 0, "tts": 0, "visualize": 0}, []
        pg.on("pageerror", lambda e: errs.append(str(e)[:200]))
        r = {"w": w, "h": h}
        tap = (lambda sel: pg.tap(sel)) if touch else (lambda sel: pg.click(sel, force=True))

        def on_ak(route):
            calls["akashic"] += 1
            if calls["akashic"] == 1:
                held.append(route)  # the Librarian is held open: the seeking state
                return
            route.fulfill(status=200, content_type="application/json", body=json.dumps(record("" if calls["akashic"] == 2 else "· continued")))
        pg.route("**/api/akashic", on_ak)
        pg.route("**/api/tts", lambda route: (calls.__setitem__("tts", calls["tts"] + 1), route.fulfill(status=200, content_type="audio/wav", body=WAV))[1])
        pg.route("**/api/visualize", lambda route: (calls.__setitem__("visualize", calls["visualize"] + 1), route.fulfill(status=200, content_type="application/json", body=json.dumps({"artifact": ARTIFACT})))[1])

        def metrics(label):
            r[label] = pg.evaluate("""() => {
              const win = document.querySelector('.cs-win[data-open="true"]'); const room = document.querySelector('[data-crystal-room="akashic"]');
              if (!win || !room) return null; const a = win.getBoundingClientRect(), b = room.getBoundingClientRect();
              return {fill: [Math.round(b.width / a.width * 100), Math.round(b.height / a.height * 100)]};
            }""")

        def small_targets():
            return pg.evaluate("""() => [...document.querySelectorAll('[data-crystal-room="akashic"] button, [data-crystal-room="akashic"] a')]
              .filter(e => { const b = e.getBoundingClientRect(); return b.width > 0 && b.height > 0 && (b.height < 43.5 || b.width < 43.5); })
              .map(e => (e.getAttribute('data-testid') || e.getAttribute('aria-label') || e.className || e.tagName).toString().slice(0, 40) + ':' + Math.round(e.getBoundingClientRect().width) + 'x' + Math.round(e.getBoundingClientRect().height)).slice(0, 10)""")

        def hscroll():
            return pg.evaluate("document.documentElement.scrollWidth > window.innerWidth + 1")

        try:
            pg.goto(f"{base}/?mosaic=1", wait_until="domcontentloaded", timeout=60000)
            pg.wait_for_selector('[data-testid="fragments-mosaic"]', timeout=45000)
            pg.wait_for_timeout(600)
            pg.click('[data-testid="fragment-akashic"]', force=True)
            pg.wait_for_selector('[data-testid="akashic-invitation"]', timeout=20000)
            pg.wait_for_timeout(900)
            r["studio"] = pg.locator('[data-testid="crystal-studio"]').count() == 1
            r["old_header_gone"] = pg.locator('[data-testid="tool-workspace"] [data-testid="workspace-tab"]').count() == 0
            r["stones"] = pg.evaluate("[...document.querySelectorAll('[data-testid=\"cs-tool\"]')].map(e=>[e.getAttribute('data-tool'), e.getAttribute('aria-disabled')])")
            metrics("invitation")
            r["invitation_targets"] = small_targets()
            r["h_scroll"] = hscroll()
            pg.screenshot(path=f"{out}/{w}-1-invitation.png")

            # the seeking state (held), then the quiet error, then the retry
            pg.fill('[data-testid="akashic-wish-input"]', "Tell me of the river city beneath the ice")
            tap('[data-testid="akashic-wish-send"]')
            pg.wait_for_selector('[data-testid="akashic-seeking"]', timeout=8000)
            pg.wait_for_timeout(1200)
            pg.screenshot(path=f"{out}/{w}-2-seeking.png")
            held[0].abort("failed")
            pg.wait_for_selector('[data-testid="akashic-error"]', timeout=10000)
            pg.screenshot(path=f"{out}/{w}-3-error.png")
            tap('[data-testid="akashic-retry"]')
            pg.wait_for_selector('[data-testid="akashic-record"]', timeout=15000)
            pg.wait_for_timeout(1200)

            # the long transmission: a sanctuary to read in
            metrics("record")
            r["record_targets"] = small_targets()
            r["reading_measure"] = pg.evaluate("""() => {
              const room = document.querySelector('[data-crystal-room="akashic"]').getBoundingClientRect();
              const body = document.querySelector('[data-testid="akashic-body"]').getBoundingClientRect(); const p = document.querySelector('.sx-prose');
              const fs = parseFloat(getComputedStyle(p).fontSize);
              return {bodyW: Math.round(body.width), roomW: Math.round(room.width), shareW: Math.round(body.width / room.width * 100), font: fs, line: getComputedStyle(p).lineHeight,
                      paragraphs: document.querySelectorAll('.sx-prose').length, charsPerLine: Math.round(p.getBoundingClientRect().width / (fs * .5))};
            }""")
            r["h_scroll_record"] = hscroll()
            pg.screenshot(path=f"{out}/{w}-4-record-top.png")
            pg.evaluate("(()=>{const s=document.querySelector('.sx-scroll'); s.scrollTop = s.scrollHeight / 2;})()")
            pg.wait_for_timeout(500)
            pg.screenshot(path=f"{out}/{w}-5-record-mid.png")
            pg.evaluate("(()=>{const s=document.querySelector('.sx-scroll'); s.scrollTop = s.scrollHeight;})()")
            pg.wait_for_timeout(500)
            pg.screenshot(path=f"{out}/{w}-6-record-end.png")

            # listening: the stone, the (mocked) voice
            tap('[data-testid="cs-tool"][data-tool="listen"]')
            pg.wait_for_timeout(1500)
            r["listen_tts_calls"] = calls["tts"]
            r["listen_pressed"] = pg.evaluate("document.querySelector('[data-testid=\"cs-tool\"][data-tool=\"listen\"]').getAttribute('aria-pressed')")
            pg.screenshot(path=f"{out}/{w}-7-listening.png")
            tap('[data-testid="cs-tool"][data-tool="listen"]')
            pg.wait_for_timeout(400)

            # copying and sharing: the stones
            tap('[data-testid="cs-tool"][data-tool="copy"]')
            pg.wait_for_timeout(700)
            try:
                clip = pg.evaluate("navigator.clipboard.readText()")
                r["copy_len"] = len(clip)
                r["copy_has_title"] = "River City" in clip
            except Exception as e:
                r["copy_error"] = str(e)[:100]
            pg.screenshot(path=f"{out}/{w}-8-copied.png")
            tap('[data-testid="cs-tool"][data-tool="share"]')
            pg.wait_for_timeout(700)
            r["shared"] = pg.evaluate("window.__shared ? Object.keys(window.__shared) : null")

            # visualization: the alcove stands beside the reading
            tap('[data-testid="cs-tool"][data-tool="visualize"]')
            pg.wait_for_selector('[data-testid="akashic-visual"]', timeout=10000)
            pg.wait_for_timeout(1500)
            r["visualize_calls"] = calls["visualize"]
            r["alcove_img"] = pg.evaluate("(()=>{const i=document.querySelector('[data-testid=\"akashic-visual\"] img'); return i ? [Math.round(i.getBoundingClientRect().width), Math.round(i.getBoundingClientRect().height), i.complete && i.naturalWidth>0] : null})()")
            pg.evaluate("document.querySelector('[data-testid=\"akashic-visual\"]').scrollIntoView({block:'start'})")
            pg.wait_for_timeout(500)
            r["h_scroll_visual"] = hscroll()
            pg.screenshot(path=f"{out}/{w}-9-visual.png")

            # the story continues: the second record arrives in the same sanctuary
            pg.evaluate("(()=>{const s=document.querySelector('.sx-scroll'); s.scrollTop = 0;})()")
            tap('[data-testid="akashic-continue"]')
            pg.wait_for_selector('[data-testid="akashic-title"]:has-text("continued")', timeout=15000)
            pg.wait_for_timeout(900)
            pg.screenshot(path=f"{out}/{w}-10-continued.png")
            r["engine_calls"] = dict(calls)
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
