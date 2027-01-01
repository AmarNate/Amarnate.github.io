"use strict";
/* The Scribe · tempo.js: tempo from this layer, tighten to the beat, fit to key, and the song as blocks */

/* =========================== TEMPO FROM FEEL ============================ */
/* read the tempo out of how a layer was punched: try every tempo, score how
   close the hits fall to an 8th-note grid, how many land on whole beats, and
   whether the take is a whole number of bars. mild pull toward 90-140. */
function detectTempo(l) {
  const on = eventsOf(l)
    .map((e) => e.start)
    .sort((a, b) => a - b);
  if (on.length < 3) return null;
  const len = layLen(l);
  let best = null;
  for (let b = 56; b <= 190; b += 0.5) {
    const beat = 60000 / b,
      g = beat / 2;
    let err = 0,
      onBeat = 0;
    on.forEach((t) => {
      err += Math.abs(t - Math.round(t / g) * g) / g;
      if (Math.abs(t - Math.round(t / beat) * beat) < beat * 0.18) onBeat++;
    });
    err /= on.length;
    const bars = len / (4 * beat);
    const s =
      err + 0.5 * (1 - onBeat / on.length) + 0.12 * Math.abs(bars - Math.round(bars)) + 0.002 * Math.abs(b - 115);
    if (!best || s < best.s) best = { s, b };
  }
  return Math.round(best.b);
}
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
/* tempo from this layer: reads the tempo out of its hits and sets it */
function fitToBeat(l) {
  const was = insideNotes(l);
  const b = detectTempo(l);
  if (b) setBpm(b);
  const u = unitMs();
  l.ev.forEach((e) => {
    e.start = onGrid(e.start, u);
    e.dur = Math.max(Math.round(u), onGrid(e.dur, u));
    e.rawDur = e.dur;
  });
  /* a run that was already dead even (a straight roll) gets spaced exactly; a
     real pattern with long and short gaps is left as it was punched */
  if (l.ev.length >= 3) {
    const ev = l.ev.slice().sort((a, b) => a.start - b.start);
    const gaps = [];
    for (let i = 1; i < ev.length; i++) gaps.push(ev[i].start - ev[i - 1].start);
    const mean = gaps.reduce((a, c) => a + c, 0) / gaps.length;
    const sd = Math.sqrt(gaps.reduce((s, g) => s + (g - mean) * (g - mean), 0) / gaps.length);
    if (mean > 0 && sd / mean < 0.15) {
      const step = Math.max(Math.round(u), onGrid(mean, u)),
        t0 = ev[0].start;
      ev.forEach((e, i) => {
        e.start = Math.round(t0 + i * step);
      });
    }
  }
  l.trimIn = onGrid(l.trimIn || 0, u);
  keepInside(l, was);
}

/* =========================== SONG ====================================== */
/* a block is one appearance of a layer at a bar. its cycle is the layer's
   whole-bar length; reps plays that cycle back to back. the layer is the
   source: nothing is copied into the block. */
const cycleMs = (l) => loopBars(l) * barMs();
/* every note the song will sound, block by block */
function songMix() {
  const out = [];
  song.forEach((b) => {
    const l = layers.find((x) => x.id === b.lay);
    if (!l || !l.ev.length || l.mute) return;
    const ev = eventsOf(l),
      cyc = cycleMs(l),
      t0 = b.bar * barMs();
    for (let k = 0; k < b.reps; k++)
      ev.forEach((e) =>
        out.push({
          ...e,
          inst: l.inst,
          sh: noteSh(l, e),
          start: t0 + k * cyc + e.start,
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
    }, 0),
  );
/* what "play" and "write it down" mean right now */
const useSong = () => song.length > 0 && songMix().length > 0;
const activeMix = () => (useSong() ? songMix() : mix());

/* the last line, so a file cut short never says it */
window.SCRIBE_FILES.arrived("tempo", "1.3.1c");
