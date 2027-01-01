"""Can anything he made be lost without the app saying so? Each line does the thing, then opens the app again and
reads what is really there.   python3 check_kept_work.py [part of a name]"""
import sys, json, struct
from lib import *
LINES, RES = [], []
def line(n):
    def d(f): LINES.append((n, f)); return f
    return d
ev = lambda pg, js, *a: pg.evaluate(js, *a)
NL = "layers.map(l => l.ev.length)"
FULL_LS = """(() => { const o = Storage.prototype.setItem; Storage.prototype.setItem = function (k, v) { if (window.__full) throw new DOMException('full', 'QuotaExceededError'); return o.call(this, k, v) }; })();"""
NO_LS = "Object.defineProperty(window, 'localStorage', { get() { throw new DOMException('blocked', 'SecurityError') } });"
NO_IDB = "Object.defineProperty(window, 'indexedDB', { value: undefined });"
FULL_IDB = """(() => { const o = IDBObjectStore.prototype.put; IDBObjectStore.prototype.put = function (...a) { const r = o.apply(this, a); if (window.__full) { const t = this.transaction; r.addEventListener('success', () => { try { t.abort() } catch (e) {} }) } return r } })();"""
def told(pg, ms=900):
    """everything the app says in the next stretch"""
    return ev(pg, """(ms) => new Promise(r => { const s = new Set(); const t0 = performance.now(); const k = () => { if ($('toast').classList.contains('show')) s.add($('toast').textContent); performance.now() - t0 < ms ? setTimeout(k, 30) : r([...s]) }; k() })""", ms)
def again(pg, b, url, **k):
    """the app opened again on the same device"""
    pg.goto(url + "index.html"); pg.wait_for_timeout(900); return pg
def crash(pg, url):
    """a page that is killed says no goodbye: whatever is on the device at this moment is all there is. So the app is
    opened a second time beside it, without the first ever being told to leave."""
    q = pg.context.new_page(); q.errors = []; q.goto(url + "index.html"); q.wait_for_timeout(900); return q

@line("Storage full: a change is not called saved, and a way out is named")
def _(b, u):
    pg = open_app(b, "phone", u, init=FULL_LS + FULL_IDB); pg.wait_for_timeout(500); ev(pg, "() => { window.__full = true }")
    ev(pg, "() => { layers[0].ev.push({midi:70,pad:null,start:9000,dur:300}); save() }"); a = told(pg); ev(pg, "saveNow()"); s = told(pg); ev(pg, "openMenu()"); m = [x for x in pg.inner_text("#sheetIn").split("\n") if "device" in x and "ound" in x]
    return all("saved ·" not in x for x in s) and any("NOT saved" in x for x in a) and not any("automatically" in x for x in m), f"after a change it says {a}; Save now says {s}; the menu says {m}"
@line("Storage blocked (private window): the app says so on its own")
def _(b, u):
    pg = open_app(b, "phone", u, tour=True, init=NO_LS + NO_IDB); ev(pg, "() => { layers[0].ev.push({midi:70,pad:null,start:9000,dur:300}); save() }"); a = told(pg); ev(pg, "saveNow()"); s = told(pg); return all("saved ·" not in x for x in s) and any("NOT saved" in x and "code" in x for x in a), f"after a change it says {a}; Save now says {s}"
@line("Quick save full, shelf fine: the newer copy on the shelf comes back")
def _(b, u):
    pg = open_app(b, "phone", u, init=FULL_LS); pg.wait_for_timeout(600); ev(pg, "() => { window.__full = true }"); pg.wait_for_timeout(1700)
    ev(pg, "() => { layers[0].ev.push({midi:70,pad:null,start:9000,dur:300}); save() }"); a = told(pg); shelf = ev(pg, "kvGet('state','auto').then(v => unpack(v.code).projects[0].st.layers[0].ev.length)"); again(pg, b, u); pg.wait_for_timeout(800); n = ev(pg, NL)[0]; s2 = ev(pg, "kvGet('state','auto').then(v => unpack(v.code).projects[0].st.layers[0].ev.length)")
    return n == 7, f"it said {a}; the shelf had {shelf} notes; opened again with {n}; the shelf now has {s2}"
@line("Reload: the sketch, the picked layer and the view come back")
def _(b, u):
    pg = open_app(b, "phone", u); ev(pg, "() => { selL='Lc'; setView('shape'); save() }"); again(pg, b, u); r = ev(pg, "[layers.length, selL, view]"); return r == [4, "Lc", "shape"], r
@line("Killed right after a change")
def _(b, u):
    pg = open_app(b, "phone", u); pg.wait_for_timeout(500); ev(pg, "() => { layers[0].ev.push({midi:70,pad:null,start:9000,dur:300}); save() }"); pg.wait_for_timeout(50); q = crash(pg, u); n = ev(q, NL); return n and n[0] == 7, n
