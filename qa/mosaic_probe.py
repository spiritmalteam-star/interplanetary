"""Mosaic probe: home opens on the 14-piece mosaic; every piece opens an EMPTY room; Back returns to the mosaic.
Read-only. Usage: python qa/mosaic_probe.py BASE OUTDIR   (exit 1 on any failed check; JSON in OUTDIR/mosaic.json)"""
import sys, json, os
from playwright.sync_api import sync_playwright

base, out = sys.argv[1].rstrip("/"), sys.argv[2]
os.makedirs(out, exist_ok=True)
IDS = ["interplanetary", "manifest", "invent", "aether-melody", "quantum", "hyperx", "book-waver", "akashic", "mirror-os", "artx", "evolvemed", "particlex", "healing", "mirror-core"]
SIZES = [(320, 568), (390, 844), (768, 1024), (1440, 900)]
checks = []


def room_of(i):
    return "mirror" if i == "mirror-os" else i


def check(name, ok, detail=""):
    checks.append({"name": name, "ok": bool(ok), "detail": str(detail)[:300]})


with sync_playwright() as p:
    br = p.chromium.launch()
    for (W, H) in SIZES:
        tag = f"{W}x{H}"
        pg = br.new_context(viewport={"width": W, "height": H}).new_page()
        errs = []
        pg.on("pageerror", lambda e, errs=errs: errs.append(str(e)[:160]))
        pg.goto(base + "/", wait_until="domcontentloaded", timeout=60000)
        pg.wait_for_selector('[data-testid="fragments-mosaic"]', timeout=40000)
        o = pg.evaluate("() => ({ sw: document.scrollingElement.scrollWidth, w: innerWidth })")
        check(f"[{tag}] no horizontal overflow", o["sw"] <= o["w"] + 1, o)
        n = sum(pg.locator(f'[data-testid="fragment-{i}"]').count() for i in IDS)
        check(f"[{tag}] 14 traced pieces on the canvas", n == 14, n)
        pg.screenshot(path=f"{out}/m-{tag}-home.jpg", type="jpeg", quality=50)
        for fid in (IDS if W == 1440 else IDS[:2]):
            pg.click(f'[data-testid="fragment-{fid}"]')
            pg.wait_for_selector('[data-testid="empty-room"]', timeout=15000)
            check(f"[{tag}] {fid}: opens an empty room", pg.locator(f'[data-testid="empty-room"][data-fragment="{room_of(fid)}"]').count() == 1)
            pg.click('[data-testid="fragment-back"]')
            pg.wait_for_selector('[data-testid="fragments-mosaic"]', timeout=15000)
            check(f"[{tag}] {fid}: Back returns to the mosaic", True)
        check(f"[{tag}] native list has all 14 categories (incl. InDream)", pg.locator('[data-testid^="list-"]').count() == 14, pg.locator('[data-testid^="list-"]').count())
        pg.click('[data-testid="list-indream"]')
        pg.wait_for_selector('[data-testid="empty-room"][data-fragment="indream"]', timeout=15000)
        o = pg.evaluate("() => ({ sw: document.scrollingElement.scrollWidth, w: innerWidth })")
        check(f"[{tag}] InDream room: no horizontal overflow", o["sw"] <= o["w"] + 1, o)
        pg.screenshot(path=f"{out}/m-{tag}-indream.jpg", type="jpeg", quality=50)
        check(f"[{tag}] no page errors", not errs, errs)
    br.close()
json.dump(checks, open(f"{out}/mosaic.json", "w"), indent=1)
bad = [c for c in checks if not c["ok"]]
print(f"{len(checks) - len(bad)}/{len(checks)} ok")
for c in bad:
    print("FAIL", c["name"], c["detail"])
sys.exit(1 if bad else 0)
