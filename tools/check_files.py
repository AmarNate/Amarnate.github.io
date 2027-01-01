"""The Scribe comes in files (α1.3.1c). What only files can do wrong: one missing, one broken, one late, one from yesterday.
   python3 tools/check_files.py"""
import json, re, sys, http.server, functools, threading, time
from lib import *
RES = []
def line(ok, what, got=""): RES.append(dict(ok=bool(ok), what=what)); print("PASS" if ok else "FAIL", what, got, flush=True)
PAGE = (ROOT / "index.html").read_text()
PARTS = re.findall(r'(?:src|href)="((?:js|css)/[\w-]+\.(?:js|css))\?v=([^"]+)"', PAGE)
WORDS = "didn't arrive"
VER = re.search(r'<meta name="version" content="α([^"]+)"', PAGE)[1]
def kept(pg): return pg.evaluate("JSON.stringify(Object.entries(localStorage).filter(([k]) => k !== 'scribe.v6.tour').sort())")
def shelf(pg): return pg.evaluate("""() => new Promise(r => { const q = indexedDB.open('scribe'); q.onerror = () => r('none'); q.onsuccess = () => { const d = q.result; if (!d.objectStoreNames.contains('state')) { d.close(); return r('none') }
  const g = d.transaction('state').objectStore('state'), k = g.getAllKeys(), v = g.getAll(); v.onsuccess = () => { d.close(); r(JSON.stringify([k.result, v.result])) } } })""")
def says(pg): return pg.evaluate("(document.getElementById('fileMissing') || {}).innerText || ''")
def told(pg): pg.evaluate("() => { layers[0].ev.push({ midi: 71, pad: null, start: 7000, dur: 300 }); save() }"); pg.wait_for_timeout(1200)

