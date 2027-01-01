"""The 46 recordings the Scribe plays, downloaded once, so every check hears the real sounds. They never go into the repo.
   python3 tools/get_sounds.py"""
import concurrent.futures as cf, re, subprocess
from lib import ROOT, SF_DIR

def sounds():
    s = (ROOT / "js/db.js").read_text()
    for m in re.finditer(r'(\w+): Object\.freeze\(\{([^}]*?)sf: "(\w+)"([^}]*)\}', s):
        yield (re.search(r'const MUSYNG = "([^"]+)"', s)[1] if "base: MUSYNG" in m[4] else "https://gleitz.github.io/midi-js-soundfonts/FluidR3_GM/") + m[3] + "-mp3.js"

def get(u):
    f = SF_DIR / u.split("soundfonts/")[1].replace("/", "__")
    if not f.exists(): subprocess.run(["curl", "-s", "-m", "120", "-f", "-o", str(f), u])
    return f.exists()

if __name__ == "__main__":
    SF_DIR.mkdir(parents=True, exist_ok=True)
    with cf.ThreadPoolExecutor(6) as p: r = list(p.map(get, sounds()))
    print(sum(r), "of", len(r), "sounds in", SF_DIR)
