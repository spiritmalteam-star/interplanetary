"""Real-browser stress of the Mirror chat (AI stubbed IN THE PAGE so tokens arrive incrementally, like a real stream).
Usage: stress_chat.py BASE OUT [turns] [words] [cpu_rate]   Read-only; no provider is called; nothing is written to any server.
Measures, per turn and overall: main-thread blockage during streaming (latency of a queued evaluate, event-loop lag,
long tasks, worst frame gap), heap, DOM nodes, listeners, layouts; then lifecycle (hide/show x5), keyboard resize, reload restore."""
import json, sys, os, time
from playwright.sync_api import sync_playwright
base = sys.argv[1].rstrip('/'); out = sys.argv[2]
turns = int(sys.argv[3]) if len(sys.argv) > 3 else 50
words = int(sys.argv[4]) if len(sys.argv) > 4 else 900
rate = float(sys.argv[5]) if len(sys.argv) > 5 else 4
scope = sys.argv[6] if len(sys.argv) > 6 else 'mirror'
variant = sys.argv[7] if len(sys.argv) > 7 else 'base'
import threading, os
T0 = time.time()
LOGS = []
STAGE = _S = type('S', (dict,), {'__setitem__': lambda self, k, v: (dict.__setitem__(self, k, v), dict.__setitem__(self, 't', time.time()))[0] if k == 's' else dict.__setitem__(self, k, v)})({'s': 'boot', 't': time.time()})
def _dump_stack(probe_only=False):
    # the page main thread is blocked: ask V8 where it is (CDP Debugger.pause over the remote-debugging port)
    try:
        import json as _j, urllib.request, websocket
        tabs = _j.load(urllib.request.urlopen('http://127.0.0.1:9333/json', timeout=5))
        ws = websocket.create_connection([t for t in tabs if t.get('type') == 'page'][0]['webSocketDebuggerUrl'], timeout=15)
        mid = [0]
        def call(m, **pr):
            mid[0] += 1; ws.send(_j.dumps({'id': mid[0], 'method': m, 'params': pr})); return mid[0]
        print('::notice title=tabs ' + scope + '::' + _j.dumps([(t.get('type'), t.get('url', '')[:80], t.get('title', '')[:40]) for t in tabs]), flush=True)
        rid = call('Runtime.evaluate', expression='JSON.stringify({u:location.href,rs:document.readyState,len:document.body&&document.body.innerText.length,dlg:!!document.querySelector("dialog[open],[role=dialog]")})', returnByValue=True)
        ans = None
        for _ in range(8):
            try: m = _j.loads(ws.recv())
            except Exception: break
            if m.get('id') == rid: ans = m; break
        print('::notice title=probe ' + scope + '::' + (_j.dumps(ans)[:300] if ans else 'Runtime.evaluate did not answer in 15 s: main thread truly blocked'), flush=True)
        if probe_only: return
        call('Debugger.enable')
        for n in range(2):
            call('Debugger.pause'); got = None
            for _ in range(16):
                try: msg = _j.loads(ws.recv())
                except Exception: break
                if msg.get('method') == 'Debugger.paused': got = msg; break
            if not got: print(f'::warning title=stack {scope}::sample {n}: V8 did not pause within 15 s (blocked in native code, e.g. layout/paint)', flush=True); continue
            fr = got['params']['callFrames'][:8]
            print(f'::error title=STACK {scope} sample {n}::' + ' <- '.join(f"{f['functionName'] or '(anon)'}@{f['url'].split('/')[-1][:40]}:{f['location']['lineNumber']}" for f in fr), flush=True)
            call('Debugger.resume'); time.sleep(1)
    except Exception as e:
        print(f'::warning title=stack {scope}::could not sample the stack: {e!r}'[:400], flush=True)

TWS = {'ws': None}
def _trace_start():
    # browser-level tracing with the V8 CPU sampler: samples are collected off the renderer's busy main thread,
    # so they can still be read after a stall that no in-page call can interrupt
    try:
        import json as _j, urllib.request, websocket
        u = _j.load(urllib.request.urlopen('http://127.0.0.1:9333/json/version', timeout=5))['webSocketDebuggerUrl']
        ws = websocket.create_connection(u, timeout=120); TWS['ws'] = ws
        ws.send(_j.dumps({'id': 1, 'method': 'Tracing.start', 'params': {'transferMode': 'ReturnAsStream', 'traceConfig': {'recordMode': 'recordAsMuchAsPossible', 'includedCategories': ['disabled-by-default-v8.cpu_profiler', 'v8']}}}))
    except Exception as e:
        print(f'::warning title=trace::could not start tracing: {e!r}'[:300], flush=True)
