"""The Orb's clock: a hall at rest draws about ten pictures a second and does not wake the page for more, a hall nobody touches grows still
after a minute, and a touch brings it back. Every /api/ door is mocked. usage: orb_rest_probe.py <base> [out folder]"""
import json, os, sys, time
from playwright.sync_api import sync_playwright
base = sys.argv[1].rstrip('/') + '/'; out = sys.argv[2] if len(sys.argv) > 2 else None
COUNT = """(()=>{const g=HTMLCanvasElement.prototype.getContext;HTMLCanvasElement.prototype.getContext=function(t,o){if(o)delete o.failIfMajorPerformanceCaveat;return g.call(this,t,o)};
window.__draws=0;const d=WebGLRenderingContext.prototype.drawArrays;WebGLRenderingContext.prototype.drawArrays=function(){window.__draws++;return d.apply(this,arguments)};
window.__frames=0;const r=window.requestAnimationFrame.bind(window);window.requestAnimationFrame=(f)=>{window.__frames++;return r(f)}})()"""
bad = []; res = {}
with sync_playwright() as p:
    for name, opt in [('phone', dict(viewport={'width': 390, 'height': 844}, device_scale_factor=2, is_mobile=True, has_touch=True)), ('desktop', dict(viewport={'width': 1440, 'height': 900}))]:
        b = p.chromium.launch(executable_path=os.environ.get('CHROME') or None, args=['--no-sandbox', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'])
        c = b.new_context(**opt); c.add_init_script(COUNT); pg = c.new_page()
        pg.route('**/api/**', lambda r: r.fulfill(status=200, content_type='application/json', body='{}'))
        pg.goto(base, wait_until='domcontentloaded', timeout=180000)
        pg.locator('canvas.rc-sphere').wait_for(timeout=180000); pg.wait_for_timeout(9000)
        def rate(ms=4000):
            a = pg.evaluate('[__draws,__frames]'); pg.wait_for_timeout(ms); z = pg.evaluate('[__draws,__frames]')
            return [round((z[i] - a[i]) * 1000 / ms, 1) for i in (0, 1)]
        rest = rate()
        if out: os.makedirs(out, exist_ok=True); pg.screenshot(path=f'{out}/{name}-rest.png')
        pg.wait_for_timeout(60000); quiet = rate()
        if out: pg.screenshot(path=f'{out}/{name}-still.png')
        pg.locator('.mq-talk').first.dispatch_event('pointerdown'); pg.wait_for_timeout(200); awake = rate(2000)
        res[name] = {'rest [pictures, wake-ups] a second': rest, 'still': quiet, 'touched': awake}
        if not 5 <= rest[0] <= 13: bad.append(f'{name}: {rest[0]} pictures a second at rest')
        if rest[1] > 30: bad.append(f'{name}: the page wakes {rest[1]} times a second at rest')
        if quiet[0] > 0: bad.append(f'{name}: still drawing after a quiet minute')
        if awake[0] < 5: bad.append(f'{name}: a touch did not wake the Orb')
        b.close()
print(json.dumps({'ok': not bad, 'problems': bad, **res}, indent=1)); sys.exit(1 if bad else 0)
