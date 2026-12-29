"""The screen goes dark (founder, 2026-12-29): the Mirror's voice line and the Book's narrator go on, and pause and play work from the lock screen
and from the bar at the top. A phone-sized page with a recorded sound as the microphone; every /api/ door is mocked in the page, and the dark
screen is told to the page the way a browser tells it. What only a real phone can show (whether it lets a dark page hear) is not proved here."""
import base64, io, json, math, os, struct, sys, tempfile, wave
from playwright.sync_api import sync_playwright
base = sys.argv[1].rstrip('/') + '/'; out = sys.argv[2]; os.makedirs(out, exist_ok=True)

def tone(parts, rate):
    f = io.BytesIO(); w = wave.open(f, 'wb'); w.setnchannels(1); w.setsampwidth(2); w.setframerate(rate); n = 0
    for secs, loud in parts:
        for _ in range(int(secs * rate)):
            t = n / rate; n += 1
            v = loud * (0.6 + 0.4 * math.sin(2 * math.pi * 4 * t)) * sum(math.sin(2 * math.pi * 150 * k * t) / k for k in range(1, 7))
            w.writeframesraw(struct.pack('<h', int(max(-1, min(1, v)) * 32000)))
    w.close(); return f.getvalue()

mic = os.path.join(tempfile.mkdtemp(), 'mic.wav'); open(mic, 'wb').write(tone([(5, 0), (3, .35), (12, 0)], 16000))  # repeats: a phrase every 20 s
wav = base64.b64encode(tone([(2, .1)], 24000)).decode()
MOCK = """(()=>{const real=fetch.bind(window);window.__log=[];const t0=Date.now();const L=x=>window.__log.push(((Date.now()-t0)/1000).toFixed(1)+' '+x);window.__L=L;
const J=(o,s=200)=>new Response(JSON.stringify(o),{status:s,headers:{'content-type':'application/json'}});
let dark=false;Object.defineProperty(document,'hidden',{get:()=>dark});Object.defineProperty(document,'visibilityState',{get:()=>dark?'hidden':'visible'});
window.__dark=d=>{dark=d;L(d?'DARK':'LIGHT');document.dispatchEvent(new Event('visibilitychange'))};
window.__keys={};const ms=navigator.mediaSession,sa=ms.setActionHandler.bind(ms);ms.setActionHandler=(k,f)=>{window.__keys[k]=f;return sa(k,f)};
const g=navigator.mediaDevices.getUserMedia.bind(navigator.mediaDevices);navigator.mediaDevices.getUserMedia=async c=>{window.__wish=c.audio;const s=await g(c);window.__mic=s.getAudioTracks()[0];L('MIC');return s};
const p=HTMLMediaElement.prototype.play;HTMLMediaElement.prototype.play=function(){window.__el=this;L('PLAY '+(this.src.startsWith('data:')?'silence':'voice'));return p.call(this)};
let page=1;const words=' The river went on under the old bridge, and the girl listened to what it had to say about the winter that was coming.'.repeat(6);
window.fetch=async(u,i)=>{const url=String(u&&u.url?u.url:u);if(!url.includes('/api/'))return real(u,i);const b=String(i&&i.body||'');
if(url.includes('/api/auth/me'))return J({user:{id:'u1',email:'probe@example.com',name:'Probe'},admin:false,settings:{language:'en'},wallet:null});
if(url.includes('/api/orb/profile'))return J({tier:'pro',enforced:false,open:['book','healx'],branches:true,trial:{}});
if(url.includes('/api/mirror-live/token'))return J({code:'makers_resting',houseLine:true,error:'x'},503);
if(url.includes('/api/asr')){L('ASR');return J({text:'You already carry the answer'})}
if(url.includes('/api/tts')){const q=JSON.parse(b);L('TTS '+q.voice+(q.story?' story':'')+(q.chosen?' chosen':''));await new Promise(r=>setTimeout(r,700));return new Response(Uint8Array.from(atob('%s'),c=>c.charCodeAt(0)),{headers:{'content-type':'audio/wav'}})}
const sse=(text,done)=>{const e=new TextEncoder();return new Response(new ReadableStream({async start(c){for(const t of text.match(/\\S+\\s*/g)){c.enqueue(e.encode('data: '+JSON.stringify({t})+'\\n\\n'));await new Promise(r=>setTimeout(r,12))}c.enqueue(e.encode('data: '+JSON.stringify({done})+'\\n\\n'));c.close()}}),{headers:{'content-type':'text/event-stream'}})};
if(url.includes('/api/mirror-scope')){L('WRITE '+page);const t='— Page '+page+' —\\n\\n'+words+'\\n\\n— Page '+(page+1)+' —\\n\\n'+words;page+=2;return sse(t,{text:t})}
if(url.includes('/api/transmission')){L('ASKED');const t='You are not lost, you are between two shores. The quiet you feel is the water making room for you. Take one small step today, such as writing a single line. Then rest, and let the day carry you where it will.';return sse(t,{transmission:t,answer:t,classification:'SPIRITUAL_TRADITION',createdAt:new Date().toISOString()})}
return J({})}})();""" % wav
bad = []
def need(ok, what):
    print(('  ok   ' if ok else '  FAIL ') + what)
    if not ok: bad.append(what)

