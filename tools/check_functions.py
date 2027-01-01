"""Every function of the Scribe, used, with its real result proven. One line per control.
   python3 check_functions.py [phone|pc] [part of a line's name]
A control in the app that no line covers fails; so does a line whose control has gone."""
import sys, re, json, zipfile, wave, io, struct
from lib import *
LINES, COVER, RES = [], set(), []
HANDS = {}
def line(name, covers="", only=None, view="layers", sel="La", hands=None):
    def d(f): LINES.append((name, covers.split(), only, view, sel, f, hands)); return f
    return d
L = lambda pg, i="La": pg.evaluate("(i) => JSON.parse(JSON.stringify(layers.find(l => l.id === i) || null))", i)
sel_l = lambda pg: pg.evaluate("JSON.parse(JSON.stringify(layers.find(l=>l.id===selL)||null))")
ev = lambda pg, js, *a: pg.evaluate(js, *a)
def pick(pg, i=0): ev(pg, "(i) => { setPick(i, false); paint(); }", i)
def A(x): return f"#panel [data-act={x}]"
def sheet_open(pg): return ev(pg, "!$('sheet').classList.contains('hidden')")
def dlg(pg, answer):
    pg.once("dialog", lambda d: d.accept(answer) if answer not in (None, False) else d.dismiss())

# ---------------------------------------------------------------- header
@line("the version is the build's own, in the title and in his mark")
def _(pg, sz): v = ev(pg, "DB.version"); tap(pg, "#bMenu"); return v in pg.title() and v in pg.inner_text("#sheetIn"), v
@line("What's new opens from the version, and names this build first", "#bVer data-m=news", only=None)
def _(pg, sz):
    ev(pg, "toList()"); (tap(pg, "#bVer") if sz == "pc" else (tap(pg, "#bMenu"), tap(pg, "[data-m=news]"))); t = pg.inner_text("#sheetIn"); return ev(pg, "DB.version === NEWS[0].v") and ev(pg, "DB.version") in t, t[:10]
@line("Find a pitch by ear: lower, higher, again, steps, that is the one", "#bFind data-pf=dn data-pf=up data-pf=again data-pf=jump data-pf=ok")
def _(pg, sz):
    tap(pg, "#bFind"); a = pg.inner_text("#pfN"); p0 = peak(pg); tap(pg, "[data-pf=up]"); b = pg.inner_text("#pfN"); tap(pg, "[data-pf=dn]"); tap(pg, "[data-pf=dn]"); c = pg.inner_text("#pfN")
    tap(pg, "[data-pf=again]"); p1 = peak(pg); s0 = pg.inner_text("#pfJ"); tap(pg, "[data-pf=jump]"); tap(pg, "[data-pf=jump]"); s1 = pg.inner_text("#pfJ"); tap(pg, "[data-pf=ok]")
    return a != b != c and p0 > .001 and p1 > .001 and s0 != s1 and not sheet_open(pg) and "that note is" in toast(pg), f"{a} {b} {c} peaks {p0} {p1} {s0}>{s1} {toast(pg)}"
@line("Redo goes forward again after an undo", "#bRedo")
def _(pg, sz): tap(pg, A("mute")); tap(pg, "#bUndo"); a = L(pg)["mute"]; tap(pg, "#bRedo"); return not a and L(pg)["mute"], a
@line("? opens the tour and guide", "#bHelp")
def _(pg, sz): tap(pg, "#bHelp"); return "eight lines" in pg.inner_text("#sheetIn").lower() or ev(pg, "!!document.querySelector('[data-tourgo]')"), ""
@line("Menu opens and closes, and a tap outside closes it", "#bMenu data-close")
def _(pg, sz):
    tap(pg, "#bMenu"); a = sheet_open(pg); tap(pg, "#sheetIn [data-close]"); b = sheet_open(pg); tap(pg, "#bMenu"); pg.mouse.click(5, 5); return a and not b and not sheet_open(pg), ""
# ---------------------------------------------------------------- layer strip
@line("Projects button opens Projects", "#projBtn")
def _(pg, sz): tap(pg, "#projBtn"); return ev(pg, "!!document.querySelector('[data-pj=new]')"), ""
@line("New project: empty, with the tempo carried, the old one kept", "data-pj=new")
def _(pg, sz): tap(pg, "#projBtn"); tap(pg, "[data-pj=new]"); r = ev(pg, "[projects.length, projIdx, layers.length, projects[0].data.layers.length]"); return r == [2, 1, 0, 4], r
@line("Open another project and come back", "data-proj")
def _(pg, sz): tap(pg, "#projBtn"); tap(pg, "[data-pj=new]"); tap(pg, "#projBtn"); tap(pg, "[data-proj='0']"); r = ev(pg, "[projIdx, layers.length]"); return r == [0, 4], r
@line("Rename a project", "data-pj=rename")
def _(pg, sz): tap(pg, "#projBtn"); dlg(pg, "Night <b>one</b>"); tap(pg, "[data-pj=rename]"); return pg.inner_text("#projName") == "Night <b>one</b>", pg.inner_text("#projName")
@line("Copy a project: a true copy, changing it leaves the first alone", "data-pj=copy")
def _(pg, sz):
    tap(pg, "#projBtn"); tap(pg, "[data-pj=copy]"); ev(pg, "() => { layers[0].ev[0].midi = 99; }"); r = ev(pg, "[projects.length, layers.length, projects[0].data.layers[0].ev[0].midi]"); return r == [2, 4, 60], r
@line("Delete a project asks first; the last one stays", "data-pj=del")
def _(pg, sz):
    tap(pg, "#projBtn"); tap(pg, "[data-pj=del]"); t = toast(pg); tap(pg, "[data-pj=new]"); tap(pg, "#projBtn"); dlg(pg, False); tap(pg, "[data-pj=del]"); a = ev(pg, "projects.length")
    dlg(pg, ""); tap(pg, "[data-pj=del]"); c = ev(pg, "[projects.length, layers.length]"); return a == 2 and c == [1, 4] and "last project stays" in t, f"{a} {c} {t}"
@line("Move the picked layer to a new project from the Projects sheet", "data-movep2")
def _(pg, sz): tap(pg, "#projBtn"); tap(pg, "[data-movep2=new]"); r = ev(pg, "[layers.length, projects.length, projects[1].data.layers.length]"); return r == [3, 2, 1], r
@line("▶ all plays every layer, ticked or not, and stops", "#playAll")
def _(pg, sz):
    ev(pg, "() => { layers[3].pk = false; renderStrip(); }"); tap(pg, "#playAll"); pg.wait_for_function("playing", timeout=20000); a = ev(pg, "[playMode, layers.map(l => layerAudible(l))]"); p = peak(pg); tap(pg, "#playAll")
    return a == ["all", [True] * 4] and p > .01 and not ev(pg, "playing"), f"{a} {p}"
@line("Tapping a string opens the layer, the arrow goes back to the strings", "data-lay data-act=tolist")
def _(pg, sz):
    ev(pg, "toList()"); pg.locator("[data-lay=Lc] .ln").click(); a = ev(pg, "[selL, document.body.dataset.show]")
    if sz == "pc": return a == ["Lc", "tools"], a
    tap(pg, A("tolist")); return a == ["Lc", "tools"] and ev(pg, "document.body.dataset.show") == "list", a
@line("+ empty makes an empty layer", "#addLay")
def _(pg, sz): tap(pg, "#addLay"); r = ev(pg, "[layers.length, layers[4].ev.length, selL === layers[4].id]"); return r == [5, 0, True], r
@line("With nothing in it yet: play it, sing it, hum it", "data-way")
def _(pg, sz):
    ev(pg, "() => { layers = []; selL = null; layOpen = false; renderStrip(); paint() }"); got = []
    tap(pg, "[data-way=sing]"); got.append(ev(pg, "!!$('singGo')")); tap(pg, "#sheetIn [data-close]"); tap(pg, "[data-way=hum]"); got.append(ev(pg, "!!$('humGo')")); tap(pg, "#sheetIn [data-close]"); tap(pg, "[data-way=play]"); got.append(sz == "pc" or ev(pg, "!document.body.classList.contains('kb-fold')")); return all(got), got
@line("A layer has two sides, and the names above change the screen", "data-v=layers data-v=shape data-v=notes data-v=song")
def _(pg, sz):
    got = []; tap(pg, ".sides [data-v=shape]"); got.append(ev(pg, "view")); tap(pg, ".sides [data-v=layers]"); got.append(ev(pg, "view")); ev(pg, "toList()")
    for v in ("song", "notes", "layers"): tap(pg, f"#seg [data-v={v}]"); got.append(ev(pg, "view"))
    return got == ["shape", "layers", "song", "notes", "layers"], got
@line("The tick on a card leaves it out of play and stays after a reload", "data-picklay")
def _(pg, sz):
    tap(pg, "[data-picklay=Ld]"); a = ev(pg, "[layers[3].pk, mix(0, PICK).some(e => e.lay === 'Ld'), unpack(getLS(LS.auto)).projects[0].st.layers[3].pk]"); return a == [False, False, False], a
