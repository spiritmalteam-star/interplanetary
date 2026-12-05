"""Aether Music probe: the melody palace through every state — composition, weaving, library, playing, lyrics, track details,
export and the Ethermix studio. The device's keep is seeded with three saved transmissions (one with long lyrics) whose sound is
a mocked 24-second tone, so the playing state, the library and the lyrics are verified against saved content; the composition
engine is held open (never answered), the idea hand is mocked, and nothing is generated or spent.
Every stage is isolated: a failed stage is recorded and the probe goes on, so one gap never hides the rest.
Usage: python qa/aether_probe.py BASE OUTDIR"""
import sys, json, os, io, wave, math, struct
from playwright.sync_api import sync_playwright

base, out = sys.argv[1].rstrip("/"), sys.argv[2]
os.makedirs(out, exist_ok=True)

# a soft 24-second two-note tone — the mocked sound of every saved transmission
buf = io.BytesIO()
with wave.open(buf, "wb") as w:
    w.setnchannels(1); w.setsampwidth(2); w.setframerate(8000)
    frames = bytearray()
    for i in range(8000 * 24):
        v = 0.12 * math.sin(2 * math.pi * 220 * i / 8000) + 0.08 * math.sin(2 * math.pi * 330 * i / 8000)
        frames += struct.pack("<h", int(v * 32767))
    w.writeframes(bytes(frames))
WAV = buf.getvalue()

LYR = "\n".join([
    "[Verse 1]", "The glass remembers every colour of the dawn", "A thin bright river humming through the stone",
    "We walk the lantern corridors alone", "and call each other home", "",
    "[Chorus]", "Oh let the silence sing", "let the quiet bells begin", "everything the night forgot", "the morning will return", "",
    "[Verse 2]", "A staircase made of lullabies goes up", "through rooms of amber air and fallen stars", "each step a note, each landing a refrain", "until the whole sky hums", "",
    "[Chorus]", "Oh let the silence sing", "let the quiet bells begin", "everything the night forgot", "the morning will return", "",
    "[Bridge]", "Hold the long note", "hold it past the edge of breath", "",
    "[Outro]", "home, home, home",
])

NOW = 1764800000000
TRACKS = [
    {"id": f"fx-{i}", "title": t, "mode": m, "intention": "A hymn for a glass house at dawn", "audioUrl": f"/api/music-audio/fx-{i}.wav", "duration": 24,
     "style": "orchid choir, glass harmonics, slow pulse", "lyrics": LYR if i == 0 else None, "notes": "Built on a slow tide of glass harmonics, with a choir that enters late.",
     "genres": ["ambient", "choral"], "spec": {"bpm": 62, "key": "D minor", "structure": "intro — verse — chorus — verse — chorus — bridge — outro", "arc": "from hush to a wide radiant opening", "negative": "no drums"},
     "length": "full", "durable": True, "libraryId": f"lib-{i}", "createdAt": NOW - i * 86400000}
    for i, (t, m) in enumerate([("Glass House at Dawn", "freestyle"), ("Lantern Corridors", "calming-frequencies"), ("The Quiet Bells", "light-transmission")])
]

