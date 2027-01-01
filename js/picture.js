"use strict";
/* The Scribe · picture.js: the meter in the header, and the picture of a layer's notes */

/* =========================== VIEW: header + strip ====================== */
function showNote(midi, padId) {
  const I = IN(inst);
  $("nBig").style.color = I.c;
  $("freqMeter").style.color = I.c;
  $("nHz").style.color = I.c;
  if (padId) {
    const p = DB.PADS.find((x) => x.id === padId) || DB.PADS[0];
    $("nBig").textContent = p.n;
    $("nHz").innerHTML = "&mdash;<span>Hz</span>";
    $("nSub").textContent = I.n;
    lastNote = { midi: p.m, pad: padId };
    if (!meterRaf) drawFreq(p.m, 0, true);
    return;
  }
  const hz = mFreq(midi);
  $("nBig").textContent = mName(midi);
  $("nHz").innerHTML = hz.toFixed(1) + "<span>Hz</span>";
  $("nSub").textContent = I.n;
  lastNote = { midi, pad: null };
  if (!meterRaf) drawFreq(midi, hz, false);
}
const FREQ_BANDS = 28,
  F_LO = Math.log2(40),
  F_HI = Math.log2(2800);
/* the pitch a bar of the header meter stands for */
function bandHz(i) {
  return 40 * Math.pow(2, (i / (FREQ_BANDS - 1)) * (F_HI - F_LO));
}
/* the header meter when nothing sounds: the ghost of the last note and its harmonics */
function drawFreq(midi, hz, pad) {
  const bars = $("freqBars");
  if (!bars.childNodes.length) {
    let h = "";
    for (let i = 0; i < FREQ_BANDS; i++) h += '<i class="freq-bar"></i>';
    bars.innerHTML = h;
  }
  [...bars.children].forEach((el, i) => {
    const f = bandHz(i);
    let e = 0.07;
    if (pad) {
      e = 0.12 + ((Math.sin(midi * 1.7 + i * 0.9) + 1) / 2) * (i < 8 ? 0.85 : 0.35);
    } else {
      const f0 = mFreq(midi);
      for (let h = 1; h <= 6; h++) {
        const d = Math.abs(Math.log2(f / (f0 * h)));
        if (d < 0.18) e += (1 / h) * (1 - d / 0.18);
      }
    }
    e = Math.min(1, e);
    el.style.height = Math.max(8, Math.round(e * 100)) + "%";
    el.style.opacity = (0.22 + e * 0.78).toFixed(2);
  });
  const path = $("freqWave") && $("freqWave").querySelector("path");
  if (path) {
    const f = pad ? 80 : hz,
      cycles = 3,
      n = 48;
    let d = "";
    for (let i = 0; i <= n; i++) {
      const x = (i / n) * 120,
        y = 11 + Math.sin((i / n) * cycles * Math.PI * 2) * 8.3;
      d += (i ? "L" : "M") + x.toFixed(1) + " " + y.toFixed(1);
    }
    path.setAttribute("d", d);
  }
}
/* the meter registers what is actually on the master bus. when nothing sounds
   it falls back to the harmonic ghost of the last note (drawFreq). */
let bandBins = null,
  fdBuf = null,
  tdBuf = null;
