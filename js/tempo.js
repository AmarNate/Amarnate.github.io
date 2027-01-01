"use strict";
/* The Scribe · tempo.js: tighten to the beat, even holds, fit to key, moving notes, and the song as notes */

/* =========================== TIMING ===================================== */
const onGrid = (ms, u) => Math.max(0, Math.round(Math.round(ms / u) * u)); /* whole ms, so the code stays small */
function tighten(l) {
  const u = unitMs(),
    was = insideNotes(l);
  l.ev.forEach((e) => {
    e.start = onGrid(e.start, u);
  });
  l.trimIn = onGrid(l.trimIn || 0, u);
  keepInside(l, was);
}
/* how long a note was held when it was played */
function rawDur(e) {
  /* α1.3.1b: only reads. it used to write while the panel was being drawn, which undo saw as a change */
  return e.rawDur == null ? e.dur : e.rawDur;
}
/* the middle hold of a layer's notes */
function medianHold(l) {
  const d = l.ev.map(rawDur).sort((a, b) => a - b);
  return d.length ? d[d.length >> 1] : 240;
}
/* even out the holds, by the amount on its slider */
function applyEven(l) {
  if (!l || !l.ev.length) return;
  const amt = Math.max(0, Math.min(1, l.even || 0)),
    was = insideNotes(l);
  const target = Math.max(40, l.holdMs || medianHold(l));
  l.ev.forEach((e) => {
    e.rawDur = rawDur(e);
    e.dur = Math.max(40, Math.round(rawDur(e) + (target - rawDur(e)) * amt));
  });
  keepInside(l, was);
}
/* the notes that are picked in a layer */
function picked(l) {
  return selNs.map((i) => l && l.ev[i]).filter(Boolean);
}
/* move notes up or down. a step is one key, an octave is twelve. drums are skipped. */
function transpose(notes, semis) {
  notes.forEach((e) => {
    if (e.pad) return;
    e.midi = clampM(e.midi + semis);
  });
}
/* 0.23 fit to key: the key the OTHER layers are in (this layer's own notes when
   it is alone), then every note walks to the nearest note of that key. a tie
   goes down. returns how many notes moved. */
function fitKeyOf(l) {
  return (
    sketchKey(l.id) || (l.ev.some((e) => !e.pad) ? detectKey(l.ev.filter((e) => !e.pad).map((e) => e.midi)) : null)
  );
}
/* moves every note that is off the key to the nearest one in it */
function fitToKey(l, k) {
  const set = scaleSet(k);
  let moved = 0;
  l.ev.forEach((e) => {
    if (e.pad) return;
    const pc = ((e.midi % 12) + 12) % 12;
    if (set.has(pc)) return;
    let best = e.midi,
      bd = 99;
    for (let d = -6; d <= 6; d++) {
      const m = e.midi + d,
        p = ((m % 12) + 12) % 12;
      if (!set.has(p)) continue;
      const cost = Math.abs(d) + (d > 0 ? 0.1 : 0);
      if (cost < bd) {
        bd = cost;
        best = m;
      }
    }
    if (best !== e.midi) {
      e.midi = clampM(best);
      moved++;
    }
  });
  return moved;
}
/* picks a note, adds it to the pick, or clears the pick */
function setPick(i, add) {
  if (i == null || i < 0) {
    selNs = [];
    selN = -1;
    return;
  }
  if (add || pickMore) {
    const k = selNs.indexOf(i);
    if (k >= 0) selNs.splice(k, 1);
    else selNs.push(i);
  } else selNs = [i];
  selN = selNs.length ? selNs[0] : -1;
  if (selNs.length) folds.notes = true;
}
/* moves the picked notes a sixteenth earlier or later */
function nudgePicked(l, ms) {
  const notes = picked(l);
  if (!notes.length) {
    toast("tap a note in the picture first");
    return false;
  }
  const tw = trimWindow(l),
    was = notes.filter((e) => e.start + e.dur > tw.tIn && e.start < tw.tOut);
  notes.forEach((e) => {
    e.start = Math.max(0, Math.round(e.start + ms));
  });
  keepInside(l, was);
  return true;
}
/* makes the picked notes a sixteenth shorter or longer */
function stretchPicked(l, ms) {
  const notes = picked(l);
  if (!notes.length) {
    toast("tap a note in the picture first");
    return false;
  }
  const tw = trimWindow(l),
    was = notes.filter((e) => e.start + e.dur > tw.tIn && e.start < tw.tOut);
  notes.forEach((e) => {
    e.dur = Math.max(40, Math.round(e.dur + ms));
    e.rawDur = e.dur;
  });
  keepInside(l, was);
  return true;
}
/* =========================== SONG ====================================== */
/* a block is one appearance of a layer at a bar. its cycle is the layer's
   whole-bar length; reps plays that cycle back to back. the layer is the
   source: nothing is copied into the block. */
const cycleMs = (l) => loopBars(l) * barMs();
/* every note the song will sound: the parts, and the blocks put down by hand */
function songMix() {
  const out = partsMix();
  song.forEach((b) => {
    const l = layers.find((x) => x.id === b.lay);
    if (!l || !l.ev.length || l.mute) return;
    const ev = soundsOf(l),
      cyc = cycleMs(l),
      t0 = b.bar * barMs();
    for (let k = 0; k < b.reps; k++)
      ev.forEach((e) =>
        out.push({
          ...e,
          inst: l.inst,
          sh: noteSh(l, e),
          start: t0 + k * cyc + e.start,
          at: e.start,
          lay: l.id,
          blk: b.id,
          vol: layVol(l),
        }),
      );
  });
  return out;
}
const songLenBars = () =>
  Math.ceil(
    song.reduce((m, b) => {
      const l = layers.find((x) => x.id === b.lay);
      return l ? Math.max(m, b.bar + b.reps * loopBars(l)) : m;
    }, arrEnd()),
  );
/* what "play" and "write it down" mean right now */
const useSong = () => song.length + arr.length > 0 && songMix().length > 0;
const activeMix = () => (useSong() ? songMix() : mix());

/* the last line, so a file cut short never says it */
window.SCRIBE_FILES.arrived("tempo", "1.5");
