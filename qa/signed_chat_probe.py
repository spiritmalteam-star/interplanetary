"""A signed-in visitor asks three questions, more than 12 s apart (the account glance is throttled to that): every question must
stand at once, its words must grow as they are written, and every exchange must still be there at the end and after a reload.
The engines and the account are mocked in the page."""
import json, os, sys
from playwright.sync_api import sync_playwright
base = sys.argv[1].rstrip('/'); out = sys.argv[2]; os.makedirs(out, exist_ok=True)
MOCK = """
(() => {
  const real = window.fetch.bind(window);
  const J = (o, s = 200) => new Response(JSON.stringify(o), { status: s, headers: { 'content-type': 'application/json' } });
  window.fetch = async (u, init) => {
    const url = String(u && u.url ? u.url : u);
    if (!url.includes('/api/')) return real(u, init);
    if (url.includes('/api/auth/me')) { await new Promise((r) => setTimeout(r, 150)); return J({ user: { id: 'u1', email: 'probe@example.com', name: 'Probe' }, admin: false, settings: { language: 'en' }, wallet: null }); }
    if (url.includes('/api/transmission')) {
      const q = JSON.parse(init.body).query; const enc = new TextEncoder();
      const parts = ['Answer to: ', q, ' — first words. ', 'Then the rest of it, whole.'];
      return new Response(new ReadableStream({ async start(c) {
        await new Promise((r) => setTimeout(r, 1500));
        for (const t of parts) { c.enqueue(enc.encode('data: ' + JSON.stringify({ t }) + '\\n\\n')); await new Promise((r) => setTimeout(r, 700)); }
        c.enqueue(enc.encode('data: ' + JSON.stringify({ done: { transmission: parts.join(''), classification: 'SPIRITUAL_TRADITION', createdAt: new Date().toISOString() } }) + '\\n\\n')); c.close();
      } }), { status: 200, headers: { 'content-type': 'text/event-stream' } });
    }
    return J({});
  };
})();
"""
QS = ['Hi', 'What is one small step for today?', 'And tomorrow?']
bad = []
with sync_playwright() as p:
    b = p.chromium.launch()
    ctx = b.new_context(viewport={'width': 390, 'height': 844}, is_mobile=True, has_touch=True, locale='en-US')
    ctx.add_init_script(MOCK); pg = ctx.new_page()
    pg.goto(base + '/', wait_until='domcontentloaded', timeout=180000)
    box = pg.locator('[data-testid="rc-words"]'); box.wait_for(timeout=180000); pg.wait_for_timeout(4000)
    log = pg.locator('[data-testid="rc-answer"]')
    for i, q in enumerate(QS):
        if i: pg.wait_for_timeout(13000)
        box.fill(q); box.press('Enter'); pg.wait_for_timeout(700)
        if q not in log.inner_text(): bad.append(f'question {i+1} not shown while waiting')
        pg.wait_for_timeout(2300)
        if f'Answer to: {q}' not in log.inner_text(): bad.append(f'answer {i+1} not shown while written')
        pg.screenshot(path=f'{out}/signed-{i+1}-writing.png')
        pg.wait_for_timeout(4500)
        for x in QS[:i+1]:
            if f'Answer to: {x} — first words. Then the rest of it, whole.' not in log.inner_text(): bad.append(f'after question {i+1}: the exchange "{x}" is gone')
        pg.screenshot(path=f'{out}/signed-{i+1}-done.png')
    n = pg.locator('.mq-turn').count()
    if n != 2 * len(QS): bad.append(f'{n} turns on the glass, expected {2*len(QS)}')
    pg.reload(wait_until='domcontentloaded'); box.wait_for(timeout=180000); pg.wait_for_timeout(5000)
    for x in QS:
        if f'Answer to: {x} —' not in log.inner_text(): bad.append(f'after a reload the exchange "{x}" is gone')
    b.close()
print(json.dumps({'ok': not bad, 'problems': bad}, indent=1)); sys.exit(1 if bad else 0)
