"""Tell Nate, checked by using it (α1.3.1a). Needs: pip install playwright, and Chrome.
   python3 tools/check_tell.py [the version before, as a file, to compare the other screens with]"""
import re, sys, pathlib, urllib.parse
from playwright.sync_api import sync_playwright

ROOT = pathlib.Path(__file__).resolve().parent.parent
SHOTS = pathlib.Path("/tmp/scribe_shots"); SHOTS.mkdir(exist_ok=True)
MAIL = "innate.app.builds@gmail.com"
SIZES = {"phone": dict(viewport=dict(width=402, height=718), device_scale_factor=2, is_mobile=True, has_touch=True),
         "pc": dict(viewport=dict(width=1904, height=901))}
fails = 0

def line(ok, what, extra=""):
    global fails
    fails += not ok
    print("PASS" if ok else "FAIL", what, extra)

def open_app(browser, size, file=ROOT / "index.html", clipboard=True):
    ctx = browser.new_context(**SIZES[size], accept_downloads=True)
    ctx.add_init_script("Math.random=(()=>{let s=7;return()=>(s=s*16807%2147483647)/2147483647})();")
    if not clipboard:
        ctx.add_init_script("Object.defineProperty(navigator,'clipboard',{value:undefined})")
    page = ctx.new_page()
    page.errors, page.mails = [], []
    page.on("pageerror", lambda e: page.errors.append(str(e)))
    cdp = ctx.new_cdp_session(page); cdp.send("Page.enable")
    cdp.on("Page.frameRequestedNavigation", lambda e: page.mails.append(e["url"]) if e["url"].startswith("mailto") else None)
    page.goto("http://localhost:8123/" + pathlib.Path(file).name if file == ROOT / "index.html" else "http://localhost:8124/" + pathlib.Path(file).name)
    ctx.grant_permissions(["clipboard-read", "clipboard-write"])
    page.wait_for_timeout(900)
    page.evaluate("() => { try { closeSheet(); } catch (e) {} document.querySelectorAll('[data-tour=skip],[data-t=skip]').forEach(b => b.click()); }")
    return page

def words(url):
    q = urllib.parse.parse_qs(urllib.parse.urlparse(url).query)
    return urllib.parse.urlparse(url).path, q["subject"][0], q["body"][0]

def tell(page):
    page.evaluate("openTell()"); page.wait_for_timeout(350)

BIG = """() => { const L = layers.length ? layers[0] : null;
  window.__pack = pack; }"""

