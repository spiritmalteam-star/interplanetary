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
            resp = pg.goto(f"{base}/?mosaic=1", wait_until="domcontentloaded", timeout=60000)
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
            # THE CORNER SHARDS: no round discs; one Controls shard holds the sound, the full screen and the view
            r["corner_shapes"] = pg.evaluate("""() => [...document.querySelectorAll('[data-testid="fragments-controls"],[data-testid="fragments-close"],[data-testid="house-index"],[data-testid="mosaic-profile"]')].map(e => { const b = e.getBoundingClientRect(); return [e.getAttribute('data-testid'), getComputedStyle(e).borderRadius, Math.round(b.width), Math.round(b.height)]; })""")
            pg.locator('[data-testid="fragments-controls"]').first.click()
            pg.wait_for_selector('[data-testid="fragments-tray"]', timeout=4000)
            pg.wait_for_timeout(450)
            r["tray_items"] = pg.evaluate("[...document.querySelectorAll('[data-testid=\"fragments-tray\"] button')].map(e => [e.getAttribute('data-testid'), Math.round(e.getBoundingClientRect().width), Math.round(e.getBoundingClientRect().height)])")
            pg.screenshot(path=f"{out}/{w}-1b-controls-tray.png")
            sb = pg.locator('[data-testid="fragments-sound"]').first
            before = sb.get_attribute("aria-pressed")
            sb.click()
            r["sound_toggles"] = sb.get_attribute("aria-pressed") != before
            sb.click()
            pg.keyboard.press("Escape")
            pg.wait_for_timeout(300)
            r["tray_escape_closes_tray_only"] = pg.locator('[data-testid="fragments-tray"]').count() == 0 and pg.locator('[data-testid="fragments-mosaic"]').count() == 1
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
                # the worn fragment's own corner: a Back shard and a Controls shard (sound, full screen, crystal view)
                try:
                    st["back_shape"] = pg.evaluate("(()=>{const e=document.querySelector('[data-testid=\"scope-exit\"]'); if(!e) return null; const b=e.getBoundingClientRect(); return [getComputedStyle(e).borderRadius, Math.round(b.width), Math.round(b.height)]})()")
                    ct = pg.locator('[data-testid="fragments-controls"]').first
                    ct.click()
                    pg.wait_for_selector('[data-testid="fragments-tray"]', timeout=3000)
                    pg.wait_for_timeout(450)
                    st["tray_items"] = pg.evaluate("[...document.querySelectorAll('[data-testid=\"fragments-tray\"] button')].map(e => [e.getAttribute('data-testid'), Math.round(e.getBoundingClientRect().height)])")
                    if pid in ("invent", "aether-melody", "hyperx"):
                        pg.screenshot(path=f"{out}/{w}-2w-controls-{pid}.png")
                    pg.keyboard.press("Escape")
                    pg.wait_for_timeout(300)
                    st["tray_escape_keeps_room"] = pg.locator('[data-testid="fragments-tray"]').count() == 0 and pg.locator('[data-testid="fragment-back"]').count() == 1
                except Exception as e_tray:
                    st["tray_error"] = str(e_tray)[:160]
                r[f"studio_{pid}"] = st
                if pid == "interplanetary":
                    # the piece opens the observatory (a workplace of its own), not the old suggestion crystal
                    try:
                        pg.wait_for_selector('[data-testid="observatory"]', timeout=15000)
                        r["observatory_open"] = True
                        r["observatory_hands"] = pg.locator('[data-testid="cs-tool"]').count()
                    except Exception:
                        r["observatory_open"] = False
                    pg.screenshot(path=f"{out}/{w}-2b-observatory.png")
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
                # a workplace with its own window (the observatory) hides the lens field: only type where the field is on screen,
                # and never let one room's field end the walk through the remaining pieces
                if ta.count() and ta.is_visible():
                    ta.fill("hello", timeout=4000)
                    r[f"typing_{pid}"] = ta.input_value() == "hello"
                    ta.fill("", timeout=4000)
                else:
                    r[f"typing_{pid}"] = "no lens field on screen (the room has its own)"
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

