"""The voice's small buttons keep clear of everything (founder, 2026-12-30): beside the profile in the hall, with the chat's buttons when the
chat is wide; and an answer that carries an instrument in brackets shows, and speaks, only its words. Engines mocked. Exits 1 when wrong.
  python3 qa/voice_bar_probe.py http://localhost:3000 out"""
import json, os, sys
from playwright.sync_api import sync_playwright
base = sys.argv[1].rstrip('/') + '/'; out = sys.argv[2]; os.makedirs(out, exist_ok=True)
SAID = 'I hold it. I reflect it back to you, whole and real.'
RAW = SAID + '\n\n[vessel]\n{"kind":"actions","items":[{"id":"a1","label":"Bring what you carry","prompt":"Tell me","manner":"explore"}]}\n[/vessel]'
MOCK = """(()=>{const real=fetch.bind(window),RAW=%s;window.__tts=[];const J=(o,s=200)=>new Response(JSON.stringify(o),{status:s,headers:{'content-type':'application/json'}});
window.fetch=async(u,i)=>{const url=String(u&&u.url?u.url:u);if(!url.includes('/api/'))return real(u,i);
if(url.includes('/api/auth/me'))return J({user:{id:'u1',email:'probe@example.com',name:'Probe'},admin:false,settings:{language:'en'},wallet:null});
if(url.includes('/api/orb/profile'))return J({tier:'pro',enforced:false,open:[],branches:true,trial:{}});
if(url.includes('/api/mirror-live/token'))return J({code:'makers_resting',houseLine:true,error:'x'},503);
if(url.includes('/api/tts')){window.__tts.push(String(i&&i.body||''));return J({error:'quiet'},503)}
if(url.includes('/api/transmission')){const e=new TextEncoder();return new Response(new ReadableStream({async start(c){for(let k=0;k<RAW.length;k+=9){c.enqueue(e.encode('data: '+JSON.stringify({t:RAW.slice(k,k+9)})+'\\n\\n'));await new Promise(r=>setTimeout(r,60))}
c.enqueue(e.encode('data: '+JSON.stringify({done:{transmission:RAW,reply:RAW,text:RAW}})+'\\n\\n'));c.close()}}),{status:200,headers:{'content-type':'text/event-stream'}})}
return J({})}})()""" % json.dumps(RAW)
CLASH = """() => { const v = document.querySelector('[data-testid=voice-bar]'), a = v.getBoundingClientRect(); const hit = [];
for (const e of document.querySelectorAll('.sr-row, .rc-head button, .mq-tools button, .mq-thread .mq-turn, .mm-planet')) { if (v.contains(e)) continue; const s = getComputedStyle(e); if (s.visibility === 'hidden') continue;
const b = e.getBoundingClientRect(); if (e.closest('.mq-turn') || e.closest('.mm-planet')) { const at = document.elementFromPoint(a.x + a.width / 2, a.y + a.height / 2); if (!v.contains(at)) hit.push('covered'); continue; }
if (b.width && a.left < b.right - 1 && b.left < a.right - 1 && a.top < b.bottom - 1 && b.top < a.bottom - 1) hit.push(e.getAttribute('data-testid') || e.className); }
if (a.left < 0 || a.right > innerWidth || a.top < 0) hit.push('off the screen'); return { hit: [...new Set(hit)], w: a.width, h: a.height, x: a.left, y: a.top }; }"""
bad = []
with sync_playwright() as p:
    b = p.chromium.launch(args=['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream', '--autoplay-policy=no-user-gesture-required'])
    for name, w, h, phone in [('narrow', 344, 740, True), ('phone', 390, 844, True), ('desktop', 1440, 900, False)]:
        c = b.new_context(viewport={'width': w, 'height': h}, is_mobile=phone, has_touch=phone, permissions=['microphone'], locale='en-US', device_scale_factor=2 if phone else 1)
        c.add_init_script(MOCK); pg = c.new_page(); pg.goto(base, wait_until='domcontentloaded', timeout=180000)
        box = pg.locator('[data-testid="rc-words"]'); box.wait_for(timeout=180000); pg.wait_for_timeout(4000)
        mark = pg.locator('[data-testid="mm-home"]').bounding_box()['x']
        pg.locator('[data-testid="rc-entangle"]').click(); pg.locator('[data-testid="voice-bar"]').wait_for(timeout=15000); pg.wait_for_timeout(600)
        r = pg.evaluate(CLASH); print(name, 'hall', r); bad += [f'{name} hall: {x}' for x in r['hit']]
        moved = pg.locator('[data-testid="mm-home"]').bounding_box()['x'] - mark
        if abs(moved) > 1: bad.append(f'{name}: the mark moved by {moved:.0f}px')
        pg.screenshot(path=f'{out}/{name}-hall.png')
        box.fill('I carry something'); box.press('Enter')
        for _ in range(30):
            pg.wait_for_timeout(120); t = pg.locator('[data-testid="rc-answer"]').inner_text()
            if 'vessel' in t or '{' in t: bad.append(f'{name}: code is shown'); break
        pg.wait_for_timeout(1500)
        if SAID not in pg.locator('[data-testid="rc-answer"]').inner_text(): bad.append(f'{name}: the words are not shown')
        spoken = ' '.join(pg.evaluate('window.__tts'))
        if 'I hold it' not in spoken: bad.append(f'{name}: the answer is not spoken')
        if 'vessel' in spoken or 'actions' in spoken: bad.append(f'{name}: code is spoken')
        pg.locator('[data-testid="rc-zoom"]').click(); pg.wait_for_timeout(700)
        r = pg.evaluate(CLASH); print(name, 'wide', r); bad += [f'{name} wide: {x}' for x in r['hit']]
        pg.screenshot(path=f'{out}/{name}-wide.png')
        pg.locator('[data-testid="voice-bar-end"]').click(); pg.wait_for_timeout(500)
        if pg.locator('[data-testid="voice-bar"]').count(): bad.append(f'{name}: the end does not close it')
        c.close()
    b.close()
print('\n'.join(bad) or 'the voice bar: all right'); sys.exit(1 if bad else 0)