/* keeps the header meter listening for a moment longer */
function meterOn() {
  if (OFF) return;
  meterUntil = performance.now() + 900;
  $("freqMeter").classList.add("on");
  if (!meterRaf && ana) meterRaf = requestAnimationFrame(meterTick);
}
/* one frame of the header meter, from the real sound on the bus */
function meterTick() {
  meterRaf = 0;
  if (!ana) return;
  const n = ana.frequencyBinCount,
    bw = ctx.sampleRate / 2 / n;
  if (!bandBins) {
    bandBins = [];
    for (let i = 0; i < FREQ_BANDS; i++) {
      const lo = Math.max(1, Math.floor(bandHz(i - 0.5) / bw)),
        hi = Math.max(lo + 1, Math.ceil(bandHz(i + 0.5) / bw));
      bandBins.push([lo, hi]);
    }
    fdBuf = new Uint8Array(n);
    tdBuf = new Uint8Array(1024);
  }
  ana.getByteFrequencyData(fdBuf);
  const bars = $("freqBars").children;
  let peak = 0;
  for (let i = 0; i < FREQ_BANDS && i < bars.length; i++) {
    let v = 0;
    for (let b = bandBins[i][0]; b < bandBins[i][1] && b < n; b++) if (fdBuf[b] > v) v = fdBuf[b];
    const e = Math.pow(v / 255, 1.5);
    if (e > peak) peak = e;
    bars[i].style.height = Math.max(6, Math.round(e * 100)) + "%";
    bars[i].style.opacity = (0.18 + e * 0.82).toFixed(2);
  }
  fieldHears(peak * 0.95, null, null);
  ana.getByteTimeDomainData(tdBuf);
  let s = 0;
  for (let i = 0; i < 300; i++) {
    if (tdBuf[i] < 128 && tdBuf[i + 1] >= 128) {
      s = i;
      break;
    }
  }
  const path = $("freqWave").querySelector("path");
  let d = "";
  const span = 700,
    pts = 64;
  for (let i = 0; i <= pts; i++) {
    const k = s + Math.floor((i / pts) * span),
      y = 11 - ((tdBuf[k] - 128) / 128) * 9;
    d += (i ? "L" : "M") + ((i / pts) * 120).toFixed(1) + " " + y.toFixed(1);
  }
  path.setAttribute("d", d);
  const alive = live.size > 0 || playing || performance.now() < meterUntil || peak > 0.04;
  if (alive) meterRaf = requestAnimationFrame(meterTick);
  else $("freqMeter").classList.remove("on");
  if (!alive) drawFreq(lastNote.midi, lastNote.pad ? 0 : mFreq(lastNote.midi), !!lastNote.pad);
}
/* the scope playhead is a string: it moves with the transport and leaves a trail */
function scopeOn() {
  if (!scopeRaf) scopeRaf = requestAnimationFrame(scopeTick);
}
/* one frame of the playhead, on the note picture and on the Song page */
function scopeTick() {
  scopeRaf = 0;
  const tp = $("tlPlay");
  if (tp) {
    if (!playing || playOrigin == null) {
      tp.style.opacity = 0;
      return;
    }
    const t = (performance.now() - playOrigin) * rate + playOffset;
    tp.style.opacity = 1;
    tp.style.left = 92 + (t / barMs()) * songBW + "px";
    scopeRaf = requestAnimationFrame(scopeTick);
    return;
  }
  const ph = $("scopePlay");
  if (!ph) return;
  if (!playing || playOrigin == null) {
    ph.style.opacity = 0;
    return;
  }
  const l = layers.find((x) => x.id === selL);
  if (!l) {
    ph.style.opacity = 0;
    return;
  }
  const tw = trimWindow(l),
    raw = Math.max(tw.raw, 1),
    t =
      (performance.now() - playOrigin) * rate +
      playOffset; /* half speed: the string walks at half pace; 0.25: play from a point */
  let pos = -1;
  if (soloId) {
    if (soloId === l.id && t <= tw.span) pos = tw.tIn + t;
  } else if (!l.mute && l.ev.length) {
    if (l.loop) {
      const step = roundOf(l);
      pos = tw.tIn + (t % step);
      if (pos > tw.tOut) pos = -1;
    } else if (t <= tw.span) pos = tw.tIn + t;
  }
  if (pos < 0) ph.style.opacity = 0;
  else {
    ph.style.opacity = 1;
    ph.style.left = (pos / raw) * 100 + "%";
  }
  scopeRaf = requestAnimationFrame(scopeTick);
}
/* where a pitch sits, top to bottom, in the note picture */
function yHz(hz, h) {
  const t = (Math.log2(Math.max(40, hz)) - F_LO) / (F_HI - F_LO);
  return 4 + (1 - t) * (h - 8);
}
/* the picture's ground: where the beats are, and the heights the notes stand at */
function scopeGround(g, l, w, h, span) {
  g.clearRect(0, 0, w, h);
  g.fillStyle = "rgba(127,216,216,.1)";
  if (l.inst === "drums") {
    const rows = new Set(l.ev.map((e) => Math.round(noteY(l, e, h))));
    rows.forEach((y) => g.fillRect(0, y, w, 1));
  } else [100, 250, 500, 1000, 2000].forEach((hz) => g.fillRect(0, Math.round(yHz(hz, h)), w, 1));
  if (beatUnknown()) return;
  const q = 60000 / bpm;
  for (let t = 0, k = 0; t <= span; t += q, k++) {
    const x = (t / span) * w,
      bar = k % 4 === 0;
    g.fillStyle = bar ? "rgba(127,216,216,.3)" : "rgba(127,216,216,.14)";
    g.fillRect(x, h - (bar ? 10 : 4), 1, bar ? 10 : 4);
  }
}
/* how high a note stands in the picture. a drum has no height, so every drum in the layer gets a row of its own: the kick at the
   bottom, the cymbals on top (α1.5: the snare lay on the kick, and the hats were above the picture) */
