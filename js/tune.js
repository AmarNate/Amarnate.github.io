"use strict";
/* The Scribe · tune.js: how high a voice sings, and singing it again at another height */

/* =========================== TUNING A VOICE (α1.5) ======================
   a voice is a row of small puffs of air, one per wave. To sing the same thing higher, the puffs come closer together; each puff
   itself is left alone, so it stays his voice and never turns into a chipmunk. Two steps: how high is it at every
   moment (pitchTrack), and laying the puffs out again at the height that is wanted (singAgain). */
const TRACK_HOP = 0.01;
/* how high the voice is, a hundred times a second: 0 where there is no note in it (a breath, an s). works in slices, so the
   page stays awake */
async function pitchTrack(x, sr, tell) {
  const low = Math.max(1, Math.round(sr / 11025)),
    r = sr / low,
    y = new Float32Array(Math.floor(x.length / low));
  for (let i = 0; i < y.length; i++) {
    let s = 0;
    for (let j = 0; j < low; j++) s += x[i * low + j];
    y[i] = s / low;
  }
  const W = Math.round(r * 0.032),
    tMax = Math.ceil(r / 65),
    tMin = Math.floor(r / 1100),
    n = Math.max(0, Math.floor((y.length - W - tMax) / (r * TRACK_HOP))),
    hz = new Float32Array(n),
    d = new Float32Array(tMax + 1),
    c = new Float32Array(tMax + 1);
  let top = 0.0001;
  for (let i = 0; i < y.length; i++) top = Math.max(top, Math.abs(y[i]));
  for (let i = 0; i < y.length; i++) y[i] *= 0.5 / top; /* a quiet singer is read as well as a loud one */
  for (let f = 0; f < n; f++) {
    const p = Math.round(f * r * TRACK_HOP);
    let e = 0;
    for (let i = 0; i < W; i++) e += y[p + i] * y[p + i];
    const rms = Math.sqrt(e / W),
      got = rms > 0.014 ? humPitchAt(null, 1, rms, d, tMax, W, y, p, c, tMin, r) : null;
    hz[f] = got && got.f0 && got.conf < 0.28 ? got.f0 : 0;
    if (f % 150 === 149) {
      if (tell) tell(f / n);
      await new Promise((ok) => setTimeout(ok, 0));
    }
  }
  return calmTrack(hz);
}
/* single moments that jumped an octave away from both neighbours go back, and holes of two moments close */
function calmTrack(hz) {
  const out = Float32Array.from(hz);
  for (let i = 2; i < hz.length - 2; i++) {
    const w = [hz[i - 2], hz[i - 1], hz[i], hz[i + 1], hz[i + 2]].filter((v) => v > 0).sort((a, b) => a - b);
    if (w.length >= 3) out[i] = hz[i] && Math.abs(Math.log2(hz[i] / w[w.length >> 1])) < 0.3 ? hz[i] : w[w.length >> 1];
    else if (w.length < 2) out[i] = 0;
  }
  return out;
}
/* where the last thing anybody can hear in a voice ends, in ms, with a breath of room after it. quiet is measured against how
   loud this voice gets, so a whispered last word still counts */
function soundEnds(v) {
  if (v.end != null) return v.end;
  const step = Math.round(v.sr * 0.03),
    loud = [];
  for (let i = 0; i + step <= v.x.length; i += step) {
    let s = 0;
    for (let j = i; j < i + step; j += 2) s += v.x[j] * v.x[j];
    loud.push(Math.sqrt(s / (step / 2)));
  }
  const top = Math.max(...loud, 0.0001),
    room = loud.slice().sort((a, b) => a - b)[Math.floor(loud.length * 0.08)] || 0,
    line = Math.max(top * 0.035, Math.min(room * 2.5, top * 0.2));
  let last = loud.length - 1;
  while (last > 0 && loud[last] < line) last--;
  return (v.end = Math.min((v.x.length / v.sr) * 1000, (last + 1) * 30 + 180));
}
const hzToMidi = (hz) => 69 + 12 * Math.log2(hz / 440);
/* the notes in a voice: where it stays at one height for a while. o = exactly how high, midi = the key it was going for */
function notesInVoice(hz, key) {
  const set = key ? scaleSet(key) : null,
    out = [];
  let cur = null;
  const mid = (a) => a.slice().sort((x, y) => x - y)[a.length >> 1];
  const close = (end) => {
    if (cur && end - cur.i >= 7) {
      const o = mid(cur.m);
      let midi = Math.round(o),
        cost = 9;
      for (let m = midi - 2; m <= midi + 2; m++) {
        const k = Math.abs(m - o) + (set && !set.has(((m % 12) + 12) % 12) ? 0.35 : 0);
        if (k < cost) {
          cost = k;
          midi = m;
        }
      }
      const ms = TRACK_HOP * 1000;
      out.push({
        midi: clampM(midi),
        pad: null,
        start: Math.round(cur.i * ms),
        dur: Math.round((end - cur.i) * ms),
        o,
        z: clampM(midi),
      });
    }
    cur = null;
  };
  let away = 0;
  for (let i = 0; i <= hz.length; i++) {
    const m = hz[i] > 0 ? hzToMidi(hz[i]) : null;
    if (m == null) {
      close(i);
      continue;
    }
    if (cur && Math.abs(m - mid(cur.m.slice(-25))) > 0.8) {
      /* a slide or a new note: it has to stay away for a moment to count */
      if (++away >= 4) {
        close(i - 3);
        cur = { i: i - 3, m: [m] };
        away = 0;
      }
      continue;
    }
    away = 0;
    if (!cur) cur = { i, m: [] };
    cur.m.push(m);
  }
  return out;
}
/* how high the voice has to be at every moment. want = { tune: how far onto the notes, hard: 1 = a ruler line on the note, up: semitones
   on top }. returns semitones to move, one number for each moment of the track */
