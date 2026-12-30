"""HyperX Fusion (founder, 2026-12-30): the button opens nine lenses, two to four join, the ask carries them, the question keeps their names, and
plain HyperX stays plain. Engines mocked. Exits 1 when wrong.
  python3 qa/fusion_probe.py http://localhost:3000 out"""
import json, os, sys
from playwright.sync_api import sync_playwright
base = sys.argv[1].rstrip('/') + '/'; out = sys.argv[2]; os.makedirs(out, exist_ok=True)
MOCK = """(()=>{const real=fetch.bind(window);window.__asks=[];const J=(o,s=200)=>new Response(JSON.stringify(o),{status:s,headers:{'content-type':'application/json'}});
window.fetch=async(u,i)=>{const url=String(u&&u.url?u.url:u);if(!url.includes('/api/'))return real(u,i);
if(url.includes('/api/auth/me'))return J({user:{id:'u1',email:'probe@example.com',name:'Probe'},admin:false,settings:{language:'en'},wallet:null});
if(url.includes('/api/orb/profile'))return J({tier:'pro',enforced:false,open:[],branches:true,trial:{}});
if(url.includes('/api/mirror-scope')){window.__asks.push(JSON.parse(i.body));return new Response('data: '+JSON.stringify({done:{text:'The universe may not think, but it organizes itself.'}})+'\\n\\n',{status:200,headers:{'content-type':'text/event-stream'}})}
return J({})}})()"""
bad = []
with sync_playwright() as p:
    b = p.chromium.launch(**({'executable_path': os.environ['CHROME']} if os.environ.get('CHROME') else {}))
    for name, w, h, phone in [('narrow', 344, 740, True), ('phone', 390, 844, True), ('desktop', 1440, 900, False)]:
        c = b.new_context(viewport={'width': w, 'height': h}, is_mobile=phone, has_touch=phone, locale='en-US', device_scale_factor=2 if phone else 1)
        c.add_init_script(MOCK); pg = c.new_page(); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
        pg.goto(base, wait_until='domcontentloaded', timeout=180000)
        box = pg.locator('[data-testid="rc-words"]'); box.wait_for(timeout=180000); pg.wait_for_timeout(4000)
        if pg.locator('[data-testid="hyperx-fusion"]').count(): bad.append(f'{name}: fusion shows outside HyperX')
        pg.locator('[data-testid="mm-pick-hyperx"]').evaluate('e => e.click()'); pg.wait_for_timeout(1500)
        def ask(q):
            box.fill(q); box.press('Enter'); pg.wait_for_timeout(1500); return pg.evaluate('window.__asks.at(-1)')
        if 'fusion' in ask('plain question'): bad.append(f'{name}: plain HyperX carries lenses')
        btn = pg.locator('[data-testid="hyperx-fusion"]'); btn.click()
        panel = pg.locator('[data-testid="hyperx-fusion-panel"]'); panel.wait_for(timeout=5000); pg.wait_for_timeout(300)
        r = panel.bounding_box()
        if r['x'] < 0 or r['x'] + r['width'] > w or r['y'] + r['height'] > h: bad.append(f'{name}: the panel leaves the screen {r}')
        lens = lambda k: pg.locator(f'[data-testid="fusion-{k}"]')
        lens('neurofutura').click()
        if btn.get_attribute('data-on'): bad.append(f'{name}: one lens lights the button')
        lens('cosmara').click(); pg.wait_for_timeout(300)
        if not btn.get_attribute('data-on'): bad.append(f'{name}: two lenses do not light the button')
        pg.screenshot(path=f'{out}/{name}-panel.png')
        lens('quantara').click(); lens('genomica').click()
        if lens('mineralis').is_enabled(): bad.append(f'{name}: a fifth lens can be taken')
        lens('quantara').click(); lens('genomica').click(); pg.keyboard.press('Escape'); pg.wait_for_timeout(200)
        if panel.count(): bad.append(f'{name}: Escape does not close it')
        a = ask('Why does the web of galaxies look like a brain?')
        if a.get('fusion') != ['neurofutura', 'cosmara']: bad.append(f'{name}: the ask carries {a.get("fusion")}')
        if pg.locator('[data-testid="fusion-badge"]').all_inner_texts()[-1:] != ['Neurofutura × Cosmara']: bad.append(f'{name}: no badge on the question')
        pg.screenshot(path=f'{out}/{name}-answer.png')
        btn.click(); pg.locator('[data-testid="fusion-clear"]').click(); pg.keyboard.press('Escape')
        if 'fusion' in ask('plain again'): bad.append(f'{name}: cleared lenses still ride')
        if pg.evaluate('document.documentElement.scrollWidth > innerWidth + 1'): bad.append(f'{name}: scrolls sideways')
        bad += [f'{name}: {e[:160]}' for e in errs]
        c.close()
    b.close()
print('\n'.join(bad) or 'fusion: all right'); sys.exit(1 if bad else 0)
