"""Tests the website build (site/) the way a phone uses it: installable, and opens with no signal. Map services are faked."""
import datetime, functools, http.server, json, os, sys, threading
os.chdir(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))
from playwright.sync_api import sync_playwright
fail = []; ok = lambda b, s: (print(('ok   ' if b else 'FAIL ') + s), b or fail.append(s))
class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
def serve():
    s = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(Quiet, directory='site')); threading.Thread(target=s.serve_forever, daemon=True).start(); return s
srv = serve(); url = f'http://127.0.0.1:{srv.server_port}/'
H = {'Access-Control-Allow-Origin': '*'}
co = [[78.48 - i * .002, 17.38 - i * .0078] for i in range(200)]
route = {'code': 'Ok', 'routes': [{'distance': 175000, 'duration': 9000, 'geometry': {'coordinates': co}, 'legs': [{'annotation': {'duration': [9000 / 199] * 199}}]}]}
with sync_playwright() as p:
    b = p.chromium.launch(channel='chrome'); c = b.new_context(viewport={'width': 402, 'height': 874}, timezone_id='Asia/Kolkata', geolocation={'latitude': 17.385, 'longitude': 78.4867}, permissions=['geolocation'])
    g = c.new_page(); g.clock.install(time=datetime.datetime(2026, 12, 23, 9, 0, tzinfo=datetime.timezone.utc)); errs = []; g.on('pageerror', lambda e: errs.append(str(e))); missing = []; g.on('response', lambda r: r.status == 404 and missing.append(r.url))
    c.route('https://nominatim.openstreetmap.org/**', lambda r: r.fulfill(json=[{'lat': '15.83', 'lon': '78.04', 'display_name': 'Kurnool, India'}], headers=H))
    c.route('https://router.project-osrm.org/**', lambda r: r.fulfill(json=route, headers=H))
    c.route('https://overpass**/**', lambda r: r.fulfill(body=f'node\t1\t{co[100][1]}\t{co[100][0]}\tNoor Masjid\t\t\t\n', headers=H))
    c.route('https://tile.openstreetmap.org/**', lambda r: r.abort())
    g.goto(url); href = lambda s: g.eval_on_selector(s, 'e=>e.href') if g.locator(s).count() else None
    m = g.request.get(href('link[rel=manifest]') or url + 'none'); man = json.loads(m.text()) if m.ok else {}
    ok(man.get('display') == 'standalone' and man.get('name') == 'Sukoon', 'opens full screen from the home screen')
    ok(bool(man.get('icons')) and all(g.request.get(url + i['src']).ok for i in man['icons']), 'every icon in the manifest exists')
    ok(bool(href('link[rel=apple-touch-icon]')) and g.request.get(href('link[rel=apple-touch-icon]')).ok, 'iPhone home screen icon exists')
    ready = g.evaluate("'serviceWorker' in navigator && Promise.race([navigator.serviceWorker.ready.then(() => true), new Promise(r => setTimeout(() => r(false), 4000))])"); ok(ready, 'offline copy is saved')
    g.click('#whereto'); g.fill('#to', 'Kurnool'); g.click('text=Find masjids on the way'); g.wait_for_selector('.leg', timeout=8000); ok(not missing, 'nothing is missing from the site ' + str(missing))
    srv.shutdown(); srv.server_close(); c.set_offline(True)
    try: g.reload(timeout=8000); shown = g.is_visible('text=Your location to Kurnool')
    except Exception as e: shown = False; print('    ', str(e).split('\n')[0])
    ok(shown, 'last journey opens with no signal'); ok(not errs, 'no script errors ' + str(errs)); os.makedirs('out', exist_ok=True); g.screenshot(path='out/site.png')
print('ALL PASS' if not fail else fail); sys.exit(len(fail))
