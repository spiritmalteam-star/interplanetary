"""Manifest probe: the compass — four stations (intention, branches, action, reflection) reached through the room's own stones.
The Mirror's /api/mirror-os door is answered at the network edge by the framing the compass sends (each station words its ask
differently), so nothing is generated and no credit is spent. The probe walks the real flow: invitation -> shaped intention ->
paths laid out -> one path planned -> steps ticked (kept on the device, restored after a reload) -> two reflections (the earlier
leaf folds beneath) -> the hall hand -> the quiet error -> a fresh compass (asks twice).
Every stage is isolated: a failed stage is recorded and the probe goes on, so one gap never hides the rest.
Usage: python qa/manifest_probe.py BASE OUTDIR"""
import sys, json, os
from playwright.sync_api import sync_playwright

base, out = sys.argv[1].rstrip("/"), sys.argv[2]
os.makedirs(out, exist_ok=True)

INTENTION = "I will give my mornings to the work that matters before I open anything that asks for my attention.\n\nWhat does 'the work that matters' mean to you this month?\n\nWhat would you have to put down to make the first hour yours?"
BRANCHES = "\n\n".join([
    "The quiet fortress: keep the first hour fully offline, phone in another room. Trade-offs: you will miss early messages and some people will wait on you.",
    "The window of focus: protect ninety minutes but allow one scheduled check at the start. Trade-offs: easier to keep, though the check can swell into the whole hour.",
    "The shared agreement: tell the people who depend on you when you are unreachable and why. Trade-offs: it asks for a conversation first, but it makes the boundary last.",
])
PLAN = "\n".join([
    "1. Choose the one piece of work that matters most this week and write it on a card.",
    "2. Put the phone in another room tonight, charging, with the alarm set on a plain clock.",
    "3. Protect the first hour tomorrow and begin with the card, nothing else open.",
    "4. Tell one person who depends on you when you will be unreachable and when you will reply.",
    "5. On Friday, write three lines about what the quiet hour gave and what it cost.",
])
REFLECT_1 = "\n\n".join([
    "You describe the first morning as unexpectedly loud inside your own head, and that is worth noticing before judging it.",
    "The restlessness you named arrived at about twenty minutes in. It may be the habit asking for its usual reward.",
    "What did you do the moment it arrived? And what did the work look like once it passed?",
])
REFLECT_2 = "\n\n".join(["On the second morning you stayed with it longer. Notice what you did differently, if anything.", "What would you like to carry into the next week, and what would you set down?"])


def answer_for(query: str) -> str:
    if "one clear, honest intention" in query:
        return INTENTION
    if "genuinely different paths" in query:
        return BRANCHES
    if "five small steps" in query:
        return PLAN
    if "Reflect with me" in query:
        return REFLECT_2 if "second" in query.lower() else REFLECT_1
    return INTENTION


