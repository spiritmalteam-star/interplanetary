"""Waiting and arriving in the hall: every Mirror shows its own scene before the first word, the words then stream in whole, and the
Orb wears its white circle only while the central Mirror is open. The engines are mocked in the page. Exits 1 when something is wrong.
  python3 qa/channeling_probe.py http://localhost:3000 out"""
import os, sys
from playwright.sync_api import sync_playwright
tier = os.environ.get('PERF', '')  # 'high' or 'eco': look at the hall as that device sees it
base = sys.argv[1].rstrip('/'); out = sys.argv[2]; os.makedirs(out, exist_ok=True)
WORDS = 'You are already standing inside the answer. ' + 'Breathe once, slowly, and notice how the light around the question softens and opens. ' * 6
MOCK = """
(() => {
  const real = window.fetch.bind(window), WORDS = %r;
  const J = (o) => new Response(JSON.stringify(o), { status: 200, headers: { 'content-type': 'application/json' } });
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  const lane = () => { const e = new TextEncoder(); return new Response(new ReadableStream({ async start(c) {
    await wait(4200);
    for (let i = 0; i < WORDS.length; i += 24) { c.enqueue(e.encode('data: ' + JSON.stringify({ t: WORDS.slice(i, i + 24) }) + '\\n\\n')); await wait(90); }
    c.enqueue(e.encode('data: ' + JSON.stringify({ done: { transmission: WORDS, reply: WORDS, text: WORDS } }) + '\\n\\n')); c.close();
  } }), { status: 200, headers: { 'content-type': 'text/event-stream' } }); };
  window.fetch = async (u, init) => {
    const url = String(u && u.url ? u.url : u);
    if (!url.includes('/api/')) return real(u, init);
    if (url.includes('/api/auth/me')) return J({ user: null });
    if (url.includes('/api/orb/profile')) return J({ tier: 'free', enforced: false, open: [], branches: false, trial: {} });
    if (url.includes('/api/transmission') || url.includes('/api/mirror-scope')) return lane();
    return J({});
  };
})();
""" % WORDS
KEYS = ['mirror', 'aether', 'invent', 'manifest', 'healx', 'hyperx', 'book', 'akashic', 'artx', 'evolvemed', 'particlex']
bad = []
with sync_playwright() as p:
    b = p.chromium.launch()
    for name, w, h, phone, keys in [('phone', 390, 844, True, KEYS), ('desktop', 1440, 900, False, ['mirror', 'aether', 'book'])]:
        ctx = b.new_context(viewport={'width': w, 'height': h}, is_mobile=phone, has_touch=phone, locale='en-US', device_scale_factor=2 if phone else 1)
        ctx.add_init_script(MOCK); pg = ctx.new_page(); pg.set_default_timeout(20000)
        if tier: ctx.add_init_script(f"new MutationObserver(() => document.documentElement.dataset.perf !== '{tier}' && (document.documentElement.dataset.perf = '{tier}')).observe(document, {{ attributes: true, subtree: true, childList: true, attributeFilter: ['data-perf'] }})")
        pg.on('pageerror', lambda e: bad.append(f'{name}: page error {str(e)[:200]}'))
        pg.goto(base + '/', wait_until='domcontentloaded', timeout=180000)
        box = pg.locator('[data-testid="rc-words"]'); box.wait_for(timeout=120000); pg.wait_for_timeout(4000)
        ring = lambda: pg.evaluate("getComputedStyle(document.querySelector('.mm-orb__hold'), '::after').opacity")
        for k in keys:
            say = lambda m: bad.append(f'{name}/{k}: {m}')
            try:
                if k != 'mirror': pg.locator(f'[data-testid="mm-pick-{k}"]').evaluate('e => e.click()')
                pg.wait_for_timeout(900)
                if ring() != ('1' if k == 'mirror' else '0'): say(f'the white circle is wrong ({ring()})')
                if k == 'mirror': pg.screenshot(path=f'{out}/{name}-ring.png')
                box.fill('Show me the way' if k != 'healx' else 'I have been carrying something heavy for a long time and I would like to put it down gently. Where do I begin, and who walks beside me?'); box.press('Enter')
                pg.locator(f'[data-testid="rc-answer"] [data-testid="channeling"][data-scene="{k}"] svg').wait_for(timeout=3500)
                pg.wait_for_timeout(1500)
                pg.screenshot(path=f'{out}/{name}-wait-{k}.png')
                if not pg.evaluate("(() => { const a = document.querySelector('[data-testid=rc-answer]').getBoundingClientRect(), s = document.querySelector('[data-testid=channeling]').getBoundingClientRect(); return s.top >= a.top - 1 && s.bottom <= a.bottom + 1; })()"): say('the scene is cut off')
                if not pg.evaluate("document.querySelector('[data-testid=channeling] svg').getAnimations({ subtree: true }).some((a) => a.playState === 'running')"): say('the scene does not move')
                pg.locator('[data-testid="rc-answer"] [data-testid="channeling"]').screenshot(path=f'{out}/{name}-scene-{k}.png')
                pg.locator('[data-testid="rc-answer"] .rv').first.wait_for(timeout=8000); pg.wait_for_timeout(700)
                if pg.locator('[data-testid="channeling"]').count(): say('the scene stays after the first word')
                n = pg.locator('[data-testid="rc-answer"] .rv').count()
                if n > 90: say(f'{n} words are animated at once')
                pg.screenshot(path=f'{out}/{name}-stream-{k}.png')
                pg.wait_for_function("(w) => document.querySelector('[data-testid=rc-answer]').innerText.replace(/\\s+/g, ' ').includes(w) && !document.querySelector('.rv')", arg=WORDS.strip(), timeout=15000)
            except Exception as e:
                say(str(e)[:200])
        pg.locator('.mm-orb__hold').click(); pg.wait_for_timeout(900)
        if ring() != '1': bad.append(f'{name}: touching the Orb does not bring the white circle back')
        if pg.evaluate('document.documentElement.scrollWidth > document.documentElement.clientWidth'): bad.append(f'{name}: the page scrolls sideways')
        ctx.close()
    b.close()
print('\n'.join(bad) or 'waiting and arriving: all right'); sys.exit(1 if bad else 0)
