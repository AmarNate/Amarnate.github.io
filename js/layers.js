"use strict";
/* The Scribe · layers.js: trim, repeats, volume, and the mix that play sounds */

/* =========================== LAYERS ==================================== */
const newId = () => "L" + Date.now().toString(36) + Math.random().toString(36).slice(2, 5);
/* how long a layer is before any trim, to the end of its last note */
function rawLen(l) {
  const notes = l.ev.length ? Math.max(...l.ev.map((e) => e.start + e.dur)) : 0;
  return l.inst === "sing" && l.ev.length
    ? Math.max(notes, Math.round(voxMs(l)))
    : notes; /* a voice also has words with no note in them */
}
/* where a layer starts and ends after start from and cut after */
function trimWindow(l) {
  const raw = rawLen(l);
  const tIn = Math.max(0, Math.min(l.trimIn || 0, Math.max(0, raw - 40)));
  const tOut = l.trimOut == null ? raw : Math.min(raw, Math.max(tIn + 40, l.trimOut));
  return { tIn, tOut, span: Math.max(0, tOut - tIn), raw };
}
/* a layer's notes as they sound inside its trim */
function eventsOf(l) {
  const { tIn, tOut } = trimWindow(l),
    out = [];
  l.ev.forEach((e) => {
    const start = e.start,
      end = e.start + e.dur;
    if (end <= tIn || start >= tOut) return;
    const ns = Math.max(start, tIn) - tIn,
      ne = Math.min(end, tOut) - tIn;
    out.push({ ...e, start: ns, dur: Math.max(40, Math.round(ne - ns)) });
  });
  return out;
}
/* how long a layer is after trim */
function layLen(l) {
  return trimWindow(l).span;
}
/* if a note is moved or stretched outside the trim, the trim opens to keep it.
   only notes that were inside the window to begin with count, so a stray note
   you cut on purpose stays cut. */
function insideNotes(l) {
  const tw = trimWindow(l);
  return l.ev.filter((e) => e.start + e.dur > tw.tIn && e.start < tw.tOut);
}
/* opens the trim so a moved or stretched note stays inside it */
function keepInside(l, notes) {
  if (!l || !notes || !notes.length) return;
  const raw = rawLen(l);
  let tIn = trimWindow(l).tIn,
    tOut = l.trimOut;
  notes.forEach((e) => {
    if (e.start < tIn) tIn = e.start;
    if (tOut != null && e.start + e.dur > tOut) tOut = null;
  });
  l.trimIn = Math.max(0, Math.min(Math.round(tIn), Math.max(0, raw - 40)));
  l.trimOut = tOut == null ? null : Math.min(raw, Math.max(l.trimIn + 40, Math.round(tOut)));
}
/* the repeat cycle. with bar snapping on (default) it is whole bars at the
   tempo: a 3.9-bar take repeats every 4 bars, a 1.6-bar take every 2. off,
   it is the exact recorded length, as before. */
const barMs = () => (4 * 60000) / bpm;
/* how many whole bars a repeating layer lasts at this tempo */
function loopBars(l) {
  if (l.round > 0)
    return Math.max(1, Math.round(l.round / barMs())); /* α1.5: settled when the take ended, so it fits the others */
  return Math.max(1, Math.round(layLen(l) / barMs()));
}
/* how long one round of a repeating layer lasts */
function loopStep(l) {
  return Math.max(80, barSnap ? loopBars(l) * barMs() : layLen(l));
}
/* when a layer's first note starts */
function firstAttack(l) {
  return l.ev.length ? Math.min(...l.ev.map((e) => e.start)) : 0;
}
/* a layer's volume, between 0 and 1 */
function layVol(l) {
  if (!l) return 1;
  const v = +l.vol;
  return isFinite(v) ? Math.max(0, Math.min(1, v)) : 1;
}
/* the shape one note sounds in: the layer's shape with the note's own on top */
function noteSh(l, e) {
  /* a shape of its own brings its own stamps and hand moves, never the layer's */
  return { ...(l && l.sh ? l.sh : shape), ...(e && e.sh ? { st: [], you: {}, at: {}, old: 0, ...e.sh } : {}) };
}
/* whether a layer is sounding in what is playing now */
function layerAudible(l) {
  if (!playing || !l || l.mute || !l.ev.length) return false;
  if (soloId) return soloId === l.id;
  if (playMode === "song")
    return song.some((b) => b.lay === l.id) || arr.some((a) => partOf(a.p).lays.some((x) => x.id === l.id));
  if (playMode === "part") return !!partOf(partOn) && partOf(partOn).lays.some((x) => x.id === l.id);
  if (playMode === "ticked") return PICK(l);
  return true;
}
/* 0.23.1: an empty layer cannot set the cycle. while the anchor is being
   re-recorded (or was emptied) the next repeating layer with notes leads, and
   the anchor takes over again the moment it has notes. anchorId never changes. */
