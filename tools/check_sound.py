"""Is it what it is supposed to be? Renders notes through the app's own sound path and measures what comes out.
SF_DIR=<recordings> python3 tools/check_sound.py"""
import base64, sys
import numpy as np
from lib import *
from measure_sounds import cents_off

SR = 44100
RENDER = r"""async ([id, notes, sec]) => {
  boot();
  if (id !== 'drums') { await ensure(id, true); if (packState(id) !== 'ready') return null; }
  const live = { ctx, master, dry, revB, echoB, tailB }, oc = new OfflineAudioContext(1, 44100 * sec, 44100);
  OFF = true; ctx = oc;
  try { buildGraph(1);
    for (const n of notes) fireEv({ inst: id, pad: n.pad, midi: n.midi || 60, sh: { ...DB.SHAPE0, tail: 0, ...n.sh }, fx: n.fx, dur: n.dur, vol: n.vol == null ? 1 : n.vol, from: n.from, lay: null }, n.at || .02, 1);
  } finally { OFF = false; ({ ctx, master, dry, revB, echoB, tailB } = live); }
  const d = (await oc.startRendering()).getChannelData(0), b = new Uint8Array(d.buffer); let s = '';
  for (let i = 0; i < b.length; i += 32768) s += String.fromCharCode(...b.subarray(i, i + 32768));
  return btoa(s); }"""
results = []


def line(ok, what, got):
    results.append(ok)
    print(("PASS  " if ok else "FAIL  ") + what + "   " + str(got), flush=True)


hz = lambda m: 440 * 2 ** ((m - 69) / 12)
db = lambda x: 20 * np.log10(np.sqrt((x ** 2).mean()) + 1e-9)


def track(x, f, win=0.06, hop=0.01):
    """the pitch, moment by moment, in hundredths of a key from f (one wave laid over the next one)"""
    w, out = int(win * SR), []
    for i in range(0, len(x) - 2 * w, int(hop * SR)):
        s = x[i:i + 2 * w]
        lo, hi = int(SR / f / 1.5), int(SR / f * 1.5) + 2
        r = np.array([np.dot(s[:w], s[k:k + w]) / np.sqrt(np.dot(s[:w], s[:w]) * np.dot(s[k:k + w], s[k:k + w]) + 1e-12) for k in range(lo, hi)])
        k = int(r.argmax())
        p = 0.5 * (r[k - 1] - r[k + 1]) / (r[k - 1] - 2 * r[k] + r[k + 1]) if 0 < k < len(r) - 1 else 0
        out.append(1200 * np.log2(SR / (lo + k + p) / f))
    return np.array(out)


def beat(x):
    """how often the loudness ripples, between 15 and 80 a second, and how deep"""
    w = int(0.004 * SR)
    e = np.sqrt(np.convolve(x ** 2, np.ones(w) / w, "same"))[::44]
    e = e / np.convolve(e, np.ones(101) / 101, "same")
    e = e[150:-150] - 1
    S, fr = np.abs(np.fft.rfft(e * np.hanning(len(e)))), np.fft.rfftfreq(len(e), 44 / SR)
    b = (fr > 15) & (fr < 80)
    return float(fr[b][S[b].argmax()]), float(np.std(e))