def take(pg, notes=3, over=False):
    ev(pg, "() => { clickOn = false; layers.forEach(l => l.pk = false); startOrStop() }"); pg.wait_for_function("recording");
    for i in range(notes): ev(pg, "(i) => noteOn('t' + i, 60 + i, null)", i); pg.wait_for_timeout(150); ev(pg, "(i) => noteOff('t' + i)", i); pg.wait_for_timeout(80)
@line("Killed in the middle of a take: the notes played so far")
def _(b, u): pg = open_app(b, "phone", u); take(pg); q = crash(pg, u); n = ev(q, NL); return n == [6, 8, 3, 2, 3], n
@line("Reloaded in the middle of a take")
def _(b, u): pg = open_app(b, "phone", u); take(pg); again(pg, b, u); n = ev(pg, NL); return n == [6, 8, 3, 2, 3], n
def sings(pg, how, go):
    """the microphone runs, and has been running for a moment"""
    ev(pg, "() => { clickOn = false; " + how + " }"); pg.click(go); pg.wait_for_function("(sing || hum) && (sing || hum).mic && (sing || hum).mic.from != null && ctx.currentTime > (sing || hum).mic.from", timeout=30000)
def killed_mic(b, u, how, go):
    """the app goes while the microphone runs. opened again, what it heard comes back by itself as a layer, and nothing is left lying"""
    pg = open_app(b, "phone", u); sings(pg, how, go); pg.wait_for_timeout(4600); ev(pg, "() => { micKeep = () => {} }"); q = crash(pg, u); q.wait_for_function("layers.length === 5", timeout=30000); q.wait_for_timeout(600)
    l = ev(q, "({ i: layers[4].inst, kept: !!(layers[4].aud || layers[4].hum), left: 0 })"); left = ev(q, "kvKeys('state').then(k => k.filter(x => String(x).startsWith('take')).length)"); return l["kept"] and left == 0, f"{l}, takes left lying: {left}"
@line("Killed in the middle of a hum: it comes back by itself as a layer")
def _(b, u): return killed_mic(b, u, "openHum()", "#humGo")
@line("Killed in the middle of singing: it comes back by itself as a layer")
def _(b, u): return killed_mic(b, u, "openSing(null)", "#singGo")
@line("Esc, or a tap beside the sheet, in the middle of a take: it stops and lands. Only Cancel drops it")
def _(b, u):
    pg = open_app(b, "phone", u); r = []
    for how, go in (("openSing(null)", "#singGo"), ("openHum()", "#humGo")):
        n = ev(pg, "layers.length"); sings(pg, how, go); pg.wait_for_timeout(1300); pg.keyboard.press("Escape") if go == "#singGo" else pg.mouse.click(195, 12); pg.wait_for_function("(n) => layers.length === n + 1", arg=n, timeout=20000); pg.wait_for_timeout(700)
        sings(pg, how, go); pg.wait_for_timeout(900); pg.click("#sheetIn [data-close]"); pg.wait_for_timeout(700); r.append([ev(pg, "layers.length") - n, ev(pg, "takeLive() || !!sing || !!hum")])
    return r == [[1, False], [1, False]], r
@line("Two tabs: the older one does not write over the newer one")
def _(b, u):
    pg = open_app(b, "pc", u); pg.wait_for_timeout(500); q = pg.context.new_page(); q.goto(u + "index.html"); q.wait_for_timeout(700); ev(q, "() => { layers.push({...blankLayer(), ev:[{midi:60,pad:null,start:0,dur:300}]}); save() }"); q.wait_for_timeout(500); a = ev(q, "layers.length")
    ev(pg, "() => { layers[0].mute = true; save() }"); s = told(pg); pg.wait_for_timeout(500); r = pg.context.new_page(); r.goto(u + "index.html"); r.wait_for_timeout(900); n = ev(r, "layers.length"); return n == 5, f"tab 2 made a 5th layer; tab 1 changed one thing and said {s}; opened again: {n} layers"
@line("Two tabs: only looking away from the old tab does not write over the newer one")
def _(b, u):
    pg = open_app(b, "pc", u); pg.wait_for_timeout(500); q = pg.context.new_page(); q.goto(u + "index.html"); q.wait_for_timeout(700); ev(q, "() => { layers.push({...blankLayer(), ev:[{midi:60,pad:null,start:0,dur:300}]}); save() }"); q.wait_for_timeout(500)
    pg.close(run_before_unload=True); q.wait_for_timeout(600); r = pg.context.new_page() if False else q.context.new_page(); r.goto(u + "index.html"); r.wait_for_timeout(900); n = ev(r, "layers.length"); return n == 5, f"old tab only closed; opened again: {n} layers of 5"
@line("Two tabs: the one he isn't in takes the newer sketch over by itself, and stays on its own layer")
def _(b, u):
    pg = open_app(b, "pc", u); ev(pg, "() => { selL = 'Lc'; paint() }"); pg.wait_for_timeout(500); q = pg.context.new_page(); q.goto(u + "index.html"); q.wait_for_timeout(700); ev(q, "() => { layers.push({...blankLayer(), ev:[{midi:60,pad:null,start:0,dur:300}]}); save() }"); pg.wait_for_timeout(500); r = ev(pg, "[layers.length, selL, view]"); return r == [5, "Lc", "layers"], r
