"""Codex probe: speak-with-a-civilization chat + triptych.
The model call is stubbed at the network layer (this proves the UI, not the model)."""
import sys, json, os
from playwright.sync_api import sync_playwright

base, out = sys.argv[1].rstrip("/"), sys.argv[2]
os.makedirs(out, exist_ok=True)
res = []
with sync_playwright() as p:
    b = p.chromium.launch()
    for w, h in [(390, 844), (768, 1024), (1440, 900)]:
        ctx = b.new_context(viewport={"width": w, "height": h})
        pg = ctx.new_page()
        errs = []
        pg.on("pageerror", lambda e: errs.append(str(e)[:200]))
        calls = []
        def handle(route):
            body = json.loads(route.request.post_data or "{}")
            calls.append({"has_record": bool(body.get("record")), "id": (body.get("record") or {}).get("id"), "n_history": len(body.get("history", []))})
            route.fulfill(status=200, content_type="application/json", body=json.dumps({"reply": "We are listening. (stub)"}))
        pg.route("**/api/codex-chat", handle)
        r = {"w": w}
        try:
            pg.goto(f"{base}/?fragments=0", wait_until="networkidle", timeout=60000)
            pg.wait_for_timeout(1500)
            pg.keyboard.press("Escape")
            pg.wait_for_timeout(600)
            st = pg.locator(".codex-stage").first
            st.scroll_into_view_if_needed(timeout=15000)
            pg.wait_for_timeout(2500)
            try:
                r["stage_text"] = st.inner_text(timeout=3000)[:300]
                st.screenshot(path=f"{out}/{w}-00-stage.png")
            except Exception as e2:
                r["stage_text"] = "ERR " + str(e2)[:100]
            pg.locator('.codex-stage [role="button"][aria-label*="profile"]').first.click(timeout=10000)
            pg.wait_for_timeout(1500)
            pg.wait_for_selector('[data-testid="chronoscope-speak"]', timeout=30000, state="attached")
            btn = pg.locator('[data-testid="chronoscope-speak"]').first
            btn.scroll_into_view_if_needed()
            pg.screenshot(path=f"{out}/{w}-0-codex.png")
            btn.click()
            pg.wait_for_selector('[data-testid="civ-chat"]', timeout=8000)
            r["chat_open"] = True
            pg.fill('[data-testid="civ-chat-input"]', "What do you hold most sacred?")
            pg.click('[data-testid="civ-chat-send"]')
            pg.wait_for_selector('[data-testid="civ-chat-reply"]', timeout=8000)
            r["reply_shown"] = "listening" in pg.inner_text('[data-testid="civ-chat-reply"]')
            pg.fill('[data-testid="civ-chat-input"]', "And what do you fear?")
            pg.keyboard.press("Enter")
            pg.wait_for_function("document.querySelectorAll('[data-testid=civ-chat-reply]').length>=2", timeout=8000)
            r["second_turn"] = True
            pg.screenshot(path=f"{out}/{w}-1-chat.png")
            pg.keyboard.press("Escape")
            pg.wait_for_selector('[data-testid="civ-chat"]', state="detached", timeout=5000)
            r["escape_closes"] = True
            r["calls"] = calls
            pg.locator(".codex-stage").first.scroll_into_view_if_needed()
            det = pg.locator('[data-testid="chronoscope-details"]').first
            if det.is_visible():
                det.click()
                pg.wait_for_selector('[data-testid="codex-triptych"]', timeout=8000)
                r["triptych"] = True
                pg.wait_for_timeout(500)
                pg.screenshot(path=f"{out}/{w}-2-triptych.png")
        except Exception as e:
            r["error"] = str(e)[:300]
        r["page_errors"] = errs[:3]
        res.append(r)
        ctx.close()
    b.close()
json.dump(res, open(f"{out}/result.json", "w"), indent=1)
print(json.dumps(res, indent=1))