@line("▶ on a card plays that layer alone", "data-playlay")
def _(pg, sz): tap(pg, "[data-playlay=La]"); pg.wait_for_function("playing", timeout=20000); s = ev(pg, "soloId"); p = peak(pg); tap(pg, "[data-playlay=La]"); return s == "La" and p > .01 and not ev(pg, "playing"), f"{s} {p}"
@line("♪ on a card silences it", "data-mutelay")
def _(pg, sz): tap(pg, "[data-mutelay=La]"); return ev(pg, "[layers[0].mute, mix(0,null).some(e=>e.lay==='La')]") == [True, False], ""
@line("hum opens Hum it first", "#humLay")
def _(pg, sz): tap(pg, "#humLay"); r = ev(pg, "!!$('humGo')"); tap(pg, "#sheetIn [data-close]"); return r, ""
# ---------------------------------------------------------------- hum (Chrome's own fake microphone: a beep)
@line("Hum: start, stop, a new layer comes with the hum kept, hear my hum plays it", "data-hum=go data-act=hearhum", hands="his real voice in his real microphone")
def _(pg, sz):
    tap(pg, "#humLay"); tap(pg, "#humGo"); pg.wait_for_function("hum && hum.live"); pg.wait_for_timeout(2600); tap(pg, "#humGo"); pg.wait_for_function("layers.length === 5", timeout=8000); l = ev(pg, "({ n: layers[4].ev.length, k: !!(layers[4].hum && HUMS[layers[4].hum.k]) })")
    pg.wait_for_timeout(300); tap(pg, A("hearhum")); pg.wait_for_timeout(100); s = ev(pg, "!!humSrc"); p = peak(pg, 1500); return l["k"] and s and p > .001, f"{l} hum plays {p}"
@line("Hum with the other layers playing", "data-hum=others")
def _(pg, sz):
    tap(pg, "#humLay"); tap(pg, "[data-hum=others]"); on = ev(pg, "hum.others"); tap(pg, "#humGo"); pg.wait_for_function("hum && hum.live"); pg.wait_for_timeout(900); n = ev(pg, "playVoices.size + pumps.length"); tap(pg, "#sheetIn [data-close]"); return on and n > 0 and ev(pg, "hum === null && layers.length === 4"), n
# ---------------------------------------------------------------- singing (the same beep)
@line("Sing: the others play along, it lands as a layer with the voice in it, and it can be tuned", "#singLay data-sing=go #inTune #nud", hands="his real voice, in tune and out of tune, on his headphones")
def _(pg, sz):
    ev(pg, "() => { clickOn = false }"); tap(pg, "#singLay"); tap(pg, "#singGo"); pg.wait_for_function("sing && sing.mic && sing.mic.from != null && ctx.currentTime > sing.mic.from", timeout=30000); g = ev(pg, "pumps.length + playVoices.size"); pg.wait_for_timeout(2600); kept = ev(pg, "kvGet('state', 'take~' + sing.mic.k).then(t => !!t && t.bits)"); tap(pg, "#singGo")
    pg.wait_for_function("layers.length === 5", timeout=20000); pg.wait_for_timeout(300); l = ev(pg, "({ i: layers[4].inst, k: !!VOX[layers[4].aud.k], n: layers[4].ev.length, left: layers[4].trimIn })"); slide(pg, "#inTune", .95); slide(pg, "#nud", .8); v = ev(pg, "[layers[4].inTune, layers[4].nud]"); tap(pg, A("playlay")); pg.wait_for_function("playing"); p = peak(pg, 1500); ev(pg, "stop()"); gone = ev(pg, "kvKeys('state').then(k => !k.some(x => String(x).startsWith('take')))")
    return l["i"] == "sing" and l["k"] and g > 0 and kept and gone and v[0] > .9 and v[1] > 60 and p > .001, f"{l} {v} peak {p} kept in {kept}"
@line("Sing: without headphones, and Cancel keeps nothing", "data-sing=room")
def _(pg, sz):
    tap(pg, "#singLay"); tap(pg, "[data-sing=room]"); a = ev(pg, "sing.room"); tap(pg, "#singGo"); pg.wait_for_function("sing && sing.live", timeout=9000); tap(pg, "#sheetIn [data-close]"); pg.wait_for_timeout(200); return a and ev(pg, "sing === null && layers.length === 4 && !playing"), a
# ---------------------------------------------------------------- keyboard
def key(pg, m):
    """a spot on that key that is really there to press: inside the part of the keyboard that shows, off the black keys"""
    r = ev(pg, """(m) => { const k = document.querySelector('#kb [data-m="' + m + '"]').getBoundingClientRect(), b = $('bKb').getBoundingClientRect();
      for (const fy of [.9, .7, .5, .3]) for (const fx of [.5, .15, .85, .3, .7]) { const x = k.left + k.width * fx, y = b.top + Math.min(k.height, b.height) * fy, e = document.elementFromPoint(x, y); if (e && e.closest('[data-m]') && e.closest('[data-m]').dataset.m == m) return [x, y] } return null }""", m); pg.mouse.move(*r); return r
def rec(pg):
    r = pg.locator("#bRec").bounding_box(); pg.mouse.click(r["x"] + r["width"] / 2, r["y"] + r["height"] / 2); pg.wait_for_timeout(80)
def open_kb(pg, sz):
    if sz == "phone" and ev(pg, "document.body.classList.contains('kb-fold')"): tap(pg, "#zKb .chev")
    pg.wait_for_timeout(120)
@line("The keyboard strip opens and folds", "data-z=Kb")
def _(pg, sz):
    f = "() => document.body.classList.contains('kb-fold') || $('bKb').classList.contains('hidden')"; a = ev(pg, f); vis = pg.locator("#zKb .chev").is_visible()
    if not vis: return sz == "pc", "always open on the PC, no arrow shown"
    tap(pg, "#zKb .chev"); b = ev(pg, f); tap(pg, "#zKb .chev"); return a != b and ev(pg, f) == a, f"{a}>{b}"
@line("A key sounds and lets go", "data-m")
def _(pg, sz):
    open_kb(pg, sz); ev(pg, "ensure('piano', true)"); pg.wait_for_function("packState('piano')==='ready'", timeout=20000)
    KEY = 60; key(pg, KEY); pg.mouse.down(); p = peak(pg, 300); n = ev(pg, "live.size"); pg.mouse.up(); return p > .01 and n == 1 and ev(pg, "live.size") == 0, f"{p}"
@line("▼ and ▲ move the keyboard an octave, and stop at the ends", "#bDn #bUp")
def _(pg, sz):
    open_kb(pg, sz); a = ev(pg, "octave"); tap(pg, "#bUp"); b = ev(pg, "octave"); tap(pg, "#bDn"); tap(pg, "#bDn"); c = ev(pg, "octave"); [tap(pg, "#bDn") for _ in range(8)]; d = ev(pg, "octave"); return b == a + 1 and c == a - 1 and d == ev(pg, "DB.OCT_MIN"), f"{a} {b} {c} {d}"
@line("Sound picks what the keyboard plays; drums turn it into pads", "#bSound data-ins data-p data-fam")
def _(pg, sz):
    open_kb(pg, sz); tap(pg, "#bSound"); n = 0
    for i in range(pg.locator("[data-fam]").count()): pg.locator("[data-fam]").nth(i).click(); n += pg.locator("[data-ins]").count()
    tap(pg, "[data-ins=drums]"); a = ev(pg, "[inst, !$('dpads').classList.contains('hidden')]"); pads = pg.locator("#dpads [data-p]").count(); ev(pg, "boot()"); ps = []
    for i in range(pads): pg.locator("#dpads [data-p]").nth(i).click(); ps.append(peak(pg, 120)); pg.wait_for_timeout(120)
    tap(pg, "#bSound"); tap(pg, "[data-fam=Strings]"); tap(pg, "[data-ins=violin]"); return n == 47 and a == ["drums", True] and pads == 8 and min(ps) > .004 and ev(pg, "inst") == "violin", f"{n} sounds, {pads} pads, quietest {min(ps)}"
@line("Download all sounds now: every sound ends on the device", "data-loadall data-m=sounds")
def _(pg, sz):
    ev(pg, "() => { window.__keep = DB.IDS }"); open_kb(pg, sz); tap(pg, "#bSound"); tap(pg, "[data-loadall]"); pg.wait_for_function("!loadingAll", timeout=240000); n = ev(pg, "KEPT.size"); return n == 46, f"{n} of 46"
# ---------------------------------------------------------------- dock
@line("½ plays at half speed", "#bHalf")
def _(pg, sz): tap(pg, "#bHalf"); a = ev(pg, "rate"); tap(pg, "#bHalf"); return a == .5 and ev(pg, "rate") == 1, a
@line("Play plays the ticked layers and stops at the end", "#bPlay")
def _(pg, sz):
    ev(pg, "() => { layers = [layers[0]]; layers[0].ev = layers[0].ev.slice(0,2); renderStrip(); save() }"); tap(pg, "#bPlay"); pg.wait_for_function("playing", timeout=20000); p = peak(pg, 500); pg.wait_for_function("!playing", timeout=6000); return p > .01, p
@line("↶ takes back the last change", "#bUndo")
def _(pg, sz): tap(pg, A("mute")); a = ev(pg, "layers[0].mute"); tap(pg, "#bUndo"); return a and not ev(pg, "layers[0].mute"), ""
@line("Record: four ticks, a take on a new layer, your notes in it, the rest playing along", "#bRec")
def _(pg, sz):
    ev(pg, "ensureLayers(true)"); pg.wait_for_function("layers.every(l => l.inst==='drums' || packState(l.inst)==='ready')", timeout=30000); rec(pg); c = ev(pg, "!$('countVeil').classList.contains('hidden')"); pg.wait_for_function("recording", timeout=6000)
    pg.wait_for_timeout(250); KEY = 64; g = ev(pg, "playVoices.size + pumps.length")
    for _ in range(3): key(pg, KEY); pg.mouse.down(); pg.wait_for_timeout(200); pg.mouse.up(); pg.wait_for_timeout(150)
    rec(pg); l = ev(pg, "[layers.length, layers[4].ev.length, layers[4].ev[0].midi, Math.abs(layers[4].trimIn % barMs()) < 2 && layers[4].round > 0, recording]"); return c and g > 0 and l == [5, 3, 64, True, False], f"{l} guide {g}"