def _trace_report():
    ws = TWS['ws']
    if not ws: return
    try:
        import json as _j, collections
        ws.send(_j.dumps({'id': 2, 'method': 'Tracing.end'})); stream = None
        for _ in range(400):
            m = _j.loads(ws.recv())
            if m.get('method') == 'Tracing.tracingComplete': stream = m['params'].get('stream'); break
        if not stream: print('::warning title=trace::no trace stream returned', flush=True); return
        buf = ''; rid = 10
        while True:
            rid += 1; ws.send(_j.dumps({'id': rid, 'method': 'IO.read', 'params': {'handle': stream, 'size': 1 << 20}}))
            while True:
                m = _j.loads(ws.recv())
                if m.get('id') == rid: break
            r = m['result']; buf += r.get('data', '')
            if r.get('eof'): break
        ev = _j.loads(buf); ev = ev['traceEvents'] if isinstance(ev, dict) else ev
        nodes = {}; parent = {}; samples = collections.Counter(); per_thread = collections.Counter()
        for e in ev:
            if e.get('name') in ('ProfileChunk', 'Profile'):
                d = (e.get('args') or {}).get('data') or {}; cp = d.get('cpuProfile') or {}
                for n in cp.get('nodes', []):
                    nodes[(e.get('pid'), e.get('id'), n['id'])] = n
                for sid in cp.get('samples', []):
                    samples[(e.get('pid'), e.get('id'), sid)] += 1; per_thread[(e.get('pid'), e.get('id'))] += 1
        if not samples: print('::warning title=trace::trace carried no CPU samples (events=%d)' % len(ev), flush=True); return
        busiest = per_thread.most_common(1)[0][0]
        selfc = collections.Counter(); incl = collections.Counter()
        def nm(n): cf = n.get('callFrame') or {}; return f"{cf.get('functionName') or '(anon)'}@{(cf.get('url') or '').split('/')[-1][:48]}:{cf.get('lineNumber')}"
        childof = {}
        for (pid, prof, nid), n in nodes.items():
            for c in n.get('children', []): childof[(pid, prof, c)] = nid
        total = 0
        for (pid, prof, sid), c in samples.items():
            if (pid, prof) != busiest: continue
            total += c; n = nodes.get((pid, prof, sid))
            if not n: continue
            selfc[nm(n)] += c
            seen = set(); cur = sid
            while cur is not None:
                nn = nodes.get((pid, prof, cur))
                if nn: 
                    k = nm(nn)
                    if k not in seen: incl[k] += c; seen.add(k)
                cur = childof.get((pid, prof, cur))
        print(f'::error title=CPU SELF {scope}::samples={total} | ' + ' | '.join(f'{k} {100*v/total:.0f}%' for k, v in selfc.most_common(10)), flush=True)
        try:
            par = {}
            for (pid, prof, nid), n in nodes.items():
                for c in n.get('children', []): par[(pid, prof, c)] = nid
            leaf = collections.Counter()
            for (pid, prof, sid), c in samples.items():
                if (pid, prof) == busiest and nodes.get((pid, prof, sid)): leaf[(pid, prof, sid)] += c
            for (pid, prof, sid), c in leaf.most_common(4):
                chain = []; cur = sid
                while cur is not None and len(chain) < 14:
                    nn = nodes.get((pid, prof, cur)); chain.append(nm(nn) if nn else '?'); cur = par.get((pid, prof, cur))
                print(f'::error title=HOT STACK {scope} {100*c/total:.0f}%::' + ' <- '.join(chain), flush=True)
        except Exception as e:
            print(f'::warning title=stack::{e!r}'[:300], flush=True)
        try:
            import urllib.request as _u
            seen_f = set()
            for k, v in selfc.most_common(4):
                for (pid, prof, nid), n in nodes.items():
                    cf = n.get('callFrame') or {}
                    if nm(n) != k or not (cf.get('url') or '').endswith('.js'): continue
                    key = (cf['url'], cf.get('lineNumber'), cf.get('columnNumber'))
                    if key in seen_f: break
                    seen_f.add(key)
                    path = cf['url'].replace('http://localhost:3000', '')
                    src = _u.urlopen('http://localhost:3000' + path if path.startswith('/') else cf['url'], timeout=20).read().decode('utf-8', 'replace')
                    ln = src.split('\n'); line = ln[cf['lineNumber']] if cf['lineNumber'] < len(ln) else ''
                    c = cf.get('columnNumber') or 0
                    print(f"::error title=CODE {scope} {k[:40]} col={c}::" + line[max(0, c - 60): c + 700].replace('\n', ' '), flush=True)
                    break
        except Exception as e:
            print(f'::warning title=code::could not extract the hot code: {e!r}'[:300], flush=True)
        print(f'::error title=CPU INCLUSIVE {scope}::' + ' | '.join(f'{k} {100*v/total:.0f}%' for k, v in incl.most_common(16)), flush=True)
    except Exception as e:
        print(f'::warning title=trace::report failed: {e!r}'[:300], flush=True)