const DRUM_ROWS = ["kick", "tomL", "tomM", "tomH", "snare", "hhc", "hho", "crash"];
function noteY(l, e, h) {
  if (!e.pad) return yHz(mFreq(e.midi), h);
  const rows = DRUM_ROWS.filter((p) => l.ev.some((x) => x.pad === p)),
    at = Math.max(0, rows.indexOf(e.pad));
  return h - 14 - ((at + (rows.length < 2 ? 0.5 : 0)) / Math.max(1, rows.length - 1)) * (h - 28);
}
/* one note: a lit piece of string. lifted when it is picked; a green seam when it carries a touch */
function scopeNote(g, l, e, at, w, h, span) {
  const x = (e.start / span) * w,
    wide = Math.max(3, (e.dur / span) * w),
    c = IN(l.inst).c,
    hz = mFreq(e.midi),
    y = noteY(l, e, h),
    tall = e.pad ? 9 : 6,
    on = selNs.includes(at);
  const bar = (yy, hh, a) => {
    g.fillStyle = seeThrough(c, a);
    g.beginPath();
    g.roundRect(x, yy - hh / 2, wide, hh, Math.min(hh / 2, wide / 2));
    g.fill();
  };
  if (!e.pad) {
    bar(yHz(hz * 2, h), 3, 0.22);
    bar(yHz(hz * 3, h), 2, 0.12);
  }
  g.fillStyle = seeThrough(c, on ? 0.3 : 0.12);
  g.beginPath();
  g.roundRect(x - 4, y - tall - 1, wide + 8, tall * 2 + 2, 8);
  g.fill();
  bar(y, tall, 0.95);
  if (fxAny(e.fx) || e.sh) {
    g.fillStyle = "#52f2a8";
    g.fillRect(x, y - tall / 2 - 4, wide, 1.5);
  }
  if (!on) return;
  g.strokeStyle = "#a5f4ec";
  g.lineWidth = 1.5;
  g.beginPath();
  g.roundRect(x - 3.5, y - tall / 2 - 3.5, wide + 7, tall + 7, 6);
  g.stroke();
}
/* a voice, as it was sung: how high at every moment, over the notes that were heard in it */
function scopeVoice(g, l, w, h, span) {
  if (!voxHere(l)) return;
  const { hz } = VOX[l.aud.k];
  g.strokeStyle = "rgba(223,246,238,.55)";
  g.lineWidth = 1.2;
  g.beginPath();
  let down = false;
  for (let i = 0; i < hz.length; i++) {
    if (!hz[i]) {
      down = false;
      continue;
    }
    const x = ((i * TRACK_HOP * 1000) / span) * w,
      y = yHz(hz[i], h);
    if (down) g.lineTo(x, y);
    else g.moveTo(x, y);
    down = true;
  }
  g.stroke();
}
/* draws the note picture: the beats, the notes, the picked ones, what is trimmed off */
function drawScope() {
  const canvas = $("scopeCv"),
    wrap = $("scope"),
    l = layOf(selL);
  if (!canvas || !wrap || !l) return;
  const { tIn, tOut, raw } = trimWindow(l),
    span = Math.max(raw, 1),
    w = Math.max(8, Math.floor(wrap.clientWidth)),
    h = Math.max(8, Math.floor(wrap.clientHeight)),
    dpr = Math.min(3, window.devicePixelRatio || 1),
    g = canvas.getContext("2d");
  canvas.width = Math.floor(w * dpr);
  canvas.height = Math.floor(h * dpr);
  canvas.style.width = w + "px";
  canvas.style.height = h + "px";
  g.setTransform(dpr, 0, 0, dpr, 0, 0);
  scopeGround(g, l, w, h, span);
  l.ev.forEach((e, i) => scopeNote(g, l, e, i, w, h, span));
  if (l.inst === "sing") scopeVoice(g, l, w, h, span);
  g.fillStyle = "rgba(3,18,23,.66)";
  g.fillRect(0, 0, (tIn / span) * w, h);
  g.fillRect((tOut / span) * w, 0, w, h);
}
/* which note is under the finger, or -1. shared by the picture and the trim
   handles, so a note sitting under a handle can still be picked. */
