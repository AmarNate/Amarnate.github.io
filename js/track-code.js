"use strict";
/* The Scribe · track-code.js: the track code, written and read */

/* =========================== SAVE / SHARE ============================== */
function packEv(ev) {
  return ev.map((e) => {
    const a = [e.pad ? DB.PADS.findIndex((p) => p.id === e.pad) : e.midi, e.start, e.dur, e.pad ? 1 : 0];
    const hasSh = e.sh && typeof e.sh === "object",
      hasRd = e.rawDur != null && Math.round(e.rawDur) !== e.dur;
    if (fxAny(e.fx)) a.push(packFx(e.fx));
    else if (hasSh || hasRd) a.push(null);
    if (hasSh) a.push(e.sh);
    else if (hasRd) a.push(null);
    if (hasRd) a.push(Math.round(e.rawDur));
    return a;
  });
}
const packHum = (h) => (h && h.k ? { k: h.k, sr: h.sr || HUM_SR, n: h.n | 0 } : undefined);
/* 0.24: a project is {layers, song, bpm, anchorId, joins, notepad}: the live one is the globals */
function liveState() {
  return { layers, song, bpm, anchorId, joins, notepad };
}
/* the layers of every project */
function allLayers() {
  return projects.flatMap((p, i) => (i === projIdx ? layers : (p.data && p.data.layers) || []));
}
/* one project, written for the track code */
function projPack(st) {
  return {
    notes: st.notepad || "",
    anchor: st.anchorId,
    bpm: st.bpm,
    layers: st.layers.map((l) => ({
      i: l.inst,
      l: l.loop ? 1 : 0,
      m: l.mute ? 1 : 0,
      id: l.id,
      s: l.sh,
      g: Math.round(Math.min(1, layVol(l) * levelOf(l.inst)) * 1000) / 1000,
      lv: Math.round(layVol(l) * 1000) / 1000,
      evn: Math.round((l.even || 0) * 100) / 100,
      ho: l.holdMs || 0,
      ti: l.trimIn || 0,
      to: l.trimOut == null ? -1 : l.trimOut,
      e: packEv(l.ev),
      hm: packHum(l.hum),
      tk:
        l.takes && l.takes.length
          ? l.takes.map((t) => ({ e: packEv(t.ev), ti: t.ti || 0, to: t.to == null ? -1 : t.to, hm: packHum(t.hum) }))
          : undefined,
      tn: l.takes && l.takes.length ? l.take | 0 : undefined,
      pk: l.pk === false ? 0 : undefined,
    })),
    song: st.song.map((b) => [b.lay, b.bar, b.reps]),
    joins: st.joins.map((j) => [j.from, j.to, j.kind]),
  };
}
/* the whole sketch, every project in it, ready for the track code */
function sketchObj() {
  const pj = projects.map((p, i) => ({ nm: p.name, ...projPack(i === projIdx ? liveState() : p.data) }));
  return { v: 10, name: fragName, shape: shape, pi: projIdx, pj };
}
/* the track code: the whole sketch as one string */
function pack() {
  return DB.code + "|" + btoa(unescape(encodeURIComponent(JSON.stringify(sketchObj()))));
}
/* α1.3.1b: a track code can come from anybody, so nothing in it goes into the page as it came. ids are letters and
   numbers, shapes are the sliders the app knows with plain numbers in them. */
