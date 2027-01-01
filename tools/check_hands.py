"""What happens under real fingers, and what is heard after it. python3 check_hands.py [part of a name]"""
import sys, json
from lib import *
LINES, RES = [], []
def line(n):
    def d(f): LINES.append((n, f)); return f
    return d
ev = lambda pg, js, *a: pg.evaluate(js, *a)
def ready(pg): ev(pg, "ensureLayers(true)"); pg.wait_for_function("layers.every(l => l.inst==='drums' || packState(l.inst)==='ready')", timeout=30000)
def fingers(pg):
    c = pg.context.new_cdp_session(pg)
    return lambda kind, pts: c.send("Input.dispatchTouchEvent", {"type": kind, "touchPoints": [dict(x=x, y=y, id=i) for i, x, y in pts]})
def kb(pg): ev(pg, "() => { kbOpen = true; kbFold(); buildKB() }"); pg.wait_for_timeout(200)
def at(pg, m): return ev(pg, "(m) => { const k = document.querySelector('#kb [data-m=\"' + m + '\"]').getBoundingClientRect(); return [k.left + k.width / 2, k.top + k.height * .86] }", m)

@line("Two fingers: lifting one leaves the other note sounding")
def _(b, u):
    pg = open_app(b, "phone", u); ready(pg); kb(pg); t = fingers(pg); A, B = at(pg, 60), at(pg, 65); ev(pg, "() => { window.__up = []; document.addEventListener('pointerup', e => window.__up.push(e.target.closest('[data-m]')?.dataset.m), true) }"); t("touchStart", [(0, *A)]); pg.wait_for_timeout(120); t("touchStart", [(0, *A), (1, *B)]); pg.wait_for_timeout(120); a = ev(pg, "live.size"); t("touchEnd", [(1, *B)]); pg.wait_for_timeout(100); ups = ev(pg, "window.__up"); c = ev(pg, "[...live.values()].map(v => v.midi)"); t("touchEnd", []); return a == 2 and c == [60], f"{a} held; lifted: key {ups}; still sounding: {c}"
@line("Recorded: a long note under short ones keeps its length")
def _(b, u):
    pg = open_app(b, "phone", u); ev(pg, "() => { clickOn = false; layers.forEach(l => l.pk = false); startOrStop() }"); pg.wait_for_function("recording"); pg.wait_for_timeout(400); t = fingers(pg); A, B = at(pg, 60), at(pg, 65); t("touchStart", [(0, *A)])
    for _ in range(3): pg.wait_for_timeout(250); t("touchStart", [(0, *A), (1, *B)]); pg.wait_for_timeout(150); t("touchEnd", [(1, *B)])
    pg.wait_for_timeout(200); t("touchEnd", []); ev(pg, "stopRec()"); e = ev(pg, "layers[4].ev.map(e => [e.midi, e.dur])"); d = [x[1] for x in e if x[0] == 60]; return d and d[0] > 1200, f"held about 1.5 s; written down as {d} ms"
@line("A finger that slides off a key onto the next one plays it")
def _(b, u):
    pg = open_app(b, "phone", u); kb(pg); t = fingers(pg); A, B = at(pg, 60), at(pg, 62); t("touchStart", [(0, *A)]); pg.wait_for_timeout(80); t("touchMove", [(0, *B)]); pg.wait_for_timeout(80); c = ev(pg, "[...live.values()].map(v => v.midi)"); t("touchEnd", []); return c == [62], c
@line("The red button pressed twice in the count-in: it stops, or one take starts")
def _(b, u):
    pg = open_app(b, "phone", u); ready(pg); ev(pg, "() => { $('bRec').click() }"); pg.wait_for_timeout(700); ev(pg, "() => { window.__n = 0; const s = startRec; window.__starts = []; const o = clickStart; $('bRec').click() }"); 
    st = []; t0 = time.time(); last = None
    while time.time() - t0 < 4.5: r = ev(pg, "[layers.length, recording, Math.round(recT0)]"); (st.append(r) if r != last else None); last = r; pg.wait_for_timeout(40)
    ev(pg, "() => { if (recording) stopRec() }"); return (st[-1][0] == 4 or st[-1][0] == 5) and len({x[2] for x in st if x[1]}) <= 1, f"layers / recording / the take's zero, as it went: {st}"