with sync_playwright() as p:
    u = serve(); b = launch(p); pg = open_app(b, "pc", u, seed=False)
    def play(id, notes, sec):
        r = pg.evaluate(RENDER, [id, notes, sec])
        return np.frombuffer(base64.b64decode(r), "<f4") if r else None

    print("-- in tune, and as loud as each other")
    loud = {}
    for id, keys in dict(timpani=[41, 45, 48, 52], contrabass=[36, 43, 50, 62, 67], aah=[55, 60, 64, 67, 72], violin=[62, 67, 74, 79], pizz=[60, 65, 72], whistle=[72, 77, 84], cello=[43, 50, 57], ooh=[60, 64, 67],
                         piano=[48, 60, 72], gdist=[43, 50, 57], harp=[60, 67, 72], gmuted=[45, 52, 57], trumpet=[60, 67, 72]).items():
        xs = [play(id, [dict(midi=m, dur=1400)], 2) for m in keys]
        c = [round(cents_off(x, m, SR)) for x, m in zip(xs, keys)]
        line(max(map(abs, c)) <= 8, f"{id} is in tune", c)
        w = int(.4 * SR)
        loud[id] = float(np.median([10 * np.log10(np.convolve(x ** 2, np.ones(w) / w, "valid")[::400].max()) for x in xs]))
    line(max(loud.values()) - min(loud.values()) < 9, "no sound is far louder than another", {k: round(v, 1) for k, v in loud.items()})

    print("-- a held note holds")
    for id, m in dict(aah=60, violin=67, organ=60, padwarm=60, trumpet=65, contrabass=43, synth=60).items():
        x = play(id, [dict(midi=m, dur=9000)], 10)
        a, z = db(x[SR:2 * SR]), db(x[8 * SR:int(8.9 * SR)])
        e = np.array([db(x[i:i + 2205]) for i in range(SR, int(8.9 * SR), 2205)])
        own = np.abs(np.diff(e[:28])).max()  # how much the recording jumps by itself before it ever goes round
        line(abs(a - z) < 4 and np.abs(np.diff(e)).max() < max(4, own + 1), f"{id} for nine seconds", f"{a:.1f} at the start, {z:.1f} at the end, biggest jump {np.abs(np.diff(e)).max():.1f} dB, {own:.1f} in the recording itself")

    print("-- Digital")
    for id, m in dict(aah=60, ooh=64, lvoice=67, bass=40, contrabass=43, violin=67).items():
        x = play(id, [dict(midi=m, dur=1900, sh=dict(chrome=1))], 2)
        t = track(x[int(.15 * SR):int(1.8 * SR)], hz(m)); rate, deep = beat(x[int(.1 * SR):int(1.9 * SR)])
        line(np.ptp(np.percentile(t, [3, 97])) < 8, f"{id}: a straight line", f"moves {np.ptp(np.percentile(t, [3, 97])):.1f} hundredths, sits at {np.median(t):.0f}")
        line(25 <= rate <= 52.5 and deep > .05, f"{id}: rubs 25 to 52 times a second", f"{rate:.0f} a second, depth {deep:.2f}")
    x = play("aah", [dict(midi=60, dur=600, sh=dict(chrome=1, len=0)), dict(midi=64, dur=900, at=.62, sh=dict(chrome=1, len=0))], 2)
    t = track(x[int(.4 * SR):int(1.2 * SR)], hz(62), .02, .005); mid = int(((t > -140) & (t < 140)).sum())
    line(mid <= 12, "the next note is a stair, not a slide", f"{mid * 5} ms spent in between")

    print("-- every slider keeps its hands off the rest")
    sw = lambda sh: play("aah", [dict(midi=60, dur=1800, fx=dict(s=.8), sh=sh)], 2)
    grow = lambda x: db(x[int(1.5 * SR):int(1.7 * SR)]) - db(x[int(.25 * SR):int(.45 * SR)])
    g0 = grow(sw({}))
    for n, sh in dict(Grit=dict(grit=.8), Darken=dict(dark=.3), Digital=dict(chrome=1)).items():
        g = grow(sw(sh)); line(abs(g - g0) < 5, f"{n} leaves the swell alone", f"grows {g:.1f} dB, {g0:.1f} without it")
    for id, m in dict(aah=60, piano=60, bass=40, violin=67).items():
        a, z = (db(play(id, [dict(midi=m, dur=900, sh=s)], 1)) for s in ({}, dict(grit=.8)))
        line(abs(z - a) < 3.5, f"Grit does not make {id} louder", f"{z - a:+.1f} dB")

    for id, m in dict(strings=62, organ=60, aah=60, brass=55).items():
        x = play(id, [dict(midi=m, dur=900, sh=dict(fade=.85, bite=1))], 1); y = play(id, [dict(midi=m, dur=900, sh=dict(bite=1))], 1)
        top = lambda q: max(db(q[i:i + 1764]) for i in range(0, SR // 2, 441))
        line(top(x) > top(y) - 9, f"{id}: a short sharp note is still heard", f"{top(x):.0f} dB, {top(y):.0f} held")

    print("-- the drum roll is one rumble")
    for pad in ("snare", "kick", "tomL"):
        x = play("drums", [dict(pad=pad, dur=1500, fx=dict(r=1))], 3); w = 1764 if pad == "kick" else 882; e = np.array([db(x[i:i + w]) for i in range(int(.15 * SR), int(1.4 * SR), w)])
        line(np.ptp(np.percentile(e, [5, 95])) < 9, f"{pad}: never falls into a hole", f"{np.ptp(np.percentile(e, [5, 95])):.1f} dB between its strokes")
        s = db(x[int(2.5 * SR):]); line(s < -45, f"{pad}: and it ends", f"{s:.0f} dB after")
    x = play("timpani", [dict(midi=43, dur=2500, fx=dict(r=1))], 4); e = np.array([db(x[i:i + 1323]) for i in range(int(.3 * SR), int(2.4 * SR), 1323)])
    line(np.ptp(np.percentile(e, [5, 95])) < 7, "timpani: one long rumble", f"{np.ptp(np.percentile(e, [5, 95])):.1f} dB between its strokes")
    line(db(x[int(3.8 * SR):]) < -45, "timpani: and it ends", f"{db(x[int(3.8 * SR):]):.0f} dB after")

    print("-- two stamps are heard together")
    bad = pg.evaluate("""() => { const bad = [], R = DB.SHAPE0, K = Object.keys(R);
      for (let i = 1; i < STAMPS.length; i++) for (let j = 1; j < STAMPS.length; j++) { if (i === j) continue;
        const a = stampOn({ ...R }, i), ab = stampOn(a, j), b = stampOn({ ...R }, j), back = stampOff(ab, 1), ba = stampOn(b, i);
        for (const k of K) { const s = STAMPS[i].s[k];
          if (s != null && s !== R[k] && ab[k] === b[k] && b[k] > 0 && b[k] < 1) bad.push(STAMPS[j].n + " wipes " + STAMPS[i].n + " " + k);
          if (Math.abs(back[k] - a[k]) > 1e-9) bad.push("off does not give back " + k); if (Math.abs(ab[k] - ba[k]) > 1e-9) bad.push("order matters " + k); } }
      const m = stampSet(stampOn({ ...R }, 6), "room", .3), n = stampOn(m, 5); if (!(n.room > .3) || Math.abs(stampOff(n, 1).room - .3) > 1e-9) bad.push("your own move is lost"); return bad; }""")
    line(not bad, "every pair of stamps, both ways round, on and off again", bad[:4] or "110 pairs")
    print(f"\n{sum(results)} of {len(results)} pass"); b.close()
sys.exit(0 if all(results) else 1)
