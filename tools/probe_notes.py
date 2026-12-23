from lib import *
JS = r"""async () => { boot(); const out = {}; const ids = ['aah','ooh','violin','strings','padwarm','organ','synth','atmos','bass','cgrand','piano','timpani','harp'];
  for (const id of ids) await ensure(id, true);
  const live = { ctx, master, dry, revB, echoB, tailB };
  const env = async (id, midi, sh, fx, dur, sec = 3) => { const oc = new OfflineAudioContext(1, 44100 * sec, 44100); OFF = true; ctx = oc; try { buildGraph(1); fireEv({ inst: id, midi, sh: { ...DB.SHAPE0, tail: 0, ...sh }, fx, dur, vol: 1, lay: null, from: null }, .02, 1) } finally { OFF = false; ({ ctx, master, dry, revB, echoB, tailB } = live) }
    const d = (await oc.startRendering()).getChannelData(0), h = 2205, r = []; for (let i = 0; i + h <= d.length; i += h) { let s = 0; for (let k = 0; k < h; k++) s += d[i + k] ** 2; r.push(Math.sqrt(s / h)) } let j = 0, at = 0; for (let i = 1; i < d.length; i++) { const q = Math.abs(d[i] - d[i - 1]); if (i > 44100 * (dur / 1000 + .02) && q > j) { j = q; at = i / 44100 } } return { r, j, at } };
  out.length = {}; for (const id of ids) { const m = PACKS[id].map, k = Object.keys(m).map(Number).filter(x => x >= 40 && x <= 72); out.length[id] = +(k.reduce((a, x) => a + m[x].duration, 0) / k.length).toFixed(1) }
  const db = (x) => x > 1e-5 ? Math.round(20 * Math.log10(x)) : -99;
  out.letgo = {}; for (const id of ['cgrand', 'timpani', 'aah', 'bass']) { out.letgo[id] = {}; for (const len of [0, .5, 1]) { const e = await env(id, id === 'timpani' || id === 'bass' ? 43 : 60, { len }, undefined, 200, 2); out.letgo[id][len] = [0.1, .25, .35, .5, .7, 1, 1.3].map(t => db(e.r[Math.floor(t * 20)])).join(' ') + ` | step ${e.j.toFixed(3)} at ${e.at.toFixed(2)}` } }
  out.held = {}; for (const id of ['aah', 'strings', 'padwarm', 'organ', 'synth', 'violin']) { const e = await env(id, 60, {}, undefined, 8000, 9); out.held[id] = [.5, 1, 2, 3, 4, 5, 6, 7].map(t => db(e.r[t * 20])).join(' ') }
  out.swell = {}; for (const id of ['aah', 'timpani']) for (const [n, s] of [['alone', {}], ['darken', { dark: .7 }], ['grit', { grit: .8 }], ['darken+grit', { dark: .7, grit: .8 }], ['bite', { bite: 1 }]]) { const e = await env(id, id === 'timpani' ? 43 : 60, s, { s: .7 }, 1500, 2); out.swell[id + ' ' + n] = [.05, .2, .4, .6, .8, 1, 1.2, 1.4].map(t => db(e.r[Math.round(t * 20)])).join(' ') }
  out.roll = {}; for (const [n, fx] of [['plain', undefined], ['roll', { r: 1, rr: .5, rb: 0, rg: .5 }]]) { const e = await env('timpani', 43, {}, fx, 2000, 3); out.roll[n] = e.r.slice(0, 44).map(db).join(' ') }
  return out }"""
with sync_playwright() as p:
    u=serve(); b=launch(p); pg=open_app(b,"pc",u,seed=False); r=pg.evaluate(JS)
    for k,v in r.items():
        print("==",k)
        for a,c in v.items(): print("  ",a,c)
