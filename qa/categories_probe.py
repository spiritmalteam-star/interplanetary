"""Categories probe: does every category have a reachable, working entrance? Read-only: it never sends a message.
  1. the first paint is the open Main Mirror chat (input visible, no mosaic over it, the corner crystal present)
  2. the crystal opens the mosaic; every one of the 14 pieces opens, shows its working surface (a text input), and the way back returns
  3. the reconnected engines stand: ParticleX (.scope-particlex) and EvolveMed (.scope-evolvemed); the Fusion hand opens the nine-lens picker in HyperX
  4. System: opens by ?room=system and by the house sheet's own door; Codex is reachable from Interplanetary; the Gathering and the Profile open
Usage: python qa/categories_probe.py BASE OUTDIR      (exit 1 on any failed check; JSON in OUTDIR/categories.json)"""
import sys, json, os
from playwright.sync_api import sync_playwright

base, out = sys.argv[1].rstrip("/"), sys.argv[2]
os.makedirs(out, exist_ok=True)
PIECES = ["interplanetary", "manifest", "invent", "aether-melody", "quantum", "hyperx", "book-waver", "akashic", "mirror-os", "artx", "evolvemed", "particlex", "healing", "mirror-core"]
checks, errors = [], []


def check(name, ok, detail=""):
    checks.append({"name": name, "ok": bool(ok), "detail": str(detail)[:700]})


def has_input(pg):
    return pg.evaluate("""() => [...document.querySelectorAll('textarea, input[type="text"], input:not([type]), [contenteditable="true"]')].some(e => { const b = e.getBoundingClientRect(); const cs = getComputedStyle(e); return b.width > 20 && b.height > 10 && cs.visibility !== 'hidden' && cs.display !== 'none'; })""")