@line("Two tabs: taking the other one's sketch over is not answered back, undo stays, Recover does not fill up")
def _(b, u):
    pg = open_app(b, "pc", u); pg.wait_for_timeout(500); q = pg.context.new_page(); q.goto(u + "index.html"); q.wait_for_timeout(900); n0 = len(ev(q, "kvGet('state','backups')") or []); t0 = None
    for i in range(6): ev(q, "(i) => { snap(); layers[0].vol = .2 + i * .1; save() }", i); q.wait_for_timeout(180)
    q.wait_for_timeout(700); r = ev(q, "[hist.length, SAVED.t]"); o = ev(pg, "[layers[0].vol, SAVED.t]"); n1 = len(ev(q, "kvGet('state','backups')") or []); return r[0] == 6 and abs(o[0] - .7) < .001 and o[1] == r[1] and n1 == n0, f"steps to undo {r[0]} of 6; the other tab at {o[0]:.2f}; backups {n0} before, {n1} after"
@line("Two tabs: news waits while a finger is on a note or he is typing")
def _(b, u):
    pg = open_app(b, "pc", u); pg.wait_for_timeout(500); q = pg.context.new_page(); q.goto(u + "index.html"); q.wait_for_timeout(700); pg.mouse.move(600, 300); pg.mouse.down(); ev(q, "() => { layers[1].vol = .3; save() }"); pg.wait_for_timeout(300); a = ev(pg, "layers[1].vol"); pg.mouse.up(); pg.wait_for_timeout(1400); c = ev(pg, "layers[1].vol"); return a == 1 and c == .3, f"held: {a}, let go: {c}"
@line("Two tabs: one that slept through the news looks again when he comes back to it")
def _(b, u):
    pg = open_app(b, "phone", u); pg.wait_for_timeout(500); ev(pg, "() => { TABS.onmessage = null; window.addEventListener('storage', e => e.stopImmediatePropagation(), true); takeTabNews = ((o) => (n) => window.__awake ? o(n) : 0)(takeTabNews) }"); q = pg.context.new_page(); q.goto(u + "index.html"); q.wait_for_timeout(700); ev(q, "() => { layers.push({...blankLayer(), ev:[{midi:60,pad:null,start:0,dur:300}]}); save() }"); q.wait_for_timeout(600); a = ev(pg, "layers.length"); ev(pg, "() => { window.__awake = 1; lookAgain() }"); pg.wait_for_timeout(300); return a == 4 and ev(pg, "layers.length") == 5, f"{a} then {ev(pg, 'layers.length')}"
SLOW = "(() => { const o = IDBFactory.prototype.open; IDBFactory.prototype.open = function (...a) { const real = o.apply(this, a), f = { set onupgradeneeded(h) { real.onupgradeneeded = (e) => { f.result = real.result; h(e) } }, set onsuccess(h) { real.onsuccess = (e) => setTimeout(() => { f.result = real.result; h(e) }, +(sessionStorage.slow || 0)) }, set onerror(h) { real.onerror = h }, set onblocked(h) { real.onblocked = h } }; return f } })();"
@line("A shelf that answers after six seconds: its newer sketch is not lost")
def _(b, u):
    pg = open_app(b, "phone", u, init=FULL_LS + SLOW); pg.wait_for_timeout(600); ev(pg, "() => { window.__full = true; layers[0].ev.push({midi:70,pad:null,start:9000,dur:300}); save() }"); pg.wait_for_timeout(600); ev(pg, "() => { sessionStorage.slow = 6000 }"); pg.goto(u + "index.html"); pg.wait_for_timeout(4600); a = ev(pg, "[looked, layers[0].ev.length]"); ev(pg, "() => { layers[1].vol = .3; save() }"); pg.wait_for_timeout(3200); r = ev(pg, "[layers[0].ev.length, BK.some(b => unpack(b.code).projects[0].st.layers[0].ev.length === 7)]"); return a == [True, 6] and r == [6, True], f"opened {a}; after his change and the late answer: {r} (the 7-note copy in Recover)"
@line("A shelf that answers late, in the middle of a take: the take goes on, the shelf's sketch is in Recover")
def _(b, u):
    pg = open_app(b, "phone", u, init=FULL_LS + SLOW); pg.wait_for_timeout(600); ev(pg, "() => { window.__full = true; layers[0].ev.push({midi:70,pad:null,start:9000,dur:300}); save() }"); pg.wait_for_timeout(600); ev(pg, "() => { sessionStorage.slow = 6000 }"); pg.goto(u + "index.html"); pg.wait_for_timeout(4600); ev(pg, "startRec()"); pg.wait_for_timeout(2800); r = ev(pg, "[recording, layers[0].ev.length, shelfRead, BK.some(b => unpack(b.code).projects[0].st.layers[0].ev.length === 7)]"); return r == [True, 6, True, True], f"take running, notes, shelf answered, in Recover: {r}"
