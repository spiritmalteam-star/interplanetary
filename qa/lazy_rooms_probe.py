"""Lazy-rooms probe: every room wakes only when entered — and still opens by door, by deep link, by Back/Forward and after a refresh.
Permanent architectural principle: only the intelligence, artwork and components the visitor's CURRENT experience needs are loaded.
This probe turns that sentence into checks, on a real build, at phone (touch) and desktop size:

  A. COLD FIRST LOAD carries none of the closed rooms' code. Every script that loaded by first idle is searched for markers that
     only a closed room contains (the profile + administration, the account chamber, the tour, the about room, the scopes room,
     the tool workspace, the heavy artifact renderer, the music genre taxonomy). A marker in the first-load scripts = a room loaded
     eagerly = failure.
  B. The door opens the room (the Profile shard) and the room's code arrives THEN; closing and re-opening costs no new script request.
  C. Every deep link (?room=...) opens its room from a cold load, keeps its address, wears its title and raises no page error.
  D. A refresh keeps the room.  E. Browser Back / Forward walk the visit's rooms.
It never sends a message and writes nothing: safe against production too.
Usage: python qa/lazy_rooms_probe.py BASE OUTDIR      (exit 1 when any check fails; JSON in OUTDIR/lazy_rooms.json)"""
import sys, json, os, time
from playwright.sync_api import sync_playwright

base, out = sys.argv[1].rstrip("/"), sys.argv[2]
os.makedirs(out, exist_ok=True)

# markers that exist only inside a closed room's code (data-testids / strings, searched in first-load script bodies)
CLOSED_ROOM_MARKERS = {
    "profile+administration": ["profilepage-admin", "profile-identity-card"],
    "account chamber": ["account-deposit", "owner-panel"],
    "welcome tour": ["welcome-tour-next"],
    "about room": ["about-room-close"],
    "scopes room": ["scopes-workspace-back"],
    "tool workspace": ["tool-workspace-zoom"],
    "artifact renderer": ["book-chat-ink-toggle"],
    "music taxonomy": ["Bachata"],
}

# deep link -> the testid that proves the room stands
DEEP_LINKS = {
    "profile": "profile-page", "about": "about-room", "tour": "welcome-tour", "gathering": "gathering-portal",
    "scopes": "scopes-workplace",
    "books": "tool-workspace", "music": "tool-workspace", "codex": "tool-workspace", "akashic": "tool-workspace",
    "invent": "tool-workspace", "quantum": "tool-workspace", "healx": "tool-workspace", "atelier": "tool-workspace",
    "mirroros": "tool-workspace", "library": "tool-workspace", "interplanetary": "tool-workspace",
}

results = {"base": base, "checks": [], "first_load": {}, "door": {}, "deep_links": [], "history": {}, "errors": []}
fails = []


def check(name, ok, detail=""):
    results["checks"].append({"name": name, "ok": bool(ok), "detail": str(detail)[:300]})
    if not ok:
        fails.append(name)


def new_page(b, w, h, touch):
    ctx = b.new_context(viewport={"width": w, "height": h}, device_scale_factor=1, has_touch=touch, is_mobile=touch)
    pg = ctx.new_page()
    state = {"scripts": [], "errs": [], "bodies": {}}

    def on_resp(r):
        try:
            if r.request.resource_type == "script" and r.ok:
                state["scripts"].append(r.url.split("?")[0])
                state["bodies"][r.url.split("?")[0]] = r.text()
        except Exception:
            pass

    pg.on("response", on_resp)
    pg.on("pageerror", lambda e: state["errs"].append(str(e)[:160]))
    return ctx, pg, state


def settle(pg, ms=2500):
    try:
        pg.wait_for_load_state("networkidle", timeout=15000)
    except Exception:
        pass
    pg.wait_for_timeout(ms)