def run(p):
    b = p.chromium.launch(channel="chrome", args=["--use-angle=swiftshader", "--enable-unsafe-swiftshader"])
    for size in SIZES:
        page = open_app(b, size); v = page.evaluate("DB.version")
        line(v in page.title() and v in page.inner_text(".name .n2") if size == "pc" else v in page.title(), f"{size}: the version is the build's own", v)
        tell(page); page.screenshot(path=SHOTS / f"tell_{size}.png")
        line(MAIL in page.inner_text("#sheetIn"), f"{size}: the sheet says where it goes")
        for name in ("mail", "copy", "share", "save"):
            box = page.locator(f"#sheetIn [data-tell={name}]"); box.scroll_into_view_if_needed(); r = box.bounding_box()
            top = page.evaluate("([x,y]) => { const e=document.elementFromPoint(x,y); return !!(e&&e.closest('[data-tell]')) && e.closest('[data-tell]').dataset.tell }", [r["x"] + r["width"] / 2, r["y"] + r["height"] / 2])
            line(top == name, f"{size}: {name} can be pressed")
        page.fill("#tellWhat", "the drums came in late & Šta je ovo? 🥁 100%")
        page.click("#sheetIn [data-tell=mail]"); page.wait_for_timeout(500)
        to, subject, body = words(page.mails[-1])
        line(to == MAIL and v in subject, f"{size}: the mail has his address and the version", subject)
        line("Šta je ovo? 🥁 100%" in body and "version " + v in body and page.evaluate("pack()") in body, f"{size}: a small report arrives whole, sketch included", f"{len(page.mails[-1])} characters")
        # a real sketch: many notes, so the code is far too long for a mail
        n = page.evaluate("""() => { const keep = pack; const long = 'SCR11.' + 'abcDEF123'.repeat(900);
            window.eval('pack = () => ' + JSON.stringify(long)); return pack().length }""")
        page.fill("#tellWhat", "long one 🥁" + "ž" * 900)
        page.click("#sheetIn [data-tell=mail]"); page.wait_for_timeout(700)
        url = page.mails[-1]; to, subject, body = words(url); clip = page.evaluate("navigator.clipboard.readText()")
        line(len(url) <= 1900 and "It is copied" in body, f"{size}: a long report says it didn't fit", f"{len(url)} characters")
        line("TRACK CODE" not in body and page.evaluate("pack()") in clip and "ž" * 900 in clip, f"{size}: the whole of it is on the clipboard", f"{len(clip)} characters")
        page.click("#sheetIn [data-tell=code]"); page.fill("#tellWhat", "short"); page.click("#sheetIn [data-tell=mail]"); page.wait_for_timeout(400)
        line("TRACK CODE" not in words(page.mails[-1])[2] and "did not fit" not in page.mails[-1], f"{size}: sketch switched off, the mail leaves it out")
        page.click("#sheetIn [data-tell=copy]"); page.wait_for_timeout(300)
        line("WHAT HAPPENED\nshort" in page.evaluate("navigator.clipboard.readText()"), f"{size}: copy")
        with page.expect_download() as d: page.click("#sheetIn [data-tell=save]")
        line("WHAT HAPPENED\nshort" in pathlib.Path(d.value.path()).read_text(), f"{size}: save", d.value.suggested_filename)
        line(not page.errors, f"{size}: no page errors", str(page.errors[:2]))
        page.context.close()
        page = open_app(b, size, clipboard=False); tell(page); page.evaluate("window.eval('pack = () => \"x\".repeat(9000)')")
        with page.expect_download() as d: page.click("#sheetIn [data-tell=mail]")
        page.wait_for_timeout(500)
        line("x" * 9000 in pathlib.Path(d.value.path()).read_text() and "saved as scribe-report.txt" in words(page.mails[-1])[2], f"{size}: no clipboard, so it is saved and the mail says attach it")
        page.context.close()
    if len(sys.argv) > 1:
        same(b, pathlib.Path(sys.argv[1]))
    b.close()

def same(b, old):
    """every other screen, next to the version before: only the version number may differ"""
    for size in SIZES:
        shots = []
        for f in (old, ROOT / "index.html"):
            page = open_app(b, size, f); got = {}
            page.add_style_tag(content="*{animation:none!important;transition:none!important;caret-color:transparent!important}.n2,.ver{visibility:hidden!important}")
            for name, js in {"start": "0", "menu": "openMenu()", "guide": "openGuide()", "settings": "openSettings()"}.items():
                try: page.evaluate("() => { closeSheet && closeSheet(); " + js + " }")
                except Exception as e: got[name] = "ERR " + str(e)[:80]; continue
                page.wait_for_timeout(500); got[name] = re.sub(r"α1\.3\.1a?", "V", page.inner_text("body")), page.evaluate("[...document.querySelectorAll('button,input,select,textarea')].map(e=>{const r=e.getBoundingClientRect();return [e.id,Object.values(e.dataset).join(),r.x|0,r.y|0,r.width|0,r.height|0].join('|')}).join('\\n')")
            shots.append(got); line(not page.errors, f"{size}: {'before' if f == old else 'now'}: no page errors", str(page.errors[:2])); page.context.close()
        for k in shots[0]: line(shots[0][k] == shots[1][k] and not str(shots[0][k]).startswith("ERR"), f"{size}: {k}: same words, same controls in the same places", str(shots[0][k])[:90] if str(shots[0][k]).startswith("ERR") else "")

with sync_playwright() as p: run(p)
print("fails:", fails); sys.exit(bool(fails))