const cleanId = (x) => (typeof x === "string" ? x.replace(/[^\w-]/g, "").slice(0, 24) : "");
/* a shape out of a track code */
function cleanSh(raw) {
  const sh = { ...DB.SHAPE0 };
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return sh;
  DB.SLIDERS.forEach((d) => {
    if (typeof raw[d.k] === "number" && isFinite(raw[d.k])) sh[d.k] = c01(raw[d.k]);
  });
  if (Array.isArray(raw.st)) sh.st = raw.st.filter((i) => Number.isInteger(i) && i > 0 && DB.PRESETS[i]);
  /* stamps from before α1.4 had no "at": there the last one won, and they stay as they sounded */
  if (sh.st && !raw.at) sh.old = sh.st.length;
  else if (Number.isInteger(raw.old) && raw.old > 0) sh.old = raw.old;
  /* the sliders he moved himself on top of the stamps */
  if (raw.you && typeof raw.you === "object") {
    sh.you = {};
    DB.SLIDERS.forEach((d) => {
      if (typeof raw.you[d.k] === "number" && isFinite(raw.you[d.k])) sh.you[d.k] = c01(raw.you[d.k]);
    });
  }
  if (raw.at && typeof raw.at === "object") {
    sh.at = {};
    DB.SLIDERS.forEach((d) => {
      if (Number.isInteger(raw.at[d.k]) && raw.at[d.k] >= 0) sh.at[d.k] = raw.at[d.k];
    });
  }
  return sh;
}
const cleanMs = (x) => (typeof x === "number" && isFinite(x) && x >= 0 ? x : null);
/* the most a track code is read for. far past anything a person makes; it only stops a broken or hostile code from
   freezing the phone. until α1.3.1b these were small enough to cut real work: 32 layers, 24 projects, 16 takes,
   4,000 notes, 8,000 letters. */
const MOST = { projects: 500, layers: 500, takes: 500, notes: 100000, blocks: 5000, letters: 500000 };
/* reads a track code, of this version or any older one */
function unpack(code) {
  const s = String(code || "").trim();
  const bar = s.indexOf("|"),
    tag = bar > 0 ? s.slice(0, bar) : s.slice(0, 4);
  if (DB.code !== tag && !DB.oldCodes.includes(tag)) throw new Error("not a Scribe code");
  if (tag === "SCR1") {
    const p = s.split("|"),
      out = [];
    (p[2] || "")
      .split(";")
      .filter(Boolean)
      .forEach((r) => {
        const f = r.split(",").map(Number);
        if (f.length < 5 || f.some(isNaN)) return;
        const id = fixId(DB.V1_IDS[f[0]]);
        if (!id) return;
        out.push({
          inst: id,
          midi: id === "drums" ? padAt(f[1]).m : clampM(f[1]),
          pad: id === "drums" ? padAt(f[1]).id : null,
          start: Math.max(0, f[2] | 0),
          dur: Math.max(40, f[3] | 0),
        });
      });
    return {
      name: "imported",
      shape: { ...DB.SHAPE0 },
      pi: 0,
      projects: [
        {
          name: "Project 1",
          st: {
            notepad: "",
            anchorId: null,
            bpm: DB.BPM0,
            song: [],
            joins: [],
            layers: out.length
              ? [
                  {
                    id: newId(),
                    inst: out[0].inst,
                    sh: { ...DB.SHAPE0 },
                    loop: false,
                    mute: false,
                    trimIn: 0,
                    trimOut: null,
                    pk: true,
                    ev: out.map((e) => ({ midi: e.midi, pad: e.pad, start: e.start, dur: e.dur })),
                  },
                ]
              : [],
          },
        },
      ],
    };
  }
  const o = JSON.parse(decodeURIComponent(escape(atob(s.slice(bar + 1)))));
  const legacy = tag === "SCR2" ? DB.V1_IDS : tag === "SCR3" ? DB.V4_IDS : tag === "SCR4" ? DB.V5_IDS : null;
  const shp = cleanSh(o.shape);
  if (Array.isArray(o.pj) && o.pj.length) {
    const pj = o.pj
      .slice(0, MOST.projects)
      .map((p, i) => ({ name: String(p.nm || "Project " + (i + 1)).slice(0, 40), st: readState(p, null) }));
    return {
      name: String(o.name || "sketch").slice(0, 60),
      shape: shp,
      projects: pj,
      pi: Math.max(0, Math.min(pj.length - 1, o.pi | 0)),
    };
  }
  return {
    name: String(o.name || "sketch").slice(0, 60),
    shape: shp,
    projects: [{ name: "Project 1", st: readState(o, legacy) }],
    pi: 0,
  };
}
/* notes from the oldest track codes, which had no layers: grouped by instrument into layers */
function readFreeNotes(o, legacy, L) {
  if (o.free && o.free.length && legacy) {
    const g = {};
    o.free.forEach((f) => {
      const id = fixId(legacy[f[0]] || "piano");
      (g[id] = g[id] || []).push(f);
    });
    Object.keys(g).forEach((id) =>
      L.push({
        id: newId(),
        inst: id,
        sh: { ...DB.SHAPE0 },
        loop: false,
        mute: false,
        trimIn: 0,
        trimOut: null,
        pk: true,
        ev: g[id].map((f) => ({
          midi: id === "drums" ? padAt(f[1]).m : clampM(f[1]),
          pad: id === "drums" ? padAt(f[1]).id : null,
          start: Math.max(0, f[2] | 0),
          dur: Math.max(40, f[3] | 0),
        })),
      }),
    );
  }
}
/* α1.4: every sound now plays at the same loudness. a sketch from before was balanced by ear on the old ones, so each of
   its layers is turned by as much as its sound moved, the other way. a track code carries both: lv, the volume now, and g, the
   volume that sounds the same in an older Scribe, so a code can go back and forth between the two without being turned twice.
   Contrabass and Timpani changed their recordings too, so how far they moved was measured by itself */
