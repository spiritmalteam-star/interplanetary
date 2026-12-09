"""Books probe: the whole book-world in one crystal — creation, weaving, library, reading, narration, contents, whole book, end.
Every engine (the loom, the scales, the voice) is intercepted at the network edge, so nothing is generated and no credit is
spent. The library is a mocked saved LONG book (60 pages) and a half-woven short one, so reading, the stacks and narration are
verified against saved content. The loom is held open (never answered) to look at the weaving state.
Usage: python qa/books_probe.py BASE OUTDIR"""
import sys, json, os, io, wave
from playwright.sync_api import sync_playwright

base, out = sys.argv[1].rstrip("/"), sys.argv[2]
os.makedirs(out, exist_ok=True)

SENT = [
    "The river kept its own slow calendar, and the cartographer learned to read it by the colour of the silt.",
    "She drew each bend twice: once as it was in the morning, and once as the water remembered it at night.",
    "Nobody had asked her to; the map was simply the only way she knew to say thank you to a landscape.",
    "Between the willows a lantern hung from nothing at all, and the herons took it for a very small moon.",
    "When the rain came sideways she folded the paper into a boat and let the valley finish the sentence.",
    "A village woke downstream and found, pressed into the mud, a route to somewhere they had never planned to go.",
]


def para(i, k):
    n = 3 + (i + k) % 3
    return " ".join(SENT[(i + k + j) % len(SENT)] for j in range(n))


def book(pages, total, ended, title, bid):
    return {
        "id": bid, "sector": "dreambook", "title": title, "excerpt": SENT[0], "createdAt": "2026-11-20T10:00:00.000Z",
        "cover": None,
        "content": {
            "title": title, "subtitle": "A volume of slow water", "sigil": "❦", "axiom": SENT[0], "dedication": "For the one who stayed to watch the river.",
            "topic": "A cartographer who maps a river by its moods", "totalPages": total, "ended": ended, "threads": "",
            "config": {"age": "timeless", "tale": "wonder", "volume": "classic", "level": "d3", "topic": "A cartographer who maps a river by its moods"},
            "pages": [
                {"n": i + 1, **({"chapter": f"Chapter {i // 6 + 1} · The {['Silt', 'Willow', 'Lantern', 'Rain', 'Village', 'Mouth', 'Delta', 'Sea', 'Return', 'Map'][(i // 6) % 10]}"} if i % 6 == 0 else {}),
                 "paragraphs": [para(i, k) for k in range(4 + i % 3)]}
                for i in range(pages)
            ],
        },
    }


LIB = {"entries": [book(60, 60, True, "The Cartographer of Slow Rivers", "bk-long"), book(4, 24, False, "A Small Lantern for Winter", "bk-short")], "counts": {"dreambook": 2}}

# a 2-second silent wave — the mocked voice
buf = io.BytesIO()
with wave.open(buf, "wb") as w:
    w.setnchannels(1); w.setsampwidth(1); w.setframerate(8000); w.writeframes(b"\x80" * 16000)
WAV = buf.getvalue()

