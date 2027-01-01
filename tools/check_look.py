"""The rules of DESIGN.md that can be measured, on every screen, phone and PC; and a picture of each.
   SF_DIR=<recordings> OUT=<pictures> python3 tools/check_look.py [phone|home|side|pc|pc2]"""
import sys
from lib import *
LONG = "() => { projects[projIdx].name = 'Ponoćna vožnja kroz grad'; layers[0].inst = DB.IDS.slice().sort((a, b) => IN(b).n.length - IN(a).n.length)[0]; layers[3].inst = 'sing'; layers[0].takes = [{ ev: [], ti: 0, to: null }]; layers[0].take = 1; layers[0].vol = .7; layers[2].mute = true; renderStrip(); paint() }"
TWO = "() => { song = []; parts = []; arr = []; newPart(); newPart(); addToSong(parts[0]); parts[0].n = 'Refren koji se vraća'; arr[1].tr = 'hold'; arr[2].tr = 'fade'; arr[1].x = 3; selArr = null; byHand = false; setView('song') }"
SCREENS = [("arrive", "() => { window.__was = layers; layers = []; selL = null; layOpen = false; setView('layers'); renderStrip(); paint() }"), ("strings", "() => { layers = __was; selL = 'La'; layOpen = false; setView('layers'); renderStrip(); paint() }"), ("strings long", LONG), ("keys", "() => { kbOpen = true; kbFold(); buildKB() }"), ("pads", "() => { inst = 'drums'; buildKB() }"),
    ("take", "() => { inst = 'piano'; kbOpen = false; buildKB(); openLayer('La'); openRoom('fit'); paint() }"), ("move", "() => { setPick(1); openRoom('notes'); paint() }"), ("layer", "() => { openRoom('layer'); paint() }"), ("voice", "() => { openLayer('Ld'); openRoom('fit'); paint() }"),
    ("stamps", "() => { openLayer('La'); setView('shape'); openRoom('stamps'); layers[0].sh = stampOn(stampOn(layers[0].sh, 7), 11); poolOpen = true; paint() }"), ("touches", "() => { setPick(1); layers[0].ev[1].fx = { v: .5, vr: .9, r: 1, w: .7, sl: .5 }; openRoom('touch'); paint() }"), ("start", "() => { openRoom('start'); paint() }"), ("colour", "() => { openRoom('colour'); paint() }"),
    ("song empty", "() => { song = []; parts = []; arr = []; byHand = false; setView('song') }"), ("song", TWO), ("part", "() => { selArr = arr[0].id; paint() }"), ("knot", "openKnot(1)"), ("lanes", "() => { closeSheet(); song = [{ id: 'b1', lay: 'Lb', bar: 0, reps: 3 }, { id: 'b2', lay: 'La', bar: 2, reps: 1 }]; byHand = true; selB = null; setView('song') }"), ("block", "() => { selB = 'b1'; paint() }"), ("notes", "() => { byHand = false; setView('notes') }"),
    ("menu", "() => { setView('layers'); openMenu() }"), ("settings", "openSettings()"), ("news", "openNews()"), ("export", "openExport()"), ("tell", "openTell()"), ("projects", "openProjects()"), ("recover", "() => { backupNow('x'); openRecover() }"), ("guide", "openGuide()"), ("sounds", "openSound('La')"), ("help", "openHelp('sing')"), ("code", "showCode(pack(), true)"), ("sing", "openSing()"), ("hum", "() => { sing = null; openHum() }"), ("find", "() => { hum = null; openFind() }"), ("tour", "() => { closeSheet(); startTour(0) }")]