# ---------------------------------------------------------------- Layers: the picture and picking
def note_xy(pg, i): return ev(pg, """(i) => { const w = $('scope').getBoundingClientRect(), l = layers.find(x => x.id === selL), e = l.ev[i], s = Math.max(trimWindow(l).raw, 1);
    return [w.left + (e.start + e.dur / 2) / s * w.width, w.top + yHz(mFreq(e.midi), w.height), w.width / s] }""", i)
@line("A tap on a note picks it; a drag slides it", "#scopeCv")
def _(pg, sz):
    pg.locator("#scope").scroll_into_view_if_needed(); x, y, k = note_xy(pg, 2); s0 = L(pg)["ev"][2]["start"]; pg.mouse.click(x, y); a = ev(pg, "selN"); pg.mouse.move(x, y); pg.mouse.down(); pg.mouse.move(x + 30, y, steps=5); pg.mouse.up(); pg.wait_for_timeout(80)
    s1 = L(pg)["ev"][2]["start"]; return a == 2 and abs(s1 - s0 - 30 / k) < 12, f"{s0}>{s1}"
@line("The green marks trim the start and the end", "data-h")
def _(pg, sz):
    ev(pg, "() => { layers[0].ev.forEach(e => e.midi = 84); paint() }")
    r = pg.locator("#scope").bounding_box(); y = r["y"] + r["height"] * .8; pg.mouse.move(r["x"] + 4, y); pg.mouse.down(); pg.mouse.move(r["x"] + r["width"] * .25, y, steps=4); pg.mouse.up(); a = L(pg)["trimIn"]
    pg.mouse.move(r["x"] + r["width"] - 5, y); pg.mouse.down(); pg.mouse.move(r["x"] + r["width"] * .7, y, steps=4); pg.mouse.up(); b = L(pg)["trimOut"]; raw = ev(pg, "rawLen(layers[0])"); return abs(a / raw - .25) < .03 and b and abs(b / raw - .7) < .03, f"{a} {b} of {raw}"
@line("A tap on the time under the picture: play starts there", "#scopeX")
def _(pg, sz): r = pg.locator("#scopeX").bounding_box(); pg.mouse.click(r["x"] + r["width"] * .5, r["y"] + r["height"] / 2); a = ev(pg, "mainFrom"); pg.mouse.click(r["x"] + 2, r["y"] + r["height"] / 2); return a > 1000 and ev(pg, "mainFrom") == 0, a
@line("The buttons beside the note picture stay on one line, with the longest name and notes picked", "")
def _(pg, sz):
    ev(pg, "() => { layers[0].inst = DB.IDS.slice().sort((a, b) => IN(b).n.length - IN(a).n.length)[0]; pickMore = true; selNs = [0, 1, 2]; paint() }"); r = ev(pg, "[...document.querySelectorAll('.rail-bar > *')].map(e => e.offsetHeight)"); return len(set(r)) == 1, r
@line("pick many, pick all, pick none", "data-act=pickmore data-act=pickall data-act=clearpick")
def _(pg, sz):
    tap(pg, A("pickall")); a = ev(pg, "selNs.length"); tap(pg, A("clearpick")); b = ev(pg, "selNs.length"); tap(pg, A("pickmore")); 
    for i in (0, 3): x, y, k = note_xy(pg, i); pg.mouse.click(x, y); pg.wait_for_timeout(50)
    return (a, b, sorted(ev(pg, "selNs"))) == (6, 0, [0, 3]), f"{a} {b} {ev(pg,'selNs')}"
@line("The rooms of a layer: one at a time on the phone, all of them on the PC", "data-fold")
def _(pg, sz):
    if sz == "pc": a = pg.locator("#panel .room.open").count(); tap(pg, "#panel .room-h[data-fold=fit]"); return pg.locator("#panel .room.open").count() == a - 1, a
    got = []
    for k in ("fit", "layer", "notes"): tap(pg, f"#panel .rname[data-fold={k}]"); got.append(ev(pg, "[...document.querySelectorAll('#panel .room.open')].map(r => r.dataset.f).join()"))
    return got == ["fit", "layer", "notes"], got
@line("‹ › step through the notes", "data-nn=-1 data-nn=1")
def _(pg, sz): pick(pg, 0); tap(pg, "#panel [data-nn='1']"); a = ev(pg, "selN"); tap(pg, "#panel [data-nn='-1']"); tap(pg, "#panel [data-nn='-1']"); return a == 1 and ev(pg, "selN") == 5, a
@line("earlier, later: exactly one sixteenth", "data-act=nudgeL data-act=nudgeR")
def _(pg, sz): pick(pg, 2); s = L(pg)["ev"][2]["start"]; u = ev(pg, "unitMs()"); tap(pg, A("nudgeR")); a = L(pg)["ev"][2]["start"]; tap(pg, A("nudgeL")); return abs(a - s - u) <= 1 and abs(L(pg)["ev"][2]["start"] - s) <= 1, f"{a-s} of {u:.1f}"
@line("shorter, longer", "data-act=shorten data-act=lengthen")
def _(pg, sz): pick(pg, 2); d = L(pg)["ev"][2]["dur"]; u = ev(pg, "unitMs()"); tap(pg, A("lengthen")); a = L(pg)["ev"][2]["dur"]; tap(pg, A("shorten")); return abs(a - d - u) <= 1 and abs(L(pg)["ev"][2]["dur"] - d) <= 1, a - d
@line("a step and an octave, on the picked note", "data-pitch=-1 data-pitch=1 data-pitch=-12 data-pitch=12")
def _(pg, sz):
    pick(pg, 1); got = []
    for k in ("1", "-1", "12", "-12"): tap(pg, f"#panel [data-pitch='{k}']:not([data-all])"); got.append(L(pg)["ev"][1]["midi"])
    return got == [63, 62, 74, 62] and L(pg)["ev"][0]["midi"] == 60, got
@line("a step and an octave, on the whole layer")
def _(pg, sz):
    got = []
    for k in ("1", "-1", "12", "-12"): tap(pg, f"#panel [data-pitch='{k}'][data-all]"); got.append([e["midi"] for e in L(pg)["ev"]][:2])
    return got == [[61, 63], [60, 62], [72, 74], [60, 62]], got
@line("hear this note", "data-act=hearnote")
def _(pg, sz): pick(pg, 1); ev(pg, "ensure('piano',true)"); pg.wait_for_function("packState('piano')==='ready'", timeout=20000); tap(pg, A("hearnote")); p = peak(pg, 250); return p > .01, p
@line("touch it in Shape goes to Shape with the note still picked", "data-act=toshape")
def _(pg, sz): pick(pg, 1); tap(pg, A("toshape")); return ev(pg, "[view, selN]") == ["shape", 1], ""
@line("Layer volume, in Layers: what plays is quieter", "#layVol")
def _(pg, sz): slide(pg, "#layVol", .3); v = L(pg)["vol"]; return abs(v - .3) < .04 and ev(pg, "mix(0,null).find(e=>e.lay==='La').vol") == v, v
@line("Start from and Cut after sliders", "data-trim=in data-trim=out")
def _(pg, sz): slide(pg, "#trIn", .2); slide(pg, "#trOut", .8); l = L(pg); raw = ev(pg, "rawLen(layers[0])"); return abs(l["trimIn"] / raw - .2) < .04 and abs(l["trimOut"] / raw - .8) < .04, f"{l['trimIn']} {l['trimOut']}"
@line("play this layer", "data-act=playlay")
def _(pg, sz): tap(pg, A("playlay")); pg.wait_for_function("playing", timeout=20000); s = ev(pg, "soloId"); tap(pg, A("playlay")); return s == "La" and not ev(pg, "playing"), s
@line("trim silence goes to the first note", "data-act=trimsilence")
def _(pg, sz): tap(pg, A("trimsilence")); return L(pg)["trimIn"] == 100, L(pg)["trimIn"]
@line("record another take, pick a take, drop a take", "data-act=retake data-take data-droptake")
def _(pg, sz):
    ev(pg, "() => { clickOn = false; layers.forEach(l => { if (l.id !== 'La') l.pk = false }) ; layers[0].pk = false }"); tap(pg, A("retake")); pg.wait_for_function("recording", timeout=6000); pg.wait_for_timeout(250)
    KEY = 60; key(pg, KEY); pg.mouse.down(); pg.wait_for_timeout(200); pg.mouse.up(); rec(pg)
    a = ev(pg, "[layers.length, layers[0].take, layers[0].ev.length, layers[0].takes.length]"); tap(pg, "[data-take='0']"); c = len(L(pg)["ev"]); tap(pg, "[data-take='1']"); tap(pg, "[data-droptake]"); l = L(pg); return a == [4, 1, 1, 1] and c == 6 and len(l["ev"]) == 6 and not l["takes"], f"{a} {c}"
@line("keep adding: new notes land inside the loop", "data-act=overdub", sel="Lc")
def _(pg, sz):
    ev(pg, "() => { clickOn = false }"); tap(pg, A("overdub")); pg.wait_for_function("recording", timeout=8000); st = ev(pg, "overStep"); pg.wait_for_timeout(st + 500); m = ev(pg, "+document.querySelector('#kb .w,#kb [data-m]').dataset.m"); KEY = m
    key(pg, KEY); pg.mouse.down(); pg.wait_for_timeout(150); pg.mouse.up(); rec(pg); l = L(pg, "Lc"); return len(l["ev"]) == 4 and all(e["start"] < st for e in l["ev"]), f"{[e['start'] for e in l['ev']]} in {st}"