res = []
with sync_playwright() as p:
    b = p.chromium.launch(args=["--autoplay-policy=no-user-gesture-required"])
    for w, h, touch in [(390, 844, True), (768, 1024, True), (1100, 700, False), (1440, 900, False), (1920, 1080, False)]:
        ctx = b.new_context(viewport={"width": w, "height": h}, device_scale_factor=1, has_touch=touch, is_mobile=touch)
        pg = ctx.new_page()
        errs, calls = [], {"dream-book": 0, "tts": 0, "library": 0}
        pg.on("pageerror", lambda e: errs.append(str(e)[:200]))
        r = {"w": w, "h": h}
        tap = (lambda sel: pg.tap(sel)) if touch else (lambda sel: pg.click(sel, force=True))

        def on_book(route):
            calls["dream-book"] += 1  # the loom is held open: never answered, never spends
        def on_tts(route):
            calls["tts"] += 1
            route.fulfill(status=200, content_type="audio/wav", body=WAV)
        def on_lib(route):
            calls["library"] += 1
            route.fulfill(status=200, content_type="application/json", body=json.dumps(LIB))
        pg.route("**/api/dream-book", on_book)
        pg.route("**/api/dream-book/estimate", lambda route: route.fulfill(status=200, content_type="application/json", body=json.dumps({"enforced": False})))
        pg.route("**/api/tts", on_tts)
        pg.route("**/api/library", on_lib)

        def room_metrics(label):
            r[label] = pg.evaluate("""() => {
              const win = document.querySelector('.cs-win[data-open="true"]');
              const room = document.querySelector('[data-crystal-room="books"]');
              if (!win || !room) return null;
              const a = win.getBoundingClientRect(), b = room.getBoundingClientRect();
              return {fill: [Math.round(b.width / a.width * 100), Math.round(b.height / a.height * 100)], stage: room.getAttribute('data-stage')};
            }""")

        def small_targets():
            return pg.evaluate("""() => [...document.querySelectorAll('[data-crystal-room="books"] button, [data-crystal-room="books"] a, [data-crystal-room="books"] input[type=range]')]
              .filter(e => { const b = e.getBoundingClientRect(); return b.width > 0 && b.height > 0 && (b.height < 43.5 || b.width < 43.5); })
              .map(e => (e.getAttribute('data-testid') || e.getAttribute('aria-label') || e.className || e.tagName).toString().slice(0, 40) + ':' + Math.round(e.getBoundingClientRect().width) + 'x' + Math.round(e.getBoundingClientRect().height)).slice(0, 10)""")

        def hscroll():
            return pg.evaluate("document.documentElement.scrollWidth > window.innerWidth + 1")

        def turn(label="Next page"):
            loc = pg.get_by_label(label, exact=True)
            for i in range(loc.count()):
                if loc.nth(i).is_visible() and loc.nth(i).is_enabled():
                    (loc.nth(i).tap() if touch else loc.nth(i).click(force=True))
                    pg.wait_for_timeout(450)
                    return True
            return False

        try:
            pg.goto(f"{base}/?mosaic=1", wait_until="domcontentloaded", timeout=60000)
            pg.wait_for_selector('[data-testid="fragments-mosaic"]', timeout=45000)
            pg.wait_for_timeout(600)
            pg.click('[data-testid="fragment-book-waver"]', force=True)
            pg.wait_for_selector('[data-testid="dream-topic-input"]', timeout=20000)
            pg.wait_for_timeout(900)
            r["studio"] = pg.locator('[data-testid="crystal-studio"]').count() == 1
            r["old_header_gone"] = pg.locator('[data-testid="tool-workspace"] [data-testid="workspace-tab"]').count() == 0
            r["stones"] = pg.evaluate("[...document.querySelectorAll('[data-testid=\"cs-tool\"]')].map(e=>e.getAttribute('data-tool'))")
            room_metrics("atelier")
            r["atelier_targets"] = small_targets()
            r["h_scroll"] = hscroll()
            pg.screenshot(path=f"{out}/{w}-1-atelier.png")

            # creation: a spoken thread, the vein, the binding — then the loom (held open: the engine is never reached)
            pg.fill('[data-testid="dream-topic-input"]', "A cartographer who maps a river by its moods")
            pg.wait_for_timeout(700)
            if pg.locator('[data-testid="dream-advanced-toggle"]').count():
                tap('[data-testid="dream-advanced-toggle"]')
                pg.wait_for_timeout(500)
                pg.screenshot(path=f"{out}/{w}-2-atelier-binding.png")
                r["binding_targets"] = small_targets()
            tap('[data-testid="dream-channel-send"]')
            pg.wait_for_selector('[data-crystal-room="books"][data-stage="weaving"]', timeout=10000)
            pg.wait_for_timeout(1200)
            room_metrics("weaving")
            r["weaving_targets"] = small_targets()
            r["h_scroll_weaving"] = hscroll()
            pg.screenshot(path=f"{out}/{w}-3-weaving.png")
            tap('[data-testid="dream-weaving-cancel"]')
            pg.wait_for_selector('[data-testid="dream-cancel-confirm"]', timeout=5000)
            r["cancel_sheet_is_dialog"] = pg.locator('[role="dialog"]').count()
            pg.screenshot(path=f"{out}/{w}-4-weaving-cancel.png")
            tap('[data-testid="dream-cancel-stop"]')
            pg.wait_for_selector('[data-testid="dream-topic-input"]', timeout=8000)
            r["loom_calls"] = calls["dream-book"]

            # the library: the stacks stand where the stage stood
            tap('[data-testid="cs-tool"][data-tool="library"]')
            pg.wait_for_selector('[data-testid="shelf-volume-library"]', timeout=10000)
            pg.wait_for_timeout(700)
            r["library_volumes"] = pg.locator('[data-testid="shelf-volume-library"]').count()
            room_metrics("library")
            r["library_targets"] = small_targets()
            r["h_scroll_library"] = hscroll()
            pg.screenshot(path=f"{out}/{w}-5-library.png")

            # a LONG saved book: open it
            pg.locator('[data-testid="shelf-volume-library"]').first.locator('[data-testid="shelf-continue"]').click(force=True)
            pg.wait_for_selector('[data-crystal-room="books"][data-stage="reading"]', timeout=10000)
            pg.wait_for_timeout(1000)
            room_metrics("reader")
            r["reader_targets"] = small_targets()
            r["h_scroll_reader"] = hscroll()
            pg.screenshot(path=f"{out}/{w}-6-reader-title.png")
            turn()
            turn()
            pg.wait_for_timeout(500)
            r["reading_measure"] = pg.evaluate("""() => {
              const room = document.querySelector('[data-crystal-room="books"]').getBoundingClientRect();
              const pageEl = document.querySelector('.dream-page'); if (!pageEl) return null;
              const pb = pageEl.getBoundingClientRect(); const p = pageEl.querySelector('p');
              const fs = p ? parseFloat(getComputedStyle(p).fontSize) : 0;
              return {pageW: Math.round(pb.width), pageH: Math.round(pb.height), roomW: Math.round(room.width), roomH: Math.round(room.height),
                      shareW: Math.round(pb.width / room.width * 100), font: fs, charsPerLine: p ? Math.round(p.getBoundingClientRect().width / (fs * .5)) : 0};
            }""")
            pg.screenshot(path=f"{out}/{w}-7-reader-page.png")
            for _ in range(8):
                turn()
            pg.wait_for_timeout(500)
            pg.screenshot(path=f"{out}/{w}-8-reader-chapter.png")

            # narration through the stone (the voice is mocked)
            if pg.locator('[data-testid="cs-tool"][data-tool="narration"]').count():
                tap('[data-testid="cs-tool"][data-tool="narration"]')
                try:
                    pg.wait_for_selector('[data-testid="dream-narration-player"]', timeout=8000)
                    r["narration_player"] = True
                except Exception:
                    r["narration_player"] = False
                pg.wait_for_timeout(700)
                r["tts_calls"] = calls["tts"]
                pg.screenshot(path=f"{out}/{w}-9-narration.png")
                tap('[data-testid="cs-tool"][data-tool="narration"]')
                pg.wait_for_timeout(500)

            # contents (the structure stone) — not a floating box
            if pg.locator('[data-testid="cs-tool"][data-tool="structure"]').count():
                tap('[data-testid="cs-tool"][data-tool="structure"]')
                pg.wait_for_selector('[data-testid="dream-toc"]', timeout=5000)
                pg.wait_for_timeout(500)
                r["toc_in_dialog"] = pg.evaluate("!!document.querySelector('[data-testid=\"dream-toc\"]').closest('[role=\"dialog\"]')")
                r["toc_rows"] = pg.locator('[data-testid="dream-toc"] button').count()
                pg.screenshot(path=f"{out}/{w}-10-contents.png")
                pg.locator('[data-testid="dream-toc"] button').last.click(force=True)
                pg.wait_for_timeout(700)

            # the more-menu and the reading appearance
            tap('[data-testid="dream-more"]')
            pg.wait_for_selector('[data-testid="dream-more-menu"]', timeout=5000)
            pg.wait_for_timeout(700)  # let the menu finish opening before it is photographed
            pg.screenshot(path=f"{out}/{w}-11-more.png")
            tap('[data-testid="dream-menu-appearance"]')
            pg.wait_for_timeout(700)
            r["appearance_in_dialog"] = pg.locator('[role="dialog"]').count()
            pg.screenshot(path=f"{out}/{w}-12-appearance.png")
            pg.keyboard.press("Escape")
            pg.wait_for_timeout(400)

            # the end of the book: the last leaf
            for _ in range(12):
                if not turn():
                    break
            pg.wait_for_timeout(500)
            pg.screenshot(path=f"{out}/{w}-13-end.png")
            r["end_text"] = pg.evaluate("document.body.innerText.slice(0, 20000).match(/The End|Read again|Press room|publication/i)?.[0] || null")

            # the whole book (kept volume, ended): one continuous column — local, no loom
            tap('[data-testid="dream-more"]')
            pg.wait_for_selector('[data-testid="dream-more-menu"]', timeout=5000)
            tap('[data-testid="dream-menu-whole"]')
            try:
                # the loom is held open here, so the reveal shows its channeling veil first — legible, with its hand to let the loom rest
                pg.wait_for_selector('[data-testid="dream-whole-overlay"]', timeout=8000)
                pg.wait_for_timeout(1500)
                r["whole_veil"] = pg.evaluate("(()=>{const e=document.querySelector('[data-testid=\"dream-whole-overlay\"]'); if(!e) return null; const c=getComputedStyle(e).backgroundColor; return c})()")
                pg.screenshot(path=f"{out}/{w}-13b-whole-channeling.png")
                tap('[data-testid="dream-whole-cancel"]')
                pg.wait_for_selector('[data-testid="dream-whole-title"]', timeout=12000)
                pg.wait_for_timeout(900)
                pg.screenshot(path=f"{out}/{w}-14-whole.png")
                pg.evaluate("(()=>{const s=document.querySelector('[data-testid=\"dream-whole-title\"]').closest('.overflow-y-auto'); if(s) s.scrollTop = 1e7;})()")
                pg.wait_for_timeout(600)
                pg.screenshot(path=f"{out}/{w}-15-whole-end.png")
                r["whole_ok"] = True
                tap('[data-testid="dream-whole-return"]')
                pg.wait_for_timeout(500)
            except Exception as e:
                r["whole_ok"] = False
                r["whole_error"] = str(e)[:160]
                pg.screenshot(path=f"{out}/{w}-14-whole-error.png")

            # leave the leaf by the create stone: the volume is kept and the atelier returns
            tap('[data-testid="cs-tool"][data-tool="create-book"]')
            pg.wait_for_selector('[data-testid="dream-topic-input"]', timeout=8000)
            r["closed_to_atelier"] = True
            r["engine_calls"] = {"loom": calls["dream-book"], "voice": calls["tts"], "library": calls["library"]}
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