def _wd():
    while time.time() - STAGE.get('t', time.time()) < 60 and time.time() - T0 < 540:
        time.sleep(5)
    print(f"::error title=WATCHDOG {scope}::no progress; last stage = {STAGE['s']}. A page call that never returns means the page main thread was blocked: treat as a reproduced freeze candidate", flush=True)
    print('::error title=LAST PAGE CONSOLE ' + scope + '::' + ' | '.join(LOGS[-14:]), flush=True)
    try:
        import subprocess
        for k in range(2):
            o = subprocess.run('ps -eLo pid,tid,pcpu,stat,wchan:18,comm --sort=-pcpu | head -6', shell=True, capture_output=True, text=True, timeout=10).stdout
            print('::notice title=OS threads ' + scope + f' sample {k}::' + ' || '.join(l.strip() for l in o.splitlines()), flush=True); time.sleep(3)
    except Exception as e: print('::warning title=ps::' + repr(e)[:200], flush=True)
    _trace_report()
    _dump_stack()
    os._exit(3)
_t = threading.Thread(target=_wd, daemon=True); _t.start()
os.makedirs(out, exist_ok=True)
INIT = '''
window.__lt=0;window.__ltn=0;window.__ltmax=0;window.__lag=0;window.__gap=0;window.__calls=0;window.__streams=0;
try{new PerformanceObserver(l=>{for(const e of l.getEntries()){window.__lt+=e.duration;window.__ltn++;window.__ltmax=Math.max(window.__ltmax,e.duration)}}).observe({entryTypes:["longtask"]})}catch(e){}
(()=>{let last=performance.now();setInterval(()=>{const n=performance.now();window.__lag=Math.max(window.__lag,n-last-50);last=n},50);
 let lf=performance.now();const f=()=>{const n=performance.now();window.__gap=Math.max(window.__gap,n-lf);lf=n;requestAnimationFrame(f)};requestAnimationFrame(f)})();
let __tk=0;setInterval(()=>console.log('[tick] '+(++__tk)),1000);
const WORDS=("a mirror keeps no image of its own it holds the dark so that whatever stands before it can be seen more plainly in the quiet the reflection is less a copy than a conversation").split(" ");
const nativeFetch=window.fetch.bind(window);
window.fetch=function(input,init){
  const url=typeof input==="string"?input:(input&&input.url)||"";
  if(url.indexOf("/api/transmission")!==-1&&init&&typeof init.body==="string"){
    window.__calls++;
    const n=window.__calls;const N=%d;
    const text0=Array.from({length:N},(_,i)=>WORDS[(i+n)%%WORDS.length]).join(" ")+".";
    const text=window.__paras?text0.replace(/((?:\\S+ ){59}\\S+) /g,"$1\\n\\n"):text0;
    if(init.body.replace(/\\s/g,"").indexOf('"stream":true')!==-1){
      window.__streams++;console.log('[stub] stream '+window.__streams+' open');
      const toks=text.split(" ");let i=0;const enc=new TextEncoder();
      const signal=init.signal;
      const body=new ReadableStream({
        pull(c){return new Promise(res=>{setTimeout(()=>{
          if(signal&&signal.aborted){try{c.close()}catch(e){}return res()}
          if(i%%150===0)console.log('[stub] token '+i+'/'+toks.length);
          if(i>=toks.length){console.log('[stub] done sent');c.enqueue(enc.encode("data: "+JSON.stringify({done:{transmission:text}})+"\\n\\n"));c.close();return res()}
          let chunk="";for(let k=0;k<3&&i<toks.length;k++,i++)chunk+="data: "+JSON.stringify({t:toks[i]+" "})+"\\n\\n";
          c.enqueue(enc.encode(chunk));res()},35)})}});
      return Promise.resolve(new Response(body,{status:200,headers:{"content-type":"text/event-stream"}}));
    }
    return Promise.resolve(new Response(JSON.stringify({transmission:text}),{status:200,headers:{"content-type":"application/json"}}));
  }
  return nativeFetch(input,init);
};
''' % words
SAMPLE = '''()=>({heapMB:Math.round((performance.memory?performance.memory.usedJSHeapSize/1048576:0)*10)/10,
 nodes:document.getElementsByTagName("*").length,
 overflowX:document.documentElement.scrollWidth>document.documentElement.clientWidth,
 lt:window.__ltn,ltMs:Math.round(window.__lt),ltMax:Math.round(window.__ltmax),lagMax:Math.round(window.__lag),frameGapMax:Math.round(window.__gap),
 calls:window.__calls,streams:window.__streams})'''