# Kits under verification (comma list via CRYSTAL_KITS; default hyperx). Same checks for every kit.
for KIT in [k for k in os.environ.get("CRYSTAL_KITS", "hyperx").split(",") if k]:
    geo = []
    # ---- HyperX geometry: real nested widths, long transmission, 8 widths -------
    LONG = "\n\n".join([
        "[Established] The light from distant stars is bent by mass, a prediction confirmed during the 1919 eclipse and measured many times since with far greater precision than anyone imagined at the time."
        " Nothing in this requires speculation: it is a plain consequence of how spacetime responds to matter.",
        "[Interpretation] What the bending means for the shape of the universe depends on how much matter and energy it holds, and the experts do not agree on every detail of the accounting. Counterarguments, experiments and hypotheses all begin from here.",
        "[Speculative] Dark matter could be a swarm of particles we have not yet detected, or it could point to a change in the law of gravity at the largest scales; Wirklichkeitsverständnis, 量子もつれ, and долгосрочность are all words people use for the same unease.",
    ] * 3)
    GEO_VIEWS = [(320, 640), (360, 740), (390, 844), (430, 932), (768, 1024), (1024, 768), (1440, 900), (1920, 1080)]
    geo = []
    with sync_playwright() as p2:
        b2 = p2.chromium.launch()
        for w, h in GEO_VIEWS:
            _t2 = w <= 768
            ctx = b2.new_context(viewport={"width": w, "height": h}, device_scale_factor=1, has_touch=_t2, is_mobile=_t2)
            pg = ctx.new_page()
            g = {"w": w, "h": h}
            try:
                pg.goto(f"{base}/?mosaic=1", wait_until="domcontentloaded", timeout=60000)
                pg.wait_for_selector('[data-testid="fragments-mosaic"]', timeout=45000)
                pg.wait_for_timeout(900)
                body = "data: " + json.dumps({"t": LONG[:60]}) + "\n\n" + "data: " + json.dumps({"done": {"transmission": LONG}}) + "\n\n"
                def _mock(route, request=None, _b=body):
                    pd = (route.request.post_data or "").replace(" ", "")
                    if '"stream":true' in pd:
                        route.fulfill(status=200, headers={"content-type": "text/event-stream"}, body=_b)
                    else:
                        route.fulfill(status=200, content_type="application/json", body=json.dumps({"transmission": LONG}))
                pg.route("**/api/transmission", _mock)
                pg.click(f'[data-testid="fragment-{KIT}"]')
                pg.wait_for_selector('[data-testid="crystal-studio"]', timeout=8000)
                pg.wait_for_timeout(1000)
                JS = """() => {
                  const win = document.querySelector('.cs-item[data-primary="true"] .cs-win');
                  const plate = document.querySelector('.cs-item[data-primary="true"]');
                  if (!win || !plate) return {error: 'no window'};
                  const R = e => { const b = e.getBoundingClientRect(); return [Math.round(b.left), Math.round(b.top), Math.round(b.width), Math.round(b.height)]; };
                  const wr = win.getBoundingClientRect(), pr = plate.getBoundingClientRect();
                  const alpha = c => { if (!c || c === 'transparent') return 0; const m = c.match(/\\(([^)]+)\\)/); if (!m) return 1; if (/\\//.test(m[1])) return parseFloat(m[1].split('/')[1]); const p = m[1].split(/[ ,]+/).filter(Boolean); return /^rgb/.test(c) && p.length > 3 ? parseFloat(p[3]) : 1; };
                  const out = {plate: R(plate), win: R(win), win_over_plate_w: +(wr.width / pr.width).toFixed(2)};
                  const inp = document.querySelector('[data-testid="realm-tree-ask-input"]') || win.querySelector('textarea, input[type=text]');
                  if (inp) {
                    const chain = []; let e = inp;
                    while (e && e !== win.parentElement) { const cs = getComputedStyle(e); const b = e.getBoundingClientRect();
                      chain.push([e.tagName.toLowerCase(), (e.className && e.className.baseVal === undefined ? String(e.className) : '').slice(0, 50), Math.round(b.width), cs.maxWidth, cs.paddingLeft + '/' + cs.paddingRight, alpha(cs.backgroundColor).toFixed(2)]);
                      e = e.parentElement; }
                    out.input_chain = chain; out.input_rect = R(inp);
                    out.input_inside_win = (() => { const b = inp.getBoundingClientRect(); return b.left >= wr.left - 1 && b.right <= wr.right + 1 && b.top >= wr.top - 1 && b.bottom <= wr.bottom + 1; })();
                    out.input_font = getComputedStyle(inp).fontSize; { const ib = inp.getBoundingClientRect(); const top = document.elementFromPoint(ib.left + ib.width / 2, ib.top + ib.height / 2); out.input_covered_by = top === inp || inp.contains(top) ? null : (top ? (top.tagName + '.' + String(top.className).slice(0, 60) + ' ' + (top.getAttribute('data-testid') || '')) : 'none'); }
                  }
                  const opaque = []; const area = wr.width * wr.height;
                  win.querySelectorAll('*').forEach(el => { const cs = getComputedStyle(el); const a = alpha(cs.backgroundColor); const b = el.getBoundingClientRect();
                    const gi = cs.backgroundImage !== 'none'; if ((a > 0.5 || gi) && b.width * b.height > area * 0.2 && cs.visibility !== 'hidden') opaque.push([el.tagName.toLowerCase(), String(el.className || '').slice(0, 70), Math.round(b.width), Math.round(b.height), a, gi ? cs.backgroundImage.slice(0, 60) : '']); });
                  out.opaque_big = opaque.slice(0, 8);
                  const tg = [...win.querySelectorAll('button, a, input, textarea, select, [role=button]')].filter(e => { const b = e.getBoundingClientRect(); if (!(b.width > 0 && b.height > 0) || getComputedStyle(e).visibility === 'hidden') return false; const cx = Math.min(Math.max(b.left + b.width / 2, 0), innerWidth - 1), cy = Math.min(Math.max(b.top + b.height / 2, 0), innerHeight - 1); const top = document.elementFromPoint(cx, cy); return !!top && (top === e || e.contains(top)); });  /* only controls a finger can actually reach right now */
                  out.small_targets = tg.filter(e => { const b = e.getBoundingClientRect(); return b.width < 40 || b.height < 40; }).length;
                  let ov = 0; const rs = tg.map(e => e.getBoundingClientRect());
                  for (let i = 0; i < rs.length; i++) for (let j = i + 1; j < rs.length; j++) { if (tg[i].contains(tg[j]) || tg[j].contains(tg[i])) continue; const a = rs[i], c = rs[j]; if (a.left < c.right - 2 && c.left < a.right - 2 && a.top < c.bottom - 2 && c.top < a.bottom - 2) { ov++; (out.overlap_pairs = out.overlap_pairs || []).push([(tg[i].getAttribute('aria-label') || tg[i].getAttribute('data-testid') || (tg[i].tagName + '.' + String(tg[i].className).slice(0, 50))) + ' ' + Math.round(a.width) + 'x' + Math.round(a.height), (tg[j].getAttribute('aria-label') || tg[j].getAttribute('data-testid') || (tg[j].tagName + '.' + String(tg[j].className).slice(0, 50))) + ' ' + Math.round(c.width) + 'x' + Math.round(c.height)]); } }
                  out.overlapping_targets = ov;
                  out.small_list = tg.filter(e => { const b = e.getBoundingClientRect(); return b.width < 40 || b.height < 40; }).slice(0, 12).map(e => (e.getAttribute('aria-label') || e.getAttribute('data-testid') || e.tagName) + ' ' + Math.round(e.getBoundingClientRect().width) + 'x' + Math.round(e.getBoundingClientRect().height));
                  out.clipped_h = [...win.querySelectorAll('*')].filter(e => { const b = e.getBoundingClientRect(); return b.width > 0 && (b.right > wr.right + 2 || b.left < wr.left - 2) && getComputedStyle(e).position !== 'fixed'; }).length;
                  out.hscroll_doc = document.documentElement.scrollWidth > innerWidth + 1;
                  out.scroller_ok = [...win.querySelectorAll('*')].some(e => e.scrollHeight > e.clientHeight + 4 && /(auto|scroll)/.test(getComputedStyle(e).overflowY));
                  out.expansion_controls = [...document.querySelectorAll('[data-testid="crystal-studio"] button, [data-testid="fragments-fullscreen"], [data-testid="fragment-fullscreen"]')].filter(e => /expand|minimi[sz]e|fullscreen|full screen|focus|maximi/i.test(e.getAttribute('aria-label') || '')).map(e => e.getAttribute('aria-label'));
                  return out;
                }"""
                g["empty"] = pg.evaluate(JS)
                pg.screenshot(path=f"{out}/{w}-7a-hx-empty.png")
                ta = pg.locator('[data-testid="realm-tree-ask-input"]').first
                if ta.count():
                    ta.click(); ta.fill("Why does light bend around mass?"); ta.press("Enter")
                    pg.wait_for_timeout(2500)
                g["long"] = pg.evaluate(JS)
                pg.screenshot(path=f"{out}/{w}-7b-hx-long.png")
            except Exception as e3:
                g["error"] = str(e3)[:300]
            geo.append(g)
            ctx.close()
        b2.close()
    json.dump(geo, open(f"{out}/{KIT}_geometry.json", "w"), indent=1)

    # ---- HyperX interactions: touch, keyboard, rich content, Albanian, expanded states ----
    RICH = ("Drita përkulet rreth masës; kjo është një fakt i matur, jo një hamendje. Light bends around mass, and that is measured, not guessed.\n\n"
            "| Observation | Year | Status |\n|---|---|---|\n| Eclipse deflection | 1919 | Established |\n| Gravitational lensing | 1979 | Established |\n| Dark matter halo | ongoing | Uncertain |\n\n"
            "![the crystal library](/crystal-kit/" + KIT + "/main-plate-480.webp)\n\n"
            "Pse ndodh kjo? Because mass tells spacetime how to curve, and spacetime tells light how to move. Këshillë: pyet përsëri, më thellë.\n\n" + "Një paragraf shumë i gjatë me fjalë të gjata shqipe si gjithëpërfshirës, përgjegjësi dhe ndërkombëtarisht, për të provuar thyerjen e fjalëve. " * 6)
    ia = []
    with sync_playwright() as p3:
        b3 = p3.chromium.launch()
        for w, h, touch in [(390, 844, True), (768, 1024, True), (1440, 900, False)]:
            ctx = b3.new_context(viewport={"width": w, "height": h}, device_scale_factor=1, has_touch=touch, is_mobile=touch)
            pg = ctx.new_page()
            g = {"w": w, "h": h, "touch": touch}
            tap = (lambda sel, _pg=pg, _t=touch: _pg.tap(sel) if _t else _pg.click(sel))
            try:
                pg.goto(f"{base}/?mosaic=1", wait_until="domcontentloaded", timeout=60000)
                pg.wait_for_selector('[data-testid="fragments-mosaic"]', timeout=45000)
                pg.wait_for_timeout(900)
                body = "data: " + json.dumps({"t": RICH[:40]}) + "\n\n" + "data: " + json.dumps({"done": {"transmission": RICH}}) + "\n\n"
                def _mock(route, request=None, _b=body):
                    pd = (route.request.post_data or "").replace(" ", "")
                    if '"stream":true' in pd:
                        route.fulfill(status=200, headers={"content-type": "text/event-stream"}, body=_b)
                    else:
                        route.fulfill(status=200, content_type="application/json", body=json.dumps({"transmission": RICH}))
                pg.route("**/api/transmission", _mock)
                tap(f'[data-testid="fragment-{KIT}"]')
                pg.wait_for_selector('[data-testid="crystal-studio"]', timeout=8000)
                pg.wait_for_timeout(1000)
                ta = pg.locator('[data-testid="realm-tree-ask-input"]').first
                g["input_found"] = ta.count() > 0
                if ta.count():
                    if touch:
                        ta.tap()
                    else:
                        ta.click()
                    # the soft keyboard takes ~45% of a phone/tablet screen
                    if touch:
                        pg.set_viewport_size({"width": w, "height": int(h * 0.55)})
                        pg.wait_for_timeout(500)
                    ta.fill("Pse përkulet drita? Why does light bend?")
                    bb = ta.bounding_box()
                    vh = pg.evaluate("innerHeight")
                    g["input_visible_with_keyboard"] = bool(bb and bb["y"] >= 0 and bb["y"] + bb["height"] <= vh + 1)
                    pg.screenshot(path=f"{out}/{w}-8a-hx-keyboard.png")
                    ta.press("Enter")
                    pg.wait_for_timeout(2500)
                    if touch:
                        pg.set_viewport_size({"width": w, "height": h})
                        pg.wait_for_timeout(500)
                    pg.screenshot(path=f"{out}/{w}-8b-hx-rich.png")
                    g["has_table"] = pg.locator('.cs-win table').count()
                    g["has_image"] = pg.locator('.cs-win img[src*="crystal-kit"], .cs-win img[src*="main-plate"]').count()
                    g["albanian_present"] = "përkulet" in pg.locator('.cs-win').first.inner_text() or "Drita" in pg.locator('.cs-win').first.inner_text()
                    g["split_words"] = pg.evaluate("""() => { const el=document.querySelector('.cs-item[data-primary="true"] .cs-win'); const t=el?el.innerText:''; return /\\b(gjithëpërfshir|përgjegjë|ndërkombëtar)\\s*\\n\\s*\\w/.test(t); }""")
                    # touch scroll through the reading
                    sc = pg.evaluate("""() => { const w=document.querySelector('.cs-item[data-primary="true"] .cs-win'); const c=[...w.querySelectorAll('*')].filter(e=>e.scrollHeight>e.clientHeight+20&&/(auto|scroll)/.test(getComputedStyle(e).overflowY)).sort((a,b)=>b.clientHeight-a.clientHeight); const e=c[0]; if(!e) return null; e.setAttribute('data-hx-scroll','1'); return e.scrollTop; }""")
                    if sc is not None:
                        cdp = ctx.new_cdp_session(pg)
                        box = pg.locator('[data-hx-scroll="1"]').bounding_box()
                        if box:
                            g["touch_hit_ok"] = pg.evaluate("([x,y]) => { const e=document.elementFromPoint(x,y); return !!(e && e.closest('.cs-win')); }", [int(box["x"] + box["width"] / 2), int(box["y"] + box["height"] * 0.7)])
                            g["scroller_h"] = [round(box["height"]), pg.evaluate("document.querySelector('[data-hx-scroll=\\'1\\']').scrollHeight")]
                            cx, cy = int(box["x"] + box["width"] / 2), int(box["y"] + box["height"] * 0.8)
                            if touch:
                                cdp.send("Input.dispatchTouchEvent", {"type": "touchStart", "touchPoints": [{"x": cx, "y": cy}]})
                                for k2 in range(1, 9):
                                    cdp.send("Input.dispatchTouchEvent", {"type": "touchMove", "touchPoints": [{"x": cx, "y": cy - k2 * 25}]})
                                    pg.wait_for_timeout(16)
                                cdp.send("Input.dispatchTouchEvent", {"type": "touchEnd", "touchPoints": []})
                            else:
                                cdp.send("Input.synthesizeScrollGesture", {"x": cx, "y": cy, "yDistance": -220, "gestureSourceType": "mouse"})
                            pg.wait_for_timeout(600)
                            g["scroll_moved"] = pg.evaluate("document.querySelector('[data-hx-scroll=\\'1\\']').scrollTop") > sc
                    pg.screenshot(path=f"{out}/{w}-8c-hx-scrolled.png")
                # expanded fragment: Evidence takes the plate
                tap('[data-testid="cs-tool"][data-tool="%s"]' % ("evidence" if KIT == "hyperx" else "explain"))
                pg.wait_for_selector('[data-testid="cw-panel"]', timeout=6000)
                pg.wait_for_timeout(900)
                g["panel"] = pg.evaluate("""() => { const p=document.querySelector('[data-testid="cw-panel"]').getBoundingClientRect(); const it=document.querySelector('.cs-item[data-primary="true"]').getBoundingClientRect(); return {panel:[Math.round(p.width),Math.round(p.height)], plate:[Math.round(it.width),Math.round(it.height)], ratio:+(p.width/it.width).toFixed(2), hscroll: document.documentElement.scrollWidth>innerWidth+1}; }""")
                pg.screenshot(path=f"{out}/{w}-8d-hx-evidence.png")
                tap('[data-testid="cw-back"]')
                pg.wait_for_timeout(900)
                fb = pg.locator('[data-testid="cs-focus"]')
                if fb.count():
                    (fb.first.tap() if touch else fb.first.click())
                    pg.wait_for_timeout(900)
                    pg.screenshot(path=f"{out}/{w}-8e-hx-focus.png")
                    g["focus_input_visible"] = pg.locator('[data-testid="realm-tree-ask-input"]').first.is_visible()
            except Exception as e4:
                g["error"] = str(e4)[:300]
            ia.append(g)
            ctx.close()
        b3.close()
    json.dump(ia, open(f"{out}/{KIT}_interactions.json", "w"), indent=1)