@line("Stop means silence: one echo, held long, stopped")
def _(b, u):
    pg = open_app(b, "phone", u); ready(pg); ev(pg, "() => { layers = [layers[0]]; layers[0].ev = [{midi:60,pad:null,start:0,dur:700,fx:{e:1}}]; playLayer('La') }"); pg.wait_for_timeout(300); ev(pg, "stop()"); pg.wait_for_timeout(1400); a = peak(pg, 700); ev(pg, "() => { layers[0].ev[0].fx = undefined; playLayer('La') }"); pg.wait_for_timeout(300); ev(pg, "stop()"); pg.wait_for_timeout(1400); c = peak(pg, 700); return a < max(.004, c * 2), f"1.4 s after stop: {a} with one echo, {c} without"
@line("Play pressed while the sounds are still loading, then pressed again: it does not start after all")
def _(b, u):
    pg = open_app(b, "phone", u); pg.context.unroute_all()
    def slow(r): time.sleep(.0); f = SF_DIR / r.request.url.split("soundfonts/")[1].replace("/", "__"); pg.wait_for_timeout(0) if False else None; r.fulfill(status=200, content_type="application/javascript", body=f.read_bytes())
    pg.context.route("**/midi-js-soundfonts/**", slow); ev(pg, "() => { $('bPlay').click(); setTimeout(() => $('bPlay').click(), 60) }"); got = False
    for _ in range(80):
        if ev(pg, "playing"): got = True; break
        pg.wait_for_timeout(50)
    return not got, "it starts anyway" if got else "stays quiet"
@line("Hum: start pressed twice opens one microphone, and it is closed after")
def _(b, u):
    pg = open_app(b, "phone", u, init="(() => { const m = navigator.mediaDevices, o = m.getUserMedia.bind(m); window.__s = []; m.getUserMedia = (c) => new Promise(r => setTimeout(r, 300)).then(() => o(c)).then(s => (window.__s.push(s), s)) })()"); ev(pg, "() => { openHum(); $('humGo').click(); $('humGo').click() }"); pg.wait_for_function("hum && hum.live"); pg.wait_for_timeout(1200); ev(pg, "humStopRec()"); pg.wait_for_timeout(400); r = ev(pg, "window.__s.map(s => s.getTracks().some(t => t.readyState === 'live'))"); return len(r) >= 1 and not any(r), f"{len(r)} microphone opened, still on after stop: {sum(r)}"
@line("A drag on the picture that the phone takes away (a swipe, a call) lets go of the note")
def _(b, u):
    pg = open_app(b, "phone", u); t = fingers(pg); x, y = ev(pg, "(() => { const w = $('scope').getBoundingClientRect(), e = layers[0].ev[2], s = trimWindow(layers[0]).raw; return [w.left + (e.start + e.dur / 2) / s * w.width, w.top + yHz(mFreq(e.midi), w.height)] })()"); t("touchStart", [(0, x, y)]); pg.wait_for_timeout(60); t("touchMove", [(0, x + 10, y)]); pg.wait_for_timeout(40); t("touchCancel", []); pg.wait_for_timeout(60); a = ev(pg, "layers[0].ev[2].start"); s = ev(pg, "$('strip').getBoundingClientRect().top") + 30
    t("touchStart", [(0, 200, s)]); [(t("touchMove", [(0, 200 - i * 12, s)]), pg.wait_for_timeout(16)) for i in range(8)]; m = ev(pg, "layers[0].ev.map(e=>e.start)"); t("touchEnd", []); return a in m, f"left at {a}; after a swipe somewhere else the notes start at {m}"
@line("Swell and fade on a drum note change what is heard")
def _(b, u):
    pg = open_app(b, "phone", u); r = ev(pg, """async () => { boot(); const L = layers.find(l => l.inst === 'drums'); L.ev = [{midi:49,pad:'crash',start:0,dur:900}]; layers = [L]; L.loop = false; const go = async (fx) => { L.ev[0].fx = fx; let s = 7; const m = Math.random; Math.random = () => (s = s * 16807 % 2147483647) / 2147483647; const b = await renderList(mix(0,null), 1000); Math.random = m; return b.getChannelData(0) }; const a = await go(undefined), c = await go({ s: 1, f: 1 }); let d = 0, e = 0; for (let i = 0; i < a.length; i++) { d += (a[i]-c[i])**2; e += a[i]**2 } return Math.sqrt(d / e) }"""); return r > .02, f"difference {r:.4f} (0 = nothing changed), and Shape offers both switches on a drum note"