function movesOf(hz, notes, want) {
  const mv = new Float32Array(hz.length);
  let k = 0;
  for (let i = 0; i < hz.length; i++) {
    const t = i * TRACK_HOP * 1000;
    while (k < notes.length - 1 && t >= notes[k + 1].start) k++;
    const n = notes[k];
    let by = 0;
    if (n && hz[i] > 0 && t >= n.start - 60) {
      const soft = n.midi - n.z + want.tune * (n.z - n.o);
      by = soft + want.hard * (n.midi - (hzToMidi(hz[i]) + soft));
    }
    mv[i] = by;
  }
  const out = Float32Array.from(mv),
    reach = want.hard > 0.6 ? 0 : 3; /* softly from one note to the next, unless it is meant to jump */
  if (reach)
    for (let i = 0; i < mv.length; i++) {
      let s = 0,
        c = 0;
      for (let j = Math.max(0, i - reach); j <= Math.min(mv.length - 1, i + reach); j++) {
        s += mv[j];
        c++;
      }
      out[i] = s / c;
    }
  for (let i = 0; i < out.length; i++) out[i] += want.up || 0;
  return out;
}
/* where every puff of the voice begins: one mark per wave, always on the strongest point of it. where there is no note the marks
   stand 5 ms apart */
function puffsOf(x, sr, hz) {
  const at = [],
    len = [];
  let p = 0;
  const hop = Math.round(sr * 0.005);
  while (p < x.length) {
    const f = hz[Math.min(hz.length - 1, Math.floor(p / sr / TRACK_HOP))] || 0,
      T = f > 0 ? sr / f : hop;
    let best = Math.round(p);
    if (f > 0) {
      const a = Math.max(0, Math.round(p - T * 0.22)),
        b = Math.min(x.length - 1, Math.round(p + T * 0.22));
      let top = -Infinity;
      for (let i = a; i <= b; i++)
        if (x[i] > top) {
          top = x[i];
          best = i;
        }
    }
    if (at.length && best <= at[at.length - 1]) best = at[at.length - 1] + 1;
    at.push(best);
    len.push(f > 0 ? T : 0);
    p = best + T;
  }
  return { at, len };
}
/* the same singing, at other heights and, for half speed, slower. x = the voice, puffs = its waves, mv = semitones to move */
function singAgain(x, sr, puffs, mv, slow) {
  const k = slow || 1,
    n = Math.ceil(x.length * k),
    out = new Float32Array(n),
    sum = new Float32Array(n),
    { at, len } = puffs,
    hop = Math.round(sr * 0.005);
  let t = at[0] || 0,
    j = 0;
  while (t < n && at.length) {
    const src = t / k;
    while (j < at.length - 1 && Math.abs(at[j + 1] - src) <= Math.abs(at[j] - src)) j++;
    const T = len[j] || hop,
      up = len[j] ? mv[Math.min(mv.length - 1, Math.floor(at[j] / sr / TRACK_HOP))] || 0 : 0,
      w = Math.round(T),
      c = at[j],
      o = Math.round(t);
    for (let i = -w; i < w; i++) {
      const a = c + i,
        b = o + i;
      if (a < 0 || a >= x.length || b < 0 || b >= n) continue;
      const g = 0.5 + 0.5 * Math.cos((Math.PI * i) / w);
      out[b] += x[a] * g;
      sum[b] += g;
    }
    t += T / Math.pow(2, up / 12);
  }
  for (let i = 0; i < n; i++) out[i] /= Math.max(0.6, sum[i]);
  return out;
}

/* the last line, so a file cut short never says it */
window.SCRIBE_FILES.arrived("tune", "1.5");