# ---- Crystal workspaces (Akashic, Books, Aether Music): plate, jewels, real taps, overflow, 12 widths ----
# CRYSTAL_ART_KITS = "kit:fragment,..." (the fragment id that opens the workplace). Real touch/pointer only: no forced clicks.
ART_VIEWS = [(280, 600), (320, 640), (360, 740), (390, 844), (430, 932), (480, 900), (768, 1024), (1024, 768), (1280, 800), (1440, 900), (1920, 1080), (2560, 1300)]
for spec in [x for x in os.environ.get("CRYSTAL_ART_KITS", "").split(",") if x]:
    KIT, FRAG = spec.split(":")
    rows = []
    with sync_playwright() as p4:
        b4 = p4.chromium.launch()
        for w, h in ART_VIEWS:
            touch = w <= 768
            ctx = b4.new_context(viewport={"width": w, "height": h}, device_scale_factor=1, has_touch=touch, is_mobile=touch)
            pg = ctx.new_page()
            row = {"w": w, "h": h, "kit": KIT}
            try:
                pg.goto(f"{base}/?mosaic=1", wait_until="domcontentloaded", timeout=60000)
                pg.wait_for_selector('[data-testid="fragments-mosaic"]', timeout=45000)
                pg.wait_for_timeout(900)
                (pg.tap if touch else pg.click)(f'[data-testid="fragment-{FRAG}"]')
                pg.wait_for_selector('[data-testid="crystal-studio"]', timeout=10000)
                pg.wait_for_timeout(1500)
                row.update(pg.evaluate("""() => {
                  const R = e => { const b = e.getBoundingClientRect(); return [Math.round(b.left), Math.round(b.top), Math.round(b.width), Math.round(b.height)]; };
                  const plate = document.querySelector('.cs-item[data-primary="true"]');
                  const win = plate && plate.querySelector('.cs-win');
                  const out = {plate: plate ? R(plate) : null, win: win ? R(win) : null};
                  out.vw = innerWidth; out.hscroll = document.documentElement.scrollWidth > innerWidth + 1;
                  const jewels = [...document.querySelectorAll('[data-testid="cs-tool"]')];
                  out.jewels = jewels.map(j => {
                    const b = j.getBoundingClientRect(); const cx = b.left + b.width / 2, cy = b.top + b.height / 2;
                    const top = document.elementFromPoint(cx, cy);
                    return {tool: j.dataset.tool, rect: [Math.round(b.left), Math.round(b.top), Math.round(b.width), Math.round(b.height)], reachable: top === j || j.contains(top), small: b.width < 44 || b.height < 44, disabled: j.getAttribute('aria-disabled') === 'true'};
                  });
                  const bad = [];
                  for (const e of (win || document.body).querySelectorAll('*')) { const b = e.getBoundingClientRect(); if (b.width > 0 && (b.right > innerWidth + 2 || b.left < -2)) { bad.push(e.tagName.toLowerCase() + '.' + String(e.className && e.className.baseVal === undefined ? e.className : '').slice(0, 40)); if (bad.length > 5) break; } }
                  out.overflow = bad;
                  const opaque = [];
                  for (const e of (win || document.body).querySelectorAll('*')) { const cs = getComputedStyle(e); const m = cs.backgroundColor.match(/[\\d.]+/g); if (m && (m.length < 4 || parseFloat(m[3]) > 0.85) && cs.backgroundColor !== 'rgba(0, 0, 0, 0)') { const b = e.getBoundingClientRect(); if (win && b.width > win.getBoundingClientRect().width * 0.7 && b.height > 120) opaque.push(e.tagName.toLowerCase() + '.' + String(e.className && e.className.baseVal === undefined ? e.className : '').slice(0, 40)); } }
                  out.opaque_walls = opaque.slice(0, 6);
                  return out;
                }"""))
                pg.screenshot(path=f"{out}/{KIT}_{w}x{h}.png")
            except Exception as ex:
                row["error"] = str(ex)[:200]
            rows.append(row)
            ctx.close()
        b4.close()
    json.dump(rows, open(f"{out}/{KIT}_workspace.json", "w"), indent=1)

json.dump(res, open(f"{out}/result.json", "w"), indent=1)
print(json.dumps(res, indent=1))