res = {'config': {'turns': turns, 'words': words, 'cpuRate': rate, 'scope': scope, 'variant': variant}, 'turns': []}
with sync_playwright() as p:
    b = p.chromium.launch(args=['--enable-precise-memory-info', '--remote-debugging-port=9333'])
    if scope == 'hyperx': _trace_start()
    FX = {
        'noblur': '*{backdrop-filter:none!important;-webkit-backdrop-filter:none!important}',
        'noanim': '*,*::before,*::after{animation:none!important;transition:none!important}',
        'nofx': '*,*::before,*::after{animation:none!important;transition:none!important;backdrop-filter:none!important;-webkit-backdrop-filter:none!important;filter:none!important;box-shadow:none!important;text-shadow:none!important;mix-blend-mode:normal!important}',
    }
    ctx = b.new_context(viewport={'width': 390, 'height': 844}, device_scale_factor=1, has_touch=True, is_mobile=True, reduced_motion='reduce' if variant == 'reduced' else 'no-preference')
    if variant == 'paras': ctx.add_init_script('window.__paras=true')
    if variant in FX:
        ctx.add_init_script("document.addEventListener('DOMContentLoaded',()=>{const s=document.createElement('style');s.textContent=" + json.dumps(FX[variant]) + ";document.head.appendChild(s)})")
    pg = ctx.new_page(); pg.add_init_script(INIT)
    LOGS.clear(); pg.on('console', lambda m: (LOGS.append(f'{round(time.time()-T0)}s {m.text[:90]}'), LOGS.__delitem__(slice(0, -14)) if len(LOGS) > 14 else None)); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)[:120])); pg.on('crash', lambda: errs.append('PAGE CRASH'))
    cdp = ctx.new_cdp_session(pg); cdp.send('Performance.enable'); cdp.send('Emulation.setCPUThrottlingRate', {'rate': rate})
    def metrics():
        m = {x['name']: x['value'] for x in cdp.send('Performance.getMetrics')['metrics']}
        return {'layouts': int(m.get('LayoutCount', 0)), 'recalcs': int(m.get('RecalcStyleCount', 0)), 'listeners': int(m.get('JSEventListeners', 0)), 'domNodes': int(m.get('Nodes', 0))}
    def reset(): pg.evaluate('()=>{window.__lag=0;window.__gap=0;window.__ltmax=0}')
    pg.goto(base + '/', wait_until='networkidle', timeout=60000)
    pg.wait_for_timeout(1500); pg.keyboard.press('Escape'); pg.wait_for_timeout(600)
    if scope == 'hyperx':
        nav = pg.locator('[data-testid="landing-nav-hyperx"]').first
        res['hyperx_nav_found'] = nav.count() > 0
        if nav.count(): nav.click(); pg.wait_for_timeout(800)
    res['start'] = {**pg.evaluate(SAMPLE), **metrics()}
    inp = pg.locator('[data-testid="realm-tree-ask-input"]').first
    res['composer_found'] = inp.count() > 0
    if inp.count():
        inp.scroll_into_view_if_needed(timeout=10000); inp.click()
        inp.fill('What is the quiet meaning of a mirror at night?'); inp.press('Enter')
        try: pg.wait_for_selector('[data-testid="realm-tree-zoom"]', timeout=30000)
        except Exception as e: res['zoom_wait'] = str(e)[:80]
        def settle():
            # wait for the stream to finish: calls stop growing for 1.5 s and no pending stream
            last = -1; same = 0; t0 = time.time()
            while time.time() - t0 < 25:
                pg.wait_for_timeout(500); w = pg.evaluate('()=>document.body.innerText.length')
                same = same + 1 if w == last else 0; last = w
                if same >= 3: return
        deadline = time.time() + 420
        STAGE['s'] = 'turns'
        for i in range(1, turns + 1):
            if time.time() > deadline:
                res['deadline_hit_at_turn'] = i; print(f'::warning title=deadline {scope}::stopped after {i-1} turns: 7-minute budget exhausted (a turn was not settling)'); break
            STAGE['s'] = f'turn {i} start'
            if i > 1:
                rep = pg.locator('[data-testid="realm-tree-zoom-reply"]').first
                if not rep.count(): res['no_reply_at'] = i; break
                rep.click(); rep.fill(f'Follow-up number {i}: and then?'); reset(); rep.press('Enter')
            else: reset()
            # while streaming: queue evaluates; their latency == how long the main thread was blocked
            lat = []
            for _ in range(6):
                pg.wait_for_timeout(300)
                t0 = time.time(); pg.evaluate('()=>new Promise(r=>requestAnimationFrame(()=>r(1)))'); lat.append(round((time.time() - t0) * 1000))
            STAGE['s'] = f'turn {i} settle'
            settle()
            d = {**pg.evaluate(SAMPLE), **metrics()}; d['turn'] = i; d['inStreamEvalMs'] = lat; d['inStreamEvalMax'] = max(lat)
            res['turns'].append(d)
        res['after_turns'] = {**pg.evaluate(SAMPLE), **metrics()}
        # lifecycle: background / foreground x5
        lc = []
        for _ in range(5):
            pg.evaluate('()=>{Object.defineProperty(document,"visibilityState",{configurable:true,get:()=>"hidden"});Object.defineProperty(document,"hidden",{configurable:true,get:()=>true});document.dispatchEvent(new Event("visibilitychange"))}')
            pg.wait_for_timeout(400)
            pg.evaluate('()=>{Object.defineProperty(document,"visibilityState",{configurable:true,get:()=>"visible"});Object.defineProperty(document,"hidden",{configurable:true,get:()=>false});document.dispatchEvent(new Event("visibilitychange"))}')
            t0 = time.time(); pg.evaluate('()=>new Promise(r=>requestAnimationFrame(()=>r(1)))'); lc.append(round((time.time() - t0) * 1000))
        res['resume_responsive_ms'] = lc
        # mobile keyboard: viewport shrink/grow x5
        for _ in range(5):
            pg.set_viewport_size({'width': 390, 'height': 420}); pg.wait_for_timeout(250); pg.set_viewport_size({'width': 390, 'height': 844}); pg.wait_for_timeout(250)
        res['after_keyboard'] = {**pg.evaluate(SAMPLE), **metrics()}
        # session restoration: reload and confirm the page is alive and the composer returns
        t0 = time.time(); pg.reload(wait_until='networkidle', timeout=60000); pg.wait_for_timeout(1500)
        res['reload_ms'] = round((time.time() - t0) * 1000)
        res['after_reload'] = {**pg.evaluate(SAMPLE), **metrics()}
    res['page_errors'] = errs[:10]
    _dump_stack(probe_only=True)  # self-test: on a healthy page the probe MUST answer, otherwise a 'blocked' verdict above proves nothing
    b.close()