function scopeHit(l, wrap, ev) {
  const r = wrap.getBoundingClientRect(),
    px = ev.clientX - r.left,
    py = ev.clientY - r.top;
  const w = r.width,
    h = r.height,
    span = Math.max(trimWindow(l).raw, 1);
  let best = -1,
    bd = 1e9;
  l.ev.forEach((e, i) => {
    const x0 = (e.start / span) * w,
      x1 = x0 + Math.max(6, (e.dur / span) * w);
    const y = noteY(l, e, h);
    if (px < x0 - 10 || px > x1 + 10 || Math.abs(py - y) > 14) return;
    const d = Math.abs(py - y) + (px < x0 ? x0 - px : px > x1 ? px - x1 : 0);
    if (d < bd) {
      bd = d;
      best = i;
    }
  });
  return best;
}
/* a finger on a note: it is picked, and slides in time until the finger lifts */
function noteDown(wrap, ev, l, best) {
  const r = wrap.getBoundingClientRect(),
    w = r.width,
    span = Math.max(trimWindow(l).raw, 1);
  setPick(best, pickMore);
  const moving = picked(l),
    starts = moving.map((n) => n.start),
    x0 = ev.clientX;
  const tw0 = trimWindow(l),
    was = moving.filter((n) => n.start + n.dur > tw0.tIn && n.start < tw0.tOut);
  paint();
  const move = (e) => {
    if (e.pointerId !== ev.pointerId) return;
    if (l.inst === "sing") return; /* a word stays where it was sung; up and down is free */
    const dt = ((e.clientX - x0) / w) * span;
    moving.forEach((n, i) => {
      n.start = Math.max(0, Math.round(starts[i] + dt));
    });
    drawScope();
  };
  const up = (e) => {
    if (e.pointerId !== ev.pointerId) return;
    letGo(move, up);
    /* the phone took the finger away (a swipe, a call): the notes go back to where they were */
    if (e.type === "pointercancel") moving.forEach((n, i) => (n.start = starts[i]));
    keepInside(l, was);
    const keep = moving.slice();
    l.ev.sort((a, b) => a.start - b.start);
    selNs = keep.map((n) => l.ev.indexOf(n)).filter((i) => i >= 0);
    selN = selNs[0] ?? -1;
    paint();
    save();
    if (moving[0] && e.type !== "pointercancel") hearNote(l, moving[0]);
  };
  holdOn(move, up);
  ev.preventDefault();
}
/* the note picture under a finger: tap picks a note, drag slides it, the handles trim */
function bindScopeDrag() {
  const wrap = $("scope");
  if (!wrap) return;
  const cv = $("scopeCv");
  if (cv)
    cv.onpointerdown = (ev) => {
      const l = layers.find((x) => x.id === selL);
      if (!l || !l.ev.length) return;
      const best = scopeHit(l, wrap, ev);
      if (best < 0) return;
      noteDown(wrap, ev, l, best);
    };
  wrap.querySelectorAll(".scope-handle").forEach((h) => {
    h.onpointerdown = (ev) => {
      ev.preventDefault();
      ev.stopPropagation();
      const which = h.dataset.h,
        l = layers.find((x) => x.id === selL);
      if (!l) return;
      /* a note under the handle wins the tap; the line away from a note still trims */
      if (l.ev.length) {
        const best = scopeHit(l, wrap, ev);
        if (best >= 0) {
          noteDown(wrap, ev, l, best);
          return;
        }
      }
      const move = (e) => {
        if (e.pointerId !== ev.pointerId) return;
        const r = wrap.getBoundingClientRect();
        const t = Math.max(0, Math.min(1, (e.clientX - r.left) / r.width)) * trimWindow(l).raw;
        if (which === "in") setTrim(t, trimWindow(l).tOut, true);
        else setTrim(trimWindow(l).tIn, t, true);
      };
      const up = (e) => {
        if (e.pointerId !== ev.pointerId) return;
        letGo(move, up);
        paint();
        save();
      };
      holdOn(move, up);
    };
  });
}
/* a drag follows its finger until it lifts, or until the phone takes it away. that second ending was missing: the note
   stayed on the hook, and the next swipe anywhere moved it. (α1.3.1b) */