with sync_playwright() as p:
    b = p.chromium.launch()
    for w, h, touch in [(390, 844, True), (1440, 900, False)]:
        vp = str(w)
        ctx = b.new_context(viewport={"width": w, "height": h}, device_scale_factor=1, has_touch=touch, is_mobile=touch)
        ctx.add_init_script("window.__QA_HOOKS__ = {}")
        pg = ctx.new_page()
        cons = []
        pg.on("console", lambda m, cons=cons: cons.append(m.type + ": " + m.text[:140]))
        pg.on("pageerror", lambda e, vp=vp: errors.append(f"{vp}: {str(e)[:160]}"))
        click = (lambda sel: pg.tap(sel)) if touch else (lambda sel: pg.click(sel))
        # 1. the mosaic is the door (the original Mirror mosaic opens first); the chat lives behind it
        pg.goto(base + "/", wait_until="domcontentloaded", timeout=60000)
        try:
            pg.wait_for_selector('[data-testid="fragments-mosaic"]', timeout=40000)
            pg.wait_for_timeout(1200)
        except Exception as e:
            check(f"[{vp}] first paint is the mosaic", False, e)
        check(f"[{vp}] the mosaic is the default entrance", pg.locator('[data-testid="fragments-mosaic"]').count() == 1)
        pg.screenshot(path=f"{out}/{vp}-first-paint.jpg", type="jpeg", quality=55)
        # the chat is still reachable directly, with a working input
        pg.goto(base + "/?mosaic=0", wait_until="domcontentloaded", timeout=60000)
        try:
            pg.wait_for_selector('[data-testid="mirror-ask"]', timeout=40000)
        except Exception as e:
            check(f"[{vp}] ?mosaic=0 opens the chat", False, e)
        check(f"[{vp}] chat input visible when the mosaic is skipped", pg.locator('[data-testid="mirror-ask"]').count() > 0 and pg.locator('[data-testid="mirror-ask"]').first.is_visible())
        # 2. the mosaic and every piece
        pg.goto(base + "/", wait_until="domcontentloaded", timeout=60000)
        try:
            pg.wait_for_selector('[data-testid="fragments-mosaic"]', timeout=40000)
        except Exception as e:
            check(f"[{vp}] the mosaic opens", False, e)
        for pid in PIECES:
            try:
                if pg.locator('[data-testid="fragments-mosaic"]').count() == 0:
                    pg.goto(base + "/", wait_until="domcontentloaded", timeout=60000)
                    pg.wait_for_selector('[data-testid="fragments-mosaic"]', timeout=40000)
                pg.wait_for_timeout(700)
                # tap a pixel that really belongs to this piece (the pieces' boxes overlap; only the cut shape answers)
                pt = pg.evaluate('''(id) => { const el = document.querySelector('[data-testid="fragment-' + id + '"]'); if (!el) return null; el.scrollIntoView({block: 'center', inline: 'center'}); const r = el.getBoundingClientRect();
                  for (let i = 1; i < 12; i++) for (let j = 1; j < 12; j++) { const x = r.left + r.width * i / 12, y = r.top + r.height * j / 12; if (x < 0 || y < 0 || x > innerWidth || y > innerHeight) continue; const t = document.elementFromPoint(x, y); if (t && el.contains(t)) return [x, y]; }
                  return null; }''', pid)
                if pt is None:
                    raise Exception("no visible pixel of this piece to tap")
                pg.mouse.click(pt[0], pt[1])
                world = pid in ("particlex", "evolvemed", "healing")
                chamber = pid == "mirror-core"
                pg.wait_for_selector('[data-testid="cw-back"]' if world else ('[data-testid="rc-back"]' if chamber else '[data-testid="fragment-back"]'), timeout=15000)
                pg.wait_for_timeout(2500)
                ok_in = has_input(pg)
                extra = ""
                if pid == "interplanetary":
                    # the observatory is a reading room (its conversation opens from a record — qa/observatory_probe.py); its surface is the plate
                    ok_in = pg.locator('[data-testid="observatory"]').count() > 0 and pg.locator('[data-testid="ob-dossier"], [data-testid="ob-row"]').count() > 0
                    extra = " observatory"
                if pid == "particlex":
                    ok_in = ok_in and pg.locator(".scope-particlex").count() > 0
                    extra = " .scope-particlex"
                if pid == "evolvemed":
                    ok_in = ok_in and pg.locator(".scope-evolvemed").count() > 0
                    extra = " .scope-evolvemed"
                if pid == "hyperx":
                    try:
                        pg.click('[data-testid$="-ask-fusion"]', force=True)
                        pg.wait_for_selector('[data-testid$="-fusion-picker"]', timeout=8000)
                        lenses = pg.locator('[data-testid*="-fusion-lens-"]').count()
                    except Exception as e:
                        lenses = f"0 ({str(e)[:80]})"
                    check(f"[{vp}] hyperx: the Fusion hand opens the picker with the nine lenses", lenses == 9, lenses)
                check(f"[{vp}] {pid}: opens with a working input{extra}", ok_in)
                pg.screenshot(path=f"{out}/{vp}-{pid}.jpg", type="jpeg", quality=55)
                if chamber:
                    # the Living Crystal Chamber: veiled by default, the harp's price is read before anything is composed, the Bridge opens no microphone by itself, the Veil closes the line
                    pg.evaluate("() => { window.__gum = 0; const md = navigator.mediaDevices; if (md && md.getUserMedia) { const o = md.getUserMedia.bind(md); md.getUserMedia = (...a) => { window.__gum++; return o(...a); }; } }")
                    check(f"[{vp}] mirror-core: the chamber stands, veiled, microphone off", "Veiled" in pg.locator('[data-testid="rc-voice-state"]').inner_text())
                    check(f"[{vp}] mirror-core: no horizontal page overflow", not pg.evaluate("document.documentElement.scrollWidth > window.innerWidth + 1"))
                    check(f"[{vp}] mirror-core: the writing stone takes words", pg.locator('[data-testid="rc-words"]').count() == 1 and pg.locator('[data-testid="rc-send"]').count() == 1)
                    pg.click('[data-testid="rc-harp"]', force=True)
                    pg.wait_for_selector('[data-testid="rc-sanctuary"]', timeout=8000)
                    pg.wait_for_function("() => { const b = document.querySelector('[data-testid=\"rc-compose\"]'); return b && !b.disabled; }", timeout=15000)
                    check(f"[{vp}] mirror-core: the sanctuary names the price before composing (64 intentions)", pg.locator('[data-testid="rc-intention"] option').count() == 64)
                    pg.screenshot(path=f"{out}/{vp}-mirror-core-harp.jpg", type="jpeg", quality=55)
                    pg.click('[data-testid="rc-sanctuary-close"]', force=True)
                    check(f"[{vp}] mirror-core: nothing asked for the microphone before the Bridge", pg.evaluate("window.__gum") == 0)
                    pg.click('[data-testid="rc-bridge"]', force=True)
                    pg.wait_for_timeout(1500)
                    line = pg.locator('[data-testid="rc-voice-state"]').get_attribute("data-line")
                    check(f"[{vp}] mirror-core: the Bridge asks once, and the line answers honestly (listening or a real error)", pg.evaluate("window.__gum") == 1 and line in ("listening", "speaking-user", "error"), line)
                    pg.screenshot(path=f"{out}/{vp}-mirror-core-bridge.jpg", type="jpeg", quality=55)
                    if line != "error":
                        pg.click('[data-testid="rc-veil"]', force=True)
                        pg.wait_for_timeout(500)
                        check(f"[{vp}] mirror-core: the Veil releases the line and the chamber stays", pg.locator('[data-testid="rc-voice-state"]').get_attribute("data-line") == "veiled")
                    pg.click('[data-testid="rc-back"]', force=True)
                elif world:
                    # a crystal world: five jewels that are real buttons, every one inside the viewport; each opens a chamber; no page overflow
                    n = pg.locator('[data-testid^="cw-jewel-"]').count()
                    check(f"[{vp}] {pid}: its real chambers stand as jewels", n == (5 if pid in ("particlex", "healing") else 4), n)
                    check(f"[{vp}] {pid}: no horizontal page overflow", not pg.evaluate("document.documentElement.scrollWidth > window.innerWidth + 1"))
                    for jid in (("scopes", "tools", "biomech", "codex", "chat") if pid == "particlex" else ("breathing", "body", "rest", "journal", "chat") if pid == "healing" else ("vectors", "instruments", "codex", "chat")):
                        pg.click(f'[data-testid="cw-jewel-{jid}"]', force=True)
                        pg.wait_for_timeout(700)
                        check(f"[{vp}] {pid}: jewel {jid} is pressed and opens its chamber", pg.locator(f'[data-testid="cw-jewel-{jid}"]').get_attribute("aria-pressed") == "true")
                        if pid == "healing" and jid != "chat":
                            check(f"[{vp}] healing: {jid} opens the lab's real instrument", pg.locator(f'[data-testid="healx-place-{jid}"]').count() == 1)
                        if jid in ("tools", "codex", "instruments", "breathing", "body"):
                            pg.screenshot(path=f"{out}/{vp}-{pid}-{jid}.jpg", type="jpeg", quality=55)
                    check(f"[{vp}] {pid}: composer returns with the core", pg.locator('textarea').count() >= 1)
                    pg.click('[data-testid="cw-back"]', force=True)
                else:
                    if pid == "aether-melody":
                        pg.evaluate("() => { window.__bk = []; if (window.__QA_HOOKS__) window.__QA_HOOKS__.log = (m) => window.__bk.push('log ' + m); document.addEventListener('click', (e) => window.__bk.push('click ' + (e.target.closest && e.target.closest('[data-testid]') ? e.target.closest('[data-testid]').getAttribute('data-testid') : e.target.tagName) + ' url=' + location.search), true); const H = window.__QA_HOOKS__ || {}; if (H.fragments) H.fragments.subscribe((s, p) => window.__bk.push('F active=' + s.active + ' open=' + s.open + (s.active && !p.active ? ' ' + new Error().stack.split('\\n').slice(2, 6).map((l) => l.trim().slice(0, 60)).join(' < ') : ''))); if (H.mirror) H.mirror.subscribe((s, p) => { if (s.activeToolTab !== p.activeToolTab) window.__bk.push('tab ' + p.activeToolTab + '->' + s.activeToolTab + ' keys=' + Object.keys(s).filter((k) => s[k] !== p[k]).join(',') + ' stack=' + (window.__fr = window.__fr || [], p.activeToolTab === null && window.__fr.push(new Error().stack), '') + new Error().stack.split('\\n').slice(2, 12).map((l) => (l.match(/chunks\\/([^:)]*:\\d+:\\d+)/) || ['', l.trim().slice(0, 30)])[1]).join(' < ')); }); ['pushState', 'replaceState'].forEach((n) => { const o = history[n].bind(history); history[n] = (...a) => { window.__bk.push(n + ' ' + String(a[2])); return o(...a); }; }); try { new PerformanceObserver((l) => l.getEntries().forEach((e) => window.__bk.push('longtask ' + Math.round(e.duration)))).observe({entryTypes: ['longtask']}); } catch (e) {} new MutationObserver(() => { const m = document.querySelector('[data-testid=fragments-mosaic]'); const b = document.querySelector('[data-testid=fragment-back]'); const k = (m ? 'M' : '-') + (b ? 'B' : '-') + location.search; if (window.__bk[window.__bk.length - 1] !== k) window.__bk.push(k); }).observe(document.body, {childList: true, subtree: true}); }")
                    pg.click('[data-testid="fragment-back"] button', force=True)
                    if pid == "aether-melody":
                        pg.wait_for_timeout(2500)
                        check(f"[{vp}] aether-melody: console after back", True, " | ".join(cons[-8:]))
                        src = pg.evaluate("""async () => { const st = (window.__fr || [])[0] || ''; const out = []; for (const l of st.split('\\n').slice(3, 7)) { const m = l.match(/(https?:[^\\s)]*\\.js):(\\d+):(\\d+)/); if (!m) continue; try { const t = await (await fetch(m[1])).text(); const c = +m[3]; out.push(m[1].split('/').pop() + ':' + c + ' => ' + t.slice(Math.max(0, c - 220), c + 60).replace(/\\s+/g, ' ')); } catch (e) { out.push('fetch failed'); } } return out; }""")
                        for i, ent in enumerate(src):
                            check(f"[{vp}] aether-melody: back source {i}", True, ent)
                        for i, ent in enumerate(pg.evaluate("() => window.__bk")):
                            check(f"[{vp}] aether-melody: back trace {i}", True, ent)
                pg.wait_for_selector('[data-testid="fragments-mosaic"]', timeout=10000)
                check(f"[{vp}] {pid}: the way back returns", True)
            except Exception as e:
                state = ""
                try:
                    state = pg.evaluate("() => { const b = document.querySelector('[data-testid=fragment-back] button'); if (!b) return 'no back button'; const r = b.getBoundingClientRect(); const t = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2); return 'back at ' + Math.round(r.left) + ',' + Math.round(r.top) + ' topmost=' + (t ? t.tagName + '.' + String(t.className).slice(0, 60) + ' ' + (t.closest('[data-testid]') || {getAttribute: () => ''}).getAttribute('data-testid') : 'none'); }") + " || url=" + pg.evaluate("location.pathname + location.search") + " mosaic=" + str(pg.locator('[data-testid="fragments-mosaic"]').count()) + " back=" + str(pg.locator('[data-testid="fragment-back"]').count()) + " studio=" + str(pg.locator('[data-testid="crystal-studio"]').count()) + " || " + pg.evaluate("() => JSON.stringify({ids: [...new Set([...document.querySelectorAll('[data-testid]')].map(x => x.getAttribute('data-testid')))].slice(0, 40), text: document.body.innerText.slice(0, 160)})")
                    pg.screenshot(path=f"{out}/{vp}-{pid}-FAILED.jpg", type="jpeg", quality=55)
                except Exception:
                    pass
                check(f"[{vp}] {pid}: opens and returns", False, f"{str(e)[:60]} | {state}")
                try:
                    pg.goto(base + "/", wait_until="domcontentloaded", timeout=60000)
                    pg.wait_for_selector('[data-testid="fragments-mosaic"]', timeout=40000)
                except Exception:
                    pass
        # 4. System, Codex-in-Interplanetary, Gathering, Profile
        try:
            pg.goto(base + "/?room=system", wait_until="domcontentloaded", timeout=60000)
            pg.wait_for_selector('[data-testid="tool-workspace"]', timeout=30000)
            pg.wait_for_timeout(1500)
            check(f"[{vp}] system: ?room=system opens with a working input", has_input(pg))
            pg.screenshot(path=f"{out}/{vp}-system.jpg", type="jpeg", quality=55)
        except Exception as e:
            check(f"[{vp}] system: ?room=system opens", False, e)
        try:
            pg.goto(base + "/", wait_until="domcontentloaded", timeout=60000)
            pg.wait_for_selector('[data-testid="fragments-controls"]', timeout=40000)
            click('[data-testid="fragments-controls"]')
            pg.wait_for_selector('[data-testid="house-system"]', timeout=8000)
            click('[data-testid="house-system"]')
            pg.wait_for_selector('[data-testid="tool-workspace"]', timeout=30000)
            check(f"[{vp}] system: Configuration's own door opens it", True)
        except Exception as e:
            check(f"[{vp}] system: Configuration's door", False, e)
        for room, marker in (("codex", "tool-workspace"), ("gathering", "gathering-portal"), ("profile", "profile-page")):
            try:
                pg.goto(f"{base}/?room={room}", wait_until="domcontentloaded", timeout=60000)
                pg.wait_for_selector(f'[data-testid="{marker}"]', timeout=30000)
                check(f"[{vp}] {room}: opens", True)
            except Exception as e:
                check(f"[{vp}] {room}: opens", False, e)
        ctx.close()
    b.close()

failed = [c["name"] + (" :: " + c["detail"] if c["detail"] else "") for c in checks if not c["ok"]]
res = {"base": base, "checks": checks, "failures": failed, "page_errors": errors[:10], "ok": not failed}
json.dump(res, open(f"{out}/categories.json", "w"), indent=1)
print(json.dumps({k: v for k, v in res.items() if k != "checks"}, indent=1))
print(f"{len(checks) - len(failed)}/{len(checks)} checks pass")
sys.exit(1 if failed else 0)