@line("take the beat from here reads 128 out of a 128 beat, and moves no note", "data-act=tempofrom", sel="Lb")
def _(pg, sz): ev(pg, "setBpm(90)"); was = [e["start"] for e in L(pg, "Lb")["ev"]]; tap(pg, A("tempofrom")); return abs(ev(pg, "bpm") - 128) <= 1 and was == [e["start"] for e in L(pg, "Lb")["ev"]] and ev(pg, "beat.by") == "Lb", ev(pg, "bpm")
@line("tighten to the beat: every note on the grid", "data-act=tighten")
def _(pg, sz): tap(pg, A("tighten")); u = ev(pg, "unitMs()"); off = max(abs(e["start"] / u - round(e["start"] / u)) for e in L(pg)["ev"]); return off < .01, off
@line("Even out the holds, Make them this long", "#evenHolds #holdLen")
def _(pg, sz): slide(pg, "#evenHolds", .99); a = len({e["dur"] for e in L(pg)["ev"]}); slide(pg, "#holdLen", .5); d = {e["dur"] for e in L(pg)["ev"]}; return a == 1 and len(d) == 1 and 700 < min(d) < 980, d
@line("the layer's sound: try it, play while you try, back, keep", "data-act=laysound data-try=play data-try=back")
def _(pg, sz):
    tap(pg, A("laysound")); tap(pg, "[data-try=play]"); pg.wait_for_function("playing", timeout=30000); tap(pg, "[data-ins=harp]"); a = ev(pg, "[layers[0].inst, playing]"); tap(pg, "[data-try=play]"); tap(pg, "[data-try=back]"); b = L(pg)["inst"]; tap(pg, "[data-ins=organ]"); tap(pg, "#sheetIn [data-close]"); return a == ["harp", True] and b == "piano" and L(pg)["inst"] == "organ", f"{a} {b}"
@line("repeats and anchor", "data-act=loop data-act=anchor")
def _(pg, sz): tap(pg, A("loop")); a = L(pg)["loop"]; tap(pg, A("anchor")); return a and ev(pg, "anchorId") == "La", ""
@line("silence and duplicate in The layer", "data-act=mute data-act=dup")
def _(pg, sz): tap(pg, A("mute")); a = L(pg)["mute"]; tap(pg, A("mute")); tap(pg, A("dup")); r = ev(pg, "[layers.length, layers[1].ev.length, layers[1].id !== 'La']"); return a and r == [5, 6, True], r
@line("fit to key moves only the notes outside it", "data-act=fitkey")
def _(pg, sz): ev(pg, "() => { layers[0].ev[1].midi = 61; paint(); save(); }"); k = ev(pg, "fitKeyOf(layers[0]).name"); tap(pg, A("fitkey")); s = ev(pg, "(() => { const k = fitKeyOf(layers[0]), s = scaleSet(k); return layers[0].ev.every(e => s.has(e.midi % 12)) })()"); return s, k
@line("move the layer to another project, from The layer", "data-movep")
def _(pg, sz): tap(pg, "#panel [data-movep=new]"); r = ev(pg, "[layers.length, projects.length, projects[1].data.layers[0].id]"); return r == [3, 2, "La"], r
@line("reset shape, empty it, delete", "data-act=resetlay data-act=empty data-act=del")
def _(pg, sz):
    ev(pg, "() => { layers[0].sh.room = .8; layers[0].ev[0].sh = { ...DB.SHAPE0, room: 1 }; }"); tap(pg, A("resetlay")); l = L(pg); a = l["sh"]["room"] == 0 and not l["ev"][0].get("sh"); tap(pg, A("empty")); b = len(L(pg)["ev"]); tap(pg, A("del")); return a and b == 0 and L(pg) is None, f"{a} {b}"
@line("An ending handed over in an old sketch still sounds as it did, and can be taken off", "data-hand")
def _(pg, sz):
    got = []
    for k in ("echo", "hall", "hand"): got.append(ev(pg, "(k) => { joins = [{from:'La',to:'Ld',kind:k}]; paint(); const m = applyJoins(mix(0,null)), a = m.filter(e=>e.lay==='La').pop(), b = m.filter(e=>e.lay==='Ld')[0]; return [joins[0].kind, (a.fx||{}).f||0, a.sh.echo, (b.fx||{}).s||0, b.sh.room] }", k))
    tap(pg, "#panel [data-hand]"); return got == [["echo", 0, .55, 0, .5], ["hall", .75, .55, .7, .5], ["hand", .75, 0, .7, 0]] and ev(pg, "joins.length") == 0, got
# ---------------------------------------------------------------- Shape
def sl(k, n):
    @line(f"Shape · {n}: the slider sets it and the layer's sound changes", f"data-k={k}", view="shape")
    def _(pg, sz, k=k):
        slide(pg, f"#sk_{k}", .85); v = L(pg)["sh"][k]; h = ev(pg, "(k) => mix(0,null).find(e => e.lay==='La').sh[k]", k); return abs(v - .85) < .05 and h == v, v
for k, n in [("bite", "Punch"), ("fade", "Dies out"), ("tune", "Auto-tune"), ("len", "Rings on"), ("tail", "Small room"), ("room", "Big room"), ("echo", "Echo"), ("dbl", "Two of you"), ("swirl", "Swirl"), ("dark", "Behind a door"), ("grit", "Grit"), ("breath", "Breath"), ("warp", "Seasick"), ("chrome", "Digital"), ("harm", "Choir of you"), ("pulse", "Beating")]: sl(k, n)
@line("Stamps: the pool opens, a stamp goes on, comes off, As it is clears", "data-act=pool data-pre data-unstamp", view="shape")
def _(pg, sz):
    tap(pg, "#panel [data-act=pool]"); n = pg.locator("[data-pre]").count(); tap(pg, "[data-pre='6']"); a = L(pg)["sh"]["harm"]; tap(pg, "[data-pre='1']"); b = L(pg)["sh"]["st"]; tap(pg, "[data-unstamp='0']"); c = L(pg)["sh"]["st"]; tap(pg, "[data-pre='0']"); d = L(pg)["sh"]; return n == 12 and a == .55 and b == [6, 1] and c == [1] and d["st"] == [] and d["fade"] == 0, f"{n} {a} {b} {c}"
@line("Hear it plays the layer in its shape, and bare it plays without any", "data-act=hearit data-act=hearbare", view="shape")
def _(pg, sz):
    ev(pg, "() => { layers[0].sh.room = .9; window.__sh = []; const f = throughTheRow; throughTheRow = (h, sh, ...r) => (__sh.push(sh.room), f(h, sh, ...r)) }"); tap(pg, A("hearit")); pg.wait_for_function("playing", timeout=20000); p = peak(pg); ev(pg, "stop()"); a = ev(pg, "__sh.splice(0)"); tap(pg, A("hearbare")); pg.wait_for_function("playing", timeout=9000); pg.wait_for_timeout(200); ev(pg, "stop()"); b = ev(pg, "__sh"); return p > .01 and max(a) == .9 and b and max(b) == 0, f"{p} {a[:2]} {b[:2]}"
@line("Shape with a note picked: only that note, and back to the layer's shape", "data-act=undress", view="shape")
def _(pg, sz): pick(pg, 1); slide(pg, "#sk_room", .8); l = L(pg); a = l["ev"][1]["sh"]["room"], l["sh"]["room"]; tap(pg, A("undress")); return a[0] > .7 and a[1] == 0 and not L(pg)["ev"][1].get("sh"), a
TK = [("v", "vibrato"), ("s", "grows"), ("f", "dies away"), ("bu", "slides up into it"), ("bd", "slides down into it"), ("t", "trill"), ("r", "roll"), ("w", "wub"), ("wa", "wah"), ("st", "stairs"), ("sl", "slide from the last one"), ("h", "hiccup"), ("c", "cut off"), ("e", "repeats")]
def tk(k, n):
    @line(f"Touch · {n}: on, off, and it rides in the track code", f"data-tk={k}", view="shape")
    def _(pg, sz, k=k):
        pick(pg, 1); key = "b" if k in ("bu", "bd") else k; tap(pg, f"[data-tk={k}]"); a = (L(pg)["ev"][1].get("fx") or {}).get(key); c = ev(pg, "(k) => (unpack(pack()).projects[0].st.layers[0].ev[1].fx||{})[k]", key); tap(pg, f"[data-tk={k}]"); b = (L(pg)["ev"][1].get("fx") or {}).get(key); return bool(a) and abs(c - a) < .011 and not b, f"{a} {c} {b}"
for k, n in TK: tk(k, n)
@line("Vibrato's speed and width, and its four words", "data-fx=v data-fx=vr data-vp", view="shape")
def _(pg, sz):
    pick(pg, 1); tap(pg, "[data-tk=v]"); slide(pg, "[data-fx=v]", .8); slide(pg, "[data-fx=vr]", .2); a = L(pg)["ev"][1]["fx"]; w = []
    for i in range(4): tap(pg, f"[data-vp='{i}']"); w.append(L(pg)["ev"][1]["fx"]["vr"])
    return abs(a["v"] - .8) < .05 and abs(a["vr"] - .2) < .05 and len(set(w)) == 4, w
@line("Every knob a touch brings with it", "data-fx", view="shape")
def _(pg, sz):
    pick(pg, 1); bad = []
    for t, ks in (("r", ["rr", "rb", "rg"]), ("w", ["wr", "w"]), ("wa", ["wa"]), ("st", ["st"]), ("sl", ["sl"]), ("c", ["c"]), ("e", ["e"])):
        tap(pg, f"[data-tk={t}]")
        for k in ks:
            slide(pg, f"[data-fx={k}]", .75); v = (L(pg)["ev"][1].get("fx") or {}).get(k)
            if v is None or abs(v - .75) > .05: bad.append((k, v))
        tap(pg, f"[data-tk={t}]")
    return not bad, bad