res = []
with sync_playwright() as p:
    b = p.chromium.launch(args=["--autoplay-policy=no-user-gesture-required"])
    for w, h, touch in [(390, 844, True), (768, 1024, True), (1100, 700, False), (1440, 900, False), (1920, 1080, False)]:
        ctx = b.new_context(viewport={"width": w, "height": h}, device_scale_factor=1, has_touch=touch, is_mobile=touch)
        pg = ctx.new_page()
        errs, calls = [], {"asks": 0, "frames": []}
        mode = {"fail": False}
        pg.on("pageerror", lambda e: errs.append(str(e)[:200]))
        r = {"w": w, "h": h, "errors": {}}
        tap = (lambda sel: pg.tap(sel)) if touch else (lambda sel: pg.click(sel, force=True))

        def on_ask(route):
            calls["asks"] += 1
            try:
                q = route.request.post_data_json.get("query", "")
            except Exception:
                q = ""
            calls["frames"].append(q[:60])
            if mode["fail"]:
                route.fulfill(status=500, content_type="application/json", body=json.dumps({"error": "The field is quiet"}))
                return
            route.fulfill(status=200, content_type="application/json", body=json.dumps({"reply": answer_for(q)}))
        pg.route("**/api/mirror-os", on_ask)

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
              const win = document.querySelector('.cs-win[data-open="true"]'); const room = document.querySelector('[data-crystal-room="manifest"]');
              if (!win || !room) return null; const a = win.getBoundingClientRect(), b = room.getBoundingClientRect();
              return {fill: [Math.round(b.width / a.width * 100), Math.round(b.height / a.height * 100)], station: room.getAttribute('data-station')};
            }""")
            r[label + "_targets"] = pg.evaluate("""() => [...document.querySelectorAll('[data-crystal-room="manifest"] button, [data-crystal-room="manifest"] a, [data-crystal-room="manifest"] summary')]
              .filter(e => { const b = e.getBoundingClientRect(); return b.width > 0 && b.height > 0 && (b.height < 43.5 || b.width < 43.5); })
              .map(e => (e.getAttribute('data-testid') || e.getAttribute('aria-label') || e.className || e.tagName).toString().slice(0, 44) + ':' + Math.round(e.getBoundingClientRect().width) + 'x' + Math.round(e.getBoundingClientRect().height)).slice(0, 12)""")
            r[label + "_hscroll"] = pg.evaluate("document.documentElement.scrollWidth > window.innerWidth + 1")
            r[label + "_body_overflow_x"] = pg.evaluate("(()=>{const e=document.querySelector('[data-testid=\"mf-body\"]'); return e ? e.scrollWidth > e.clientWidth + 1 : null})()")
            r[label + "_legacy"] = pg.evaluate("""() => { const room = document.querySelector('[data-crystal-room="manifest"]'); if (!room) return null;
              return {hairlineBoxes: room.querySelectorAll('.hairline').length, scopeFrameCards: room.querySelectorAll('.scope-frame-card').length, btnChips: room.querySelectorAll('.btn-chip').length,
                      oldTabs: document.querySelectorAll('[data-testid="tool-workspace"] [data-testid="workspace-tab"]').length}; }""")

        def stone(tool):
            tap(f'[data-testid="cs-tool"][data-tool="{tool}"]')
            pg.wait_for_timeout(700)

        def open_room():
            pg.goto(f"{base}/?mosaic=1", wait_until="domcontentloaded", timeout=60000)
            pg.wait_for_selector('[data-testid="fragments-mosaic"]', timeout=45000)
            pg.wait_for_timeout(600)
            pg.click('[data-testid="fragment-manifest"]', force=True)
            pg.wait_for_selector('[data-testid="manifest-compass"]', timeout=20000)
            pg.wait_for_timeout(1000)
            r["studio"] = pg.locator('[data-testid="crystal-studio"]').count() == 1
            r["stones"] = pg.evaluate("[...document.querySelectorAll('[data-testid=\"cs-tool\"]')].map(e=>[e.getAttribute('data-tool'), e.getAttribute('aria-disabled')])")
            r["invite"] = pg.locator('[data-testid="mf-invite"]').count() == 1
            metrics("invitation")
            pg.screenshot(path=f"{out}/{w}-1-invitation.png")

        def intention():
            pg.fill('[data-testid="simple-room-input"]', "I want my mornings back from my phone")
            tap('[data-testid="simple-room-send"]')
            pg.wait_for_selector('[data-testid="mf-statement"]', timeout=15000)
            pg.wait_for_timeout(900)
            r["statement"] = pg.inner_text('[data-testid="mf-statement"]')[:90]
            metrics("intention")
            pg.screenshot(path=f"{out}/{w}-2-intention.png")

        def branches():
            tap('[data-testid="mf-next-branches"]')
            pg.wait_for_selector('[data-testid="mf-fork"]', timeout=15000)
            pg.wait_for_timeout(900)
            r["branch_count"] = pg.locator('[data-testid="mf-branch"]').count()
            r["branch_station"] = pg.get_attribute('[data-testid="manifest-compass"]', "data-station")
            metrics("branches")
            pg.screenshot(path=f"{out}/{w}-3-branches.png")

        def plan():
            pg.locator('[data-testid="mf-branch"] button').first.scroll_into_view_if_needed()
            pg.locator('[data-testid="mf-branch"] button').first.tap() if touch else pg.locator('[data-testid="mf-branch"] button').first.click(force=True)
            pg.wait_for_selector('[data-testid="mf-plan"] [data-testid="mf-step"]', timeout=15000)
            pg.wait_for_timeout(700)
            r["step_count"] = pg.locator('[data-testid="mf-step"]').count()
            steps = pg.locator('[data-testid="mf-step"]')
            for i in (0, 1):
                (steps.nth(i).tap() if touch else steps.nth(i).click(force=True))
                pg.wait_for_timeout(250)
            r["progress_after_two"] = pg.inner_text('[data-testid="mf-progress"]')
            r["checked_after_two"] = pg.evaluate("[...document.querySelectorAll('[data-testid=\"mf-step\"]')].map(e=>e.getAttribute('aria-checked'))")
            metrics("plan")
            pg.screenshot(path=f"{out}/{w}-4-plan.png")

        def persistence():
            # a refresh lands INSIDE the crystal (the address carries the room; the fragment follows it) — never the old tab interface
            pg.reload(wait_until="domcontentloaded")
            pg.wait_for_selector('[data-testid="manifest-compass"]', timeout=45000)
            pg.wait_for_timeout(900)
            r["reload_keeps_crystal"] = pg.locator('[data-testid="crystal-studio"]').count() == 1
            r["reload_old_header_gone"] = pg.locator('[data-testid="tool-workspace"] [data-testid="workspace-tab"]').count() == 0
            r["restored_station"] = pg.get_attribute('[data-testid="manifest-compass"]', "data-station")
            r["restored_thread"] = pg.evaluate("(()=>{try{return JSON.parse(localStorage.getItem('mirror:room-manifest')||'[]').length}catch(e){return -1}})()")
            stone("plan")
            r["plan_after_reload"] = pg.locator('[data-testid="mf-step"]').count()
            r["checked_after_reload"] = pg.evaluate("[...document.querySelectorAll('[data-testid=\"mf-step\"]')].map(e=>e.getAttribute('aria-checked'))")
            pg.screenshot(path=f"{out}/{w}-5-plan-restored.png")

        def reflect():
            stone("reflect")
            r["reflect_invite"] = pg.locator('[data-testid="mf-invite"]').count() == 1
            pg.screenshot(path=f"{out}/{w}-6-reflect-invite.png")
            pg.fill('[data-testid="simple-room-input"]', "The first morning was loud in my head")
            tap('[data-testid="simple-room-send"]')
            pg.wait_for_selector('[data-testid="mf-reflect"] .mf-prose--ruled', timeout=15000)
            pg.wait_for_timeout(700)
            pg.fill('[data-testid="simple-room-input"]', "The second morning I stayed with it")
            tap('[data-testid="simple-room-send"]')
            pg.wait_for_selector('[data-testid="mf-journal"]', timeout=15000)
            pg.wait_for_timeout(900)
            r["journal_entries"] = pg.locator('.mf-entry').count()
            metrics("reflection")
            pg.screenshot(path=f"{out}/{w}-7-reflection.png")

        def hall():
            stone("intention")
            r["back_on_intention"] = pg.locator('[data-testid="mf-statement"]').count() == 1
            if pg.locator('[data-testid="mf-carry"]').count():
                tap('[data-testid="mf-carry"]')
                pg.wait_for_timeout(1100)
                r["hall_dialog"] = pg.locator('[role="dialog"]').count()
                pg.screenshot(path=f"{out}/{w}-8-hall.png")
                pg.keyboard.press("Escape")
                pg.wait_for_timeout(500)

        def quiet_error():
            mode["fail"] = True
            stone("reflect")
            pg.fill('[data-testid="simple-room-input"]', "A third morning")
            tap('[data-testid="simple-room-send"]')
            pg.wait_for_selector('[data-testid="mf-reflect"] .mf-err', timeout=15000)
            pg.wait_for_timeout(500)
            r["error_text"] = pg.inner_text('[data-testid="mf-reflect"] .mf-err')[:80]
            pg.screenshot(path=f"{out}/{w}-9-error.png")
            mode["fail"] = False

        def fresh():
            tap('[data-testid="mf-fresh"]')
            pg.wait_for_timeout(400)
            r["fresh_armed"] = "mf-fresh--armed" in (pg.get_attribute('[data-testid="mf-fresh"]', "class") or "")
            pg.screenshot(path=f"{out}/{w}-10-fresh-armed.png")
            tap('[data-testid="mf-fresh"]')
            pg.wait_for_timeout(700)
            r["after_fresh_thread"] = pg.evaluate("(()=>{try{return JSON.parse(localStorage.getItem('mirror:room-manifest')||'[]').length}catch(e){return -1}})()")
            r["after_fresh_invite"] = pg.locator('[data-testid="mf-invite"]').count() == 1
            pg.screenshot(path=f"{out}/{w}-11-fresh.png")

        step("open", open_room)
        step("intention", intention)
        step("branches", branches)
        step("plan", plan)
        step("persistence", persistence)
        step("reflect", reflect)
        step("hall", hall)
        step("quiet_error", quiet_error)
        step("fresh", fresh)
        r["engine_calls"] = {"asks": calls["asks"], "frames": calls["frames"]}
        r["page_errors"] = errs[:3]
        res.append(r)
        ctx.close()
    b.close()
print(json.dumps(res, indent=1))
json.dump(res, open(f"{out}/results.json", "w"), indent=1)