with sync_playwright() as p:
    b = p.chromium.launch()
    for w, h, touch, vp in [(390, 844, True, "390"), (1440, 900, False, "1440")]:
        # ---- A. cold first load carries no closed room ---------------------------------------------------------
        ctx, pg, st = new_page(b, w, h, touch)
        pg.goto(base + "/?mosaic=1", wait_until="domcontentloaded", timeout=60000)
        try:
            pg.wait_for_selector('[data-testid="fragments-mosaic"]', timeout=45000)
        except Exception as e:
            check(f"A[{vp}] mosaic stands", False, e)
        settle(pg, 3500)
        first_scripts = list(st["scripts"])
        text_by_url = dict(st["bodies"])
        eager = {}
        for room, marks in CLOSED_ROOM_MARKERS.items():
            hit = [u.split("/")[-1] for u, t in text_by_url.items() if any(m in t for m in marks)]
            if hit:
                eager[room] = hit[:3]
        results["first_load"][vp] = {"scripts": len(first_scripts), "kb": round(sum(len(t) for t in text_by_url.values()) / 1024), "eager_rooms": eager}
        check(f"A[{vp}] no closed room's code at first load", not eager, json.dumps(eager))

        # ---- B. the door opens the room; re-opening costs nothing ----------------------------------------------
        try:
            before = len(st["scripts"])
            t0 = time.time()
            pg.click('[data-testid="mosaic-profile"]', force=True)
            pg.wait_for_selector('[data-testid="profile-page"]', timeout=20000)
            ms_first = round((time.time() - t0) * 1000)
            settle(pg, 800)
            new_scripts = len(st["scripts"]) - before
            url_after = pg.url
            # close the room by the browser's own Back (the address layer folds it), then open it again
            pg.go_back()
            pg.wait_for_timeout(900)
            closed = pg.locator('[data-testid="profile-page"]').count() == 0 or not pg.locator('[data-testid="profile-page"]').first.is_visible()
            before2 = len(st["scripts"])
            t1 = time.time()
            pg.click('[data-testid="mosaic-profile"]', force=True)
            pg.wait_for_selector('[data-testid="profile-page"]', timeout=20000)
            ms_again = round((time.time() - t1) * 1000)
            again_scripts = len(st["scripts"]) - before2
            results["door"][vp] = {"first_open_ms": ms_first, "scripts_on_first_open": new_scripts, "address_after_open": url_after,
                                   "closed_by_back": closed, "reopen_ms": ms_again, "scripts_on_reopen": again_scripts}
            check(f"B[{vp}] first open fetches the room's code", new_scripts > 0, new_scripts)
            check(f"B[{vp}] Back folds the room", closed)
            check(f"B[{vp}] re-open costs no new script", again_scripts == 0, again_scripts)
            check(f"B[{vp}] first open under 8 s (cold, CI)", ms_first < 8000, ms_first)
        except Exception as e:
            check(f"B[{vp}] door opens the room", False, e)
        results["errors"].extend(f"{vp} door: {x}" for x in st["errs"])
        ctx.close()

        # ---- C. every deep link from a cold load ----------------------------------------------------------------
        for room, marker in DEEP_LINKS.items():
            ctx, pg, st = new_page(b, w, h, touch)
            row = {"viewport": vp, "room": room, "marker": marker}
            try:
                t0 = time.time()
                pg.goto(f"{base}/?room={room}", wait_until="domcontentloaded", timeout=60000)
                pg.wait_for_selector(f'[data-testid="{marker}"]', timeout=30000)
                row["ms"] = round((time.time() - t0) * 1000)
                pg.wait_for_timeout(600)
                row["address_kept"] = f"room={room}" in pg.url
                row["title"] = pg.title()[:60]
                row["title_ok"] = "ReflectMe" in row["title"]
                row["errors"] = list(st["errs"])[:3]
                row["ok"] = row["address_kept"] and row["title_ok"] and not row["errors"]
            except Exception as e:
                row["ok"] = False
                row["error"] = str(e)[:160]
            results["deep_links"].append(row)
            check(f"C[{vp}] ?room={room} opens", row["ok"], json.dumps({k: row.get(k) for k in ("ms", "address_kept", "title_ok", "errors", "error")}))
            ctx.close()

        # ---- D. refresh keeps the room; E. Back / Forward walk the visit ----------------------------------------
        ctx, pg, st = new_page(b, w, h, touch)
        try:
            pg.goto(f"{base}/?room=books", wait_until="domcontentloaded", timeout=60000)
            pg.wait_for_selector('[data-testid="tool-workspace"]', timeout=30000)
            pg.reload(wait_until="domcontentloaded")
            pg.wait_for_selector('[data-testid="tool-workspace"]', timeout=30000)
            check(f"D[{vp}] refresh keeps ?room=books", "room=books" in pg.url)
        except Exception as e:
            check(f"D[{vp}] refresh keeps the room", False, e)
        try:
            pg.goto(f"{base}/?mosaic=1", wait_until="domcontentloaded", timeout=60000)
            pg.wait_for_selector('[data-testid="fragments-mosaic"]', timeout=45000)
            pg.wait_for_timeout(1200)
            pg.click('[data-testid="mosaic-profile"]', force=True)
            pg.wait_for_selector('[data-testid="profile-page"]', timeout=20000)
            at_open = pg.url
            pg.go_back(); pg.wait_for_timeout(900)
            gone = pg.locator('[data-testid="profile-page"]').count() == 0 or not pg.locator('[data-testid="profile-page"]').first.is_visible()
            pg.go_forward(); pg.wait_for_timeout(1200)
            back_again = pg.locator('[data-testid="profile-page"]').count() > 0 and pg.locator('[data-testid="profile-page"]').first.is_visible()
            results["history"][vp] = {"address_at_open": at_open, "folds_on_back": gone, "returns_on_forward": back_again}
            check(f"E[{vp}] Back folds, Forward returns", gone and back_again, json.dumps(results["history"][vp]))
        except Exception as e:
            check(f"E[{vp}] history", False, e)
        results["errors"].extend(f"{vp} nav: {x}" for x in st["errs"])
        ctx.close()
    b.close()

results["failures"] = fails
results["ok"] = not fails
json.dump(results, open(f"{out}/lazy_rooms.json", "w"), indent=1)
print(json.dumps(results, indent=1))
sys.exit(1 if fails else 0)