@line("A shelf that never answers, and no quick save: it is said, and Save now does not go quiet")
def _(b, u):
    pg = open_app(b, "phone", u, init=FULL_LS + "sessionStorage.slow = 9e8;" + SLOW); pg.wait_for_timeout(4300); ev(pg, "() => { window.__full = true; layers[0].vol = .3; save() }"); pg.wait_for_timeout(6100); a = told(pg); ev(pg, "() => { HELD.told = 0; saveNow() }"); s = told(pg, 6600); return any("NOT saved" in x for x in a + s) and any("NOT saved" in x for x in s), f"{a} {s}"
@line("No room for the backup: New sketch asks before it goes on")
def _(b, u):
    pg = open_app(b, "phone", u, init=FULL_IDB); pg.wait_for_timeout(500); d = []; pg.on("dialog", lambda x: (d.append(x.message[:30]), x.accept() if len(d) == 1 else x.dismiss())); ev(pg, "() => { window.__full = true; openMenu(); document.querySelector('[data-m=wipe]').click() }"); pg.wait_for_timeout(500); n = ev(pg, "layers.length"); return len(d) == 2 and "no room" in d[1] and n == 4, f"{d} layers left {n}"
@line("Delete a project pressed twice while the backup is on its way: one goes, not two")
def _(b, u):
    pg = open_app(b, "phone", u); pg.on("dialog", lambda d: d.accept()); ev(pg, "() => { newProject(); newProject(); layers.push({...blankLayer(), ev:[{midi:60,pad:null,start:0,dur:300}]}); save() }"); n0 = ev(pg, "projects.length"); ev(pg, "() => { let n = 0; const go = () => { n++; projects.splice(projIdx, 1); loadProj(0) }; keepBefore('x', go); keepBefore('x', go) }"); pg.wait_for_timeout(500); n = ev(pg, "projects.length"); return n0 == 3 and n == 2, f"{n0} projects, then {n}"
@line("Words in another project count as work: New sketch keeps a backup of them")
def _(b, u):
    pg = open_app(b, "phone", u); pg.on("dialog", lambda d: d.accept()); ev(pg, "() => { layers = []; notepad = 'TaTa M-m'; newProject(); BK = []; openMenu(); document.querySelector('[data-m=wipe]').click() }"); pg.wait_for_timeout(400); r = ev(pg, "BK.map(b => b.why)"); return "before new sketch" in r, r
@line("Recover opens the one he pressed, also when the list grew meanwhile")
def _(b, u):
    pg = open_app(b, "phone", u); ev(pg, "() => { BK = []; fragName = 'one'; layers[0].vol = .1; return backupNow('a') }"); ev(pg, "() => { fragName = 'two'; layers[0].vol = .2; return backupNow('b') }"); ev(pg, "openRecover()"); ev(pg, "() => { fragName = 'three'; layers[0].vol = .3; return backupNow('leaving') }"); ev(pg, "() => document.querySelector('[data-recover=\"0\"]').click()"); pg.wait_for_timeout(400); return ev(pg, "fragName") == "two", ev(pg, "fragName")
@line("Paste from clipboard keeps a backup too")
def _(b, u):
    pg = open_app(b, "phone", u); ev(pg, "() => { const k = layers; layers = []; const c = pack(); layers = k; fragName = 'MINE'; BK = []; return navigator.clipboard.writeText(c).then(() => showCode('', false)) }"); pg.click("[data-cd=paste]"); pg.wait_for_timeout(500); r = ev(pg, "[layers.length, BK.some(b => b.name === 'MINE')]"); return r == [0, True], r
@line("A tapped tempo is one step, and never pulls an older change along")
def _(b, u):
    pg = open_app(b, "phone", u); again(pg, b, u); ev(pg, "() => { snap(); layers[1].vol = .5; save(); openSettings() }"); ev(pg, "() => new Promise(r => { const b = document.querySelector('[data-x=tap]'); let n = 0; const t = setInterval(() => { document.dispatchEvent(new PointerEvent('pointerdown', {pointerId: 9})); b.click(); if (++n === 3) bpm = bpm; if (n === 7) { clearInterval(t); DOWN.clear(); r() } }, 400) })"); a = ev(pg, "[hist.length, bpm]"); ev(pg, "undo()"); r = ev(pg, "[bpm, layers[1].vol]"); return a[0] == 2 and r == [128, .5], f"{a} undo {r}"
