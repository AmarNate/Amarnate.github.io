"use strict";
/* The Scribe · sounds.js: the recordings: downloaded, kept, decoded, let go of */

/* α1.3: a sound from the second folder keeps its own shelf key, so two "acoustic_grand_piano"s never collide */
const sfKey = (I) => (I.base ? "musyng/" + I.sf : I.sf);
const packKept = (id) => {
  const I = IN(id);
  return !!(I && I.sf && KEPT.has(sfKey(I)));
};
/* run jobs a few at a time */
function pool(items, n, job) {
  let i = 0,
    liveN = 0;
  return new Promise((res) => {
    const step = () => {
      if (i >= items.length && liveN === 0) {
        res();
        return;
      }
      while (liveN < n && i < items.length) {
        const it = items[i++];
        liveN++;
        Promise.resolve()
          .then(() => job(it))
          .catch(() => {})
          .then(() => {
            liveN--;
            step();
          });
      }
    };
    step();
  });
}
/* a note name such as C#4 as its key number */
function nameToMidi(n) {
  const m = /^([A-G])([b#]?)(-?\d)$/.exec(n);
  if (!m) return null;
  const base = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 }[m[1]];
  return base + (m[2] === "b" ? -1 : m[2] === "#" ? 1 : 0) + (parseInt(m[3], 10) + 1) * 12;
}
/* gets one instrument's recordings ready: from memory, from the shelf, or from the sound server */
function loadPack(id, prog) {
  const I = IN(id);
  if (!I || !I.sf) return Promise.resolve(false);
  if (PACKS[id] && PACKS[id].state === "ready") return Promise.resolve(true);
  if (PACKS[id] && PACKS[id].p) return PACKS[id].p;
  boot();
  const r = (PACKS[id] = {
    state: "loading",
    map: {},
    n: 0,
    total: 0,
    kept: false,
    silent: [],
    peak: {},
    up: {},
    loop: {},
    slice: {},
    even: {},
  });
  const decode = (b) =>
    new Promise((ok, no) => {
      const q = ctx.decodeAudioData(b, ok, no);
      if (q && q.then) q.then(ok, no);
    });
  const finish = (ok) => {
    r.state = ok ? "ready" : "failed";
    r.failedAt = ok ? 0 : Date.now();
    r.p = null;
    if (prog) prog(r);
    return ok;
  };
  /* the shelf first: decode what is kept, no network at all */
  const fromShelf = (kept) => {
    const keys = Object.keys(kept.map);
    r.total = keys.length;
    r.kept = true;
    return pool(keys, 6, (k) =>
      decode(kept.map[k].slice(0))
        .then((buf) => {
          const pk = highest(buf);
          if (pk < SILENT) r.silent.push(+k);
          else {
            r.map[+k] = buf;
            r.peak[+k] = pk;
          }
        })
        .catch(() => {})
        .then(() => {
          r.n++;
          if (prog) prog(r);
        }),
    ).then(() => finish(Object.keys(r.map).length > 0));
  };
  /* the network: fetch the raw bytes onto the shelf, then decode from there */
  const fromNet = () =>
    fetchRaw(I, (pr) => {
      r.total = pr.total;
      r.n = pr.n;
      if (prog) prog(r);
    }).then((raw) => {
      if (!raw) {
        return finish(false);
      }
      r.n = 0;
      return fromShelf({ map: raw });
    });
  r.p = kvGet("packs", sfKey(I))
    .then((kept) => (kept && kept.map && Object.keys(kept.map).length ? fromShelf(kept) : fromNet()))
    .catch(() => fromNet());
  return r.p;
}
/* the soundfont script, then every note's bytes, kept raw on the shelf. no
   decoding here: decoded sound is thirty times the size, and decoding every
   instrument at once is what can throw a phone out of the page. */
const RAWP = {};
const PUTS = {}; /* whether those bytes really got onto the shelf, once that is known */
/* the raw bytes of one instrument's recordings, from the shelf or the sound server */
function fetchRaw(I, prog) {
  const K = sfKey(I);
  if (RAWP[K]) return RAWP[K];
  RAWP[K] = new Promise((res) => {
    const done = (v) => {
      delete RAWP[K];
      res(v);
    };
    const sc = document.createElement("script");
    sc.src = (I.base || DB.SF) + I.sf + "-mp3.js";
    sc.async = true;
    sc.onerror = () => done(null);
    sc.onload = () => {
      const tbl = window.MIDI && window.MIDI.Soundfont ? window.MIDI.Soundfont[I.sf] : null;
      if (!tbl) {
        done(null);
        return;
      }
      const keys = Object.keys(tbl).filter((k) => nameToMidi(k) != null),
        p = { n: 0, total: keys.length };
      if (!p.total) {
        done(null);
        return;
      }
      const raw = {};
      pool(keys, 6, (k) =>
        fetch(tbl[k])
          .then((x) => x.arrayBuffer())
          .then((b) => {
            raw[nameToMidi(k)] = b;
          })
          .catch(() => {})
          .then(() => {
            p.n++;
            if (prog) prog(p);
          }),
      ).then(() => {
        if (!Object.keys(raw).length) {
          done(null);
          return;
        }
        PUTS[K] = kvPut("packs", K, { map: raw, t: Date.now() })
          .then((w) => {
            if (w) KEPT.add(K);
            return w;
          })
          .catch(() => false);
        try {
          delete window.MIDI.Soundfont[I.sf];
        } catch (e) {}
        done(raw);
      });
    };
    document.head.appendChild(sc);
  });
  return RAWP[K];
}
/* α1.3: a sound nothing uses lets go of its decoded audio. Used = the keyboard's
   sound, every layer's sound in every project, and whatever the sound picker is
   trying right now. The raw bytes stay on the shelf, so the sound comes back with a
   decode and no download. Voices already sounding keep their own buffers. */
function usedSounds() {
  const u = new Set([inst]);
  layers.forEach((l) => u.add(l.inst));
  projects.forEach((p, i) => {
    if (i !== projIdx && p.data && p.data.layers) p.data.layers.forEach((l) => u.add(l.inst));
  });
  return u;
}
let pruneT = 0;
/* lets go of the decoded audio of sounds no layer and not the keyboard uses */
function pruneSounds() {
  clearTimeout(pruneT);
  pruneT = setTimeout(() => {
    if (typeof soundFor !== "undefined" && soundFor)
      return; /* the picker is open: leave everything, it is auditioning */
    const u = usedSounds();
    let dropped = 0;
    Object.keys(PACKS).forEach((id) => {
      const r = PACKS[id];
      if (r && r.state === "ready" && !u.has(id)) {
        delete PACKS[id];
        dropped++;
      }
    });
    if (dropped && window.__scribe) window.__scribe.pruned = (window.__scribe.pruned || 0) + dropped;
  }, 1500);
}
/* every layer's own sound, quietly. resolves when all are ready (or failed). */
function ensureLayers(quiet) {
  const ids = [...new Set(layers.map((l) => l.inst).filter((id) => IN(id).sf && packState(id) !== "ready"))];
  if (!ids.length) return Promise.resolve(true);
  return Promise.all(ids.map((id) => ensure(id, quiet !== false))).then((rs) => rs.every(Boolean));
}
/* 0.24: the recordings only cover the range the real instrument plays; past
   that the file exists but is silent. every note is measured as it is decoded
   and a silent one is dropped, so the nearest real note (up to an octave) is
   stretched to cover it instead of playing nothing. */
function highest(buf) {
  let pk = 0;
  for (let c = 0; c < buf.numberOfChannels; c++) {
    const d = buf.getChannelData(c);
    for (let i = 0; i < d.length; i += 8) {
      const v = d[i] < 0 ? -d[i] : d[i];
      if (v > pk) pk = v;
    }
  }
  return pk;
}
const SILENT = 0.002;
const tunedRows = {};
/* α1.4: what tools/measure_sounds.py heard in this recording: how far off its key it is, how much louder it has to be */
function tunedRow(I) {
  const K = sfKey(I),
    T = TUNED[K];
  if (!tunedRows[K]) tunedRows[K] = T ? { off: T.off.split(","), gain: T.gain.split(",") } : { off: [], gain: [] };
  return tunedRows[K];
}
/* the recording closest to a key: how fast to play it so it lands on the key exactly, and how loud */
function nearest(id, midi) {
  const r = PACKS[id];
  if (!r || !r.map) return null;
  let key = midi;
  if (!r.map[key]) {
    let bd = 99;
    for (const k in r.map) {
      const d = Math.abs(+k - midi);
      if (d < bd) {
        bd = d;
        key = +k;
      }
    }
    if (bd > 12) return null;
  }
  const row = tunedRow(IN(id)),
    off = +row.off[key - TUNED_FROM] || 0;
  return {
    buf: r.map[key],
    key,
    off,
    rate: Math.pow(2, (midi - key - off / 100) / 12),
    gain: Math.pow(10, (+row.gain[key - TUNED_FROM] || 0) / 20),
    peak: r.peak[key],
    hold: IN(id).hold,
    pack: r,
  };
}
/* when a recording has come up to its full sound, in seconds. worked out once a note, when something asks */
function upAt(h) {
  const r = h.pack;
  if (r.up[h.key] != null) return r.up[h.key];
  const d = h.buf.getChannelData(0),
    sr = h.buf.sampleRate,
    w = Math.round(sr * 0.02),
    e = [];
  for (let i = 0; i + w < d.length && i < sr * 1.2; i += w) {
    let s = 0;
    for (let k = i; k < i + w; k += 4) s += d[k] * d[k];
    e.push(s);
  }
  const top = Math.max(...e);
  return (r.up[h.key] = (e.findIndex((v) => v > top * 0.6) + 1) * 0.02);
}
const JOIN = 0.18;
/* α1.4: the recordings are three seconds long, so a note held longer used to fall silent. a sound that can be held goes
   round instead: its last steady second flows back into the second before it. the join is mixed into the recording
   once, where the sound would have ended. returns null for a sound that dies by itself (a plucked bass) */
function heldLoop(h) {
  const r = h.pack;
  if (r.loop[h.key] !== undefined) return r.loop[h.key];
  const sr = h.buf.sampleRate,
    d = h.buf.getChannelData(0),
    w = Math.round(sr * 0.05),
    e = [];
  for (let i = 0; i + w < d.length; i += w) {
    let s = 0;
    for (let k = i; k < i + w; k += 4) s += d[k] * d[k];
    e.push(Math.sqrt(s));
  }
  const top = Math.max(...e),
    mid = e.slice(Math.floor(e.length * 0.3), Math.floor(e.length * 0.7)).sort((a, b) => a - b),
    steady = mid[mid.length >> 1] || 0;
  let last = e.length - 1;
  while (last > 0 && e[last] < steady * 0.7) last--;
  const end = last * 0.05 - 0.05,
    wave = 1 / (mFreq(h.key) * Math.pow(2, h.off / 1200)),
    len = Math.max(1, Math.round(1.1 / wave)) * wave;
  if (steady < top * 0.3 || end - len - JOIN < 0.3) return (r.loop[h.key] = null);
  mixJoin(h.buf, end, len);
  return (r.loop[h.key] = { start: end - len, end });
}
/* the last moment before the loop's end slowly becomes the moment before its start, so going round has no seam */
function mixJoin(buf, end, len) {
  const sr = buf.sampleRate,
    n = Math.round(JOIN * sr),
    a = Math.round((end - JOIN) * sr),
    b = Math.round((end - len - JOIN) * sr);
  for (let c = 0; c < buf.numberOfChannels; c++) {
    const d = buf.getChannelData(c);
    let ab = 0,
      aa = 0,
      bb = 0;
    for (let i = 0; i < n; i++) {
      ab += d[a + i] * d[b + i];
      aa += d[a + i] * d[a + i];
      bb += d[b + i] * d[b + i];
    }
    const like = Math.max(0, ab / (Math.sqrt(aa * bb) || 1)); /* 1 = the two line up, 0 = strangers */
    for (let i = 0; i < n; i++) {
      const x = i / n,
        fill = 1 / Math.sqrt(x * x + (1 - x) * (1 - x) + 2 * like * x * (1 - x));
      d[a + i] = (d[a + i] * (1 - x) + d[b + i] * x) * fill;
    }
  }
}

/* the last line, so a file cut short never says it */
window.SCRIBE_FILES.arrived("sounds", "1.5");