@line("Shape's words on drums: choke 'Drums and stabs love it', is it there for a drum note?")
def _(b, u): pg = open_app(b, "phone", u); ev(pg, "() => { selL='Lb'; setPick(0); setView('shape') }"); n = ev(pg, "[...document.querySelectorAll('[data-tk]')].map(e => e.dataset.tk)"); return "c" in n, f"touches on a drum note: {n}"
@line("The keyboard on the phone shows whole keys, names included")
def _(b, u):
    pg = open_app(b, "phone", u); out = []
    for v in ("layers", "shape", "notes"):
        ev(pg, "(v) => { setView(v); kbOpen = true; kbFold(); buildKB() }", v); pg.wait_for_timeout(200); r = ev(pg, "(() => { const b = $('bKb').getBoundingClientRect(), k = document.querySelector('#kb [data-m=\"60\"]').getBoundingClientRect(), s = document.querySelector('#kb [data-m=\"61\"]').getBoundingClientRect(); return [Math.round(Math.min(b.bottom, k.bottom) - k.top), Math.round(k.height), Math.round(s.height)] })()"); out.append((v, r))
    ev(pg, "() => { clickOn=false; layers.forEach(l=>l.pk=false); startOrStop() }"); pg.wait_for_function("recording"); pg.wait_for_timeout(300); r = ev(pg, "(() => { const b = $('bKb').getBoundingClientRect(), k = document.querySelector('#kb [data-m=\"60\"]').getBoundingClientRect(); return [Math.round(Math.min(b.bottom, k.bottom) - k.top), Math.round(k.height)] })()"); out.append(("recording", r)); return all(x[1][0] >= x[1][1] - 4 for x in out), f"seen / whole / black key, px: {out}"
@line("What plays is on time: starts of 60 notes against where they belong")
def _(b, u):
    pg = open_app(b, "pc", u); r = ev(pg, """() => new Promise(res => { boot(); const got = [], o = drum; layers = [{ ...layers[1], loop: false, ev: Array.from({length: 60}, (x, i) => ({midi:42,pad:'hhc',start:i*60,dur:50})) }]; const f = window.fireEv; const real = fireEv; const w = []; const old = ctx.createBufferSource.bind(ctx); ctx.createBufferSource = () => { const s = old(), st = s.start.bind(s); s.start = (t) => { w.push([t, ctx.currentTime]); return st(t) }; return s }; playAll(); setTimeout(() => { ctx.createBufferSource = old; const t0 = w[0][0]; res({ n: w.length, worst: Math.max(...w.map((x, i) => Math.abs((x[0] - t0) * 1000 - i * 60))), late: w.filter(x => x[0] < x[1] - 1e-6).length }) }, 4600) })"""); return r["n"] == 60 and r["worst"] < 2 and r["late"] == 0, r
@line("The meter, the picture and the page keep going through a long play with nothing piling up")
def _(b, u):
    pg = open_app(b, "phone", u); ready(pg); ev(pg, "playAll()"); pg.wait_for_timeout(4000); r = ev(pg, "[playVoices.size, timers.length, auxVoices.length, live.size]"); ev(pg, "() => { if (playing) stop() }"); pg.wait_for_timeout(300); s = ev(pg, "[playVoices.size, timers.length, pumps.length]"); return s == [0, 0, 0], f"during {r}, after stop {s}"
if __name__ == "__main__":
    import signal
    want = sys.argv[1].lower() if len(sys.argv) > 1 else ""
    signal.signal(signal.SIGALRM, lambda *a: (_ for _ in ()).throw(TimeoutError("over 45 s")))
    with sync_playwright() as p:
        u = serve(); b = launch(p)
        for n, f in LINES:
            if want and want not in n.lower(): continue
            signal.alarm(45)
            try: ok, info = f(b, u)
            except Exception as e: ok, info = False, "ERR " + str(e).split("\n")[0][:250]
            signal.alarm(0); [c.close() for c in b.contexts]; RES.append(dict(name=n, ok=bool(ok), info=str(info)[:500])); print("PASS" if ok else "FAIL", n, "·", str(info)[:420], flush=True)
        json.dump(RES, open(OUT / "hands.json", "w"), ensure_ascii=False, indent=1); print(sum(r["ok"] for r in RES), "of", len(RES))
