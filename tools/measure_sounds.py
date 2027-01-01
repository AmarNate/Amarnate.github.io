"""Listens to every recording, note by note: how far it is off the key it is named after, and how loud it is.
Writes js/tuned.js, which the app reads to play each note in tune and as loud as its neighbours.
SF_DIR=<folder with the recordings, see get_sounds.py> python3 tools/measure_sounds.py"""
import base64, concurrent.futures as cf, os, pathlib, re, subprocess
import numpy as np
from scipy.signal import butter, sosfilt

ROOT = pathlib.Path(__file__).resolve().parent.parent
FOLDER = pathlib.Path(os.environ.get("SF_DIR", "/home/claude/sounds"))
SR = 22050
NAMES = {n: i for i, n in enumerate("C Db D Eb E F Gb G Ab A Bb B".split())}
LO, HI = 21, 108
UNPITCHED = {"taiko_drum", "fx_8_scifi", "fx_1_rain"}  # no one pitch to put right
WIDE = re.compile(r"^(pad_|fx_|lead_|synth_choir|string_ens|brass_sec)")  # several voices on purpose: the whole set moves, not one note
TARGET = -18.0  # where every sound sits, in dB
LOWCUT = butter(2, 90, "high", fs=SR, output="sos")
PRESENCE = butter(1, 1500, "high", fs=SR, output="sos")


def notes(f):
    for m in re.finditer(r'"([A-G]b?)(-?\d)":\s*"data:audio/mp3;base64,([^"]+)"', f.read_text()):
        yield 12 * (int(m[2]) + 1) + NAMES[m[1]], base64.b64decode(m[3])


def decode(b):
    r = subprocess.run(["ffmpeg", "-v", "quiet", "-i", "pipe:0", "-f", "f32le", "-ac", "1", "-ar", str(SR), "pipe:1"],
                       input=b, capture_output=True, timeout=30).stdout
    return np.frombuffer(r, "<f4")


def cents_off(x, key, sr=SR):
    """the middle of where the note's overtones sit. a vibrato is read across all of it, because its middle is what an ear calls
    the note; a sound that dies by itself is read early, while it is still the note and not its echo"""
    want, n = 440 * 2 ** ((key - 69) / 12), 1 << 18
    dies = np.sqrt((x[int(1.1 * sr):int(1.3 * sr)] ** 2).mean()) < 0.3 * np.sqrt((x[int(0.1 * sr):int(0.4 * sr)] ** 2).mean())
    s = x[int(0.05 * sr):int(0.75 * sr)] if dies else x[int(0.2 * sr):int(1.8 * sr)]
    S, g, sm = np.abs(np.fft.rfft(s * np.hanning(len(s)), n)) ** 2, np.arange(-90, 91), np.hanning(13)
    total = np.zeros(len(g))
    for k in range(1, 7):
        if want * k * 1.06 < sr / 2:
            v = np.sqrt(np.convolve(S[np.round(want * 2 ** (g / 1200) * k * n / sr).astype(int)], sm, "same"))
            total += v / (v.max() + 1e-12) * np.sqrt(v.max())
    i = int(total[20:-20].argmax()) + 20
    w, t = g[max(0, i - 25):i + 26], total[max(0, i - 25):i + 26]
    t = (t - t.min()) ** 2
    return float((w * t).sum() / (t.sum() + 1e-12))


def loud(x):
    """how loud its loudest 0.4 s is to an ear: the deep lows count less, the presence a little more"""
    y = sosfilt(LOWCUT, x)
    y = y + 0.58 * sosfilt(PRESENCE, y)
    w = int(0.4 * SR)
    p = np.convolve(y ** 2, np.ones(w) / w, "valid")[::200] if len(y) > w else np.array([(y ** 2).mean()])
    return 10 * np.log10(p.max() + 1e-12)


def one(a):
    key, b = a
    x = decode(b)
    if len(x) < 2000 or np.abs(x).max() < 0.002:
        return key, None
    return key, (cents_off(x, key), loud(x))


def smooth(d, reach):
    return {k: float(np.median([v for j, v in d.items() if abs(j - k) <= reach])) for k in d}


def measure(f):
    name = f.stem.replace("-mp3", "").split("__")[1]
    with cf.ThreadPoolExecutor(2) as p:
        r = {k: v for k, v in p.map(one, [n for n in notes(f) if LO <= n[0] <= HI]) if v}
    c = {k: v[0] for k, v in r.items() if v[0] is not None and abs(v[0]) < 60}
    if name in UNPITCHED:
        c = {}
    elif WIDE.match(name):
        c = smooth(c, 6)
    db = {k: v[1] for k, v in r.items()}
    shape = smooth(db, 5)
    mid = float(np.median([v for k, v in db.items() if 40 <= k <= 84]))
    # a note that sticks out of its neighbours goes all the way back to them; the slow lean from low to high only half way
    g = {k: max(-12.0, min(20.0, (TARGET - mid) + (shape[k] - db[k]) + 0.5 * (mid - shape[k]))) for k in db}
    row = lambda d: ",".join("" if k not in d else str(int(round(d[k]))) for k in range(LO, HI + 1))
    a = [v for k, v in c.items() if 40 <= k <= 84]
    print(f"{f.stem[:44]:44} notes {len(r):3}  off by {np.median(np.abs(a)) if a else 0:3.0f}, worst {max(a, key=abs) if a else 0:4.0f}"
          f"   loud {mid:6.1f} -> {TARGET - mid:+5.1f} dB, notes apart {max(db.values()) - min(db.values()):4.1f}", flush=True)
    key = ("musyng/" if f.stem.startswith("Musyng") else "") + name
    return key, row(c), row(g)


if __name__ == "__main__":
    import get_sounds
    wanted = {u.split("soundfonts/")[1].replace("/", "__") for u in get_sounds.sounds()}
    rows = [measure(f) for f in sorted(FOLDER.glob("*.js")) if f.name in wanted]
    body = "\n".join(f'  "{k}": {{\n    off: "{c}",\n    gain: "{g}",\n  }},' if not k.isidentifier() else
                     f'  {k}: {{\n    off: "{c}",\n    gain: "{g}",\n  }},' for k, c, g in rows)
    (ROOT / "js/tuned.js").write_text(f'''"use strict";
/* The Scribe · tuned.js: how far every recording is off its key, and how much louder it has to be played.
   written by tools/measure_sounds.py, never by hand. off = hundredths of a key, gain = dB, one number a key from {LO} up */
const TUNED_FROM = {LO};
const TUNED = Object.freeze({{
{body}
}});

/* the last line, so a file cut short never says it */
window.SCRIBE_FILES.arrived("tuned", "{re.search(r'name="version" content="α([^"]+)"', (ROOT / "index.html").read_text())[1]}");
''')
