"""Every screen, at his sizes: pictures, and what can be measured on them. Cut words, controls that cannot be reached, small targets, sideways scroll."""
import sys, json
from lib import *
STATES = {
 "layers": "() => {}", "layers_picked": "() => { setPick(1); paint() }", "keyboard_open": "() => { kbOpen = true; kbFold(); buildKB() }",
 "shape": "() => { setView('shape') }", "shape_note": "() => { setPick(1); layers[0].ev[1].fx = {v:.5,vr:.5,r:1,rr:.5,rb:.5,rg:.5,e:.6}; poolOpen = true; layers[0].ev[1].sh = stampOn(stampOn(layers[0].sh, 6), 11); setView('shape') }",
 "notes": "() => { setView('notes') }", "song": "() => { song=[{id:'b1',lay:'Lb',bar:0,reps:3},{id:'b2',lay:'La',bar:2,reps:1},{id:'b3',lay:'Ld',bar:4,reps:1}]; selB=null; selLane='La'; setView('song') }", "song_block": "() => { song=[{id:'b1',lay:'Lb',bar:0,reps:3},{id:'b2',lay:'La',bar:2,reps:1}]; selB='b1'; setView('song') }",
 "menu": "() => openMenu()", "settings": "() => openSettings()", "tempo": "() => { layers[1].ev.forEach((e,i)=>e.start=i*469); setBpm(120); openTempo() }", "write": "() => openExport()", "tell": "() => openTell()", "projects": "() => openProjects()", "sound": "() => openSound('La')", "guide": "() => openGuide()", "hum": "() => openHum()", "find": "() => openFind()", "code": "() => showCode(pack(), true)", "empty": "() => { layers = []; selL = null; renderStrip(); paint() }", "long_name": "() => { projects[0].name = 'Growing Pain but the slow one, take four'; layers[0].takes=[{ev:[],ti:0,to:null,hum:null}]; layers[0].hum={k:'x',sr:16000,n:1}; layers[0].vol=.45; renderStrip(); paint() }" }
M = r"""() => { const out = { cut: [], reach: [], small: [], side: [] }, vis = (e) => { const r = e.getBoundingClientRect(); return r.width > 1 && r.height > 1 && getComputedStyle(e).visibility !== 'hidden' };
  const root = $('sheet').classList.contains('hidden') ? document.body : $('sheet'), nm = (e) => (e.id ? '#' + e.id : '') + Object.entries(e.dataset).filter(([k]) => k !== 'live').slice(0, 1).map(([k, v]) => k + '=' + v).join() + ' “' + (e.getAttribute('aria-label') || e.textContent || '').trim().replace(/\s+/g, ' ').slice(0, 26) + '”';
  for (const e of root.querySelectorAll('*')) { if (!vis(e) || e.closest('svg') || e.closest('.hidden')) continue; const cs = getComputedStyle(e);
    if (e.childNodes.length && [...e.childNodes].some(n => n.nodeType === 3 && n.textContent.trim())) { if (e.scrollWidth > e.clientWidth + 1 && cs.overflowX !== 'visible' && cs.display !== 'inline' && e.tagName !== 'TEXTAREA') out.cut.push(nm(e) + ' ' + (e.scrollWidth - e.clientWidth) + 'px');
      else { const rg = document.createRange(); rg.selectNodeContents(e); const t = rg.getBoundingClientRect(); let p = e.parentElement; while (p && p !== document.body) { const pc = getComputedStyle(p); if (pc.overflowX === 'hidden' || pc.overflowX === 'clip') { const q = p.getBoundingClientRect(); if (t.width > 0 && (t.right > q.right + 2 || t.left < q.left - 2)) out.cut.push(nm(e) + ' cut by ' + (p.id || p.className) + ' ' + Math.round(Math.max(t.right - q.right, q.left - t.left)) + 'px'); break } if (pc.overflowX === 'auto' || pc.overflowX === 'scroll') break; p = p.parentElement } } }
    if (cs.overflowX === 'auto' || cs.overflowX === 'scroll') if (e.scrollWidth > e.clientWidth + 2) out.side.push(nm(e).slice(0, 40) + ' ' + (e.scrollWidth - e.clientWidth) + 'px') }
  for (const e of root.querySelectorAll('button,input,textarea,[role=button],[role=checkbox]')) { if (!vis(e) || e.closest('.hidden') || e.disabled) continue; e.scrollIntoView({ block: 'center', inline: 'center' }); const r = e.getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + r.height / 2, h = document.elementFromPoint(x, y);
    if (!h || !(e.contains(h) || h.contains(e) && !h.matches('button') || h.closest('button') === e)) out.reach.push(nm(e) + ' under ' + (h ? h.id || h.className && String(h.className.baseVal ?? h.className) || h.tagName : 'nothing') + ' at ' + Math.round(x) + ',' + Math.round(y)); if (Math.min(r.width, r.height) < 30 && e.type !== 'range') out.small.push(nm(e) + ' ' + Math.round(r.width) + 'x' + Math.round(r.height)) }
  return out }"""
if __name__ == "__main__":
    allr = {}
    with sync_playwright() as p:
        u = serve(); b = launch(p)
        for sz in sys.argv[1:] or ["phone", "home", "pc", "pc2"]:
            pg = open_app(b, sz, u); pg.evaluate("ensure('piano', true)"); (OUT / sz).mkdir(exist_ok=True)
            for n, js in STATES.items():
                pg.evaluate("() => { try { humCancel() } catch (e) {} }"); reseed(pg); pg.evaluate(js); pg.wait_for_timeout(350); pg.evaluate("$('toast').classList.remove('show')"); pg.wait_for_timeout(200); pg.screenshot(path=OUT / sz / f"{n}.png", scale="css"); r = pg.evaluate(M); allr[f"{sz} {n}"] = r
                if any(r[k] for k in ("cut", "reach")): print(sz, n, "| CUT", r["cut"][:6], "| REACH", r["reach"][:6], flush=True)
            small = {}
            for k, v in allr.items():
                if k.startswith(sz + " "):
                    for s in v["small"]: small[s] = small.get(s, 0) + 1
            print(sz, "under 30 px:", list(small)[:25]); print(sz, "scrolls sideways:", {k.split(" ")[1]: v["side"] for k, v in allr.items() if k.startswith(sz + " ") and v["side"]}); print(sz, "errors", pg.errors[:3]); pg.context.close()
    json.dump(allr, open(OUT / "screens.json", "w"), ensure_ascii=False, indent=1)