def one_wrong(b, u, part, how):
    """a sketch is kept, then the app is opened with one file wrong: it says so, and what is kept is the same, letter for letter"""
    pg = open_app(b, "phone", u); told(pg); pg.goto(u + "README.md"); before = kept(pg), shelf(pg); q = pg.context.new_page(); q.errors = []
    def h(r):
        if how == "missing": r.fulfill(status=404, body="no")
        elif how == "old": x = r.fetch(); r.fulfill(response=x, body=x.text().replace(VER, "1.0.0"))  # whole and working, from another version
        elif how == "between": x = r.fetch(); t = x.text(); r.fulfill(response=x, body=t[: t.rindex("\n/* the last line")])  # cut where the code is still valid
        elif how == "cut": x = r.fetch(); r.fulfill(response=x, body=x.text()[: len(x.text()) // 2])
        else: r.abort()
    q.route(f"**/{part}?*", h); q.goto(u + "index.html"); q.wait_for_timeout(300)
    for k in ("Space", "Enter"): q.keyboard.press(k)
    q.wait_for_timeout(300); s = says(q); after = kept(q), shelf(q); box = q.evaluate("(() => { const r = document.querySelector('#fileMissing button')?.getBoundingClientRect(); return r ? [r.width, r.height, innerWidth, r.left] : null })()")
    if (part, how) == ("css/keys.css", "missing"): q.screenshot(path=OUT / "file_missing.png")
    back = ""
    if box: q.unroute(f"**/{part}?*"); q.click("#fileMissing button"); q.wait_for_timeout(700); back = q.evaluate("typeof layers === 'undefined' ? 'no' : layers[0].ev.some(e => e.midi === 71)")
    pg.context.close(); return WORDS in s and before == after and box and box[1] >= 44 and back is True, f"{s[:40]!r} same {before == after} back {back}"

if __name__ == "__main__":
    with sync_playwright() as p:
        u = serve(); b = launch(p)
        v = VER
        line(len(PARTS) == len(re.findall(r'(?:src|href)="(?:js|css)/', PAGE)) and {x[1] for x in PARTS} == {v}, "every file's address carries this build's version", f"{len(PARTS)} files, {v}")
        disk = {f"{d}/{f.name}" for d in ("js", "css") for f in (ROOT / d).iterdir()}; line(disk == {x[0] for x in PARTS}, "every file in js and css is loaded, and every file loaded is there", disk ^ {x[0] for x in PARTS})
        line(re.search(r'version: "α([^"]+)"', (ROOT / "js/db.js").read_text())[1] == v, "the version in the app is the version on the page")
        bad = [(f, h, g) for f, _ in PARTS for h in ("missing", "old") for ok, g in [one_wrong(b, u, f, h)] if not ok]; line(not bad, f"any one of the {len(PARTS)} files missing, or left over from another version: it says so, nothing kept is touched, and the button brings the sketch back", bad[:3])
        some = ["js/db.js", "js/saving.js", "js/keys.js", "js/start.js", "css/base.css", "css/keys.css"]
        bad = [(f, h, g) for f in some for h in ("cut", "gone") + (("between",) if f.startswith("js") and f != "js/start.js" else ()) for ok, g in [one_wrong(b, u, f, h)] if not ok]; line(not bad, f"cut in half, cut between two functions, or the connection drops (on {len(some)} of the files): the same", bad[:3])
        # late: every file takes its time, and he taps, types and leaves in the middle of it
        pg = open_app(b, "phone", u); told(pg); pg.goto(u + "README.md"); before = kept(pg); q = pg.context.new_page(); q.errors = []; q.on("pageerror", lambda e: q.errors.append(str(e)[:120]))
        def slow(r): time.sleep(.06); r.continue_()
        q.route(re.compile(r"/js/"), slow); q.goto(u + "index.html", wait_until="commit")
        for _ in range(14):
            try: q.mouse.click(200, 640); q.keyboard.press("Space"); q.evaluate("dispatchEvent(new Event('blur')); dispatchEvent(new Event('resize')); dispatchEvent(new PointerEvent('pointerdown', {pointerId: 5, bubbles: true}))")
            except Exception: pass
            q.wait_for_timeout(70)
        q.wait_for_function("typeof looked !== 'undefined' && looked", timeout=9000); line(not q.errors and q.evaluate("layers[0].ev.some(e => e.midi === 71)"), "slow files, and taps, keys and a turned phone in between: no fault, and the sketch is there", q.errors[:3])
        q.goto(u + "index.html", wait_until="commit"); q.wait_for_timeout(500); mid = q.evaluate("typeof looked === 'undefined' || !looked"); q.evaluate("dispatchEvent(new Event('pagehide'))"); q.goto(u + "README.md"); line(mid and json.loads(kept(q)) and [x for x in json.loads(kept(q)) if x[0].endswith("auto")] == [x for x in json.loads(before) if x[0].endswith("auto")], "left in the middle of opening: the sketch kept is the one from before")
        pg.context.close()
        # starting breaks halfway: the page is shut, and pressing and leaving writes nothing
        pg = open_app(b, "phone", u); told(pg); pg.goto(u + "README.md"); before = kept(pg), shelf(pg); q = pg.context.new_page(); q.errors = []
        def trip(r): x = r.fetch(); r.fulfill(response=x, body=x.text().replace("wireHum();", "wireHum(); nothingByThisName();", 1))
        q.route("**/js/start.js?*", trip); q.goto(u + "index.html"); q.wait_for_timeout(300); s = says(q); q.mouse.click(200, 200); q.keyboard.press("Space"); q.evaluate("() => { try { layers.push({ ...blankLayer(), id: 'zz' }); touched = true } catch (e) {} dispatchEvent(new Event('pagehide')) }"); q.goto(u + "README.md"); q.wait_for_timeout(300)
        line(WORDS in s and (kept(q), shelf(q)) == before, "starting breaks halfway: it says so, and pressing and leaving writes nothing", s[:40]); pg.context.close()
        # one file hangs: after ten seconds it says so, and when the file comes after all, the Scribe opens by itself
        pg = open_app(b, "phone", u); told(pg); q = pg.context.new_page(); q.errors = []
        def hang(r): time.sleep(13); r.continue_()
        q.route("**/js/hum.js?*", hang); q.goto(u + "index.html", wait_until="commit"); q.wait_for_timeout(11200); s = says(q); q.wait_for_function("typeof looked !== 'undefined' && looked", timeout=15000); line("still arriving" in s and not says(q) and q.evaluate("layers[0].ev.some(e => e.midi === 71)"), "one file hangs: it says so after ten seconds, and opens by itself when the file comes", s[:40]); pg.context.close()
        # a stylesheet that is not ours (a browser add-on) is none of its business
        pg = open_app(b, "pc", u, init="new MutationObserver((m, o) => { if (document.head) { o.disconnect(); const l = document.createElement('link'); l.rel = 'stylesheet'; l.href = 'https://elsewhere.test/css/content.css'; document.head.prepend(l) } }).observe(document, { childList: true, subtree: true })"); line(not says(pg) and pg.evaluate("typeof looked !== 'undefined'"), "an add-on's own stylesheet doesn't stop the Scribe from opening"); pg.context.close()
        # opened from the disk, as he does on the PC: whole it opens, with a broken file it says so
        import shutil; d = OUT / "disk"; shutil.rmtree(d, ignore_errors=True); [shutil.copytree(ROOT / x, d / x) for x in ("js", "css")]; shutil.copy(ROOT / "index.html", d)
        pg = open_app(b, "pc", d.as_uri() + "/", seed=False); a = says(pg), pg.evaluate("typeof looked"); k = d / "js/keys.js"; t = k.read_text(); k.write_text(t[: len(t) // 2]); pg.goto(d.as_uri() + "/index.html"); pg.wait_for_timeout(300); c = says(pg); line(a == ("", "boolean") and WORDS in c, "opened from the disk: whole it opens, with a broken file it says so", (a, c[:30])); pg.context.close()
        # kept on the device (α1.5): no network opens it, a network that hangs opens it too, and another app on this address is left alone
        class H(Quiet):
            hang = False; seen = []
            def do_GET(self):
                H.seen.append(self.path)
                if H.hang: time.sleep(20); return
                super().do_GET()
        srv = http.server.ThreadingHTTPServer(("127.0.0.1", 0), functools.partial(H, directory=str(ROOT))); srv.daemon_threads = True; threading.Thread(target=srv.serve_forever, daemon=True).start(); w = f"http://127.0.0.1:{srv.server_address[1]}/"
        ctx = b.new_context(**SIZES["phone"]); ctx.add_init_script("try{localStorage.setItem('scribe.v6.tour','1')}catch(e){}"); q = ctx.new_page(); q.goto(w); q.wait_for_timeout(400)
        n = q.evaluate("navigator.serviceWorker.register('sw.js').then(() => navigator.serviceWorker.ready).then(async () => { const k = await caches.keys(); return (await (await caches.open(k[0])).keys()).length })"); q.wait_for_timeout(600); q.reload(); q.wait_for_timeout(500)
        other = q.evaluate("fetch('other-app/index.html').then(r => r.status)"); held = q.evaluate("caches.keys().then(async k => (await (await caches.open(k[0])).keys()).some(r => r.url.includes('other-app')))")
        H.hang = True; q.goto(w + "?a=1", timeout=60000); q.wait_for_function("typeof looked !== 'undefined' && looked", timeout=30000); slow_ok = not says(q)
        srv.shutdown(); srv.server_close(); q.goto(w + "?b=1"); q.wait_for_function("typeof looked !== 'undefined' && looked", timeout=30000)
        line(n > len(PARTS) and other == 404 and not held and slow_ok and not says(q) and q.evaluate("document.fonts.check('16px Lexend')"), "kept on the device: it opens with no network and with one that hangs, and leaves other apps on the address alone", (n, other, held)); ctx.close(); b.close()
    json.dump(RES, open(OUT / "files.json", "w"), ensure_ascii=False, indent=1); print(sum(r["ok"] for r in RES), "of", len(RES)); sys.exit(not all(r["ok"] for r in RES))