res = []
with sync_playwright() as p:
    b = p.chromium.launch(args=["--autoplay-policy=no-user-gesture-required"])
    for w, h, touch in [(390, 844, True), (768, 1024, True), (1100, 700, False), (1440, 900, False), (1920, 1080, False)]:
        ctx = b.new_context(viewport={"width": w, "height": h}, device_scale_factor=1, has_touch=touch, is_mobile=touch)
        ctx.add_init_script("window.localStorage.setItem('mirror-lc-history', %s);" % json.dumps(json.dumps(TRACKS)))
        pg = ctx.new_page()
        errs, calls, held = [], {"generate": 0, "idea": 0, "audio": 0}, []
        pg.on("pageerror", lambda e: errs.append(str(e)[:200]))
        r = {"w": w, "h": h, "errors": {}}
        tap = (lambda sel: pg.tap(sel)) if touch else (lambda sel: pg.click(sel, force=True))

        pg.route("**/api/music-audio/**", lambda route: (calls.__setitem__("audio", calls["audio"] + 1), route.fulfill(status=200, content_type="audio/wav", body=WAV))[1])
        pg.route("**/api/music-library**", lambda route: route.fulfill(status=401, content_type="application/json", body="{}"))
        pg.route("**/api/light-codes/status", lambda route: route.fulfill(status=404, content_type="application/json", body="{}"))
        pg.route("**/api/light-codes/idea", lambda route: (calls.__setitem__("idea", calls["idea"] + 1), route.fulfill(status=200, content_type="application/json", body=json.dumps({"refined": "A hymn for a glass house at dawn — a choir of harmonics rising slowly through amber air, bells arriving one at a time."})))[1])
        pg.route("**/api/light-codes/generate", lambda route: (calls.__setitem__("generate", calls["generate"] + 1), held.append(route))[0])

        def step(name, fn):
            try:
                fn()
            except Exception as e:
                r["errors"][name] = str(e)[:240]
                try:
                    pg.screenshot(path=f"{out}/{w}-err-{name}.png")
                except Exception:
                    pass

        def metrics(label):
            r[label] = pg.evaluate("""() => {
              const win = document.querySelector('.cs-win[data-open="true"]'); const room = document.querySelector('[data-crystal-room="aether"]');
              if (!win || !room) return null; const a = win.getBoundingClientRect(), b = room.getBoundingClientRect();
              return {fill: [Math.round(b.width / a.width * 100), Math.round(b.height / a.height * 100)]};
            }""")
            r[label + "_targets"] = pg.evaluate("""() => [...document.querySelectorAll('[data-crystal-room="aether"] button, [data-crystal-room="aether"] a, [data-crystal-room="aether"] input[type=range]')]
              .filter(e => { const b = e.getBoundingClientRect(); const v = String(e.className).includes('after:-inset-2') ? 16 : 0; return b.width > 0 && b.height > 0 && (b.height + v < 43.5 || b.width + v < 43.5); })
              .map(e => (e.getAttribute('data-testid') || e.getAttribute('aria-label') || e.className || e.tagName).toString().slice(0, 44) + ':' + Math.round(e.getBoundingClientRect().width) + 'x' + Math.round(e.getBoundingClientRect().height)).slice(0, 14)""")
            r[label + "_hscroll"] = pg.evaluate("document.documentElement.scrollWidth > window.innerWidth + 1")
            # old-interface traces: the legacy classes still standing inside the palace
            r[label + "_legacy"] = pg.evaluate("""() => { const room = document.querySelector('[data-crystal-room="aether"]'); if (!room) return null;
              return {hairlineBoxes: room.querySelectorAll('.hairline').length, scopeFrameCards: room.querySelectorAll('.scope-frame-card').length, btnChips: room.querySelectorAll('.btn-chip').length,
                      roundedXlBorders: room.querySelectorAll('[class*="rounded-xl"][class*="border"], [class*="rounded-2xl"][class*="border"]').length}; }""")

        def open_room():
            pg.goto(f"{base}/?mosaic=1", wait_until="domcontentloaded", timeout=60000)
            pg.wait_for_selector('[data-testid="fragments-mosaic"]', timeout=45000)
            pg.wait_for_timeout(600)
            pg.click('[data-testid="fragment-aether-melody"]', force=True)
            pg.wait_for_selector('[data-testid="light-codes"]', timeout=20000)
            pg.wait_for_timeout(1000)
            r["studio"] = pg.locator('[data-testid="crystal-studio"]').count() == 1
            r["old_header_gone"] = pg.locator('[data-testid="tool-workspace"] [data-testid="workspace-tab"]').count() == 0
            r["stones"] = pg.evaluate("[...document.querySelectorAll('[data-testid=\"cs-tool\"]')].map(e=>[e.getAttribute('data-tool'), e.getAttribute('aria-disabled')])")
            metrics("composition")
            pg.screenshot(path=f"{out}/{w}-1-composition.png")

        def compose():
            pg.fill('[data-testid="lc-intention"]', "A hymn for a glass house at dawn")
            pg.wait_for_timeout(500)
            if pg.locator('[data-testid="lc-deepen"]').count():
                tap('[data-testid="lc-deepen"]')
                pg.wait_for_timeout(900)
                r["idea_calls"] = calls["idea"]
            pg.screenshot(path=f"{out}/{w}-2-composition-written.png")
            if pg.locator('[data-testid="lc-style-door"]').count():
                tap('[data-testid="lc-style-door"]')
                pg.wait_for_timeout(700)
                pg.screenshot(path=f"{out}/{w}-3-style-door.png")
                pg.keyboard.press("Escape")
                pg.wait_for_timeout(300)
            if pg.locator('[data-testid="lc-shape-toggle"]').count():
                tap('[data-testid="lc-shape-toggle"]')
                pg.wait_for_timeout(600)
                pg.screenshot(path=f"{out}/{w}-4-shape.png")
                tap('[data-testid="lc-shape-toggle"]')
            tap('[data-testid="lc-generate"]')
            pg.wait_for_timeout(2200)
            r["generate_calls"] = calls["generate"]
            metrics("weaving")
            pg.screenshot(path=f"{out}/{w}-5-weaving.png")
            if held:
                held[0].abort("failed")
            pg.wait_for_timeout(1500)
            pg.screenshot(path=f"{out}/{w}-6-after-weave.png")

        def library():
            has_stone = pg.locator('[data-testid="cs-tool"][data-tool="library"]').count()
            r["library_stone_before_play"] = has_stone
            if has_stone:
                tap('[data-testid="cs-tool"][data-tool="library"]')
            else:
                r["library_reachable_without_playing"] = False
            pg.wait_for_timeout(700)
            r["library_rows"] = pg.locator('[data-testid^="lc-history-play-"]').count()
            metrics("library")
            pg.screenshot(path=f"{out}/{w}-7-library.png")

        def play():
            if not pg.locator('[data-testid^="lc-history-play-"]').count():
                # the shelf is not reachable yet — open it the old way so the rest can be seen
                if pg.locator('[data-testid="lc-shelf-hand"]').count():
                    tap('[data-testid="lc-shelf-hand"]')
                    pg.wait_for_timeout(500)
            tap('[data-testid="lc-history-play-fx-0"]')
            pg.wait_for_selector('[data-testid="lc-player"]', timeout=10000)
            pg.wait_for_timeout(1200)
            r["audio_calls"] = calls["audio"]
            metrics("player")
            pg.screenshot(path=f"{out}/{w}-8-player.png")
            if pg.locator('[data-testid="cs-tool"][data-tool="player"]').count():
                tap('[data-testid="cs-tool"][data-tool="player"]')
            else:
                tap('[data-testid="lc-play"]')
            pg.wait_for_timeout(2500)
            r["playing"] = pg.evaluate("(()=>{const a=document.querySelector('audio'); return a ? {paused:a.paused, t:Math.round(a.currentTime*10)/10, d:Math.round((a.duration||0))} : null})()")
            r["stones_playing"] = pg.evaluate("[...document.querySelectorAll('[data-testid=\"cs-tool\"]')].map(e=>[e.getAttribute('data-tool'), e.getAttribute('aria-pressed')])")
            pg.screenshot(path=f"{out}/{w}-9-playing.png")

        def lyrics():
            for sel in ['[data-testid="lc-brief-lyrics"]', '[data-testid="lc-karaoke-open"]']:
                r["has_" + sel.split('"')[1]] = pg.locator(sel).count()
            if pg.locator('[data-testid="lc-brief-lyrics"]').count():
                pg.locator('[data-testid="lc-brief-lyrics"]').first.scroll_into_view_if_needed()
                pg.wait_for_timeout(400)
                pg.screenshot(path=f"{out}/{w}-10-lyrics.png")
            if pg.locator('[data-testid="lc-karaoke-open"]').count():
                tap('[data-testid="lc-karaoke-open"]')
                pg.wait_for_timeout(1200)
                r["karaoke_open"] = True
                pg.screenshot(path=f"{out}/{w}-11-karaoke.png")
                pg.keyboard.press("Escape")
                pg.wait_for_timeout(500)

        def details():
            if pg.locator('[data-testid="cs-tool"][data-tool="studio"]').count():
                tap('[data-testid="cs-tool"][data-tool="studio"]')
            elif pg.locator('[data-testid="lc-more"]').count():
                tap('[data-testid="lc-more"]')
            pg.wait_for_timeout(800)
            r["more_menu"] = pg.locator('[data-testid="lc-more-menu"]').count()
            r["more_in_dialog"] = pg.evaluate("!!document.querySelector('[data-testid=\"lc-more-menu\"]')?.closest('[role=\"dialog\"], [role=\"menu\"]')")
            pg.screenshot(path=f"{out}/{w}-12-details.png")
            pg.keyboard.press("Escape")
            pg.wait_for_timeout(400)

        def ethermix():
            # the real hands first: the details tray's own "The Ethermix set", then the idle stage's pill, then the card at the chamber's foot
            hand = None
            if pg.locator('[data-testid="cs-tool"][data-tool="studio"]').count():
                tap('[data-testid="cs-tool"][data-tool="studio"]')
            elif pg.locator('[data-testid="lc-more"]').count():
                tap('[data-testid="lc-more"]')
            pg.wait_for_timeout(700)
            if pg.locator('[data-testid="lc-open-ethermix"]').count() and pg.locator('[data-testid="lc-open-ethermix"]').first.is_visible():
                hand = "tray"
                sel = '[data-testid="lc-open-ethermix"]'
            elif pg.locator('[data-testid="lc-open-ethermix-idle"]').count() and pg.locator('[data-testid="lc-open-ethermix-idle"]').first.is_visible():
                hand = "idle-pill"
                sel = '[data-testid="lc-open-ethermix-idle"]'
            else:
                hand = "card"
                sel = '[data-testid="ethermix-open"]'
                pg.keyboard.press("Escape")
                pg.wait_for_timeout(300)
                # the card stands at the foot of the chamber: scroll the chamber itself (never the room's hidden containers)
                pg.evaluate("(()=>{const c=document.querySelector('[data-testid=\"light-codes\"]'); if(c) c.scrollTop=c.scrollHeight;})()")
                pg.wait_for_timeout(500)
            r["ethermix_hand"] = hand
            r["ethermix_hand_h"] = pg.evaluate("(s)=>{const b=document.querySelector(s); if(!b) return null; const r=b.getBoundingClientRect(); return [Math.round(r.width), Math.round(r.height)]}", sel)
            tap(sel)
            pg.wait_for_timeout(2000)
            r["ethermix_subtitle_colour"] = pg.evaluate("(()=>{const e=[...document.querySelectorAll('[class*=\"z-[90]\"] [class*=\"text-muted-foreground\"]')].filter(x=>x.getBoundingClientRect().width>0); return e.slice(0,3).map(x=>getComputedStyle(x).color)})()")
            r["ethermix_fixed_overlay"] = pg.evaluate("(()=>{const e=[...document.querySelectorAll('div')].find(d=>getComputedStyle(d).position==='fixed' && d.className.toString().includes('z-[90]')); return !!e})()")
            r["ethermix_hscroll"] = pg.evaluate("document.documentElement.scrollWidth > window.innerWidth + 1")
            # why a hand measures what it does: its own sizes, and every ancestor that scales, zooms or clips it
            r["ethermix_diag"] = pg.evaluate("""() => {
              const b = document.querySelector('[data-testid="ethermix-deck-a-play"]'); if (!b) return null;
              const cs = getComputedStyle(b), rc = b.getBoundingClientRect();
              const chain = []; let e = b.parentElement;
              while (e && chain.length < 14) { const c = getComputedStyle(e); if ((c.transform && c.transform !== 'none') || (c.zoom && c.zoom !== '1') || c.perspective !== 'none' || c.overflowX !== 'visible' || c.contain !== 'none') chain.push([e.tagName.toLowerCase(), (e.getAttribute('data-testid') || String(e.className).slice(0, 38)), c.transform.slice(0, 40), c.zoom, c.overflowX, Math.round(e.getBoundingClientRect().width)]); e = e.parentElement; }
              const deck = b.closest('.ex-palace'); const dr = deck ? deck.getBoundingClientRect() : null;
              return { minH: cs.minHeight, h: cs.height, offsetH: b.offsetHeight, rectH: rc.height, rectW: rc.width, offsetW: b.offsetWidth, palace: dr ? [Math.round(dr.width), Math.round(dr.height)] : null, innerW: innerWidth, chain };
            }""")
            r["ethermix_small_targets"] = pg.evaluate("""() => [...document.querySelectorAll('[class*="z-[90]"] button, [class*="z-[90]"] [role="button"], [class*="z-[90]"] input[type="range"], [class*="z-[90]"] select')].filter(e => { const b = e.getBoundingClientRect(); return b.width > 0 && b.height > 0 && (b.height < 43.5 || b.width < 43.5); }).slice(0, 14).map(e => { const b = e.getBoundingClientRect(); return [e.tagName.toLowerCase(), (e.getAttribute('data-testid') || e.getAttribute('aria-label') || e.className.toString().slice(0, 40)), Math.round(b.width), Math.round(b.height)]; })""")
            pg.screenshot(path=f"{out}/{w}-13-ethermix.png")
            pg.keyboard.press("Escape")
            pg.wait_for_timeout(700)
            r["ethermix_closed_by_escape"] = pg.evaluate("!([...document.querySelectorAll('div')].find(d=>getComputedStyle(d).position==='fixed' && d.className.toString().includes('z-[90]')))")
            r["room_still_open_after_deck"] = pg.evaluate("!!document.querySelector('.cs-root')")

        step("open", open_room)
        step("compose", compose)
        step("library", library)
        step("play", play)
        step("lyrics", lyrics)
        step("details", details)
        step("ethermix", ethermix)
        r["engine_calls"] = dict(calls)
        r["page_errors"] = errs[:3]
        res.append(r)
        ctx.close()
    b.close()
print(json.dumps(res, indent=1))
json.dump(res, open(f"{out}/results.json", "w"), indent=1)
