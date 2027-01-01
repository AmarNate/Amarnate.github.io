"""What the cold review of α1.4 found, each with its own line, so it can't come back.
SF_DIR=<recordings> python3 tools/check_review.py"""
import sys
from lib import *
COUNT = r"""() => { if (window.__n) return; window.__n = new Set(); for (const C of [AudioBufferSourceNode, OscillatorNode, ConstantSourceNode]) { const s = C.prototype.start;
  C.prototype.start = function (...a) { if (this.context === ctx) { __n.add(this); this.addEventListener('ended', () => __n.delete(this)) } return s.apply(this, a) } } }"""
ok = []
def line(good, what, got): ok.append(good); print(("PASS  " if good else "FAIL  ") + what + "   " + str(got), flush=True)
with sync_playwright() as p:
    u = serve(); b = launch(p); pg = open_app(b, "pc", u, seed=False); e = pg.evaluate
    e("async () => { boot(); await ctx.resume(); for (const i of ['aah', 'piano', 'timpani']) await ensure(i, true) }"); e(COUNT)
    def left(js, wait): e("() => __n.clear()"); e(js); pg.wait_for_timeout(wait); return e("__n.size")
    S = "{...DB.SHAPE0}"
    n = left(f"() => {{ const v = voice('aah', 60, {S}, {{e:.8}}, .4, .3); releaseAt(v, ctx.currentTime + .4) }}", 4500); line(n == 0, "1 repeats on a held sound end with the note", f"{n} still running")
    n = left(f"() => {{ const v = voice('piano', 60, {S}, {{e:.8, b:.5, v:.5}}, .4, .3); releaseAt(v, ctx.currentTime + .4) }}", 4500); line(n == 0, "6 what moves the pitch of a repeat ends too", f"{n} still running")
    n = left(f"() => drum('hhc', {S}, .3)", 700); line(n == 0, "5 a hat is over when it is over", f"{n} still running")
    n = left(f"() => drum('kick', {{...DB.SHAPE0, harm: 1}}, .3, 0, {{r:1}}, 2)", 2900); line(n == 0, "5 strokes of a roll leave as they end", f"{n} still running")
    for i, sh in (("piano", "{...DB.SHAPE0, len: 1}"), ("aah", S)):
        pk = e(f"""async () => {{ const a = ctx.createAnalyser(); a.fftSize = 2048; master.connect(a); const v = voice('{i}', 60, {sh}, null, 1, 1, null, ctx.currentTime + .2); setTimeout(() => release(v), 40); let m = 0; const d = new Float32Array(2048), t = performance.now(); while (performance.now() - t < 900) {{ a.getFloatTimeDomainData(d); for (const x of d) m = Math.max(m, Math.abs(x)); await new Promise(r => setTimeout(r, 20)) }} master.disconnect(a); return m }}""")
        line(pk < .001, f"2 stop also stops {i} that was booked and not heard yet", round(pk, 5))
    old = pathlib.Path(sys.argv[1]) if len(sys.argv) > 1 else None
    r = e("""() => { layers = ['piano','whistle','timpani','drums'].map(inst => ({ ...blankLayer(), inst, vol: .5, ev: [{ midi: 60, pad: inst === 'drums' ? 'kick' : null, start: 0, dur: 300 }] })); const a = pack(), b = unpack(a).projects[0].st.layers.map(l => l.vol), o = JSON.parse(decodeURIComponent(escape(atob(a.split('|')[1]))));
      const back = []; let cur = o; for (let k = 0; k < 4; k++) { cur = JSON.parse(JSON.stringify(cur)); cur.v = 10; cur.pj[0].layers.forEach(l => { delete l.lv; l.g = Math.round(l.g * 100) / 100 }); const u = unpack('SCR11|' + btoa(unescape(encodeURIComponent(JSON.stringify(cur))))); back.push(u.projects[0].st.layers.map(l => +l.vol.toFixed(2))); layers = u.projects[0].st.layers; cur = JSON.parse(decodeURIComponent(escape(atob(pack().split('|')[1])))) } return [b, back] }""")
    line(r[0] == [.5] * 4 and max(abs(x - y) for x, y in zip(r[1][0], r[1][3])) <= .03, "3 a sketch that goes to an old Scribe and back, four times, keeps its loudness", r)
    r = e("""() => { layers = [{ ...blankLayer(), id: 'La', inst: 'aah', ev: [{ midi: 60, pad: null, start: 0, dur: 300, fx: { b: .6, s: .5 } }, { midi: 62, pad: null, start: 400, dur: 300, fx: { b: -.6, v: .4, vr: .5 } }] }]; selL = 'La'; setView('shape'); setPick(0); selNs = [0, 1]; paint(); const go = (k, v) => { const i = document.querySelector(`[data-fx=${k}]`); i.value = v; i.dispatchEvent(new Event('input', { bubbles: true })) }; go('b', 30); go('s', 90); return layers[0].ev.map(e => e.fx) }""")
    line(r[0]["b"] == .3 and r[1]["b"] == -.3 and not r[1].get("s"), "4 one slider on two notes keeps each one's own direction and touches", r)
    r = e("""() => { const sh = { ...DB.SHAPE0, ...STAMPS[1].s, ...STAMPS[2].s, st: [1, 2] }, c = cleanSh(sh), on = stampOn(c, 6), off = stampOff(on, 2), one = stampOff(c, 1), K = Object.keys(DB.SHAPE0); return [K.every(k => Math.abs(off[k] - sh[k]) < 1e-9), K.every(k => Math.abs(one[k] - (STAMPS[1].s[k] ?? DB.SHAPE0[k])) < 1e-9), on.room > sh.room, cleanSh(JSON.parse(JSON.stringify(on))).old] }""")
    line(r == [True, True, True, 2], "9 stamps from an old sketch stay as they sounded", r)
    r = e("""() => { const l = { sh: { ...stampSet({ ...DB.SHAPE0 }, 'bite', .9), at: { bite: 0 } } }, e = { sh: { ...DB.SHAPE0, ...STAMPS[1].s, bite: .3, st: [1], you: { bite: .3 } } }; return [noteSh(l, e).at, stampOn(noteSh(l, e), 3).bite] }""")
    line(r[0] == {} and r[1] < .35, "8 a note's own shape never borrows from the layer's", r)
    pk = e("""async () => { const a = ctx.createAnalyser(); a.fftSize = 2048; master.connect(a); hearNote({ inst: 'drums', sh: { ...DB.SHAPE0 }, vol: 1 }, { pad: 'snare', midi: 38, dur: 3000, fx: { r: 1 } }); await new Promise(r => setTimeout(r, 300)); stop(); await new Promise(r => setTimeout(r, 1200)); const d = new Float32Array(2048); a.getFloatTimeDomainData(d); return Math.max(...d.map(Math.abs)) }""")
    line(pk < .01, "10 a roll heard from the panel stops with stop", round(pk, 4))
    t = e("""async () => { const t = performance.now(), L = []; for (let i = 0; i < 400; i++) L.push({ inst: 'piano', midi: 48 + i % 30, start: i * 100, dur: 300, sh: { ...DB.SHAPE0 }, vol: 1, lay: 'a' }); await renderList(L, 40000); return Math.round(performance.now() - t) }""")
    print(f"      11 four hundred piano notes written in {t} ms")
    print(f"\n{sum(ok)} of {len(ok)} pass"); b.close()
sys.exit(0 if all(ok) else 1)
