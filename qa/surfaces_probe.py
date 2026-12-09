"""Surfaces probe: the home mosaic, Configuration, sign-in / register / recovery, Profile (guest) and Aether at every contract viewport.
Read-only: it sends no message and spends nothing. For each size it records small JPEGs and checks:
  - nothing overflows horizontally; the Back / Configuration jewels are at least 44 CSS px and inside the viewport
  - the home has no old compass / Close / Expand button and no standalone chat
  - the passage opens as one full-viewport stage with its form reachable
Usage: python qa/surfaces_probe.py BASE OUTDIR      (exit 1 on any failed check; JSON in OUTDIR/surfaces.json)"""
import sys, json, os
from playwright.sync_api import sync_playwright

base, out = sys.argv[1].rstrip("/"), sys.argv[2]
os.makedirs(out, exist_ok=True)
SIZES = [(280, 653), (320, 568), (360, 800), (390, 844), (430, 932), (844, 390), (768, 1024), (1024, 768), (1280, 720), (1440, 900), (1920, 1080), (2560, 1440)]
checks = []


def check(name, ok, detail=""):
    checks.append({"name": name, "ok": bool(ok), "detail": str(detail)[:500]})


OVER = "() => ({ sw: document.scrollingElement.scrollWidth, w: window.innerWidth })"
BOX = """(sel) => { const e = document.querySelector(sel); if (!e) return null; const b = e.getBoundingClientRect(); return { x: b.x, y: b.y, w: b.width, h: b.height, vw: innerWidth, vh: innerHeight }; }"""


def inside(b):
    return b and b["x"] >= -1 and b["y"] >= -1 and b["x"] + b["w"] <= b["vw"] + 1 and b["y"] + b["h"] <= b["vh"] + 1


