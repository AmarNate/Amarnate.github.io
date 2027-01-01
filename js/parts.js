"use strict";
/* The Scribe · parts.js: the song out of parts, the parts out of layers, and how one part goes into the next */

/* =========================== PARTS (α1.5) ===============================
   a part is a few layers put together: { id, n: its name, lays: [{ id, r }], bars }. r = 1 goes round until the part ends,
   r = 0 plays once. the layer stays the source: nothing is copied, so a layer can be in as many parts as he likes.
   the song is a row of them: arr = [{ id, p: the part, x: how many times, tr: how it comes in }].
   blocks put down by hand (song, from before α1.5) play along with all of it. */
let parts = [],
  arr = [],
  selArr = null;
/* how one part goes into the next. n = its name, say = what is heard */
const TRANS = Object.freeze([
  { k: "cut", n: "straight in", say: "One ends, the next one starts." },
  { k: "fade", n: "melts into it", say: "The old one sinks while the new one rises out of it." },
  { k: "echo", n: "echoes over", say: "The last notes keep answering on top of the new part: hey... hey... hey..." },
  { k: "hold", n: "holds its breath", say: "Everything stops for a blink. Then the new part lands." },
  { k: "roll", n: "drum roll in", say: "A snare builds up under the end: rrrrRRRR. Then a crash." },
  { k: "wind", n: "wind up to it", say: "Air rises under the end: shhhhhWHHH. Then the new part." },
]);
const partOf = (id) => parts.find((p) => p.id === id);
const layOf = (id) => layers.find((l) => l.id === id);
/* one or two short hits are an accent: they play once. everything else goes round */
const goesRound = (l) => (l.ev.length > 2 || l.loop || layLen(l) > cycleMs(l) * 0.5 ? 1 : 0);
/* how long a part is, in bars: what he set, or its longest layer */
function partBars(p) {
  if (p.bars > 0) return p.bars;
  return Math.max(
    1,
    ...p.lays
      .map((x) => layOf(x.id))
      .filter((l) => l && l.ev.length)
      .map(loopBars),
  );
}
const arrBars = (a) => (partOf(a.p) ? partBars(partOf(a.p)) * a.x : 0);
/* where each piece of the song starts, in bars */
function arrStarts() {
  let at = 0;
  return arr.map((a) => {
    const s = at;
    at += arrBars(a);
    return s;
  });
}
const arrEnd = () => arr.reduce((m, a) => m + arrBars(a), 0);
/* what one layer sounds in a mix: its notes, or for a voice the singing itself */
const soundsOf = (l) => (l.inst === "sing" && !WRITING && voxHere(l) ? singRuns(l) : eventsOf(l));
/* while something is being written down as notes, a voice is the notes that were heard in it */
let WRITING = false;
/* runs something with every voice as notes */
function asNotes(go) {
  const was = WRITING;
  WRITING = true;
  try {
    return go();
  } finally {
    WRITING = was;
  }
}
/* one round of a part, from t0 on */
function partOnce(p, t0) {
  const out = [],
    bar = barMs(),
    len = partBars(p) * bar;
  p.lays.forEach((x) => {
    const l = layOf(x.id);
    if (!l || !l.ev.length || l.mute) return;
    const ev = soundsOf(l),
      cyc = cycleMs(l),
      base = { inst: l.inst, lay: l.id, vol: layVol(l) };
    for (let t = 0; t < len - 1; t += cyc) {
      ev.forEach((e) => {
        const left = len - t - e.start;
        if (left <= 1) return;
        /* nothing runs on far into the next part: a voice ends with its own part, a held note may ring over by an eighth */
        const dur = Math.min(e.dur, Math.max(40, e.a == null ? left + bar / 8 : left));
        out.push({ ...e, ...base, dur, sh: noteSh(l, e), at: e.start, start: t0 + t + e.start });
      });
      if (!x.r) break;
    }
  });
  return out;
}
/* a voice is one long run. a way in or out only touches the end or the beginning of it, so it is cut there first */
function cutVoices(list, at) {
  list.slice().forEach((e) => {
    const gone = at - e.start;
    if (e.a == null || gone < 30 || e.dur - gone < 30) return;
    list.push(restOf(e, gone, at));
    e.dur = gone;
  });
}
/* ---- how a part comes in. out = what is ending, inn = what is starting, T = the moment between them ---- */
const WAYS = {
  cut: () => [],
  /* the old one sinks while the new one rises */
  fade(out, inn, T, w) {
    cutVoices(out, T - w);
    cutVoices(inn, T + w);
    out.forEach((e) => {
      const end = e.start + e.dur;
      if (end <= T - w) return;
      if (e.start >= T - w) e.vol *= Math.max(0.04, (T - e.start) / w);
      if (e.start < T - w || e.dur > w / 4)
        e.fx = { ...(e.fx || {}), f: Math.max((e.fx && e.fx.f) || 0, Math.min(1, (end - (T - w)) / e.dur)) };
    });
    inn.forEach((e) => {
      if (e.start >= T + w - 1) return;
      /* something long rises by itself; short notes step up one after the other */
      if (e.a != null || e.dur > w / 2)
        e.fx = {
          ...(e.fx || {}),
          s: Math.max((e.fx && e.fx.s) || 0, Math.min(1, Math.max(0.05, (w / e.dur - 0.3) / 0.6))),
        };
      else e.vol *= 0.25 + (0.75 * (e.start - T)) / w;
    });
    return [];
  },
  /* the last beat keeps answering over the new part */
  echo(out, inn, T, w, q) {
    cutVoices(out, T - q);
    out.forEach((e) => {
      if (e.start + e.dur > T - q) e.sh = { ...e.sh, echo: Math.max(e.sh.echo, 0.85) };
      if (e.start >= T - q) e.fx = { ...(e.fx || {}), e: Math.max((e.fx && e.fx.e) || 0, 0.75) };
    });
    return [];
  },
  /* everything stops for a beat */
  hold(out, inn, T, w, q) {
    out.forEach((e) => {
      if (e.start >= T - q - 1) e.gone = true;
      else if (e.start + e.dur > T - q) {
        e.dur = Math.max(40, T - q - e.start);
        e.sh = { ...e.sh, len: 0.05, room: 0, echo: 0, tail: 0 };
      }
    });
    return [];
  },
  /* a snare builds under the end, and a crash opens the new part */
  roll: (out, inn, T, w) => [
    extra("snare", T - w, w, { r: 1, rr: 0.6, s: 0.9 }, 0.62),
    extra("crash", T, 200, null, 0.5),
  ],
  /* air rises under the end */
  wind: (out, inn, T, w) => [extra("wind", T - w, w, { s: 1 }, 0.55)],
};
/* a sound that belongs to no layer: the song adds it itself */
const extra = (pad, start, dur, fx, vol) => ({
  inst: "drums",
  pad,
  midi: 38,
  start: Math.max(0, start),
  dur,
  fx,
  vol,
  lay: null,
  sh: { ...DB.SHAPE0, room: 0.2 },
  tr: true,
});
/* the whole row of parts as notes, with the ways between them played */
function partsMix() {
  const bar = barMs(),
    at = arrStarts(),
    segs = arr.map((a, i) => {
      const p = partOf(a.p),
        out = [];
      if (p) for (let k = 0; k < a.x; k++) out.push(...partOnce(p, (at[i] + k * partBars(p)) * bar));
      return out;
    }),
    more = [];
  for (let i = 1; i < arr.length; i++) {
    const way = WAYS[arr[i].tr];
    if (!way || !segs[i - 1].length || !segs[i].length) continue;
    const w = Math.min(bar, (Math.min(arrBars(arr[i - 1]), arrBars(arr[i])) * bar) / 2);
    more.push(...way(segs[i - 1], segs[i], at[i] * bar, w, bar / 4));
  }
  return [...segs.flat().filter((e) => !e.gone), ...more];
}
/* air that rises: hiss pushed through a slit that opens upwards */
function windUp(ev, when, dur) {
  boot();
  meterOn();
  const t = Math.max(ctx.currentTime, when),
    s = ctx.createBufferSource(),
    f = ctx.createBiquadFilter(),
    g = ctx.createGain(),
    nodes = [s];
  s.buffer = hissOf();
  s.loop = true;
  f.type = "bandpass";
  f.Q.value = 1.4;
  f.frequency.setValueAtTime(260, t);
  f.frequency.exponentialRampToValueAtTime(5200, t + dur);
  g.gain.setValueAtTime(0.0008, t);
  g.gain.exponentialRampToValueAtTime(ev.vol, t + dur * 0.97);
  g.gain.linearRampToValueAtTime(0.0001, t + dur + 0.02);
  s.connect(f);
  f.connect(g);
  const out = ctx.createGain();
  g.connect(out);
  wire(out, ev.sh);
  s.start(t);
  endBy(nodes, t + dur + 0.1);
  if (!OFF) playVoices.add({ out, nodes, sh: ev.sh, at: t });
}
let partOn = null; /* the part that is going round right now */
/* hears one part, round and round, until it is stopped */
function playPart(id) {
  const p = partOf(id);
  if (!p) return;
  if (playing && partOn === id && playMode === "part") {
    stop();
    return;
  }
  if (playing) stop();
  if (voicesFirst(() => playPart(id))) return;
  const len = partBars(p) * barMs(),
    out = [];
  for (let t = 0; t < 180000; t += len) out.push(...partOnce(p, t));
  if (!out.length) {
    toast("nothing in this part yet: tap a layer to put it in");
    return;
  }
  partOn = id;
  play(out, false, null, "part");
}
/* ---- making and changing parts ---- */
/* a name no part has yet */
function partName() {
  let n = parts.length + 1;
  while (parts.some((p) => p.n === "Part " + n)) n++;
  return "Part " + n;
}
/* puts a part into the song, after the picked one or at the end */
function addToSong(p) {
  const a = { id: newId(), p: p.id, x: 1, tr: "cut" },
    i = arr.findIndex((x) => x.id === selArr);
  arr.splice(i < 0 ? arr.length : i + 1, 0, a);
  selArr = a.id;
  return a;
}
/* a new part, holding the layers that are ticked */
function newPart() {
  const on = layers.filter((l) => l.ev.length && PICK(l) && !l.mute),
    p = {
      id: newId(),
      n: partName(),
      bars: 0,
      lays: (on.length ? on : layers.filter((l) => l.ev.length)).map((l) => ({ id: l.id, r: goesRound(l) })),
    };
  parts.push(p);
  addToSong(p);
  return p;
}
/* the picked piece gets a part of its own, so changing it leaves the others alone */
function ownPart(a) {
  const p = partOf(a.p),
    c = { ...p, id: newId(), n: partName(), lays: p.lays.map((x) => ({ ...x })) };
  parts.push(c);
  a.p = c.id;
  return c;
}
/* a layer in a part: goes round, plays once, not in it */
function turnLayer(p, l) {
  const i = p.lays.findIndex((x) => x.id === l.id);
  if (i < 0) p.lays.push({ id: l.id, r: goesRound(l) });
  else if (p.lays[i].r === 1) p.lays[i].r = 0;
  else p.lays.splice(i, 1);
}
/* parts nobody plays any more go, and so do layers that are gone */
function tidyParts() {
  const ids = new Set(layers.map((l) => l.id));
  parts.forEach((p) => {
    p.lays = p.lays.filter((x) => ids.has(x.id));
  });
  parts = parts.filter((p) => arr.some((a) => a.p === p.id));
  arr = arr.filter((a) => partOf(a.p));
  if (!arr.some((a) => a.id === selArr)) selArr = null;
}
/* ---- in the track code ---- */
const packParts = (st) => (st.parts || []).map((p) => [p.id, p.n, p.bars | 0, p.lays.map((x) => [x.id, x.r])]);
const packArr = (st) => (st.arr || []).map((a) => [a.p, a.x, a.tr]);
/* the parts out of a track code */
function readParts(raw, L) {
  const ids = new Set(L.map((l) => l.id));
  return (Array.isArray(raw) ? raw : [])
    .slice(0, MOST.blocks)
    .filter((p) => Array.isArray(p) && cleanId(p[0]))
    .map((p) => ({
      id: cleanId(p[0]),
      n: String(p[1] || "Part").slice(0, 40),
      bars: Math.max(0, Math.min(256, p[2] | 0)),
      lays: (Array.isArray(p[3]) ? p[3] : [])
        .filter((x) => Array.isArray(x) && ids.has(cleanId(x[0])))
        .map((x) => ({ id: cleanId(x[0]), r: x[1] ? 1 : 0 })),
    }));
}
/* the row of parts out of a track code */
function readArr(raw, P) {
  const ids = new Set(P.map((p) => p.id));
  return (Array.isArray(raw) ? raw : [])
    .slice(0, MOST.blocks)
    .filter((a) => Array.isArray(a) && ids.has(cleanId(a[0])))
    .map((a) => ({
      id: newId(),
      p: cleanId(a[0]),
      x: Math.max(1, Math.min(64, a[1] | 0)),
      tr: TRANS.some((t) => t.k === a[2]) ? a[2] : "cut",
    }));
}

/* the last line, so a file cut short never says it */
window.SCRIBE_FILES.arrived("parts", "1.5");