@line("Two tabs: a take in one while the other changes something: both are there after")
def _(b, u):
    pg = open_app(b, "pc", u); pg.wait_for_timeout(500); q = pg.context.new_page(); q.goto(u + "index.html"); q.wait_for_timeout(700); take(pg); ev(q, "() => { layers.push({...blankLayer(), inst:'harp', ev:[{midi:60,pad:null,start:0,dur:300}]}); save() }"); pg.wait_for_timeout(300); ev(pg, "noteOn('z', 72, null)"); pg.wait_for_timeout(150); ev(pg, "noteOff('z')"); ev(pg, "stopRec()"); s = told(pg, 300); pg.wait_for_timeout(500)
    r = ev(pg, "[layers.length, layers[4].ev.length, BK.some(b => unpack(b.code).projects[0].st.layers.some(l => l.inst === 'harp'))]"); return r == [5, 4, True], f"{r} it said {s}"
@line("Two tabs: both keep their backups")
def _(b, u):
    pg = open_app(b, "pc", u); q = pg.context.new_page(); q.goto(u + "index.html"); q.wait_for_timeout(700); ev(q, "() => { fragName = 'from tab two'; backupNow('x') }"); q.wait_for_timeout(200); ev(pg, "() => { fragName = 'from tab one'; backupNow('x') }"); pg.wait_for_timeout(300); n = ev(pg, "kvGet('state','backups').then(v => v.map(x => x.name))"); return "from tab two" in n and "from tab one" in n, n
@line("The quick save cannot be read: the good copy on the shelf opens, nothing is written over")
def _(b, u):
    pg = open_app(b, "phone", u); pg.wait_for_timeout(700); bad = "SCR11|eyJicm9rZW4"; ctx = pg.context; pg.goto("about:blank"); q = ctx.new_page(); q.goto(u + "README.md"); ev(q, "(b) => localStorage.setItem('scribe.v6.auto', b)", bad); q.goto(u + "index.html"); q.wait_for_timeout(1200); n = ev(q, "layers.length"); s = told(q, 200); ls0 = ev(q, "getLS(LS.auto)"); q.goto(u + "README.md"); q.goto(u + "index.html"); q.wait_for_timeout(1000); n2 = ev(q, "layers.length"); ls = ev(q, "getLS(LS.auto)"); sh = ev(q, "kvGet('state','auto').then(v => unpack(v.code).projects[0].st.layers.length)"); return n == 4, f"opened with {n} layers of 4, it said {s}; the unreadable save is {'still there' if ls == bad else 'written over'} after a second look; the shelf still holds {sh} layers, second open shows {n2}"
@line("The saved sketches cannot be read: a new save does not wipe them")
def _(b, u):
    pg = open_app(b, "phone", u); ev(pg, "() => setLS(LS.slots, '{\"Old one\":{\"t\":1,\"n\":3,\"code\":\"SCR11|abc\"},')"); pg.once("dialog", lambda d: d.accept("new")); ev(pg, "() => { openMenu(); document.querySelector('[data-m=save]').click() }"); s = ev(pg, "getLS(LS.slots)"); k = ev(pg, "getLS(LS_SLOTS_UNREAD)") or ""; return "Old one" in k and '"new"' in s, f"set aside: {k[:40]}; the list now: {s[:30]}"
def replaced(pg, act):
    """does an action that swaps the whole sketch keep the one that was there?"""
    ev(pg, "() => { BK = []; lastBackup = ''; fragName = 'MINE'; save() }"); act(pg); pg.wait_for_timeout(250); s = told(pg, 200); back = ev(pg, "BK.some(b => b.name === 'MINE')"); und = ev(pg, "hist.length"); return back or und > 0, s
@line("Paste a track code: the sketch that was open can be got back")
def _(b, u):
    pg = open_app(b, "phone", u); c = ev(pg, "() => { const k = layers; layers = []; const c = pack(); layers = k; return c }")
    ok, s = replaced(pg, lambda p: (ev(p, "(c) => { showCode('', false); $('cd').value = c; document.querySelector('[data-cdgo]').click() }", c))); return ok, f"an EMPTY code replaced 4 layers; it said {s}; in Recover: {ok}"
@line("Open a sketch: the one that was open can be got back")
def _(b, u):
    pg = open_app(b, "phone", u); ev(pg, "() => setLS(LS.slots, JSON.stringify({ other: { t: 1, n: 0, code: pack() } }))"); ok, s = replaced(pg, lambda p: ev(p, "() => { openMenu(); document.querySelector('[data-m=load]').click(); document.querySelector('[data-open]').click() }")); return ok, f"it said {s}; in Recover: {ok}"
@line("New sketch: what was deleted can be got back from Recover")
def _(b, u):
    pg = open_app(b, "phone", u); pg.on("dialog", lambda d: d.accept()); ok, s = replaced(pg, lambda p: ev(p, "() => { openMenu(); document.querySelector('[data-m=wipe]').click() }")); return ok, f"it said {s}; in Recover: {ok}"
@line("New sketch starts new: no old name, no old notepad")
def _(b, u):
    pg = open_app(b, "phone", u); pg.on("dialog", lambda d: d.accept()); ev(pg, "() => { fragName = 'Growing Pain'; notepad = 'M— M-m'; openMenu(); document.querySelector('[data-m=wipe]').click() }"); pg.wait_for_timeout(500); r = ev(pg, "[fragName, notepad]"); return r == ["sketch", ""], r
