# Offline check of the map popup heart + red pin outline, using a tiny stand-in for Leaflet (the real one needs the internet).
import sys
from playwright.sync_api import sync_playwright
STUB = """
// A tiny stand-in for MapLibre GL JS (the real one needs the internet). It records what the app asks for.
window.maplibregl = (() => {
  class Popup { constructor(o) { this.o = o; this.html = ''; this.open = false; this.h = {}; }
    setHTML(h) { this.html = h; return this; } isOpen() { return this.open; } on(e, f) { this.h[e] = f; return this; } }
  class Marker { constructor(o) { this.el = o.element; this.p = null; }
    setLngLat(ll) { this.ll = ll; return this; } setPopup(p) { this.p = p; return this; } getPopup() { return this.p; }
    addTo(m) { window.__markers = window.__markers || []; window.__markers.push(this); this.map = m; return this; }
    remove() { window.__markers = (window.__markers || []).filter((x) => x !== this); return this; }
    togglePopup() { const p = this.p; p.open = !p.open; if (p.open) { if (p.h.open) p.h.open(); let b = document.getElementById('stubpop'); if (!b) { b = document.createElement('div'); b.id = 'stubpop'; document.body.appendChild(b); } b.innerHTML = p.html; } else { const b = document.getElementById('stubpop'); if (b) b.innerHTML = ''; } return this; } }
  class Map { constructor(o) { window.__map = this; this.o = o; this.h = {}; this.jumps = []; } on(e, f) { this.h[e] = f; if (e === 'load') setTimeout(f, 0); return this; }
    addControl() {} fitBounds() {} jumpTo(o) { this.jumps.push(o); } remove() {} }
  return { Map, Marker, Popup, NavigationControl: function () {}, LngLatBounds: function () { this.extend = () => this; } };
})();
"""
B = 'http://localhost:8123/'
fails = []
def check(n, c):
    print(('ok   ' if c else 'FAIL ') + n)
    if not c: fails.append(n)
with sync_playwright() as p:
    br = p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox'])
    pg = br.new_context(viewport={'width': 390, 'height': 780}).new_page()
    errs = []
    pg.on('pageerror', lambda e: errs.append(str(e)))
    pg.route('**/maplibre-gl.js', lambda r: r.fulfill(content_type='application/javascript', body=STUB))
    pg.route('**/maplibre-gl.css', lambda r: r.fulfill(content_type='text/css', body=''))
    pg.goto(B + 'index.html'); pg.wait_for_selector('.deal')
    pg.click('[data-tab=map]'); pg.wait_for_timeout(800)
    pins = lambda: pg.evaluate("()=>(window.__markers||[]).filter(m=>m.el.classList.contains('lh-pin')).map(m=>m.el.innerHTML.includes('#e11d48'))")
    check('pins start white', pins() and not any(pins()))
    pg.evaluate("()=>window.__markers.find(m=>m.p&&m.el.classList.contains('lh-pin')).togglePopup()")
    check('popup has a heart per deal', pg.locator('#stubpop [data-popheart]').count() >= 1)
    first = pg.locator('#stubpop [data-popheart]').first; did = first.get_attribute('data-popheart')
    first.click(); pg.wait_for_timeout(600)
    check('pin outline turns red', any(pins()))
    check('popup heart now red', pg.locator('#stubpop [data-popheart="%s"].on' % did).count() == 1)
    pg.locator('#stubpop [data-popheart="%s"]' % did).click(); pg.wait_for_timeout(600)
    check('second tap: outline back to white', not any(pins()))
    check('popup heart unfilled again', pg.locator('#stubpop [data-popheart="%s"].on' % did).count() == 0)
    pg.locator('#stubpop [data-popheart="%s"]' % did).click(); pg.wait_for_timeout(600)
    pg.locator('#stubpop [data-popdeal="%s"]' % did).click(); pg.wait_for_timeout(500)
    check('tapping a saved deal in the popup opens the pass', pg.locator('.sheet .code, .sheet .pass').count() >= 1)
    pg.route('**/api.zippopotam.us/**',lambda r: r.fulfill(status=200,content_type='application/json',body='{"places":[{"place name":"Testville","latitude":"40.7128","longitude":"-74.0060"}]}'))
    pg.keyboard.press('Escape'); pg.wait_for_timeout(500); pg.click('#locBtn'); pg.wait_for_selector('#zipForm'); pg.fill('#zip','10001'); pg.click('#zipGo'); pg.wait_for_selector('#zipForm',state='detached'); pg.wait_for_timeout(700)
    c=pg.evaluate("()=>{const m=window.__map;const j=m.jumps.length?m.jumps[m.jumps.length-1].center:m.o.center;return j}")
    check('map is centred on the ZIP point',abs(c[1]-40.7128)<1e-6 and abs(c[0]+74.0060)<1e-6)
    check('you-are-here dot is drawn',pg.evaluate("()=>(window.__markers||[]).some(m=>m.el.title==='You are here')"))
    br.close()
print('page errors:', errs[:3]); check('no page errors', not errs)
sys.exit(1 if fails else 0)
