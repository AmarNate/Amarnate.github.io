"""Does this build sound like the one before it? Two builds are opened, the same sketch goes in, the mix is written into a
file by each, and every sample is compared.   python3 check_same_sound.py /path/to/the/build/before
The sketch wears every slider and every touch, on recorded sounds and on the drums."""
import sys, json, hashlib, base64
from lib import *
MAKE = r"""() => { let i = 0; const T = [{v:.6,vr:.4},{s:.6},{f:.6},{b:.8},{b:-.8},{t:1},{r:1,rr:.5,rb:.5,rg:.5},{w:.8,wr:.4},{wa:.8},{st:.6},{sl:.8},{h:1},{c:.5},{e:.7}];
  const L = ['piano','aah','bass','cgrand'].map((inst, k) => ({ ...blankLayer(), id: 'L' + k, inst, sh: { ...DB.SHAPE0, len: .4 + k * .1 }, vol: .5 + k * .1, even: k === 1 ? .5 : 0, loop: k === 2, ev: T.map((fx, n) => ({ midi: 48 + (n * 5 + k * 3) % 24, pad: null, start: n * 330 + k * 40, dur: 240 + n * 20, fx })) }));
  DB.SLIDERS.forEach((s, n) => { const e = L[n % 4].ev[n % 14]; e.sh = { ...DB.SHAPE0, [s.k]: .35 + n * .04 } }); L[0].ev[3].sh = stampOn(stampOn({ ...DB.SHAPE0 }, 3), 7); L[1].sh = stampSet(stampOn(L[1].sh, 5), 'room', .66);
  L.push({ ...blankLayer(), id: 'L9', inst: 'drums', loop: true, trimIn: 40, trimOut: 1840, ev: DB.PADS.map((p, n) => ({ midi: p.m, pad: p.id, start: 60 + n * 220, dur: 130 })) });
  layers = L; joins = [{ from: 'L0', to: 'L1', kind: 'hall' }]; song = [{ id: 'b1', lay: 'L9', bar: 0, reps: 2 }, { id: 'b2', lay: 'L0', bar: 1, reps: 1 }]; bpm = 117; notepad = 'TaTa'; return pack() }"""
PLAY = r"""async (code) => { adopt(unpack(code), 'x'); boot(); await ensureLayers(true); const out = []; for (const l of [applyJoins(mix(0, null)), activeMix()]) { let s = 7; const mr = Math.random; Math.random = () => (s = s * 16807 % 2147483647) / 2147483647; const b = await renderList(l, 6500); Math.random = mr; const d = b.getChannelData(0), a = new Int16Array(d.length); for (let i = 0; i < d.length; i++) a[i] = Math.max(-32768, Math.min(32767, Math.round(d[i] * 32767))); let t = ''; const u = new Uint8Array(a.buffer); for (let i = 0; i < u.length; i += 32768) t += String.fromCharCode(...u.subarray(i, i + 32768)); out.push(btoa(t)) } return [out, pack()] }"""
def inside(code): return json.loads(base64.b64decode(code.split("|", 1)[1]).decode("latin-1").encode("latin-1").decode("utf-8"))
def compare(a, b, at, added):
    """what the old code held and the new one does not, by address; keys that are only in the new one are collected"""
    if isinstance(a, dict) and isinstance(b, dict):
        added += [k for k in b if k not in a]
        return [y for k in a for y in (compare(a[k], b[k], f"{at}.{k}", added) if k in b else [f"{at}.{k} gone"])]
    if isinstance(a, list) and isinstance(b, list) and len(a) == len(b): return [y for i, x in enumerate(a) for y in compare(x, b[i], f"{at}[{i}]", added)]
    return [] if a == b or at == ".v" else [f"{at}: {str(a)[:40]} -> {str(b)[:40]}"]
if __name__ == "__main__":
    import numpy as np
    old = pathlib.Path(sys.argv[1]); r = []
    with sync_playwright() as p:
        b = launch(p); code = None
        for folder in (old, old, ROOT):
            pg = open_app(b, "pc", serve(folder), seed=False); pg.evaluate("() => { layers = [] }"); code = code or pg.evaluate(MAKE); x = pg.evaluate(PLAY, code)
            r.append(([np.frombuffer(base64.b64decode(a), "<i2").astype(float) for a in x[0]], x[1], pg.title())); pg.context.close()
    db = lambda a, c: round(20 * np.log10(max(1e-9, np.sqrt(((a - c) ** 2).mean()) / np.sqrt((a ** 2).mean()))), 1)
    for i, n in enumerate(("the sketch", "the song")):
        base, new = db(r[0][0][i], r[1][0][i]), db(r[0][0][i], r[2][0][i]); print("PASS" if new <= max(base + 3, -80) else "FAIL", f"{n}: {r[2][2]} against {r[0][2]} {new} dB; the old build against itself {base} dB")
    was, now = inside(r[0][1]), inside(r[2][1]); added = []
    lost = compare(was, now, "", added); print("PASS" if not lost else "FAIL", "the track code it writes keeps everything the old one held; added:", sorted(set(added)), lost[:6])
