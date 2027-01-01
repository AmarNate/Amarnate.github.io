"""Helpers for every Scribe check. The app is opened from this folder, the sounds come from a local copy of the
recordings (get them once with tools/get_sounds.py) so nothing waits on the network and every run hears the same thing."""
import functools, http.server, json, os, pathlib, tempfile, threading, time
from playwright.sync_api import sync_playwright
ROOT = pathlib.Path(os.environ.get("SCRIBE", pathlib.Path(__file__).resolve().parent.parent))
SF_DIR = pathlib.Path(os.environ.get("SF_DIR", pathlib.Path(tempfile.gettempdir()) / "scribe_sounds"))
OUT = pathlib.Path(os.environ.get("OUT", pathlib.Path(tempfile.gettempdir()) / "scribe_checks")); OUT.mkdir(exist_ok=True, parents=True)
SIZES = {"phone": dict(viewport=dict(width=402, height=718), device_scale_factor=3, is_mobile=True, has_touch=True,
            user_agent="Mozilla/5.0 (iPhone; CPU iPhone OS 26_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) CriOS/140.0 Mobile/15E148 Safari/604.1"),
         "home": dict(viewport=dict(width=402, height=874), device_scale_factor=3, is_mobile=True, has_touch=True),
         "side": dict(viewport=dict(width=874, height=402), device_scale_factor=3, is_mobile=True, has_touch=True),
         "pc": dict(viewport=dict(width=1904, height=901)), "pc2": dict(viewport=dict(width=1729, height=927))}

class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
def serve(folder=ROOT):
    s = http.server.ThreadingHTTPServer(("127.0.0.1", 0), functools.partial(Quiet, directory=str(folder)))
    threading.Thread(target=s.serve_forever, daemon=True).start()
    return f"http://127.0.0.1:{s.server_address[1]}/"

def launch(p, extra=()):
    return p.chromium.launch(channel="chrome", args=["--autoplay-policy=no-user-gesture-required", "--use-angle=swiftshader",
        "--use-fake-ui-for-media-stream", "--use-fake-device-for-media-stream", *extra])

def route_sounds(ctx, online=True):
    def h(r):
        u = r.request.url
        f = SF_DIR / u.split("soundfonts/")[1].replace("/", "__")
        if online and f.exists(): r.fulfill(status=200, content_type="application/javascript", body=f.read_bytes())
        else: r.abort()
    ctx.route("**/midi-js-soundfonts/**", h)

SEED = r"""() => {
  const n = (m, s, d, x) => ({ midi: m, pad: null, start: s, dur: d, ...(x || {}) });
  const pd = (id, s) => ({ midi: DB.PADS.find((p) => p.id === id).m, pad: id, start: s, dur: 130 });
  const L = (id, inst, ev, o) => ({ id, inst, sh: { ...DB.SHAPE0 }, loop: false, mute: false, trimIn: 0, trimOut: null, vol: 1, even: 0, pk: true, ev, ...(o || {}) });
  return { layers: [
    L("La", "piano", [60, 62, 64, 67, 65, 64].map((m, i) => n(m, 100 + i * 500 + (i % 3) * 13, 420 - i * 20))),
    L("Lb", "drums", ["kick", "hhc", "snare", "hhc", "kick", "hhc", "snare", "hhc"].map((d, i) => pd(d, i * 469 + (i % 2) * 9)), { loop: true }),
    L("Lc", "bass", [n(36, 0, 900), n(36, 937, 420), n(43, 1875, 1400)], { loop: true }),
    L("Ld", "aah", [n(60, 0, 1500), n(64, 1800, 1700)]) ],
    song: [], bpm: 128, anchorId: "Lb", joins: [], notepad: "TaTa M-m" } }"""

def open_app(b, size, url, seed=True, tour=False, online=True, storage=None, init=None, **kw):
    ctx = b.new_context(**SIZES[size], accept_downloads=True, **({"storage_state": storage} if storage else {}), **kw)
    route_sounds(ctx, online)
    if not tour: ctx.add_init_script("try{localStorage.setItem('scribe.v6.tour','1')}catch(e){}")
    if init: ctx.add_init_script(init)
    try: ctx.grant_permissions(["clipboard-read", "clipboard-write", "microphone"])
    except Exception: pass
    pg = ctx.new_page(); pg.errors = []
    pg.on("pageerror", lambda e: pg.errors.append(str(e)[:200]))
    pg.goto(url + "index.html"); pg.wait_for_timeout(350)
    if seed: reseed(pg)
    return pg

def reseed(pg, view="layers", sel="La"):
    pg.evaluate("""([mk, v, sel]) => { if (playing) stop(); if (recording) stopRec(); closeSheet(); if (tour.on) endTour(false);
      const st = eval('(' + mk + ')()'); projects = [{ id: 'P1', name: 'Project 1', data: st }]; fragName = 'sketch'; shape = { ...DB.SHAPE0 };
      inst = 'piano'; octave = 4; rate = 1; $('bHalf').classList.remove('on'); clickOn = true; barSnap = true; fitKeys = true; pickMore = false; poolOpen = false;
      loadProj(0); selL = sel; kbOpen = false; recKb = false; collapsed = { Lay: false, Kb: false }; applyCollapse(); buildKB(); songSnap = true; songBW = 48; panelScroll = {};
      Object.keys(folds).forEach(k => folds[k] = true); byHand = v === 'lanes'; layOpen = true; selArr = null; setView(v === 'lanes' ? 'song' : v); renderStrip(); paint(); save(); }""", [SEED, view, sel])

def reach(pg, sel):
    """on the phone one room is open at a time, and an open layer covers the strings: goes to where the control is"""
    if pg.locator(sel + ":visible").count() or not pg.locator(sel).count() and not pg.locator(".rname:visible").count(): return
    for i in range(pg.locator("#panel .rname:visible").count()):
        pg.locator("#panel .rname:visible").nth(i).click(); pg.wait_for_timeout(30)
        if pg.locator(sel + ":visible").count(): return
    if pg.locator(sel).count() and pg.evaluate("document.body.dataset.show") == "tools": pg.evaluate("toList()"); pg.wait_for_timeout(40)
def tap(pg, sel, n=0, **k):
    reach(pg, sel); l = pg.locator(sel + ":visible").nth(n); l.scroll_into_view_if_needed(timeout=3000); l.click(timeout=3000, **k); pg.wait_for_timeout(60)
def slide(pg, sel, frac):
    """a real press on the slider at that part of its length, kept off the very ends"""
    reach(pg, sel); l = pg.locator(sel + ":visible").first; l.scroll_into_view_if_needed(timeout=3000); r = l.bounding_box()
    pg.mouse.move(r["x"] + r["width"] * .5, r["y"] + r["height"] / 2); pg.mouse.down()
    pg.mouse.move(r["x"] + 6 + (r["width"] - 12) * frac, r["y"] + r["height"] / 2, steps=4); pg.mouse.up(); pg.wait_for_timeout(60)
def toast(pg): return pg.evaluate("$('toast').classList.contains('show') ? $('toast').textContent : ''")
def peak(pg, ms=400):
    """the loudest moment the app's own meter hears in this stretch"""
    return pg.evaluate("""(ms) => new Promise(r => { if (!ana) return r(0); const a = new Float32Array(ana.fftSize); let m = 0; const t0 = performance.now();
      const k = () => { ana.getFloatTimeDomainData(a); for (const v of a) if (Math.abs(v) > m) m = Math.abs(v); performance.now() - t0 < ms ? setTimeout(k, 20) : r(+m.toFixed(4)) }; k() })""", ms)