with sync_playwright() as p:
    b = p.chromium.launch(executable_path=os.environ.get('CHROME') or None, args=['--no-sandbox', '--autoplay-policy=no-user-gesture-required', '--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream', f'--use-file-for-fake-audio-capture={mic}'])
    def room():
        c = b.new_context(viewport={'width': 390, 'height': 844}, permissions=['microphone'], locale='en-US', has_touch=True, is_mobile=True, user_agent='Mozilla/5.0 (Linux; Android 15; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0 Mobile Safari/537.36')
        c.add_init_script(MOCK); pg = c.new_page(); pg.goto(base, wait_until='domcontentloaded', timeout=180000)
        pg.locator('[data-testid="rc-words"]').wait_for(timeout=180000); pg.wait_for_timeout(4000); return c, pg
    log = lambda pg: [(float(l.split(' ', 1)[0]), l.split(' ', 1)[1]) for l in pg.evaluate('window.__log')]
    since = lambda pg, mark, what: [t for t, x in log(pg) if x.startswith(what) and t >= [u for u, y in log(pg) if y == mark][-1]]
    key = lambda pg, k: pg.evaluate(f'window.__keys.{k}&&window.__keys.{k}({{action:"{k}"}})')

    print('THE MIRROR'); c, pg = room()
    pg.locator('[data-testid="rc-entangle"]').click(); pg.locator('[data-testid="voice-bar"]').wait_for(timeout=15000); pg.wait_for_timeout(500)
    pg.screenshot(path=f'{out}/mirror-line.png')
    need(pg.evaluate('window.__wish.echoCancellation === false && window.__mic.getSettings().echoCancellation === false'), 'the microphone does not put the phone in call mode (Bluetooth keeps the sound)')
    pg.evaluate('window.__dark(true)'); pg.wait_for_timeout(27000)
    need(bool(since(pg, 'DARK', 'ASKED')), 'a phrase spoken in the dark reaches the Mirror')
    need(bool(since(pg, 'DARK', 'PLAY voice')), 'the answer is spoken in the dark')
    need(pg.evaluate('!window.__el.paused'), 'the sound never stops, so the phone keeps the page awake')
    need(pg.evaluate('navigator.mediaSession.playbackState') == 'playing' and pg.evaluate('!!navigator.mediaSession.metadata.title'), 'the lock screen shows it')
    key(pg, 'pause'); pg.wait_for_timeout(300); n = len(log(pg)); pg.evaluate("window.__L('PAUSED')")
    need(pg.evaluate('window.__el.paused && !window.__mic.enabled'), 'pause on the lock screen stops the voice and the microphone')
    pg.wait_for_timeout(21000); need(not since(pg, 'PAUSED', 'ASR'), 'nothing is heard while paused')
    key(pg, 'play'); pg.evaluate("window.__L('RESUMED')"); pg.wait_for_timeout(24000)
    need(bool(since(pg, 'RESUMED', 'ASR')), 'play on the lock screen: it hears again')
    pg.evaluate('window.__dark(false)'); pg.locator('[data-testid="voice-bar-toggle"]').click(); pg.wait_for_timeout(300)
    need(pg.evaluate('!window.__mic.enabled'), 'the button at the top pauses too')
    pg.locator('[data-testid="voice-bar-end"]').click(); pg.wait_for_timeout(500)
    need(pg.evaluate("window.__mic.readyState") == 'ended' and pg.locator('[data-testid="voice-bar"]').count() == 0 and pg.evaluate('navigator.mediaSession.metadata') is None, 'the end closes the microphone, the bar and the lock screen')
    print(*[f'    {t} {x}' for t, x in log(pg)], sep='\n'); c.close()

    print('THE BOOK'); c, pg = room()
    pg.locator('.mm-planet', has_text='Book').first.click(); pg.wait_for_timeout(1500)
    pg.locator('[data-testid="rc-words"]').fill('A story about a river'); pg.keyboard.press('Enter'); pg.wait_for_timeout(9000)
    pg.locator('[data-testid="bk-dots"]').first.click(); pg.locator('[data-testid="bk-narr-voice"]').click(); pg.wait_for_timeout(300)
    pg.locator('[data-testid="bk-voice-grandmother"]').click(); pg.wait_for_timeout(200); pg.screenshot(path=f'{out}/book-voices.png')
    pg.locator('[data-testid="bk-narr-start"]').click(); pg.locator('[data-testid="voice-bar"]').wait_for(timeout=5000); pg.wait_for_timeout(1500)
    pg.screenshot(path=f'{out}/book-telling.png')
    pg.evaluate('window.__dark(true)'); pg.wait_for_timeout(16000)
    need(bool(since(pg, 'DARK', 'WRITE')), 'the Book writes on while it is told in the dark')
    need(len(since(pg, 'DARK', 'PLAY voice')) >= 4, 'the continuation is told too')
    need(all(x == 'TTS grandmother story chosen' for _, x in log(pg) if x.startswith('TTS')), 'every page is told by the old lady, as a story')
    key(pg, 'pause'); pg.wait_for_timeout(300); pg.evaluate("window.__L('PAUSED')"); need(pg.evaluate('window.__el.paused'), 'pause on the lock screen')
    pg.wait_for_timeout(4000); need(not since(pg, 'PAUSED', 'PLAY') and pg.evaluate('window.__el.paused'), 'it stays paused')
    key(pg, 'play'); pg.wait_for_timeout(1500); need(pg.evaluate('!window.__el.paused'), 'play on the lock screen')
    pg.evaluate('window.__dark(false)')
    pg.evaluate("window.__L('SWITCH')"); pg.locator('[data-testid="bk-dots"]').first.click(); pg.locator('[data-testid="bk-voice-grandfather"]').click(); pg.wait_for_timeout(1800)
    need(any(x.startswith('TTS grandfather') for _, x in log(pg)), 'the old man takes over at once')
    pg.keyboard.press('Escape'); pg.locator('[data-testid="voice-bar-end"]').click(); pg.wait_for_timeout(400)
    need(pg.evaluate('window.__el.paused') and pg.locator('[data-testid="voice-bar"]').count() == 0, 'the end')
    print(*[f'    {t} {x}' for t, x in log(pg)], sep='\n'); b.close()
print(json.dumps({'ok': not bad, 'problems': bad}, indent=1)); sys.exit(1 if bad else 0)
