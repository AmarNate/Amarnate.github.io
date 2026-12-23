from lib import *
JS = r"""async () => { boot(); const T = [['aah',60],['cgrand',60],['timpani',43],['bass',36],['gdist',52]]; for (const [i] of T) await ensure(i, true); await ensure('piano', true);
  const live = { ctx, master, dry, revB, echoB, tailB };
  const go = async (id, midi, sh, pad) => { const oc = new OfflineAudioContext(1, 44100 * 2, 44100); OFF = true; ctx = oc; try { buildGraph(1); fireEv({ inst: id, pad, midi, sh: { ...DB.SHAPE0, ...sh }, dur: 1200, vol: 1, lay: null }, .02, 1) } finally { OFF = false; ({ ctx, master, dry, revB, echoB, tailB } = live) }
    const d = (await oc.startRendering()).getChannelData(0), h = 4410; let m = 0, pk = 0; for (let i = 0; i + h < d.length; i += h) { let s = 0; for (let k = 0; k < h; k++) { s += d[i+k] ** 2; const q = Math.abs(d[i+k]); if (q > pk) pk = q } m = Math.max(m, Math.sqrt(s / h)) } return [20 * Math.log10(m), pk] };
  const out = {}; for (const [id, m, pad] of [...T, ['drums', 0, 'kick'], ['drums', 0, 'snare']]) { const b = await go(id, m, {}, pad), row = { base: b[0].toFixed(0) + 'dB' }; for (const s of DB.SLIDERS) for (const v of [.3, .8]) { const r = await go(id, m, { [s.k]: v }, pad); const g = r[0] - b[0]; if (Math.abs(g) >= 4) row[s.n + ' ' + v * 100] = (g > 0 ? '+' : '') + g.toFixed(0) } out[pad || id] = row }
  return out }"""
with sync_playwright() as p:
    u=serve(); b=launch(p); pg=open_app(b,"pc",u,seed=False)
    for k,v in pg.evaluate(JS).items(): print(k,v)