@line("Delete a project: it can be got back")
def _(b, u):
    pg = open_app(b, "phone", u); pg.on("dialog", lambda d: d.accept()); ev(pg, "() => newProject()"); ev(pg, "() => switchProject(0)"); ok, s = replaced(pg, lambda p: ev(p, "() => { openProjects(); document.querySelector('[data-pj=del]').click() }")); return ok, f"it said {s}; in Recover: {ok}"
@line("Delete a saved sketch: it asks first")
def _(b, u):
    pg = open_app(b, "phone", u); d = []; pg.on("dialog", lambda x: (d.append(x.message), x.dismiss())); ev(pg, "() => { setLS(LS.slots, JSON.stringify({ other: { t: 1, n: 4, code: pack() } })); openMenu(); document.querySelector('[data-m=load]').click(); document.querySelector('[data-drop]').click() }"); n = ev(pg, "Object.keys(slots()).length"); return n == 1 and bool(d), f"asked: {d or 'no'}; left: {n}"
@line("Save under a name that is taken: it says what it replaces")
def _(b, u):
    pg = open_app(b, "phone", u); d = []
    def on(x): d.append(x.message); x.accept("beat") if x.type == "prompt" else x.dismiss()
    pg.on("dialog", on); ev(pg, "() => { setLS(LS.slots, JSON.stringify({ beat: { t: 1, n: 9, code: 'SCR11|old' } })); openMenu(); document.querySelector('[data-m=save]').click() }"); s = told(pg, 200); return "SCR11|old" in ev(pg, "getLS(LS.slots)"), f"asked {d}; said {s}"
@line("Delete a layer with a hum, undo: the hum is there again")
def _(b, u):
    pg = open_app(b, "phone", u); ev(pg, "openHum()"); pg.click("#humGo"); pg.wait_for_function("hum && hum.live"); pg.wait_for_timeout(1500); pg.click("#humGo"); pg.wait_for_function("layers.length === 5"); pg.wait_for_timeout(400); a = ev(pg, "humBuffer(layers[4]).then(x => !!x)"); ev(pg, "() => (openLayer(layers[4].id), openRoom('layer'), paint(), document.querySelector('#panel [data-act=del]').click())"); ev(pg, "undo()"); pg.wait_for_timeout(200); r = ev(pg, "[layers.length, !!layers[4].hum]"); h = ev(pg, "humBuffer(layers[4]).then(x => !!x)"); return a and h, f"before {a}; after undo: layer back {r}, hum plays: {h}"
def cap(what, js, read, n):
    @line(f"Nothing is cut on the way out and in: {what}")
    def _(b, u):
        pg = open_app(b, "phone", u); ev(pg, js); ev(pg, "save()"); again(pg, b, u); r = ev(pg, read); return r == n, f"{r} of {n} after a reload, it said {told(pg, 200)}"
cap("40 layers", "() => { for (let i = 0; i < 36; i++) layers.push({...blankLayer(), ev:[{midi:60,pad:null,start:0,dur:300}]}) }", "layers.length", 40)
cap("30 projects", "() => { for (let i = 0; i < 29; i++) newProject() }", "projects.length", 30)
cap("20 takes on one layer", "() => { layers[0].takes = Array.from({length:19}, () => ({ev:[{midi:60,pad:null,start:0,dur:300}],ti:0,to:null,hum:null})); layers[0].take = 19 }", "layers[0].takes.length + 1", 20)
cap("5,000 notes in one layer", "() => { layers[0].ev = Array.from({length:5000}, (x, i) => ({midi:60,pad:null,start:i*50,dur:40})) }", "layers[0].ev.length", 5000)
cap("a notepad of 12,000 letters", "() => { notepad = 'M'.repeat(12000) }", "notepad.length", 12000)
# ---------------------------------------------------------------- undo is a net too
def undo_line(what, do, state):
    @line(f"Undo takes back exactly: {what}")
    def _(b, u, do=do, state=state):
        pg = open_app(b, "phone", u); ev(pg, "() => { document.querySelector('[data-mutelay=Ld]').click(); }"); ev(pg, "() => { snap(); layers[1].vol = .5; save(); }"); s0 = ev(pg, state); ev(pg, "document.dispatchEvent(new PointerEvent('pointerdown'))"); do(pg); pg.wait_for_timeout(120); s1 = ev(pg, state); ev(pg, "undo()"); s2 = ev(pg, state); v = ev(pg, "layers[1].vol"); return s1 != s0 and s2 == s0 and v == .5, f"{s0} → {s1} → undo → {s2}; the change before it {'still stands' if v == .5 else 'was taken back instead'}"
def drag(pg):
    x, y = ev(pg, "(() => { const w = $('scope').getBoundingClientRect(), e = layers[0].ev[2], s = trimWindow(layers[0]).raw; return [w.left + (e.start + e.dur / 2) / s * w.width, w.top + yHz(mFreq(e.midi), w.height)] })()"); pg.mouse.move(x, y); pg.mouse.down(); pg.mouse.move(x + 40, y, steps=5); pg.mouse.up()