const MOVED = { contrabass: 8.4, timpani: 17.4 };
/* how much louder a sound plays now than it did before α1.4 */
function levelOf(id) {
  const I = IN(id);
  if (!I || !I.sf) return 1;
  const g = tunedRow(I)
    .gain.slice(40 - TUNED_FROM, 85 - TUNED_FROM)
    .filter((x) => x !== "")
    .map(Number)
    .sort((a, b) => a - b);
  return Math.pow(10, (MOVED[id] || g[g.length >> 1] || 0) / 20);
}
/* one project out of a track code */
function readState(o, legacy) {
  const L = [];
  const readEv = (e, id) =>
    (Array.isArray(e) ? e : []).slice(0, MOST.notes).map((f) => ({
      midi: f[3] || id === "drums" ? padAt(f[0]).m : clampM(f[0]),
      pad: f[3] || id === "drums" ? padAt(f[0]).id : null,
      start: Math.max(0, f[1] | 0),
      dur: Math.max(40, f[2] | 0),
      fx: Array.isArray(f[4]) ? readFx(f[4]) : undefined,
      sh: f[5] && typeof f[5] === "object" && !Array.isArray(f[5]) ? cleanSh(f[5]) : undefined,
      rawDur: typeof f[6] === "number" && f[6] >= 40 ? Math.round(f[6]) : undefined,
    }));
  const readHum = (h) =>
    h && typeof h === "object" && cleanId(h.k) ? { k: cleanId(h.k), sr: +h.sr || HUM_SR, n: h.n | 0 } : null;
  (o.layers || []).slice(0, MOST.layers).forEach((l) => {
    const id = fixId(l.i);
    const takes = (Array.isArray(l.tk) ? l.tk : []).slice(0, MOST.takes).map((t) => ({
      ev: readEv(t.e, id),
      ti: cleanMs(t.ti) || 0,
      to: cleanMs(t.to),
      hum: readHum(t.hm),
    }));
    L.push({
      id: cleanId(l.id) || newId(),
      inst: id,
      sh: cleanSh(l.s),
      loop: !!l.l,
      mute: !!l.m,
      vol: typeof l.lv === "number" ? c01(l.lv) : Math.min(1, (l.g == null ? 1 : c01(l.g)) / levelOf(id)),
      even: l.evn == null ? 0 : Math.max(0, Math.min(1, +l.evn || 0)),
      holdMs: l.ho > 0 ? Math.max(80, Math.min(1600, +l.ho)) : undefined,
      trimIn: cleanMs(l.ti) || 0,
      trimOut: cleanMs(l.to),
      ev: readEv(l.e, id),
      hum: readHum(l.hm),
      takes: takes.length ? takes : undefined,
      take: takes.length ? Math.max(0, Math.min(takes.length, l.tn | 0)) : 0,
      pk: l.pk !== 0,
    });
  });
  (o.takes || []).slice(0, 32).forEach((t) => {
    const id = fixId(t.i);
    L.push({
      id: newId(),
      inst: id,
      sh: { ...DB.SHAPE0 },
      loop: !!t.l,
      mute: !!t.m,
      trimIn: 0,
      trimOut: null,
      pk: true,
      ev: (t.e || []).slice(0, 4000).map((f) => ({
        midi: id === "drums" ? padAt(f[0]).m : clampM(f[0]),
        pad: id === "drums" ? padAt(f[0]).id : null,
        start: Math.max(0, f[1] | 0),
        dur: Math.max(40, f[2] | 0),
      })),
    });
  });
  readFreeNotes(o, legacy, L);
  return {
    notepad: String(o.notes || "").slice(0, MOST.letters),
    anchorId: cleanId(o.anchor) || null,
    layers: L,
    bpm: clampBpm(o.bpm),
    song: readSong(o.song, L),
    joins: readJoins(o.joins, L),
  };
}
/* the handed endings out of a track code */
function readJoins(raw, L) {
  const ids = new Set(L.map((l) => l.id)),
    out = [],
    kinds = { hand: 1, echo: 1, hall: 1 };
  (Array.isArray(raw) ? raw : []).forEach((j) => {
    if (!Array.isArray(j)) return;
    const from = cleanId(j[0]),
      to = cleanId(j[1]);
    if (!ids.has(from) || !ids.has(to) || from === to || !Object.hasOwn(kinds, j[2])) return;
    out.push({ from, to, kind: String(j[2]) });
  });
  return out;
}
/* the song out of a track code */
function readSong(raw, L) {
  const S = [],
    ids = new Set(L.map((l) => l.id));
  (Array.isArray(raw) ? raw : []).slice(0, MOST.blocks).forEach((b) => {
    if (!Array.isArray(b) || !ids.has(cleanId(b[0]))) return;
    S.push({
      id: newId(),
      lay: cleanId(b[0]),
      bar: snap16(+b[1] || 0),
      reps: Math.max(1, Math.min(64, b[2] | 0 || 1)),
    });
  });
  return S;
}
const c01 = (x) => Math.max(0, Math.min(1, +x || 0));
/* SCR11: the fx array is 18 numbers. the first six are SCR8's, the rest are α1.2's
   touches; an old code stops at six and reads the same as before. */
