"""How the options act on each other, with the real recordings. Every pair, on a held voice, a piano, a timpani and
a struck drum; note and layer level as the app plays them. X on top of Y against Y alone: close to nothing = Y wipes X out.
python3 probe_mix2.py"""
import json, sys
from lib import *
JS = r"""async (T) => {
  const S = { Bite: {bite:1}, Fade:{fade:.7}, 'Auto-tune':{tune:.9}, Length:{len:1}, Tail:{tail:.9}, Room:{room:.8}, Echo:{echo:.8}, Double:{dbl:.8}, Swirl:{swirl:.8},
    Darken:{dark:.7}, Grit:{grit:.8}, Breath:{breath:.9}, Drift:{warp:.8}, Digital:{chrome:.8}, Harmonies:{harm:.8}, Pulse:{pulse:.8} };
  const F = { vibrato:{v:.6,vr:.5}, swell:{s:.6}, fade:{f:.6}, 'bend up':{b:.8}, 'bend down':{b:-.8}, trill:{t:1}, roll:{r:1}, wub:{w:.8}, wah:{wa:.8}, stairs:{st:.6}, 'slide from':{sl:.8}, hiccup:{h:1}, choke:{c:.5}, 'one echo':{e:.6} };
  boot(); if (T.id !== 'drums') { await ensure(T.id, true); if (packState(T.id) !== 'ready') return { err: 'no recording' } }
  const live = { ctx, master, dry, revB, echoB, tailB };
  const play = async (sh, fx) => { let s = 11; const mr = Math.random; Math.random = () => (s = s * 16807 % 2147483647) / 2147483647;
    const oc = new OfflineAudioContext(1, 44100 * 3, 44100); OFF = true; ctx = oc;
    try { buildGraph(1); const full = { ...DB.SHAPE0, ...sh };
      if (T.id === 'drums') fireEv({ inst: 'drums', pad: T.pad, midi: 36, sh: full, fx, dur: 1200, vol: 1, lay: null }, .02, 1);
      else fireEv({ inst: T.id, midi: T.midi, sh: full, fx: Object.keys(fx).length ? fx : undefined, dur: 1200, vol: 1, from: { d: 4, gap: 40 }, lay: null }, .02, 1); }
    finally { OFF = false; ({ ctx, master, dry, revB, echoB, tailB } = live); Math.random = mr; }
    return (await oc.startRendering()).getChannelData(0); };
  const diff = (a, b) => { let d = 0, e = 0; for (let i = 0; i < a.length; i++) { d += (a[i]-b[i])**2; e += a[i]**2 + b[i]**2; } return e ? Math.sqrt(d / e) : 0; };
  const all = [...Object.entries(S).map(([n, v]) => ['slider ' + n, v, {}]), ...Object.entries(F).map(([n, v]) => ['touch ' + n, {}, v])];
  const base = await play({}, {}), alone = {}, one = {}, lost = [], weak = [];
  for (const [n, s, f] of all) { one[n] = await play(s, f); alone[n] = +diff(base, one[n]).toFixed(3); }
  let pairs = 0;
  for (const [x, sx, fx] of all) for (const [y, sy, fy] of all) { if (x === y || (x.startsWith('touch bend') && y.startsWith('touch bend'))) continue; if (alone[x] <= .02) continue; pairs++;
    const r = diff(one[y], await play({ ...sy, ...sx }, { ...fy, ...fx })) / alone[x];
    if (r < .03) lost.push([x, y]); else if (r < .2) weak.push([x, y, +r.toFixed(2)]); }
  return { pack: T.id === 'drums' ? 'synth' : packState(T.id), alone, dead: Object.keys(alone).filter(k => alone[k] <= .02), lost, weak, pairs };
}"""
with sync_playwright() as p:
    u = serve(); b = launch(p); out = {}
    for name, T in {"Choir (held voice)": dict(id="aah", midi=60), "Clean grand": dict(id="cgrand", midi=60), "Timpani": dict(id="timpani", midi=43), "Snare (pad)": dict(id="drums", pad="snare")}.items():
        if len(sys.argv) > 1 and sys.argv[1].lower() not in name.lower(): continue
        pg = open_app(b, "pc", u, seed=False); t = time.time(); r = pg.evaluate(JS, T); out[name] = r; pg.context.close()
        print(f"\n== {name} · {r.get('pack')} · {r.get('pairs')} pairs · {time.time()-t:.0f}s\n  does nothing: {r['dead']}\n  wiped out: " + "; ".join(f"{x} by {y}" for x, y in r["lost"]) + "\n  mostly: " + "; ".join(f"{x} by {y} {v}" for x, y, v in r["weak"]), flush=True)
    json.dump(out, open(OUT / "mix.json", "w"), indent=1)