function holdOn(move, up) {
  window.addEventListener("pointermove", move);
  window.addEventListener("pointerup", up);
  window.addEventListener("pointercancel", up);
}
/* the drag is over */
function letGo(move, up) {
  window.removeEventListener("pointermove", move);
  window.removeEventListener("pointerup", up);
  window.removeEventListener("pointercancel", up);
}
/* sets start from and cut after for the picked layer */
function setTrim(trimIn, trimOut, light) {
  const l = layers.find((x) => x.id === selL);
  if (!l) return;
  const raw = rawLen(l);
  l.trimIn = Math.max(0, Math.min(Math.round(trimIn), Math.max(0, raw - 40)));
  l.trimOut = trimOut == null ? null : Math.max(l.trimIn + 40, Math.min(raw, Math.round(trimOut)));
  if (light) {
    trimLight(l);
    return;
  }
  paint();
  save();
}
/* while a handle or slider is moving, move only what moved. the full repaint
   (which rebuilds the panel) waits for the release. */
function trimLight(l) {
  const tw = trimWindow(l),
    raw = Math.max(tw.raw, 1),
    wrap = $("scope");
  if (!wrap) return;
  const hi = wrap.querySelector(".scope-handle.in"),
    ho = wrap.querySelector(".scope-handle.out");
  if (hi) hi.style.left = (tw.tIn / raw) * 100 + "%";
  if (ho) ho.style.left = (tw.tOut / raw) * 100 + "%";
  const a = $("svIn"),
    b = $("svOut");
  if (a) a.textContent = (tw.tIn / 1000).toFixed(2) + "s";
  if (b) b.textContent = (tw.tOut / 1000).toFixed(2) + "s";
  const ri = $("trIn"),
    ro = $("trOut");
  if (ri) ri.value = tw.tIn;
  if (ro) ro.value = tw.tOut;
  drawScope();
}
/* the last line, so a file cut short never says it */
window.SCRIBE_FILES.arrived("picture", "1.5");