function anchorLayer() {
  return (
    layers.find((l) => l.id === anchorId && l.loop && !l.mute && l.ev.length) ||
    layers.find((l) => l.loop && !l.mute && l.ev.length) ||
    null
  );
}
/* how long one round of this layer is, next to the others. a layer from before α1.5 follows the leading loop, as it did */
function roundOf(l) {
  const an = l.round > 0 ? null : anchorLayer();
  return loopStep(an || l);
}
/* one note of a layer, ready for the mix */
const mixed = (l, e, at) => ({
  ...e,
  inst: l.inst,
  sh: noteSh(l, e),
  at: e.start,
  start: e.start + at,
  lay: l.id,
  vol: layVol(l),
});
/* every note that play will sound, every repeat going round */
function mix(minTotal, keep) {
  const out = [],
    loops = layers.filter((l) => l.loop && !l.mute && l.ev.length),
    aL = loops.length ? Math.max(...loops.map(roundOf)) : 0;
  const solid = layers.filter((l) => !l.loop && !l.mute && (!keep || keep(l))).map(layLen);
  let total = solid.length ? Math.max(...solid, 0) : 0;
  if (total <= 0 && aL > 0) total = aL * 4;
  if (aL > 0) total = Math.max(total, aL * 2);
  if (minTotal > 0) total = Math.max(total, minTotal); /* 0.23: keep adding wants the loop to run on */
  layers.forEach((l) => {
    if (l.mute || !l.ev.length) return;
    if (keep && !keep(l)) return; /* 0.24: only the layers asked for (the ticked ones, usually) */
    const ev = soundsOf(l),
      step = roundOf(l);
    const reps = l.loop ? Math.max(1, Math.ceil(Math.max(total, step) / step - 0.001)) : 1;
    for (let k = 0; k < reps; k++) ev.forEach((e) => out.push(mixed(l, e, k * step)));
  });
  return out.sort((a, b) => a.start - b.start);
}
/* what plays in his ears during a take (α1.5): every layer that is in it goes round for as long as he needs, the ones that play
   once too, so he is never left alone in the middle of a line. with no beat yet there is no round to go */
function guideMix(keep) {
  if (beatUnknown()) return mix(0, keep);
  const out = [];
  layers.forEach((l) => {
    if (l.mute || !l.ev.length || !keep(l)) return;
    const ev = soundsOf(l),
      step = l.loop ? roundOf(l) : cycleMs(l);
    for (let t = 0; t < GUIDE_MS; t += step) ev.forEach((e) => out.push(mixed(l, e, t)));
  });
  return out.sort((a, b) => a.start - b.start);
}
const GUIDE_MS = 300000;
/* the longest round among the layers that are in his ears: a take starts on one of these */
const guideRound = (not) =>
  Math.max(
    barMs(),
    ...layers
      .filter((l) => l !== not && PICK(l) && !l.mute && l.ev.length)
      .map((l) => (l.loop ? roundOf(l) : cycleMs(l))),
  );

/* the last line, so a file cut short never says it */
window.SCRIBE_FILES.arrived("layers", "1.5");