@line("Swell, fade and bend each have their own amount, and one never moves another", "data-fx=s data-fx=f data-fx=b", view="shape")
def _(pg, sz):
    pick(pg, 1); tap(pg, "[data-tk=s]"); tap(pg, "[data-tk=f]"); tap(pg, "[data-tk=bd]"); slide(pg, "[data-fx=s]", .9); slide(pg, "[data-fx=b]", .3); v = L(pg)["ev"][1]["fx"]; return v["s"] > .8 and v["f"] == .6 and -.45 < v["b"] < -.15, v
@line("A drum note takes every touch", view="shape", sel="Lc")
def _(pg, sz):
    pick(pg, 0); n = pg.locator("#panel [data-tk]").count(); tap(pg, "[data-tk=c]"); tap(pg, "[data-tk=r]"); tap(pg, A("hearnote")); v = L(pg, "Lc")["ev"][0]["fx"]; return n == 14 and v["c"] and v["r"], (n, v)
@line("all notes copies the touches, clear takes them off", "data-act=fxall data-act=fxclear", view="shape")
def _(pg, sz): pick(pg, 1); tap(pg, "[data-tk=t]"); tap(pg, A("fxall")); a = sum(1 for e in L(pg)["ev"] if (e.get("fx") or {}).get("t")); tap(pg, A("fxclear")); return a == 6 and not L(pg)["ev"][1].get("fx"), a
# ---------------------------------------------------------------- Notes
@line("The notepad keeps what is typed", "#np", view="notes")
def _(pg, sz): pg.fill("#np", "TaTa — šđč 🥁"); return ev(pg, "unpack(getLS(LS.auto)).projects[0].st.notepad") == "TaTa — šđč 🥁", ""
# ---------------------------------------------------------------- Song: the parts
def parts2(pg): ev(pg, "() => { song = []; parts = []; arr = []; newPart(); newPart(); selArr = null; paint(); save() }")
PA = lambda k: f"#panel [data-pa={k}]"
@line("Parts: a new part takes the lit layers, and comes back after a reload", "data-pa=new", view="song")
def _(pg, sz):
    ev(pg, "() => { layers[3].pk = false; paint() }"); tap(pg, PA("new")); r = ev(pg, "[parts.length, arr.length, parts[0].lays.map(x => x.id), unpack(getLS(LS.auto)).projects[0].st.parts.length]"); return r == [1, 1, ["La", "Lb", "Lc"], 1], r
@line("Parts: a tap opens a part, a layer in it goes round, once, or out", "data-arr data-partlay", view="song")
def _(pg, sz):
    parts2(pg); pg.locator("[data-arr]").first.click(); got = []
    for _ in range(3): tap(pg, "[data-partlay=La]"); got.append(ev(pg, "(parts[0].lays.find(x => x.id === 'La') || { r: 'out' }).r"))
    return got == [0, "out", 1], got
@line("Parts: longer, shorter, more times, fewer", "data-pa=longer data-pa=shorter data-pa=more data-pa=less", view="song")
def _(pg, sz):
    parts2(pg); pg.locator("[data-arr]").first.click(); b = ev(pg, "partBars(parts[0])"); g = []
    for k in ("longer", "shorter", "more", "more", "less"): tap(pg, PA(k)); g.append(ev(pg, "[partBars(parts[0]), arr[0].x]"))
    return g[0][0] > b and g[1][0] == b and [x[1] for x in g] == [1, 1, 2, 3, 2], g
@line("Parts: earlier, later, again, a name, one of its own, out", "data-pa=earlier data-pa=later data-pa=again data-pa=rename data-pa=own data-pa=out data-partadd", view="song")
def _(pg, sz):
    parts2(pg); names = lambda: ev(pg, "arr.map(a => partOf(a.p).n)"); pg.locator("[data-arr]").first.click(); g = []; tap(pg, PA("later")); g.append(names()); tap(pg, PA("earlier")); g.append(names()); dlg(pg, "Refren 💜"); tap(pg, PA("rename")); g.append(names()); tap(pg, PA("again")); g.append(names()); tap(pg, PA("own")); g.append(names()); tap(pg, PA("out")); g.append(names()); tap(pg, "[data-partadd]"); g.append(names())
    return g[0] == ["Part 2", "Part 1"] and g[1] == ["Part 1", "Part 2"] and g[2][0] == "Refren 💜" and g[3] == ["Refren 💜", "Part 2", "Refren 💜"] and g[4][2] != "Refren 💜" and len(g[5]) == 2 and len(g[6]) == 3, g
@line("Parts: the knot between two of them changes the way in, and plays it", "data-knot data-tr", view="song")
def _(pg, sz):
    parts2(pg); ev(pg, "ensureLayers(true)"); pg.wait_for_function("layers.every(l => l.inst==='drums' || packState(l.inst)==='ready')", timeout=30000); g = []; tap(pg, "[data-knot]")
    for k in ("fade", "echo", "hold", "roll", "wind", "cut"): tap(pg, f"[data-tr={k}]"); pg.wait_for_timeout(120); g.append([ev(pg, "arr[1].tr"), ev(pg, "playing")])
    ev(pg, "stop()"); return [x[0] for x in g] == ["fade", "echo", "hold", "roll", "wind", "cut"] and all(x[1] for x in g), g
@line("Parts: hear one round and round, play the song from it, play all of it", "data-pa=hear data-pa=from data-sg=play", view="song")
def _(pg, sz):
    parts2(pg); ev(pg, "ensureLayers(true)"); pg.wait_for_function("layers.every(l => l.inst==='drums' || packState(l.inst)==='ready')", timeout=30000); pg.locator("[data-arr]").nth(1).click(); tap(pg, PA("hear")); a = ev(pg, "playMode"); p = peak(pg, 600); tap(pg, PA("hear")); b = ev(pg, "playing"); tap(pg, PA("from")); c = ev(pg, "[playMode, playOffset > 0]"); ev(pg, "stop()"); tap(pg, "#bPlay"); d = ev(pg, "[playMode, playOffset]"); tap(pg, "[data-sg=play]"); return a == "part" and p > .01 and not b and c == ["song", True] and d == ["song", 0] and not ev(pg, "playing"), [a, p, b, c, d]
@line("Sing over the whole song: the voice lies in the song where it was sung", "data-sg=singover", view="song")
def _(pg, sz):
    parts2(pg); ev(pg, "() => { clickOn = false }"); tap(pg, "[data-sg=singover]"); tap(pg, "#singGo"); pg.wait_for_function("sing && sing.mic && sing.mic.from != null", timeout=30000); pg.wait_for_timeout(1500); tap(pg, "#singGo"); pg.wait_for_function("layers.length === 5", timeout=20000); r = ev(pg, "[song.length, song[0].lay === layers[4].id, songMix().some(e => e.lay === layers[4].id)]"); return r == [1, True, True], r
@line("Place layers by hand, and back to the parts", "data-sg=byhand data-sg=back", view="song")
def _(pg, sz): tap(pg, "[data-sg=byhand]"); a = ev(pg, "!!$('tl')"); tap(pg, "[data-sg=back]"); return a and not ev(pg, "!!$('tl')"), a
# ---------------------------------------------------------------- Song
def song2(pg): ev(pg, "() => { song = [{id:'b1',lay:'Lb',bar:0,reps:2},{id:'b2',lay:'La',bar:2,reps:1}]; selB = null; paint(); }")
@line("Song: a lane picks a layer, place puts it at the cursor", "data-lanepick data-lane data-sg=place", view="lanes")
def _(pg, sz):
    tap(pg, "[data-lanepick=La]"); a = ev(pg, "selLane"); b = pg.locator("[data-lane=La]").bounding_box(); pg.mouse.click(b["x"] + 48 * 1.5 + 2, b["y"] + b["height"] / 2); c = ev(pg, "songCur"); tap(pg, "[data-sg=place]"); s = ev(pg, "song.map(b => [b.lay, b.bar, b.reps])"); return a == "La" and c == 1.5 and s == [["La", 1.5, 1]], f"{a} {c} {s}"
@line("Song: add at the end chains", "data-addend", view="lanes")
def _(pg, sz): tap(pg, "[data-addend=Lb]"); tap(pg, "[data-sb=done]"); tap(pg, "[data-addend=La]"); s = ev(pg, "song.map(b => [b.lay, b.bar])"); return s == [["Lb", 0], ["La", ev(pg, "blkLen(song[0])")]], s
@line("Song: a tap on the ruler moves the cursor, a drag marks a loop, the loop button clears it", "#rulerIn data-sg=loop", view="lanes")
def _(pg, sz):
    song2(pg); r = pg.locator("#rulerIn").bounding_box(); y = r["y"] + r["height"] / 2; pg.mouse.click(r["x"] + 48, y); a = ev(pg, "songCur"); pg.mouse.move(r["x"] + 48, y); pg.mouse.down(); pg.mouse.move(r["x"] + 144, y, steps=5); pg.mouse.up(); b = ev(pg, "songLoop"); tap(pg, "[data-sg=loop]"); return a == 1 and b == {"a": 1, "b": 3} and ev(pg, "songLoop") is None, f"{a} {b}"
@line("Song: play from the cursor, and a loop goes round", "data-sg=play", view="lanes")
def _(pg, sz):
    song2(pg); ev(pg, "() => { songLoop = {a:0,b:1}; paint(); ensureLayers(true) }"); pg.wait_for_function("layers.every(l => l.inst==='drums' || packState(l.inst)==='ready')", timeout=30000); tap(pg, "[data-sg=play]"); pg.wait_for_function("playing", timeout=9000); p = peak(pg); pg.wait_for_timeout(2300); a = ev(pg, "[playing, playMode]"); tap(pg, "[data-sg=play]"); return p > .01 and a == [True, "song"] and not ev(pg, "playing"), f"{p} {a}"
