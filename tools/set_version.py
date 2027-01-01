"""Moves the version in every place it stands: the page, the app, and the sign every file carries.
   python3 tools/set_version.py 1.3.1d     (then check_files.py, which fails when one was missed)"""
import pathlib, re, sys
ROOT = pathlib.Path(__file__).resolve().parent.parent
new = sys.argv[1]; page = (ROOT / "index.html").read_text(); old = re.search(r'name="version" content="α([^"]+)"', page)[1]
head, rest = page.split("</title>", 1)
page = head.replace("α" + old, "α" + new).replace("alpha " + old, "alpha " + new) + "</title>" + rest.replace(f'content="α{old}"', f'content="α{new}"').replace("?v=" + old, "?v=" + new).replace(f">α{old}<", f">α{new}<")
(ROOT / "index.html").write_text(page); n = 1
for f in [*(ROOT / "js").glob("*.js"), *(ROOT / "css").glob("*.css")]:
    s = f.read_text(); t = s.replace(f'arrived("{f.stem}", "{old}")', f'arrived("{f.stem}", "{new}")').replace(f'--in-{f.stem}: "{old}"', f'--in-{f.stem}: "{new}"')
    if f.stem == "db": t = t.replace(f'version: "α{old}"', f'version: "α{new}"')
    if f.stem == "start": t = t.replace(f'allHere("{old}")', f'allHere("{new}")')
    n += t != s; f.write_text(t)
sw = ROOT / "sw.js"; sw.write_text(sw.read_text().replace(f'const V = "{old}"', f'const V = "{new}"'))
print(old, "->", new, "in", n, "files. Still to write by hand: the first lines of index.html (the date, what it brought) and CHANGELOG.md")