const FX_ORDER = ["v", "s", "f", "b", "t", "vr", "r", "rr", "rb", "rg", "w", "wr", "wa", "st", "sl", "h", "c", "e"];
/* a note's touches, written for the track code */
function packFx(fx) {
  const a = FX_ORDER.map((k) =>
    k === "t" || k === "r" || k === "h" ? (fx[k] ? 1 : 0) : k === "vr" ? (fx.vr == null ? 0.5 : fx.vr) : fx[k] || 0,
  ).map((x) => Math.round(x * 100) / 100);
  let n = a.length;
  while (n > 6 && !a[n - 1]) n--;
  return a.slice(0, n);
}
/* a note's touches out of a track code */
function readFx(a) {
  const fx = {
    v: c01(a[0]),
    s: c01(a[1]),
    f: c01(a[2]),
    b: Math.max(-1, Math.min(1, +a[3] || 0)),
    t: a[4] ? 1 : 0,
    vr: a[5] == null ? 0.5 : c01(a[5]),
  };
  FX_ORDER.slice(6).forEach((k, i) => {
    const x = a[6 + i];
    if (x == null) return;
    fx[k] = k === "r" || k === "h" ? (x ? 1 : 0) : c01(x);
  });
  return fxAny(fx) ? fx : undefined;
}
const clampBpm = (v) => {
  v = Math.round(+v);
  return isFinite(v) && v > 0 ? Math.min(DB.BPM_MAX, Math.max(DB.BPM_MIN, v)) : DB.BPM0;
};
/* takes a sketch in: from a track code, a save, or a recovery. at = the project to stand in; asIs = it came off this
   device just now, so there is nothing to save */
function adopt(o, label, at, asIs) {
  if (playing) stop();
  fragName = o.name;
  shape = o.shape;
  projects = o.projects.map((p) => ({ id: newId(), name: p.name, data: p.st }));
  loadProj(at != null && projects[at] ? at : o.pi);
  renderStrip();
  paint();
  if (!asIs) save();
  markFitKeys();
  /* every layer's own sound, straight away, from the shelf when it is there */
  if (layers.length) ensureLayers(true);
  if (label === null) return;
  toast(
    (label || "loaded") +
      " \u00b7 " +
      (projects.length > 1 ? projects.length + " projects \u00b7 " : "") +
      layers.length +
      " layers",
  );
}

/* the last line, so a file cut short never says it */
window.SCRIBE_FILES.arrived("track-code", "1.4");
