"""The hall as it stands today, for a guest on a phone and on a desktop: the ring of focused Mirrors, the central chat, a focused
Mirror with its own thread, an engine that fails, and no sideways scrolling. The engines are mocked in the page.
Exits 1 when something is wrong, so the check can truly fail."""
import json, os, sys
from playwright.sync_api import sync_playwright
base = sys.argv[1].rstrip('/'); out = sys.argv[2]; os.makedirs(out, exist_ok=True)
MOCK = """
(() => {
  const real = window.fetch.bind(window);
  const J = (o, s = 200) => new Response(JSON.stringify(o), { status: s, headers: { 'content-type': 'application/json' } });
  const lane = (words) => { const e = new TextEncoder(); return new Response(new ReadableStream({ async start(c) {
    for (const t of [words.slice(0, 12), words.slice(12)]) { c.enqueue(e.encode('data: ' + JSON.stringify({ t }) + '\\n\\n')); await new Promise((r) => setTimeout(r, 300)); }
    c.enqueue(e.encode('data: ' + JSON.stringify({ done: { transmission: words, reply: words, text: words } }) + '\\n\\n')); c.close();
  } }), { status: 200, headers: { 'content-type': 'text/event-stream' } }); };
  window.fetch = async (u, init) => {
    const url = String(u && u.url ? u.url : u);
    if (!url.includes('/api/')) return real(u, init);
    if (url.includes('/api/auth/me')) return J({ user: null });
    if (url.includes('/api/orb/profile')) return J({ tier: 'free', enforced: false, open: ['healx', 'manifest'], branches: false, trial: {} });
    if (url.includes('/api/transmission')) {
      if (JSON.parse(init.body).query.includes('BREAK')) return J({ error: 'probe failure' }, 500);
      return lane('The central Mirror answers the probe.');
    }
    if (url.includes('/api/mirror-scope')) return lane('The focused Mirror answers the probe.');
    return J({});
  };
})();
"""
bad = []
with sync_playwright() as p:
    b = p.chromium.launch()
    for name, w, h, phone in [('phone', 390, 844, True), ('desktop', 1440, 900, False)]:
        say = lambda m: bad.append(f'{name}: {m}')
        ctx = b.new_context(viewport={'width': w, 'height': h}, is_mobile=phone, has_touch=phone, locale='en-US')
        ctx.add_init_script(MOCK); pg = ctx.new_page(); pg.set_default_timeout(20000)
        pg.on('pageerror', lambda e: say(f'page error: {str(e)[:160]}'))
        try:
            pg.goto(base + '/', wait_until='domcontentloaded', timeout=90000)
            box = pg.locator('[data-testid="rc-words"]'); box.wait_for(timeout=60000); pg.wait_for_timeout(3000)
            log = pg.locator('[data-testid="rc-answer"]')
            n = pg.locator('.mm-planet').count()
            if n != 11: say(f'{n} focused Mirrors in the ring, expected 11')
            pg.screenshot(path=f'{out}/{name}-1-hall.png')
            box.fill('Hello Mirror'); box.press('Enter'); pg.wait_for_timeout(3000)
            if 'Hello Mirror' not in log.inner_text(): say('the question is not shown')
            if 'The central Mirror answers the probe.' not in log.inner_text(): say('the answer is not shown')
            pg.screenshot(path=f'{out}/{name}-2-chat.png')
            box.fill('BREAK'); box.press('Enter'); pg.wait_for_timeout(4000)
            if 'BREAK' not in log.inner_text() or 'could not finish' not in log.inner_text(): say('a failed answer is not told, or the question was lost')
            box.fill('Again'); box.press('Enter'); pg.wait_for_timeout(3000)
            if log.inner_text().count('The central Mirror answers the probe.') != 2: say('the chat does not go on after a failed answer')
            pg.locator('.mm-planet', has_text='HealX').click(); pg.locator('[data-testid="mm-welcome"]').wait_for()
            box.fill('Hello HealX'); box.press('Enter'); pg.wait_for_timeout(3000)
            if 'Hello HealX' not in log.inner_text() or 'The focused Mirror answers the probe.' not in log.inner_text(): say('HealX does not answer in its own thread')
            if 'Hello Mirror' in log.inner_text(): say('the central chat leaked into HealX')
            pg.screenshot(path=f'{out}/{name}-3-healx.png')
            pg.locator('[data-testid="mm-home"]').click(); pg.wait_for_timeout(1500)
            if 'Hello Mirror' not in log.inner_text(): say('the central chat is gone after visiting HealX')
            if pg.evaluate('document.documentElement.scrollWidth > document.documentElement.clientWidth'): say('the page scrolls sideways')
        except Exception as e:
            say(str(e)[:300]); pg.screenshot(path=f'{out}/{name}-stopped.png')
        ctx.close()
    b.close()
print(json.dumps({'ok': not bad, 'problems': bad}, indent=1)); sys.exit(1 if bad else 0)