MEASURE = r"""(phone) => {
  const out = { small: [], cut: [], side: [], over: [], pale: [] }, lin = v => { v /= 255; return v <= .04045 ? v / 12.92 : Math.pow((v + .055) / 1.055, 2.4) }, nm = e => (e.id ? '#' + e.id : e.className && e.className.baseVal == null ? '.' + String(e.className).split(' ')[0] : e.tagName) + ' ' + (e.textContent || '').trim().slice(0, 22);
  const top = !$('sheet').classList.contains('hidden') ? $('sheetIn') : tour.on ? tour.card : document.body, seen = e => { const r = e.getBoundingClientRect(); if (r.width < 2 || r.height < 2) return null; const x = Math.min(innerWidth - 1, Math.max(0, r.left + r.width / 2)), y = r.top + r.height / 2; if (y < 0 || y > innerHeight) return null; const at = document.elementFromPoint(x, y); const box = e.closest('.panel-rest,.sp-tools,#strip,#sheetIn'), c = box && box.getBoundingClientRect(), pn = e.closest('#panel'), P = pn ? pn.getBoundingClientRect() : { top: -9999, bottom: 9999 }, q = c ? { left: r.left, right: r.right, width: r.width, top: Math.max(r.top, c.top, P.top), bottom: Math.min(r.bottom, c.bottom, P.bottom), height: r.height } : r; return at && (e.contains(at) || at.contains(e)) ? q : null };
  const all = [...top.querySelectorAll('*')].filter(e => e.offsetParent !== null || getComputedStyle(e).position === 'fixed');
  for (const e of all) {
    const s = getComputedStyle(e), own = [...e.childNodes].some(n => n.nodeType === 3 && n.textContent.trim());
    if (e.scrollWidth > e.clientWidth + 1 && ['auto', 'scroll'].includes(s.overflowX) && e.id !== 'tl' && e.clientWidth > 0) out.side.push(nm(e));
    if (own && s.visibility !== 'hidden') {
      const c = (s.color.match(/[\d.]+/g) || []).map(Number); if (s.color.startsWith('rgb') && Math.min(c[0], c[1], c[2]) > 232) out.pale.push(nm(e));
      if (!e.matches('.blk, .blk *, textarea, .kk, .qm, .lm, #projName') && e.scrollWidth > e.clientWidth + 1 && e.clientWidth > 0 && s.display !== 'inline' && seen(e)) out.cut.push(nm(e) + ' ' + e.scrollWidth + '>' + e.clientWidth);
      const b = e.closest('button'); if (b && !b.matches('.wk,.bk')) { const r = document.createRange(); r.selectNodeContents(e); const t = r.getBoundingClientRect(), q = b.getBoundingClientRect(); if (!e.matches('.lm') && t.width && (t.left < q.left - 1 || t.right > q.right + 1 || t.top < q.top - 2 || t.bottom > q.bottom + 2) && s.textOverflow !== 'ellipsis') out.cut.push('runs out: ' + nm(b)) }
    }
  }
  const ctl = all.filter(e => e.matches('button,[role=button],[role=checkbox],input[type=range]') && !e.matches('.qm,.wk,.bk')).map(e => [e, seen(e)]).filter(x => x[1]);
  if (phone) ctl.forEach(([e, r]) => { if (r.height < 33 || (r.width < 26 && !e.matches('input'))) out.small.push(nm(e) + ' ' + Math.round(r.width) + 'x' + Math.round(r.height)) });
  for (let i = 0; i < ctl.length; i++) for (let j = i + 1; j < ctl.length; j++) { const [a, p] = ctl[i], [b, q] = ctl[j]; if (a.contains(b) || b.contains(a)) continue; const w = Math.min(p.right, q.right) - Math.max(p.left, q.left), h = Math.min(p.bottom, q.bottom) - Math.max(p.top, q.top); if (w > 3 && h > 3 && !(a.closest('.scope') || b.closest('.scope'))) out.over.push(nm(a) + ' × ' + nm(b)) }
  return Object.fromEntries(Object.entries(out).map(([k, v]) => [k, [...new Set(v)].slice(0, 6)]).filter(x => x[1].length)) }"""
CONTRAST = """() => { const g = FIELD.gl; if (!g) return null; cancelAnimationFrame(FIELD.raf); const w = FIELD.cv.width, h = FIELD.cv.height, px = new Uint8Array(w * h * 4), L = []; const lin = v => { v /= 255; return v <= .04045 ? v / 12.92 : Math.pow((v + .055) / 1.055, 2.4) };
  for (let t = 0; t < 1200; t += 37) { FIELD.t = t; FIELD.level = 0; fieldDraw(); g.readPixels(0, 0, w, h, g.RGBA, g.UNSIGNED_BYTE, px); for (let i = 0; i < px.length; i += 388) L.push(.2126 * lin(px[i]) + .7152 * lin(px[i + 1]) + .0722 * lin(px[i + 2])) } L.sort((a, b) => a - b); const at = L[Math.floor(L.length * .98)];
  const of = n => { const v = parseInt(getComputedStyle(document.documentElement).getPropertyValue(n).trim().slice(1), 16), l = .2126 * lin(v >> 16) + .7152 * lin((v >> 8) & 255) + .0722 * lin(v & 255); return +((l + .05) / (at + .05)).toFixed(2) }; return Object.fromEntries(['--ink', '--dim', '--low', '--teal', '--bright'].map(n => [n, of(n)])) }"""
sizes = sys.argv[1:] or ["phone", "pc"]; bad = 0
with sync_playwright() as p:
    u = serve(); b = launch(p)
    for sz in sizes:
        pg = open_app(b, sz, u); pg.wait_for_timeout(600)
        for name, js in SCREENS:
            pg.evaluate("() => { try { if (tour.on) endTour(false) } catch (e) {} }"); pg.evaluate(js); pg.wait_for_timeout(350); pg.screenshot(path=str(OUT / f"look_{sz}_{name.replace(' ', '_')}.png"))
            r = pg.evaluate(MEASURE, sz in ("phone", "home")); bad += bool(r); print(("PASS " if not r else "FAIL ") + sz + " · " + name + ("   " + json.dumps(r, ensure_ascii=False) if r else ""), flush=True)
        c = pg.evaluate(CONTRAST); low = c and min(c.values()) < 4.5; bad += bool(low); print(("FAIL " if low else "PASS ") + sz + " · words on the brightest the cloth gets", c)
        if pg.errors: bad += 1; print("FAIL errors", pg.errors[:4])
    b.close()
print("all good" if not bad else f"{bad} to look at"); sys.exit(1 if bad else 0)