@line("Song: stick to edges, zoom, step the cursor", "data-sg=snap data-sz=-1 data-sz=1 data-sc=-1 data-sc=1", view="lanes")
def _(pg, sz):
    a = True; tap(pg, "[data-sg=snap]"); b = ev(pg, "songSnap"); tap(pg, "[data-sz='1']"); c = ev(pg, "songBW"); tap(pg, "[data-sz='-1']"); d = ev(pg, "songBW"); tap(pg, "[data-sc='1']"); e = ev(pg, "songCur"); tap(pg, "[data-sc='-1']"); return a and b is False and c == 72 and d == 48 and e == .0625 and ev(pg, "songCur") == 0, f"{a} {b} {c} {d} {e}"
@line("Song: a block drags", "data-blk", view="lanes")
def _(pg, sz):
    song2(pg); ev(pg, "() => { songSnap = false }"); b = pg.locator("[data-blk=b2]").bounding_box(); x, y = b["x"] + b["width"] / 2, b["y"] + b["height"] / 2; pg.mouse.move(x, y); pg.mouse.down(); pg.mouse.move(x + 48, y, steps=6); pg.mouse.up(); pg.wait_for_timeout(60); return ev(pg, "song[1].bar") == 3, ev(pg, "song[1].bar")
@line("Song: the block's own tools", "data-sb=left data-sb=right data-sb=rdn data-sb=rup data-sb=tocur data-sb=after data-sb=dup data-sb=curend data-sb=del data-sb=done", view="lanes")
def _(pg, sz):
    song2(pg); g = []; B = "song.find(b=>b.id==='b2')"; tap(pg, "[data-blk=b2]")
    for k, js in (("right", B + ".bar"), ("left", B + ".bar"), ("rup", B + ".reps"), ("rdn", B + ".reps")): tap(pg, f"[data-sb={k}]"); g.append(ev(pg, js))
    ev(pg, "() => { songCur = 5; }"); tap(pg, "[data-sb=tocur]"); g.append(ev(pg, B + ".bar")); tap(pg, "[data-sb=after]"); g.append(ev(pg, B + ".bar")); tap(pg, "[data-sb=dup]"); g.append(ev(pg, "song.length")); tap(pg, "[data-sb=del]"); g.append(ev(pg, "song.length"))
    tap(pg, "[data-blk=b2]"); tap(pg, "[data-sb=curend]"); g.append(ev(pg, "[songCur, selB]")); tap(pg, "[data-blk=b2]"); tap(pg, "[data-sb=done]"); g.append(ev(pg, "selB")); e = ev(pg, "2 * loopBars(layers[1])"); e2 = ev(pg, B + ".bar + blkLen(" + B + ")"); return g == [2.0625, 2, 2, 1, 5, e, 3, 2, [e2, None], None], g
@line("Song: clear song, and undo and redo, from the lanes", "data-act=resetsong data-act=undo data-act=redo", view="lanes")
def _(pg, sz): song2(pg); tap(pg, A("resetsong")); a = ev(pg, "song.length"); tap(pg, A("undo")); b = ev(pg, "song.length"); tap(pg, A("redo")); return a == 0 and b == 2 and ev(pg, "song.length") == 0, a
# ---------------------------------------------------------------- tempo, settings
@line("The beat in Settings: − + and tap set it by hand, and it goes back to finding it", "data-x=tdn data-x=tup data-x=tap data-x=beatauto")
def _(pg, sz):
    ev(pg, "openSettings()"); tap(pg, "[data-x=tup]"); a = ev(pg, "[bpm, beat.auto]"); tap(pg, "[data-x=tdn]"); b = ev(pg, "bpm"); r = ev(pg, "() => new Promise(r => { const b = document.querySelector('[data-x=tap]'); let n = 0; const t = setInterval(() => { b.click(); if (++n === 6) { clearInterval(t); r(bpm) } }, 500) })"); tap(pg, "[data-x=beatauto]"); c = ev(pg, "[bpm, beat.auto, beat.by]"); return a == [129, False] and b == 128 and abs(r - 120) <= 3 and abs(c[0] - 128) < 1 and c[1:] == [True, "Lb"], f"{a} {b} tapped 120 → {r}, by itself {c}"
@line("Loops and this tempo: a tempo that fits, tapped", "data-x=bpmset")
def _(pg, sz): ev(pg, "() => { layers[1].ev.forEach((e,i)=>e.start=i*469); setBpm(120); openSettings() }"); n = pg.locator("[data-x=bpmset]").count(); tap(pg, "[data-x=bpmset]"); return n > 0 and ev(pg, "loopFit(layers[1]).ok"), f"{n} offers, now {ev(pg,'bpm')}"
def setg(pg): tap(pg, "#bMenu"); tap(pg, "[data-m=settings]")
@line("Settings: loudness of everything and of the click", "data-set=vol data-set=clickVol data-m=settings")
def _(pg, sz): setg(pg); slide(pg, "#set_vol", .4); slide(pg, "#set_clickVol", .6); r = ev(pg, "[vol, clickVol, master.gain.value, getLS(LS.vol)]"); return abs(r[0] - .4) < .04 and abs(r[1] - .6) < .04 and abs(r[2] - r[0]) < .001 and float(r[3]) == r[0], r
@line("Settings: click, whole bars, keys that fit, half speed", "data-x=click data-x=bars data-x=fitkeys data-x=half")
def _(pg, sz):
    setg(pg); a = ev(pg, "document.querySelectorAll('#kb .fit,#kb .infit,#kb [class*=fit]').length"); [tap(pg, f"[data-x={k}]") for k in ("click", "bars", "fitkeys", "half")]; r = ev(pg, "[clickOn, barSnap, fitKeys, rate]"); [tap(pg, f"[data-x={k}]") for k in ("click", "bars", "fitkeys", "half")]; return r == [False, False, False, .5] and ev(pg, "[clickOn, barSnap, fitKeys, rate]") == [True, True, True, 1], r
@line("Settings: to the guide and back to the menu", "data-m=guide data-m=menu")
def _(pg, sz): setg(pg); tap(pg, "[data-m=menu]"); a = ev(pg, "!!document.querySelector('[data-m=savenow]')"); tap(pg, "[data-m=guide]"); return a and ev(pg, "!!document.querySelector('[data-tourgo]')"), ""
# ---------------------------------------------------------------- menu
@line("Save this sketch, open it, delete it", "data-m=save data-m=load data-open data-drop")
def _(pg, sz):
    tap(pg, "#bMenu"); dlg(pg, "Prva 'noć'"); tap(pg, "[data-m=save]"); a = ev(pg, "Object.keys(slots())"); ev(pg, "() => { layers = []; renderStrip(); }"); ev(pg, "openMenu()"); tap(pg, "[data-m=load]"); tap(pg, "[data-open]"); b = ev(pg, "layers.length"); ev(pg, "openMenu()"); tap(pg, "[data-m=load]"); dlg(pg, ""); tap(pg, "[data-drop]"); return a == ["Prva 'noć'"] and b == 4 and ev(pg, "Object.keys(slots()).length") == 0, f"{a} {b}"
@line("Copy track code, select all, copy; it opens the same sketch", "data-m=copy data-cd=all data-cd=copy #cd")
def _(pg, sz):
    tap(pg, "#bMenu"); tap(pg, "[data-m=copy]"); pg.wait_for_timeout(150); c = ev(pg, "navigator.clipboard.readText()"); tap(pg, "[data-cd=all]"); s = ev(pg, "$('cd').selectionEnd - $('cd').selectionStart"); tap(pg, "[data-cd=copy]"); return c == ev(pg, "pack()") and s == len(c) and ev(pg, "(c) => unpack(c).projects[0].st.layers.length", c) == 4, len(c)
@line("Paste a track code: from the clipboard, by hand, clear, and nonsense is refused", "data-m=paste data-cd=paste data-cd=clear data-cdgo")
def _(pg, sz):
    c = ev(pg, "pack()"); ev(pg, "() => { layers = []; renderStrip(); }"); tap(pg, "#bMenu"); tap(pg, "[data-m=paste]"); pg.fill("#cd", "zzz"); tap(pg, "[data-cdgo]"); t = toast(pg); tap(pg, "[data-cd=clear]"); e = pg.input_value("#cd"); pg.fill("#cd", c); tap(pg, "[data-cdgo]"); a = ev(pg, "layers.length")
    ev(pg, "(c) => navigator.clipboard.writeText(c).then(() => { layers = []; renderStrip(); showCode('', false) })", c); tap(pg, "[data-cd=paste]"); pg.wait_for_timeout(200); return "will not read" in t and e == "" and a == 4 and ev(pg, "layers.length") == 4, f"{t} {a}"
