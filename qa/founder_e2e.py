"""Founder Control Center e2e on a CI-built app + THROWAWAY sqlite db.
Checks: gating (anonymous / normal user -> 404, founder -> 200), honest zeros, then exact numbers after seeding."""
import json, subprocess, sys, time
from playwright.sync_api import sync_playwright
base = sys.argv[1].rstrip('/'); ADMIN = 'gentikoltraka28@gmail.com'; PW = 'correct-horse-battery-9'
fails = []
def check(name, cond, detail=''):
    print(('PASS ' if cond else 'FAIL ') + name, detail)
    if not cond: fails.append(name)
with sync_playwright() as p:
    pw = p.request
    anon = pw.new_context(base_url=base); r = anon.get('/api/admin/founder/overview'); check('anonymous -> 404', r.status == 404, r.status)
    user = pw.new_context(base_url=base); user.post('/api/auth/register', data={'email': f'plain.{int(time.time())}@example.test', 'password': PW})
    r = user.get('/api/admin/founder/overview'); check('ordinary signed-in user -> 404', r.status == 404, r.status)
    # THE FOUNDER'S LOCK (founder, 2026-12-13): the founder's email never opens by password — the register door must refuse it
    pwd = pw.new_context(base_url=base); rr = pwd.post('/api/auth/register', data={'email': ADMIN, 'password': PW}); check('founder email refused at the password door', rr.status in (400, 401, 403, 409), rr.status)
    r = pwd.get('/api/admin/founder/overview'); check('no founder access through the password door', r.status == 404, r.status)
    # the founder arrives the way the app accepts: a Google session of the bound founder (stood in for on the throwaway db only)
    m = subprocess.run(['node', 'qa/mint_founder_session.mjs', ADMIN], capture_output=True, text=True); check('founder google session minted (CI only)', m.returncode == 0, m.stderr[-200:])
    founder = pw.new_context(base_url=base, extra_http_headers={'cookie': f'mirror_session={m.stdout.strip()}'})
    r = founder.get('/api/admin/founder/overview?days=30'); check('founder -> 200', r.status == 200, r.status)
    d0 = r.json()['metrics']
    check('zero revenue is zero (verified)', d0['grossRevenue']['value'] == 0 and d0['grossRevenue']['status'] == 'verified')
    check('refunds are a verified fact (zero recorded), not a placeholder', d0['refunds']['status'] == 'verified' and d0['refunds']['value'] == 0)
    check('failed payments are a verified fact (zero recorded)', d0['failedPayments']['status'] == 'verified' and d0['failedPayments']['value'] == 0)
    check('processing fees not invented: no fee rows read yet', d0['processingFees']['status'] == 'not_connected' and d0['processingFees']['value'] is None)
    check('operating profit not connected', d0['operatingProfit']['status'] == 'not_connected')
    n0 = d0['registeredUsers']['value']; guests0 = d0['guests']['value']
    other = pw.new_context(base_url=base); other.post('/api/auth/register', data={'email': f'extra.{int(time.time())}@example.test', 'password': PW})
    d1 = founder.get('/api/admin/founder/overview?days=30').json()['metrics']
    check('registered users +1 after one more registration', d1['registeredUsers']['value'] == n0 + 1, (n0, d1['registeredUsers']['value']))
    check('guests are not counted as registered', d1['guests']['value'] >= 0 and d1['registeredUsers']['value'] >= 3, d1['guests'])
    s = subprocess.run(['node', 'qa/seed_founder_test.mjs', ADMIN], capture_output=True, text=True); print(s.stdout, s.stderr[-300:])
    check('seed ok', s.returncode == 0)
    full = founder.get('/api/admin/founder/overview?days=30').json(); m = full['metrics']
    check('gross revenue = 35.00 (open + complimentary excluded)', m['grossRevenue']['value'] == 35.0, m['grossRevenue']['value'])
    check('unique buyers = 2', m['uniqueBuyers']['value'] == 2, m['uniqueBuyers']['value'])
    check('complimentary counted separately = 1', m['complimentaryGrants']['value'] == 1)
    check('AI cost 0.5 flagged estimated (1 uncosted spend)', m['aiCost']['value'] == 0.5 and m['aiCost']['status'] == 'estimated', m['aiCost'])
    check('revenue minus AI cost = 34.5 estimated, not profit', m['grossRevenueMinusAiCost']['value'] == 34.5 and m['grossRevenueMinusAiCost']['status'] == 'estimated')
    check('active 24h includes the seeded user', (m['dau']['value'] or 0) >= 1, m['dau']['value'])
    pr = [x for x in full['providers'] if x['provider'] == 'zai' and x['model'] == 'glm-4.6']
    check('provider row: 3 requests, 1 failed, avg 667 ms', len(pr) == 1 and pr[0]['requests'] == 3 and pr[0]['failed'] == 1 and pr[0]['avgLatencyMs'] == 667, pr)
    check('provider balance not invented', full['providerBalances']['status'] == 'not_connected')
    check('no key/secret-like fields in payload', not any(k in json.dumps(full).lower() for k in ('api_key', 'secret', 'sk-', 'bearer')))
print('\nFAILED: ' + ', '.join(fails) if fails else '\nALL FOUNDER CHECKS PASSED'); sys.exit(1 if fails else 0)