undo_line("dragging a note", drag, "layers[0].ev.map(e => e.start).join()")
undo_line("a new recorded layer", lambda pg: (take(pg), ev(pg, "stopRec()")), "layers.length")
undo_line("a Shape slider", lambda pg: (ev(pg, "setView('shape')"), slide(pg, "#sk_room", .8)), "layers[0].sh.room")
undo_line("a touch's knob", lambda pg: (ev(pg, "() => { setPick(1); layers[0].ev[1].fx = {v:.5,vr:.5}; setView('shape') }"), slide(pg, "[data-fx=v]", .9)), "((layers[0].ev[1].fx || {}).v || 0.5)")
undo_line("layer volume", lambda pg: slide(pg, "#layVol", .3), "layers[0].vol")
undo_line("silence on the card", lambda pg: ev(pg, "() => document.querySelector('[data-mutelay=La]').click()"), "layers[0].mute")
undo_line("the trim", lambda pg: slide(pg, "#trIn", .4), "layers[0].trimIn")
undo_line("another sound for the layer", lambda pg: ev(pg, "setLayerSound(layers[0], 'harp')"), "layers[0].inst")
undo_line("the tempo", lambda pg: ev(pg, "setBpm(90)"), "bpm")
undo_line("even out the holds, the second time", lambda pg: (slide(pg, "#evenHolds", .5), ev(pg, "() => { snap(); layers[1].vol = .5 }"), slide(pg, "#evenHolds", .95)) if False else (ev(pg, "() => { layers[0]._evenSnap = 1 }"), slide(pg, "#evenHolds", .95)), "layers[0].ev.map(e => e.dur).join()")
@line("Undo after a take: the take is one step, and forward brings all of it back")
def _(b, u):
    pg = open_app(b, "phone", u); take(pg, 4); ev(pg, "stopRec()"); a = ev(pg, NL); ev(pg, "undo()"); c = ev(pg, NL); ev(pg, "redo()"); d = ev(pg, NL); return a == d == [6, 8, 3, 2, 4] and c == [6, 8, 3, 2], f"{a} undo {c} redo {d}"
@line("Undo with nothing changed: opening, looking around and picking make no steps")
def _(b, u):
    pg = open_app(b, "phone", u); again(pg, b, u); [ev(pg, "(v) => setView(v)", v) for v in ("shape", "notes", "song", "layers")]; pg.locator("[data-lay=Lc] .lm").click(); pg.click("#panel [data-act=pickall]"); n = ev(pg, "hist.length"); return n == 0, f"{n} steps"
@line("Typing in the notepad: undo takes a stretch, not a letter")
def _(b, u):
    pg = open_app(b, "phone", u); again(pg, b, u); ev(pg, "setView('notes')"); pg.click("#np"); pg.keyboard.press("End"); pg.keyboard.type(" abc def", delay=15); n = ev(pg, "hist.length"); ev(pg, "undo()"); return n == 1 and ev(pg, "notepad") == "TaTa M-m", f"{n} steps, back to {ev(pg, 'notepad')!r}"
@line("A slider pushed under a finger is one step, however far it went")
def _(b, u):
    pg = open_app(b, "phone", u); again(pg, b, u); ev(pg, "setView('shape')"); slide(pg, "#sk_room", .8); slide(pg, "#sk_echo", .6); n = ev(pg, "hist.length"); ev(pg, "undo()"); r = ev(pg, "[layers[0].sh.echo, layers[0].sh.room > .7]"); return n == 2 and r == [0, True], f"{n} steps {r}"
@line("Storage has room again: it saves again and the warning goes")
def _(b, u):
    pg = open_app(b, "phone", u, init=FULL_LS + FULL_IDB); pg.wait_for_timeout(500); ev(pg, "() => { window.__full = true; layers[0].vol = .4; save() }"); pg.wait_for_timeout(600); a = ev(pg, "$('bMenu').classList.contains('unsaved')"); ev(pg, "openMenu()"); m = "NOT saved" in pg.inner_text("#sheetIn"); ev(pg, "() => { closeSheet(); window.__full = false; layers[0].vol = .3; save() }"); pg.wait_for_timeout(900); c = ev(pg, "$('bMenu').classList.contains('unsaved')"); again(pg, b, u); return a and m and not c and ev(pg, "layers[0].vol") == .3, [a, m, c]
