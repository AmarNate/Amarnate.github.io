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
  const r = (PACKS[id] = { state: "loading", map: {}, n: 0, total: 0, kept: false, silent: [] });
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
          if (isSilent(buf)) r.silent.push(+k);
          else r.map[+k] = buf;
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
        kvPut("packs", K, { map: raw, t: Date.now() })
          .then((w) => {
            if (w) KEPT.add(K);
          })
          .catch(() => {});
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
function isSilent(buf) {
  let pk = 0;
  for (let c = 0; c < buf.numberOfChannels; c++) {
    const d = buf.getChannelData(c);
    for (let i = 0; i < d.length; i += 8) {
      const v = d[i] < 0 ? -d[i] : d[i];
      if (v > pk) pk = v;
    }
  }
  return pk < 0.002;
}
/* the recording closest to a key, and how far it has to be stretched to reach it */
function nearest(id, midi) {
  const m = PACKS[id] && PACKS[id].map;
  if (!m) return null;
  if (m[midi]) return { buf: m[midi], rate: 1 };
  let best = null,
    bd = 99;
  for (const k in m) {
    const d = Math.abs(+k - midi);
    if (d < bd) {
      bd = d;
      best = +k;
    }
  }
  if (best == null || bd > 12) return null;
  return { buf: m[best], rate: Math.pow(2, (midi - best) / 12) };
}

/* the last line, so a file cut short never says it */
window.SCRIBE_FILES.arrived("sounds", "1.3.1c");