with sync_playwright() as p:
    br = p.chromium.launch()
    for (W, H) in SIZES:
        tag = f"{W}x{H}"
        ctx = br.new_context(viewport={"width": W, "height": H}, device_scale_factor=1, has_touch=W < 900)
        pg = ctx.new_page()
        errs = []
        pg.on("pageerror", lambda e, errs=errs: errs.append(str(e)[:160]))

        def shot(name):
            pg.screenshot(path=f"{out}/s-{tag}-{name}.jpg", type="jpeg", quality=50)

        try:
            # home
            pg.goto(base + "/", wait_until="domcontentloaded", timeout=60000)
            pg.wait_for_selector('[data-testid="fragments-mosaic"]', timeout=40000)
            pg.wait_for_timeout(900)
            o = pg.evaluate(OVER)
            check(f"[{tag}] home: no horizontal overflow", o["sw"] <= o["w"] + 1, o)
            check(f"[{tag}] home: no old compass / Close / Expand", pg.locator('[data-testid="house-index"], [data-testid="fragments-close"], [data-testid="fragments-expand"]').count() == 0)
            b = pg.evaluate(BOX, '[data-testid="fragments-controls"]')
            check(f"[{tag}] home: Configuration jewel is reachable", b and inside(b) and b["w"] >= 44 and b["h"] >= 44, b)
            shot("home")
            pg.click('[data-testid="fragments-controls"]')
            pg.wait_for_selector('[data-testid="fragments-tray"]', timeout=8000)
            tb = pg.evaluate(BOX, '[data-testid="fragments-tray"]')
            check(f"[{tag}] home: the Configuration tray stays inside the viewport", tb and tb["x"] >= -1 and tb["x"] + tb["w"] <= tb["vw"] + 1 and tb["y"] + min(tb["h"], 200) <= tb["vh"], tb)
            for tid in ("home-profile", "home-gathering", "house-system", "home-about"):
                check(f"[{tag}] home: Configuration carries {tid}", pg.locator(f'[data-testid="{tid}"]').count() == 1)
            shot("home-config")
            # passage
            pg.goto(base + "/?room=signin", wait_until="domcontentloaded", timeout=60000)
            pg.wait_for_selector('[data-testid="auth-stage"]', timeout=40000)
            pg.wait_for_timeout(700)
            sb = pg.evaluate(BOX, '[data-testid="auth-stage"]')
            check(f"[{tag}] passage: one full-viewport stage", sb and sb["w"] >= sb["vw"] - 2 and sb["h"] >= sb["vh"] - 2, sb)
            o = pg.evaluate(OVER)
            check(f"[{tag}] passage: no horizontal overflow", o["sw"] <= o["w"] + 1, o)
            bb = pg.evaluate(BOX, '[data-testid="auth-back"]')
            check(f"[{tag}] passage: Back jewel reachable", bb and inside(bb) and bb["w"] >= 44 and bb["h"] >= 44, bb)
            em = pg.locator('[data-testid="passage-email"]')
            check(f"[{tag}] passage: the email field is reachable", em.count() == 1)
            if em.count():
                em.first.scroll_into_view_if_needed()
                fb = pg.evaluate(BOX, '[data-testid="passage-email"]')
                check(f"[{tag}] passage: the email field is 16px+ and inside", fb and inside(fb) and pg.evaluate("() => parseFloat(getComputedStyle(document.querySelector('[data-testid=passage-email]')).fontSize)") >= 16, fb)
            shot("passage-signin")
            if pg.locator('[data-testid="auth-tab-register"]').count():
                pg.click('[data-testid="auth-tab-register"]')
                pg.wait_for_timeout(400)
                shot("passage-register")
            # the verification letter's key opens the confirm room; the forgotten-phrase door opens from sign-in
            pg.goto(base + "/?verify=" + "a" * 30, wait_until="domcontentloaded", timeout=60000)
            pg.wait_for_selector('[data-testid="auth-stage"]', timeout=40000)
            pg.wait_for_timeout(600)
            o = pg.evaluate(OVER)
            check(f"[{tag}] passage verify: no horizontal overflow", o["sw"] <= o["w"] + 1, o)
            if tag in ("390x844", "1440x900"):
                shot("passage-verify")
            pg.goto(base + "/?room=signin", wait_until="domcontentloaded", timeout=60000)
            pg.wait_for_selector('[data-testid="auth-stage"]', timeout=40000)
            fg = pg.locator('button:has-text("Forgot"), a:has-text("Forgot")')
            if fg.count():
                fg.first.click(); pg.wait_for_timeout(500)
                o = pg.evaluate(OVER)
                check(f"[{tag}] passage recovery: no horizontal overflow", o["sw"] <= o["w"] + 1, o)
                if tag in ("390x844", "1440x900"):
                    shot("passage-recovery")
            # profile (guest)
            pg.goto(base + "/?room=profile", wait_until="domcontentloaded", timeout=60000)
            pg.wait_for_selector('[data-testid="profile-page"]', timeout=40000)
            pg.wait_for_timeout(900)
            o = pg.evaluate(OVER)
            check(f"[{tag}] profile: no horizontal overflow", o["sw"] <= o["w"] + 1, o)
            pb = pg.evaluate(BOX, '[data-testid="profile-back"]')
            check(f"[{tag}] profile: Back jewel reachable", pb and inside(pb) and pb["w"] >= 44 and pb["h"] >= 44, pb)
            shot("profile")
            # profile subsections (guest): each one opens, fits, and is photographed at three sizes
            for label in ["Creations", "Library", "Ongoing work", "Settings", "Help", "Privacy", "About"]:
                pg.goto(base + "/?room=profile", wait_until="domcontentloaded", timeout=60000)
                pg.wait_for_selector('[data-testid="profile-page"]', timeout=40000)
                pg.wait_for_timeout(500)
                tile = pg.locator(".pf-tile", has_text=label).first
                if tile.count() == 0:
                    check(f"[{tag}] profile section {label}: tile present", False)
                    continue
                tile.click()
                pg.wait_for_timeout(800)
                o = pg.evaluate(OVER)
                check(f"[{tag}] profile {label}: no horizontal overflow", o["sw"] <= o["w"] + 1, o)
                if tag in ("390x844", "1440x900", "768x1024"):
                    shot("profile-" + label.lower().replace(" ", "-"))
            # aether
            pg.goto(base + "/?room=music", wait_until="domcontentloaded", timeout=60000)
            pg.wait_for_selector('[data-testid="crystal-studio"]', timeout=40000)
            pg.wait_for_timeout(1200)
            o = pg.evaluate(OVER)
            check(f"[{tag}] aether: no horizontal overflow", o["sw"] <= o["w"] + 1, o)
            gb = pg.evaluate(BOX, '[data-testid="lc-generate"]')
            check(f"[{tag}] aether: Compose is reachable", gb is not None, gb)
            check(f"[{tag}] aether: the price is shown before composing", pg.locator('[data-testid="lc-cost"]').count() == 1)
            shot("aether")
            # compact crystal controls: Settings uses a real Appearance select and crystal fields
            pg.goto(base + "/?room=profile", wait_until="domcontentloaded", timeout=60000)
            pg.wait_for_selector('[data-testid="profile-page"]', timeout=40000)
            pg.wait_for_timeout(500)
            pg.locator(".pf-tile", has_text="Settings").first.click()
            pg.wait_for_timeout(700)
            sel = pg.evaluate(BOX, '[data-testid="profilepage-light-toggle"]')
            check(f"[{tag}] settings: Appearance is a select, >=44px", sel and sel["h"] >= 44, sel)
            check(f"[{tag}] settings: Appearance is a native select", pg.evaluate("() => document.querySelector('[data-testid=\"profilepage-light-toggle\"]')?.tagName") == "SELECT")
            shot("settings")
            # living mirror: compact on phones (no stone, orb, 48px composer), readable everywhere
            pg.goto(base + "/", wait_until="domcontentloaded", timeout=60000)
            pg.wait_for_selector('[data-testid="fragments-mosaic"]', timeout=40000)
            pg.click('[data-testid="fragment-mirror-core"]')
            pg.wait_for_selector('[data-testid="reflect-chamber"]', timeout=40000)
            pg.wait_for_timeout(900)
            o = pg.evaluate(OVER)
            check(f"[{tag}] mirror: no horizontal overflow", o["sw"] <= o["w"] + 1, o)
            wb = pg.evaluate(BOX, '[data-testid="rc-words"]')
            check(f"[{tag}] mirror: composer is >=48px and inside the viewport", wb and wb["h"] >= 47 and wb["x"] >= -1 and wb["x"] + wb["w"] <= wb["vw"] + 1, wb)
            if W <= 760:
                ob = pg.evaluate(BOX, ".rc-orb")
                check(f"[{tag}] mirror: the orb is shown on phones", ob and ob["w"] >= 60, ob)
                check(f"[{tag}] mirror: no writing-stone title on phones", pg.evaluate("() => { const e = document.querySelector('.rc-stone-title'); if (!e) return true; const b = e.getBoundingClientRect(); return b.width <= 2 && b.height <= 2; }"))
                ab = pg.evaluate(BOX, '[data-testid="rc-answer"]')
                check(f"[{tag}] mirror: transcript is nearly full width", ab and ab["w"] >= W - 40, ab)
            check(f"[{tag}] mirror: no microphone opened by itself", pg.locator('[data-testid="rc-live"]').count() == 0)
            shot("mirror")
            # a world's compact header: no crown or kicker below desktop
            pg.goto(base + "/", wait_until="domcontentloaded", timeout=60000)
            pg.wait_for_selector('[data-testid="fragments-mosaic"]', timeout=40000)
            pg.click('[data-testid="fragment-particlex"]')
            pg.wait_for_selector('[data-testid="crystal-world"]', timeout=40000)
            pg.wait_for_timeout(900)
            if W < 900:
                check(f"[{tag}] world header: crown and kicker hidden", pg.evaluate("() => [...document.querySelectorAll('.crystal-world .cw-crown, .crystal-world .cw-title-words p')].every(e => getComputedStyle(e).display === 'none')"))
            o = pg.evaluate(OVER)
            check(f"[{tag}] particlex: no horizontal overflow", o["sw"] <= o["w"] + 1, o)
            shot("particlex")
            # system (crystal world, one engine, Back to the mosaic)
            pg.goto(base + "/?room=system", wait_until="domcontentloaded", timeout=60000)
            pg.wait_for_selector('[data-testid="crystal-world"][data-world="system"]', timeout=40000)
            pg.wait_for_timeout(900)
            check(f"[{tag}] system: one conversation engine mounted", pg.locator('[data-testid="system-room"]').count() == 1)
            o = pg.evaluate(OVER)
            check(f"[{tag}] system: no horizontal overflow", o["sw"] <= o["w"] + 1, o)
            sb = pg.evaluate(BOX, '[data-testid="cw-back"]')
            check(f"[{tag}] system: Back jewel reachable", sb and inside(sb) and sb["w"] >= 44 and sb["h"] >= 44, sb)
            shot("system")
            pg.click('[data-testid="cw-back"]')
            pg.wait_for_selector('[data-testid="fragments-mosaic"]', timeout=15000)
            check(f"[{tag}] system: Back returns to the mosaic", pg.locator('[data-testid="crystal-world"]').count() == 0)
            check(f"[{tag}] no page errors", len(errs) == 0, errs[:3])
        except Exception as e:
            check(f"[{tag}] surfaces", False, e)
            try:
                shot("FAILED")
            except Exception:
                pass
        ctx.close()
    br.close()

json.dump({"checks": checks}, open(f"{out}/surfaces.json", "w"), indent=1)
bad = [c for c in checks if not c["ok"]]
print(f"{len(checks) - len(bad)}/{len(checks)} checks pass")
for c in bad:
    print(json.dumps(c))
sys.exit(1 if bad else 0)
