"""The free tries (founder, 2026-12-30): what a visitor sees when they are used up. A guest is asked for an account, a member meets the plans,
the words stand in the chat, and one crowded answer puts no notice over the house. Engines mocked. Exits 1 when wrong.
  python3 qa/free_tries_probe.py http://localhost:3000 out"""
import os, sys
from playwright.sync_api import sync_playwright
base = sys.argv[1].rstrip('/') + '/'; out = sys.argv[2]; os.makedirs(out, exist_ok=True)
MOCK = """(()=>{const G=%s;const real=fetch.bind(window);let n=0;window.__mode='ok';const J=(o,s=200)=>new Response(JSON.stringify(o),{status:s,headers:{'content-type':'application/json'}});
const S=['healx','evolvemed','particlex','interplanetary','manifest','invent','aether','book','akashic','artx','hyperx'];
window.fetch=async(u,i)=>{const url=String(u&&u.url?u.url:u);if(!url.includes('/api/'))return real(u,i);
if(url.includes('/api/auth/me'))return J(G?{user:null}:{user:{id:'u1',email:'probe@example.com',name:'Probe'},admin:false,settings:{language:'en'},wallet:null});
if(url.includes('/api/house'))return J({mirror:'open',makers:'open',songs:'open',paymentsPaused:true,openToMembers:false,guestFirst:10,freeTaste:true});
if(url.includes('/api/orb/profile'))return J({tier:'free',enforced:true,open:S,branches:false,trial:Object.fromEntries(S.map(k=>[k,k==='healx'?10:3]))});
if(url.includes('/api/mirror-scope')||url.includes('/api/transmission')){if(window.__mode==='busy')return J({error:'The Mirror is resting for a moment — many questions are arriving at once. Please ask again in a minute.',code:'AI_RATE_LIMITED'},500);
if(url.includes('mirror-scope')&&++n<=3)return new Response('data: '+JSON.stringify({done:{text:'Answer '+n+'.'}})+'\\n\\n',{status:200,headers:{'content-type':'text/event-stream'}});
return url.includes('mirror-scope')?J({error:'Your free tries here are complete. A membership continues the journey.',code:'trial_spent'},429):J({error:"Today's free answers here are used. They return tomorrow, or a membership continues the journey.",code:'trial_spent'},429)}
if(url.includes('/api/wallet/spending'))return J({days:30,spent:0,returned:0,added:0,categories:[],daily:[],balance:{total:0,gift:0,purchased:0}});
if(url.includes('/api/wallet/prices'))return J({items:[],creditValue:null,bridgex:null,rules:[]});
if(url.includes('/api/wallet/ledger'))return J({entries:[],ledger:[],rows:[],items:[]});
return J({error:'mock'},503)}})()"""
bad = []
with sync_playwright() as p:
    b = p.chromium.launch(**({'executable_path': os.environ['CHROME']} if os.environ.get('CHROME') else {}))
    for name, guest in [('guest', True), ('member', False)]:
        c = b.new_context(viewport={'width': 390, 'height': 844}, is_mobile=True, has_touch=True, locale='en-US', device_scale_factor=2)
        c.add_init_script(MOCK % ('true' if guest else 'false')); pg = c.new_page(); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
        pg.goto(base, wait_until='domcontentloaded', timeout=180000)
        box = pg.locator('[data-testid="rc-words"]'); box.wait_for(timeout=180000); pg.wait_for_timeout(4000)
        def ask(q):
            box.fill(q); box.press('Enter'); pg.wait_for_timeout(2500)
        text = lambda: pg.evaluate('document.body.innerText')
        pg.locator('[data-testid="mm-pick-book"]').evaluate('e => e.click()'); pg.wait_for_timeout(1200)
        if '3 free tries here, then a membership continues the journey.' not in text(): bad.append(f'{name}: the tries are not named')
        pg.evaluate("window.__mode='busy'"); ask('a crowded one')
        if pg.locator('[data-testid="house-notice"]').count(): bad.append(f'{name}: one crowded answer puts a notice over the house')
        pg.evaluate("window.__mode='ok'")
        for i in range(3): ask(f'question {i}')
        if 'Answer 3.' not in text(): bad.append(f'{name}: the third try did not answer')
        if pg.locator('[role="dialog"]').count(): bad.append(f'{name}: something opened before the tries were used')
        ask('one more')
        d = pg.locator('[role="dialog"]')
        print(name, 'dialog:', (d.last.inner_text()[:260].replace('\n', ' | ') if d.count() else 'NONE'))
        if not d.count(): bad.append(f'{name}: nothing opens when the tries are used')
        if 'Your free tries here are complete.' not in text(): bad.append(f'{name}: the reason is not said')
        pg.screenshot(path=f'{out}/{name}-spent.png'); pg.keyboard.press('Escape'); pg.wait_for_timeout(800)
        pg.screenshot(path=f'{out}/{name}-after.png')
        bad += [f'{name}: {e[:160]}' for e in errs]; c.close()
    b.close()
print('\n'.join(bad) or 'free tries: all right'); sys.exit(1 if bad else 0)