T = res['turns']
if T:
    res['summary'] = {
        'turnsCompleted': len(T), 'heapFirstMB': T[0]['heapMB'], 'heapLastMB': T[-1]['heapMB'], 'heapMaxMB': max(t['heapMB'] for t in T),
        'domFirst': T[0]['nodes'], 'domLast': T[-1]['nodes'], 'listenersFirst': T[0]['listeners'], 'listenersLast': T[-1]['listeners'],
        'worstInStreamEvalMs': max(t['inStreamEvalMax'] for t in T), 'worstLongTaskMs': max(t['ltMax'] for t in T), 'worstEventLoopLagMs': max(t['lagMax'] for t in T),
        'worstFrameGapMs': max(t['frameGapMax'] for t in T), 'longTasksTotal': T[-1]['lt'], 'layoutsPerTurn': round((T[-1]['layouts'] - T[0]['layouts']) / max(1, len(T) - 1)),
        'streamsServed': T[-1]['streams'], 'overflowX': any(t['overflowX'] for t in T), 'pageErrors': len(res['page_errors']),
        'worstResumeMs': max(res.get('resume_responsive_ms', [0])), 'reloadMs': res.get('reload_ms')}
name = f'stress-chat-{scope}-{variant}.json'
json.dump(res, open(f'{out}/{name}', 'w'), indent=1)
print(json.dumps(res.get('summary', res), indent=1))
print(f'::notice title=stress summary {scope} {variant}::' + json.dumps(res.get('summary', {})))
if scope == 'hyperx' and T and T[-1]['streams'] == 0:
    print('::error title=harness::the incremental-stream path was NOT exercised (streams=0); this run proves nothing about streaming'); sys.exit(2)
for k in (1, 10, 25, 50):
    if len(T) >= k: print(f'::notice title=turn {k} {scope}::' + json.dumps({x: T[k-1][x] for x in ('heapMB','nodes','listeners','inStreamEvalMax','ltMax','lagMax','frameGapMax','layouts')}))