@line("Save it as a file, voice inside, and open it on another device", "data-m=savefile data-m=openfile")
def _(pg, sz):
    ev(pg, "async () => { const x = new Float32Array(48000); for (let i = 0; i < x.length; i++) x[i] = .3 * Math.sin(i * 2 * Math.PI * 220 / 48000); await singLand(x, 48000, {}) }"); k = ev(pg, "layers[4].aud.k"); ev(pg, "openMenu()")
    with pg.expect_download() as d: tap(pg, "[data-m=savefile]")
    b = pathlib.Path(d.value.path()).read_bytes(); ev(pg, "async (k) => { await kvDel('hums', k); delete VOX[k]; SUNG.clear(); layers = []; renderStrip(); openMenu() }", k)
    with pg.expect_file_chooser() as fc: tap(pg, "[data-m=openfile]")
    fc.value.set_files([{"name": "x.scribe", "mimeType": "application/json", "buffer": b}]); pg.wait_for_function("layers.length === 5", timeout=9000); pg.wait_for_timeout(500); a = ev(pg, "(k) => !!VOX[k] && VOX[k].x.length", k)
    with pg.expect_file_chooser() as fc: ev(pg, "pickVoiceFile()")
    fc.value.set_files([{"name": "y.scribe", "mimeType": "application/json", "buffer": b"nonsense"}]); pg.wait_for_timeout(200); return d.value.suggested_filename.endswith(".scribe") and a == 48000 and "isn't a whole file" in toast(pg) and ev(pg, "layers.length") == 5, f"{d.value.suggested_filename} {a} {toast(pg)}"
def midi_file(n=4):
    tr = b"\x00\xff\x51\x03\x07\xa1\x20\x00\xc0\x28"
    for i in range(n): tr += b"\x00\x90" + bytes([60 + i, 90]) + b"\x83\x60\x80" + bytes([60 + i, 0])
    tr += b"\x00\xff\x2f\x00"; return b"MThd" + struct.pack(">IHHH", 6, 0, 1, 480) + b"MTrk" + struct.pack(">I", len(tr)) + tr
@line("Open a MIDI file: a new project with its notes, sound and tempo", "data-m=midiin")
def _(pg, sz):
    tap(pg, "#bMenu")
    with pg.expect_file_chooser() as fc: tap(pg, "[data-m=midiin]")
    fc.value.set_files([{"name": "Luka.mid", "mimeType": "audio/midi", "buffer": midi_file()}]); pg.wait_for_timeout(300); r = ev(pg, "[projects.length, pr = projects[projIdx].name, layers[0].inst, layers[0].ev.map(e=>[e.midi,e.start,e.dur]), bpm]".replace("pr = ", "")); return r == [2, "Luka", "violin", [[60, 0, 500], [61, 500, 500], [62, 1000, 500], [63, 1500, 500]], 120], r
@line("Save now and Recover", "data-m=savenow data-m=recover data-recover")
def _(pg, sz):
    tap(pg, "#bMenu"); tap(pg, "[data-m=savenow]"); t = toast(pg); ev(pg, "() => { layers = []; renderStrip(); save(); openMenu(); }"); tap(pg, "[data-m=recover]"); tap(pg, "[data-recover='0']"); return "backup kept" in t and ev(pg, "layers.length") == 4, t
@line("New sketch asks, then empties", "data-m=wipe")
def _(pg, sz): tap(pg, "#bMenu"); dlg(pg, False); tap(pg, "[data-m=wipe]"); a = ev(pg, "layers.length"); pg.once("dialog", lambda d: d.accept()); tap(pg, "[data-m=wipe]"); return a == 4 and ev(pg, "layers.length") == 0, a
def exp(pg): ev(pg, "() => ensureLayers(true)"); tap(pg, "#bMenu"); tap(pg, "[data-m=export]")
def got(pg, k, t=60000):
    with pg.expect_download(timeout=t) as d: tap(pg, f"[data-x={k}]")
    return d.value.suggested_filename, pathlib.Path(d.value.path()).read_bytes()
@line("Write it down: sheet music opens as real MusicXML with every note", "data-m=export data-x=xml data-x=grid")
def _(pg, sz):
    import xml.etree.ElementTree as E
    exp(pg); tap(pg, "[data-x=grid]"); g = ev(pg, "grid"); tap(pg, "[data-x=grid]"); n, b = got(pg, "xml"); r = E.fromstring(b); p = len(r.findall("part")); k = len([x for x in r.iter("note") if x.find("rest") is None]); return g == 2 and p == 4 and k >= 19, f"{n} {p} parts {k} notes"
@line("Write it down: MIDI, read back", "data-x=midi")
def _(pg, sz): exp(pg); n, b = got(pg, "midi"); r = ev(pg, "(a) => { const m = readMidi(new Uint8Array(a).buffer); return [m.notes.length, Math.round(60000000 / m.tempo), new Set(m.notes.map(x => x.t)).size] }", list(b)); w = ev(pg, "activeMix().length"); return r == [w, 128, 4], f"{r} of {w}"
@line("Write it down: the mix as sound", "data-x=wav")
def _(pg, sz):
    import numpy as np
    exp(pg); n, b = got(pg, "wav"); w = wave.open(io.BytesIO(b)); a = np.frombuffer(w.readframes(w.getnframes()), "<i2"); return w.getnframes() / w.getframerate() > 4 and abs(a).max() > 3000, f"{n} {w.getnframes()/w.getframerate():.1f}s peak {abs(a).max()}"
@line("Write it down: stems, one a layer, same length, and they add up to the mix", "data-x=stems")
def _(pg, sz):
    exp(pg); n, b = got(pg, "stems", 120000); z = zipfile.ZipFile(io.BytesIO(b)); f = [x for x in z.namelist() if x.endswith(".wav")]; ln = {wave.open(io.BytesIO(z.read(x))).getnframes() for x in f}; return z.testzip() is None and len(f) == 4 and len(ln) == 1 and "README.txt" in z.namelist(), f
@line("Write it down: text score and note list", "data-x=abc data-x=text")
def _(pg, sz): exp(pg); a = got(pg, "abc")[1].decode(); b = got(pg, "text")[1].decode(); return "X:1" in a and "K:" in a and ev(pg, "pack()") in b and "Piano" in b, len(a)
@line("Share the MIDI file: where the browser cannot share, it is saved", "data-m=share", hands="the phone's own share sheet")
def _(pg, sz):
    ev(pg, "() => { try { Object.defineProperty(navigator, 'share', { value: undefined, configurable: true }); Object.defineProperty(navigator, 'canShare', { value: undefined, configurable: true }) } catch (e) {} }"); tap(pg, "#bMenu")
    with pg.expect_download() as d: tap(pg, "[data-m=share]")
    return pathlib.Path(d.value.path()).read_bytes()[:4] == b"MThd", d.value.suggested_filename
@line("Tell Nate: sketch on or off, copy, save, share", "data-m=tell data-tell=code data-tell=copy data-tell=save data-tell=share #tellWhat", hands="the phone's own share sheet")
def _(pg, sz):
    tap(pg, "#bMenu"); tap(pg, "[data-m=tell]"); pg.fill("#tellWhat", "čudno 🥁"); tap(pg, "[data-tell=copy]"); pg.wait_for_timeout(100); c = ev(pg, "navigator.clipboard.readText()"); tap(pg, "[data-tell=code]")
    with pg.expect_download() as d: tap(pg, "[data-tell=save]")
    s = pathlib.Path(d.value.path()).read_text(); return "čudno 🥁" in c and ev(pg, "pack()") in c and "SCR11|" not in s and "čudno 🥁" in s, d.value.suggested_filename
@line("Tell Nate: Email it opens a mail with his address", "data-tell=mail", hands="that Mail opens on the iPhone")
def _(pg, sz):
    m = []; c = pg.context.new_cdp_session(pg); c.send("Page.enable"); c.on("Page.frameRequestedNavigation", lambda e: m.append(e["url"])); ev(pg, "openTell()"); tap(pg, "[data-tell=mail]"); pg.wait_for_timeout(400); return bool(m) and m[-1].startswith("mailto:innate.app.builds@gmail.com"), (m or ["-"])[-1][:50]
# ---------------------------------------------------------------- guide, tour, ?
@line("The tour: every step points at something, next, back, skip", "data-tourgo data-tour=next data-tour=back data-tour=skip")
def _(pg, sz):
    tap(pg, "#bHelp"); tap(pg, "[data-tourgo]"); n = ev(pg, "tour.list.length"); bad = []; seen = 0; tap(pg, "[data-tour=next]"); tap(pg, "[data-tour=back]"); b = ev(pg, "tour.i")
    while ev(pg, "tour.on") and seen < 30:
        pg.wait_for_timeout(330); r = ev(pg, "(() => { const e = tourEl(tour.list[tour.i]), c = tour.card.getBoundingClientRect(), s = tour.spot.getBoundingClientRect(), r = e && e.getBoundingClientRect(); return [tour.i, !!e, c.left >= 0 && c.top >= 0 && c.right <= innerWidth && c.bottom <= innerHeight, r && Math.abs(s.left + 6 - r.left) < 3, r && !(c.right <= r.left || c.left >= r.right || c.bottom <= r.top || c.top >= r.bottom)] })()")
        if not (r[1] and r[2] and r[3]): bad.append(r)
        seen += 1; tap(pg, "[data-tour=next]")
    ev(pg, "startTour(0)"); tap(pg, "[data-tour=skip]"); return b == 0 and seen == n and not bad and not ev(pg, "tour.on"), f"{seen} of {n} {bad}"
@line("The guide's index lights each control", "data-tstep")
def _(pg, sz):
    n = ev(pg, "tourSteps().length"); bad = []
    for i in range(n):
        ev(pg, "openGuide()"); tap(pg, f"[data-tstep='{i}']")
        if not ev(pg, "!!document.querySelector('.pulse')"): bad.append(i)
        ev(pg, "document.querySelectorAll('.pulse').forEach(e => e.classList.remove('pulse'))")
    return not bad, f"{n} lines, dark: {bad}"