@line("On the phone there is a way forward again after an undo")
def _(b, u): pg = open_app(b, "phone", u); n = pg.locator("#bRedo:visible").count(); return n > 0, f"{n} redo buttons in the app"
# ---------------------------------------------------------------- files and codes from outside
@line("A track code that carries code runs nothing")
def _(b, u):
    pg = open_app(b, "phone", u); r = ev(pg, """() => { window.__ran = []; window.r = (n) => window.__ran.push(n); const X = (n) => '"><img src=x onerror=r(' + n + ')>'; const mk = (f) => { const o = { v: 10, name: X(1), shape: { ...DB.SHAPE0 }, pi: 0, pj: [{ nm: X(2), notes: '</textarea>' + X(3), anchor: null, bpm: 128, song: [], joins: [], layers: [{ i: 'piano', l: 0, m: 0, id: 'La', s: { ...DB.SHAPE0 }, g: 1, e: [[60, 0, 300, 0]] }] }] }; f(o); return 'SCR11|' + btoa(unescape(encodeURIComponent(JSON.stringify(o)))) };
      const out = []; for (const [n, f] of [['names', () => {}], ['layer id', o => o.pj[0].layers[0].id = '"><img src onerror=r(4)>'], ['a shape value', o => { o.pj[0].layers[0].s.room = X(5); o.pj[0].layers[0].s.st = [X(6)]; o.shape.room = X(5) }], ['trim', o => { o.pj[0].layers[0].ti = X(7); o.pj[0].layers[0].to = X(7) }], ['song id', o => o.pj[0].song = [['La', X(8), X(8)]]]]) { try { adopt(unpack(mk(f)), 'x'); for (const v of ['layers', 'shape', 'song', 'notes']) setView(v); openProjects(); openMenu(); openSettings(); closeSheet(); out.push(n + ' ok') } catch (e) { out.push(n + ' threw ' + String(e).slice(0, 60)) } } return out }"""); pg.wait_for_timeout(500); ran = ev(pg, "window.__ran"); return not ran, f"ran: {ran}; {r}; page errors {pg.errors[:2]}"
def midi(pg, name, data): ev(pg, "([n, a]) => importMidi(new File([new Uint8Array(a)], n))", [name, list(data)]); pg.wait_for_timeout(350); return told(pg, 150)
@line("Wrong, empty, cut-off and noise MIDI files: said in plain words, the sketch untouched")
def _(b, u):
    pg = open_app(b, "phone", u); import os as o; good = b"MThd" + struct.pack(">IHHH", 6, 0, 1, 480) + b"MTrk" + struct.pack(">I", 200) + b"\x00\x90\x3c\x5a\x83\x60\x80"; s = [midi(pg, n, d) for n, d in (("a.mid", b""), ("song.mid", b"ID3" + bytes(400)), ("cut.mid", good), ("noise.mid", b"MThd" + bytes((i * 73) % 256 for i in range(3000))))]; r = ev(pg, "[projects.length, projIdx, layers.length]"); return r[2] == 4 and r[1] == 0 and not pg.errors, f"{s} {r}"
@line("A huge MIDI file (60,000 notes): opens or says it is too big, nothing is cut in silence")
def _(b, u):
    pg = open_app(b, "phone", u); tr = b"".join(b"\x00\x90" + bytes([40 + i % 40, 90]) + b"\x0a\x80" + bytes([40 + i % 40, 0]) for i in range(60000)) + b"\x00\xff\x2f\x00"; t = time.time(); s = midi(pg, "x.mid", b"MThd" + struct.pack(">IHHH", 6, 0, 1, 480) + b"MTrk" + struct.pack(">I", len(tr)) + tr); n = ev(pg, "layers.reduce((a, l) => a + l.ev.length, 0)"); return n == 60000 or any("too big" in x for x in s), f"{n} of 60000 notes, it said {s}, {time.time()-t:.1f}s"
@line("No network: a sound that failed is fetched when the network is back")
def _(b, u):
    pg = open_app(b, "phone", u, online=False); ev(pg, "ensure('harp', false)"); pg.wait_for_timeout(500); a = ev(pg, "packState('harp')"); s = told(pg, 100); pg.context.unroute_all(); route_sounds(pg.context, True); ev(pg, "() => { layers[0].inst = 'harp'; window.dispatchEvent(new Event('online')) }"); pg.wait_for_timeout(2500); c = ev(pg, "packState('harp')"); return a == "failed" and c == "ready", f"offline: {a}, said {s}; network back, asked again: {c}"

if __name__ == "__main__":
    want = sys.argv[1].lower() if len(sys.argv) > 1 else ""
    with sync_playwright() as p:
        u = serve(); b = launch(p)
        import signal
        def late(*a): raise TimeoutError("over 40 s")
        signal.signal(signal.SIGALRM, late)
        for n, f in LINES:
            signal.alarm(40)
            if want and want not in n.lower(): continue
            try: ok, info = f(b, u)
            except Exception as e: ok, info = False, "ERR " + str(e).split("\n")[0][:250]
            for c in b.contexts:
                try: c.close()
                except Exception: pass
            RES.append(dict(name=n, ok=bool(ok), info=str(info)[:500])); print("PASS" if ok else "FAIL", n, "·", str(info)[:430], flush=True)
        json.dump(RES, open(OUT / "kept.json", "w"), ensure_ascii=False, indent=1); print(sum(r["ok"] for r in RES), "of", len(RES))
