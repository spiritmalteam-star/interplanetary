"""Speaking with the orb while the live line rests, with a recorded sound as the microphone and three kinds of browser ear: none, one that stays
silent without an error (what broke the live site on 29 Dec 2026), and one that works. Each time the words must reach the Mirror once, and the
answer must be spoken while it is still being written. Every /api/ door is mocked in the page."""
import base64, io, json, math, os, struct, sys, tempfile, wave
from playwright.sync_api import sync_playwright
base = sys.argv[1].rstrip('/') + '/'; out = sys.argv[2]; os.makedirs(out, exist_ok=True)

def tone(parts, rate):
    """silence and a voice-like buzz, as a WAV"""
    f = io.BytesIO(); w = wave.open(f, 'wb'); w.setnchannels(1); w.setsampwidth(2); w.setframerate(rate); n = 0
    for secs, loud in parts:
        for _ in range(int(secs * rate)):
            t = n / rate; n += 1
            v = loud * (0.6 + 0.4 * math.sin(2 * math.pi * 4 * t)) * sum(math.sin(2 * math.pi * 150 * k * t) / k for k in range(1, 7))
            w.writeframesraw(struct.pack('<h', int(max(-1, min(1, v)) * 32000)))
    w.close(); return f.getvalue()

mic = os.path.join(tempfile.mkdtemp(), 'mic.wav'); open(mic, 'wb').write(tone([(6, 0), (4, 0.35), (25, 0)], 16000))
wav = base64.b64encode(tone([(3, 0.1)], 24000)).decode()
def mock(ear):
    return """(()=>{const EAR=%s;const real=fetch.bind(window);window.__log=[];const t0=Date.now();const L=(x)=>window.__log.push(((Date.now()-t0)/1000).toFixed(1)+' '+x);
const J=(o,s=200)=>new Response(JSON.stringify(o),{status:s,headers:{'content-type':'application/json'}});
if(EAR==='none'){delete window.SpeechRecognition;delete window.webkitSpeechRecognition}
if(EAR==='deaf'){window.webkitSpeechRecognition=function(){this.start=()=>{L('ear.start');this._t=setTimeout(()=>{this.onerror&&this.onerror({error:'no-speech'});this.onend&&this.onend()},7000)};this.stop=this.abort=()=>{clearTimeout(this._t);this.onend&&this.onend()}};window.SpeechRecognition=window.webkitSpeechRecognition}
if(EAR==='good'){window.webkitSpeechRecognition=function(){this.start=()=>{L('ear.start');if(window.__said)return;const at=(ms)=>Math.max(0,ms-(Date.now()-(window.__mic||Date.now())));const say=(t,f)=>this.onresult&&this.onresult({resultIndex:0,results:[Object.assign([{transcript:t}],{isFinal:f})]});this._i=[8000,9000,10000,10700].map(ms=>setTimeout(()=>window.__said||say('You already',false),at(ms)));this._t=setTimeout(()=>{window.__said=1;say('You already carry the answer',true)},at(11200))};this.stop=this.abort=()=>{(this._i||[]).forEach(clearTimeout);clearTimeout(this._t);this.onend&&this.onend()}};window.SpeechRecognition=window.webkitSpeechRecognition}
const g=navigator.mediaDevices.getUserMedia.bind(navigator.mediaDevices);navigator.mediaDevices.getUserMedia=async(c)=>{L('mic asked');window.__mic=window.__mic||Date.now();const s=await g(c);L('mic open');return s};
window.fetch=async(u,i)=>{const url=String(u&&u.url?u.url:u);if(!url.includes('/api/'))return real(u,i);
if(/tts|asr|mirror-live|transmission|mirror-scope/.test(url))L(url.replace(location.origin,'')+' '+(url.includes('asr')?String(i.body).length+'b':String(i&&i.body||'').slice(0,140)));
if(url.includes('/api/auth/me'))return J({user:{id:'u1',email:'probe@example.com',name:'Probe'},admin:false,settings:{language:'en'},wallet:null});
if(url.includes('/api/mirror-live/token'))return J({code:'makers_resting',houseLine:true,error:'x'},503);
if(url.includes('/api/asr'))return J({text:'You already carry the answer'});
if(url.includes('/api/tts')){await new Promise(r=>setTimeout(r,1200));return new Response(Uint8Array.from(atob('%s'),c=>c.charCodeAt(0)),{headers:{'content-type':'audio/wav'}})}
if(url.includes('/api/transmission')||url.includes('/api/mirror-scope')){const e=new TextEncoder();const P=('You are not lost, you are between two shores. The quiet you feel is the water making room for you. Take one small step today, such as writing a single line about what you want to keep. Then rest, and let the rest of the day carry you where it will. Nothing here asks you to hurry. When you are ready, come back and tell me what you found.').match(/\\S+\\s*/g);return new Response(new ReadableStream({async start(c){L('FIRST WORD');for(const t of P){c.enqueue(e.encode('data: '+JSON.stringify({t})+'\\n\\n'));await new Promise(r=>setTimeout(r,110))}c.enqueue(e.encode('data: '+JSON.stringify({done:{transmission:P.join(''),answer:P.join(''),classification:'SPIRITUAL_TRADITION',createdAt:new Date().toISOString()}})+'\\n\\n'));L('ANSWER WHOLE');c.close()}}),{headers:{'content-type':'text/event-stream'}})}
return J({})};
const p=HTMLMediaElement.prototype.play;HTMLMediaElement.prototype.play=function(){L('PLAY '+String(this.src).slice(0,12));return p.call(this)}})();"""%(json.dumps(ear),wav)

bad = []
with sync_playwright() as p:
    for ear in ('none', 'deaf', 'good'):
        b = p.chromium.launch(executable_path=os.environ.get('CHROME') or None, args=['--no-sandbox', '--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream', f'--use-file-for-fake-audio-capture={mic}%noloop'])
        c = b.new_context(viewport={'width': 1280, 'height': 860}, permissions=['microphone'], locale='en-US'); c.add_init_script(mock(ear)); pg = c.new_page()
        pg.goto(base, wait_until='domcontentloaded', timeout=180000)
        pg.locator('[data-testid="rc-words"]').wait_for(timeout=180000); pg.wait_for_timeout(4000)
        pg.get_by_role('button', name='Entangle').first.click(); pg.wait_for_timeout(32000)
        log = pg.evaluate('window.__log'); pg.screenshot(path=f'{out}/orb-{ear}.png'); b.close()
        at = lambda x: [float(l.split(' ', 1)[0]) for l in log if x in l]
        asked, heard, played, ended = at('/api/transmission'), at('/api/asr'), at('PLAY blob'), at('ANSWER WHOLE')
        if len(asked) != 1: bad.append(f'{ear}: the Mirror was asked {len(asked)} times, expected once')
        if len(heard) != (0 if ear == 'good' else 1): bad.append(f'{ear}: the house ear wrote {len(heard)} phrases')
        began = at('FIRST WORD')
        if began and played and played[0] - began[0] > 3: bad.append(f'{ear}: the voice began {played[0] - began[0]:.1f} s after the first word')
        if len(played) < 2: bad.append(f'{ear}: {len(played)} parts of the answer were spoken')
        elif ended and played[0] > ended[0]: bad.append(f'{ear}: the voice waited for the last word')
        print(f'{ear}: voice {played[0] - began[0]:.1f} s after the first word, whole answer at {ended[0] - began[0]:.1f} s' if began and played and ended else ear)
        print(ear, *log, sep='\n  ')
print(json.dumps({'ok': not bad, 'problems': bad}, indent=1)); sys.exit(1 if bad else 0)