@line("Every ? opens its own note, and Got it goes back to the sheet it came from", "data-help data-back")
def _(pg, sz):
    pick(pg, 1); bad, seen = [], set()
    stops = [("layers", ""), ("shape", ""), ("notes", ""), ("song", "parts"), ("song", "song2"), ("", "openMenu()"), ("", "openSettings()"), ("", "openSing()"), ("", "openNews()"), ("", "openExport()"), ("", "openTell()"), ("", "openProjects()"), ("", "openRecover()"), ("", "openGuide()"), ("", "openSound('La')"), ("", "openHum()")]
    for v, js in stops:
        ev(pg, "closeSheet()"); 
        if v: ev(pg, "(v) => setView(v)", v)
        if js == "song2": ev(pg, "byHand = true"); song2(pg); ev(pg, "() => { selB = 'b1'; paint(); }")
        elif js == "parts": ev(pg, "() => { byHand = false; newPart(); paint() }")
        elif js: ev(pg, js)
        root = "#panel" if v else "#sheetIn"; keys = ev(pg, "(r) => [...document.querySelectorAll(r + ' [data-help]')].map(e => e.dataset.help)", root)
        for k in dict.fromkeys(keys):
            was = ev(pg, "$('sheetIn').innerHTML.length"); ev(pg, "([r, k]) => document.querySelector(r + ' [data-help=\"' + k + '\"]').click()", [root, k]); t = pg.inner_text("#sheetIn"); seen.add(k)
            if "No note for this one" in t or not ev(pg, "(k) => !!DB.HELP[k]", k): bad.append(k)
            ev(pg, "() => { const b = document.querySelector('#sheetIn [data-back],#sheetIn [data-close]'); b.click(); }")
            if not v and ev(pg, "$('sheet').classList.contains('hidden')"): bad.append(k + " lost its sheet"); ev(pg, js)
    ev(pg, "() => { hum = null; sing = null; closeSheet(); }"); return not bad, f"{len(seen)} notes opened {bad}"
# ---------------------------------------------------------------- PC keys
@line("PC keys play the notes printed on them, both rows", only="pc")
def _(pg, sz):
    bad = []
    for k, off in ev(pg, "Object.entries(DB.KEYS)"):
        pg.keyboard.down(k); m = ev(pg, "[...live.values()].map(v => v.midi)"); pg.keyboard.up(k)
        if m != [60 + off]: bad.append((k, m))
    return not bad and ev(pg, "live.size") == 0, bad
@line("PC: Space plays and stops, Enter records, Ctrl+Z, Ctrl+Shift+Z, Esc", only="pc")
def _(pg, sz):
    ev(pg, "ensureLayers(true)"); pg.wait_for_function("layers.every(l => l.inst==='drums' || packState(l.inst)==='ready')", timeout=30000); pg.keyboard.press("Space"); a = ev(pg, "playing"); pg.keyboard.press("Space"); b = ev(pg, "playing"); tap(pg, A("mute")); pg.keyboard.press("Control+z"); c = L(pg)["mute"]; pg.keyboard.press("Control+Shift+z"); d = L(pg)["mute"]; ev(pg, "openMenu()"); pg.keyboard.press("Escape"); e = sheet_open(pg); pg.keyboard.press("Enter"); pg.wait_for_function("recording", timeout=6000); pg.keyboard.press("Enter"); return [a, b, c, d, e, ev(pg, "recording")] == [True, False, False, True, False, False], [a, b, c, d, e]
@line("PC: a MIDI file dropped on the window", only="pc")
def _(pg, sz):
    ev(pg, "(a) => { const d = new DataTransfer(); d.items.add(new File([new Uint8Array(a)], 'drop.mid')); document.dispatchEvent(new DragEvent('drop', { dataTransfer: d, bubbles: true, cancelable: true })) }", list(midi_file())); pg.wait_for_timeout(250); return ev(pg, "projects.length") == 2, ""

WALK = r"""() => { const out = new Set(); const KEYS = ['act','m','x','sg','sb','sc','sz','cd','tell','pf','pj','hum','try','tour','tk','k','fx','trim','set','v','nn','pitch','pa','way','sing','tr'];
  document.querySelectorAll('button,input,select,textarea,a[href],[role=button],[role=checkbox],[role=slider],[role=switch],#scopeCv,[data-h],[data-blk],[data-lane],#rulerIn').forEach(e => { const r = e.getBoundingClientRect(); if (r.width < 1) return;
    const d = Object.entries(e.dataset).filter(([k]) => k !== 'all' && k !== 'live' && k !== 'mini' && k !== 'weave' && k !== 'at' && !(k === 'v' && e.dataset.x)); 
    if (d.length) { let [k, v] = d.find(([k]) => k !== 'z') || d[0]; const n = 'data-' + k.replace(/[A-Z]/g, c => '-' + c.toLowerCase()); out.add(KEYS.includes(k) || k === 'z' ? n + '=' + v : n); }
    else out.add(e.id ? '#' + e.id : '?' + e.className + '|' + (e.textContent || '').trim().slice(0, 20)); }); return [...out] }"""

def coverage(pg, sz):
    """every control on every screen of the app, against the lines"""
    seen = set()
    def add():
        seen.update(pg.evaluate(WALK)); rooms = pg.locator("#panel .rname:visible").count()
        for i in range(rooms): pg.locator("#panel .rname:visible").nth(i).click(); seen.update(pg.evaluate(WALK))
    reseed(pg); pg.evaluate("() => { layers[0].takes = [{ev:[],ti:0,to:null,hum:null}]; layers[0].take = 1; layers[0].hum = {k:'x',sr:16000,n:1}; layers[2].loop = true; layers[3].inst='sing'; joins=[{from:'La',to:'Lb',kind:'hand'}]; projects.push({id:'P2',name:'Two',data:{layers:[],song:[],bpm:128,anchorId:null,joins:[],notepad:''}}); setPick(1); renderStrip(); paint(); }"); add(); pg.evaluate("toList()"); add(); pg.evaluate("openLayer('Ld')"); add(); pg.evaluate("() => { layOpen = true }")
    pg.evaluate("() => { selL='Lc'; selN=-1; selNs=[]; paint() }"); add(); pg.evaluate("() => { selL='La'; setPick(1); layers[0].ev[1].fx = {v:.5,vr:.5,r:1,w:.7,wa:.6,st:.4,sl:.5,c:.5,e:.6}; poolOpen = true; layers[0].ev[1].sh = stampOn(layers[0].sh, 6); setView('shape') }"); add()
    pg.evaluate("setView('notes')"); add(); pg.evaluate("() => { song=[{id:'b1',lay:'Lb',bar:0,reps:2}]; selB='b1'; byHand = true; setView('song') }"); add(); pg.evaluate("() => { selB=null; selLane='La'; paint() }"); add()
    for js in ["openMenu()", "openSettings()", "() => { setBpm(120); layers[1].ev.forEach((e,i)=>e.start=i*469); openSettings() }", "openSing()", "() => { sing=null; openNews() }", "() => { closeSheet(); parts=[]; arr=[]; newPart(); newPart(); addToSong(parts[0]); selArr=arr[1].id; byHand=false; setView('song') }", "openKnot(1)", "() => { closeSheet(); layers=[]; selL=null; layOpen=false; setView('layers'); renderStrip() }", "openExport()", "openTell()", "openProjects()", "() => { backupNow('x'); openRecover() }", "openGuide()", "openSound(null)", "openSound('La')", "openHum()", "() => { hum=null; openFind() }", "showCode('x',true)", "showCode('',false)", "() => { setLS(LS.slots, JSON.stringify({a:{t:1,n:1,code:'x'}})); openMenu(); document.querySelector('[data-m=load]').click() }", "() => { openMenu(); openHelp('layers') }", "() => { closeSheet(); startTour(1) }"]:
        pg.evaluate(js); add()
    pg.evaluate("() => { endTour(false); inst='drums'; setView('layers'); kbOpen=true; kbFold(); buildKB() }"); add(); pg.evaluate("() => { localStorage.removeItem(LS.slots) }")
    have = set(c for l in LINES for c in l[1]); miss = sorted(s for s in seen if s not in have and s.split("=")[0] not in have)
    gone = sorted(c for l in LINES if l[2] in (None, sz) for c in l[1] if c not in seen and not any(s.startswith(c + "=") or s == c for s in seen))
    return seen, miss, gone

if __name__ == "__main__":
    sz = sys.argv[1] if len(sys.argv) > 1 else "phone"; want = sys.argv[2] if len(sys.argv) > 2 else ""
    with sync_playwright() as p:
        url = serve(); b = launch(p); pg = open_app(b, sz, url)
        if not want:
            seen, miss, gone = coverage(pg, sz); print(f"{len(seen)} kinds of control on {sz}; with no line: {miss or 'none'}; lines whose control was not met on the walk: {gone or 'none'}", flush=True)
        for name, cov, only, view, sel, f, hands in LINES:
            if only and only != sz or want and want.lower() not in name.lower(): continue
            t = time.time()
            for go in (1, 2):
                try:
                    pg.evaluate("() => { try { hum && humCancel() } catch (e) {} }"); reseed(pg, view, sel); pg.errors.clear(); ok, info = f(pg, sz); ok = bool(ok) and not pg.errors; info = f"{info} {pg.errors or ''}"
                except Exception as e: ok, info = False, "ERR " + str(e).split("\n")[0][:220]
                if ok: break
                if go == 1: pg.context.close(); pg = open_app(b, sz, url)
            r = "PASS" if ok else "FAIL"; RES.append(dict(name=name, ok=ok, info=str(info)[:300], hands=hands, retried=go == 2)); print(f"{r}{' (2nd go)' if ok and go==2 else ''} {name} · {str(info)[:230]} [{time.time()-t:.1f}s]", flush=True)
        json.dump(RES, open(OUT / f"functions_{sz}.json", "w"), ensure_ascii=False, indent=1); print(sum(r["ok"] for r in RES), "of", len(RES)); b.close()
