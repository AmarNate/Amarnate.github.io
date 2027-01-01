"use strict";
/* The Scribe · strip.js: the header meter, the note picture, the layer cards */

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
  else drawFreq(lastNote.midi, lastNote.pad ? 0 : mFreq(lastNote.midi), !!lastNote.pad);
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
      const an = anchorLayer(),
        aL = an ? loopStep(an) : 0,
        step = aL || loopStep(l);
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
/* draws the note picture: bars, beats, the notes, the picked ones, the trim */
function drawScope() {
  const canvas = $("scopeCv"),
    wrap = $("scope");
  if (!canvas || !wrap) return;
  const l = layers.find((x) => x.id === selL);
  if (!l) return;
  const I = IN(l.inst),
    { tIn, tOut, raw } = trimWindow(l),
    span = Math.max(raw, 1);
  const w = Math.max(8, Math.floor(wrap.clientWidth)),
    h = Math.max(8, Math.floor(wrap.clientHeight));
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  canvas.width = Math.floor(w * dpr);
  canvas.height = Math.floor(h * dpr);
  canvas.style.width = w + "px";
  canvas.style.height = h + "px";
  const ctx2 = canvas.getContext("2d");
  if (!ctx2) return;
  ctx2.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx2.clearRect(0, 0, w, h);
  ctx2.fillStyle = "#03050a";
  ctx2.fillRect(0, 0, w, h);
  /* dust: the pitch lines are rows of motes, not ink */
  ctx2.fillStyle = "rgba(143,214,255,.16)";
  [100, 250, 500, 1000, 2000].forEach((hz) => {
    const y = Math.round(yHz(hz, h));
    for (let x = 2; x < w; x += 6) ctx2.fillRect(x, y, 1.2, 1);
  });
  /* beat ticks along the floor: the grid the sheet will be written on */
  const beat = 60000 / bpm;
  for (let t = 0, k = 0; t <= span; t += beat, k++) {
    const x = (t / span) * w,
      bar = k % 4 === 0;
    ctx2.fillStyle = bar ? "rgba(182,255,60,.34)" : "rgba(143,214,255,.22)";
    ctx2.fillRect(x, h - (bar ? 9 : 4), 1, bar ? 9 : 4);
    if (bar && k > 0) {
      ctx2.fillStyle = "rgba(143,214,255,.07)";
      ctx2.fillRect(x, 0, 1, h - 9);
    }
  }
  const c = I.c.replace("#", "");
  const n = parseInt(c, 16);
  const r = (n >> 16) & 255,
    g = (n >> 8) & 255,
    b = n & 255;
  l.ev.forEach((e) => {
    const x = (e.start / span) * w,
      tw = Math.max(2, (e.dur / span) * w);
    const hz = e.pad ? (e.midi < 40 ? 70 : e.midi < 46 ? 4000 : 180) : mFreq(e.midi);
    const y = yHz(hz, h),
      hh = e.pad ? 10 : 7;
    ctx2.fillStyle = "rgba(" + r + "," + g + "," + b + ",0.13)"; /* the sheet: soft edge around the emitter */
    ctx2.fillRect(x - 2, y - hh, tw + 4, hh * 2);
    ctx2.fillStyle = "rgba(" + r + "," + g + "," + b + ",0.92)"; /* the emitter itself */
    ctx2.fillRect(x, y - hh / 2, tw, hh);
    if (fxAny(e.fx)) {
      ctx2.fillStyle = "#b6ff3c";
      ctx2.fillRect(x, y - hh / 2 - 3, Math.max(2, tw), 1.5);
    }
    if (selNs.indexOf(l.ev.indexOf(e)) >= 0) {
      ctx2.strokeStyle = "rgba(143,214,255,.95)";
      ctx2.lineWidth = 1.5;
      ctx2.strokeRect(x - 2.5, y - hh / 2 - 2.5, tw + 5, hh + 5);
      ctx2.fillStyle = "rgba(143,214,255,.18)";
      ctx2.fillRect(x - 6, y - hh - 4, tw + 12, hh * 2 + 8);
    }
    if (!e.pad) {
      ctx2.fillStyle = "rgba(" + r + "," + g + "," + b + ",0.28)";
      ctx2.fillRect(x, yHz(hz * 2, h) - 2, tw, 4);
      ctx2.fillStyle = "rgba(" + r + "," + g + "," + b + ",0.14)";
      ctx2.fillRect(x, yHz(hz * 3, h) - 1.5, tw, 3);
    }
  });
  ctx2.fillStyle = "rgba(4,3,8,0.62)";
  ctx2.fillRect(0, 0, (tIn / span) * w, h);
  ctx2.fillRect((tOut / span) * w, 0, w, h);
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
    const hz = e.pad ? (e.midi < 40 ? 70 : e.midi < 46 ? 4000 : 180) : mFreq(e.midi),
      y = yHz(hz, h);
    if (px < x0 - 10 || px > x1 + 10 || Math.abs(py - y) > 14) return;
    const d = Math.abs(py - y) + (px < x0 ? x0 - px : px > x1 ? px - x1 : 0);
    if (d < bd) {
      bd = d;
      best = i;
    }
  });
  return best;
}
/* the note picture under a finger: tap picks a note, drag slides it, the handles trim */
function bindScopeDrag() {
  const wrap = $("scope");
  if (!wrap) return;
  const cv = $("scopeCv");
  const noteDown = (ev, l, best) => {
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
  };
  if (cv)
    cv.onpointerdown = (ev) => {
      const l = layers.find((x) => x.id === selL);
      if (!l || !l.ev.length) return;
      const best = scopeHit(l, wrap, ev);
      if (best < 0) return;
      noteDown(ev, l, best);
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
          noteDown(ev, l, best);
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
/* one layer's card in the strip: tick, name, notes and bars, its marks, play and mute */
function layerCardHtml(l, an) {
  const I = IN(l.inst),
    on = playing && soloId === l.id,
    live = layerAudible(l);
  const empty = !l.ev.length;
  return (
    '<button class="lay' +
    (l.id === selL ? " sel" : "") +
    (l.mute ? " off" : "") +
    (live ? " live" : "") +
    (empty ? " empty" : "") +
    '" data-lay="' +
    l.id +
    '" style="color:' +
    I.c +
    '">' +
    '<div class="ln"><span class="lay-pick' +
    (PICK(l) ? " on" : "") +
    '" data-picklay="' +
    l.id +
    '" role="checkbox" aria-checked="' +
    PICK(l) +
    '" aria-label="Play this layer with play">' +
    (PICK(l) ? "&#10003;" : "") +
    "</span>" +
    esc(I.n) +
    "</div>" +
    '<div class="lm">' +
    (empty
      ? "empty \u00b7 ready"
      : l.ev.length +
        (l.ev.length === 1 ? " note" : " notes") +
        (l.loop
          ? " \u00b7 " +
            (barSnap ? loopBars(l) + (loopBars(l) === 1 ? " bar" : " bars") : (layLen(l) / 1000).toFixed(1) + "s")
          : "")) +
    "</div>" +
    '<div class="lr">' +
    (empty
      ? "red records here"
      : (l.loop ? (an && an.id === l.id ? "anchor" : "loop") : "once") +
        (layVol(l) < 0.99 ? " \u00b7 " + Math.round(layVol(l) * 100) + "%" : "") +
        (() => {
          const f = loopFit(l);
          return f && !f.ok ? ' <b class="offbar">' + (f.off > 0 ? "early" : "late") + "</b>" : "";
        })()) +
    "</div>" +
    (l.hum || (l.takes && l.takes.length)
      ? '<div class="lt">' +
        (l.hum ? "<b>hum</b>" : "") +
        (l.hum && l.takes && l.takes.length ? " \u00b7 " : "") +
        (l.takes && l.takes.length ? "take <b>" + ((l.take | 0) + 1) + "</b> of " + (l.takes.length + 1) : "") +
        "</div>"
      : "") +
    '<canvas class="lay-mini" data-mini="' +
    l.id +
    '" aria-hidden="true"></canvas>' +
    '<span class="lay-play' +
    (on ? " on" : "") +
    '" data-playlay="' +
    l.id +
    '" role="button" aria-label="Play this layer">' +
    (on
      ? "<svg class=ic-stop aria-hidden=true><use href=#i-stop></use></svg>"
      : "<svg class=ic-play aria-hidden=true><use href=#i-play></use></svg>") +
    "</span>" +
    '<span class="lay-mute' +
    (l.mute ? " on" : "") +
    '" data-mutelay="' +
    l.id +
    '" role="button" aria-label="' +
    (l.mute ? "Unsilence" : "Silence") +
    '">' +
    (l.mute ? "\u2715" : "\u266A") +
    "</span>" +
    "</button>"
  );
}
/* draws the layer strip and the small things in the header that follow it */
function renderStrip() {
  $("layN").textContent = layers.length;
  $("tempoV").textContent = bpm;
  $("bTempo").classList.toggle(
    "warn",
    layers.some((l) => !l.mute && (loopFit(l) || { ok: true }).ok === false),
  );
  $("projName").textContent = (projects[projIdx] || {}).name || "Project";
  $("playAll").classList.toggle("on", playing && playMode === "all");
  const st = $("strip"),
    sx = st.scrollLeft,
    sy = st.scrollTop;
  const an = anchorLayer();
  $("strip").innerHTML =
    layers
      .map((l) => {
        return layerCardHtml(l, an);
      })
      .join("") +
    '<button class="addlay" id="addLay" aria-label="New empty layer">+</button>' +
    '<button class="addlay hum" id="humLay" aria-label="Hum it first">hum</button>';
  st.scrollLeft = sx;
  st.scrollTop = sy;
  const sl = layers.find((x) => x.id === selL);
  document.documentElement.style.setProperty("--selc", sl ? IN(sl.inst).c : "#8fd6ff");
  if (isDesk()) drawMinis();
}

/* 0.26: on a computer every layer card carries a small picture of its notes,
   in its own colour, so a column of layers reads at a glance */
function drawMinis() {
  document.querySelectorAll("canvas[data-mini]").forEach((cv) => {
    const l = layers.find((x) => x.id === cv.dataset.mini);
    if (!l) return;
    const w = cv.clientWidth,
      h = cv.clientHeight;
    if (!w || !h) return;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    cv.width = w * dpr;
    cv.height = h * dpr;
    const g = cv.getContext("2d");
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.clearRect(0, 0, w, h);
    const tw = trimWindow(l),
      span = Math.max(tw.span, 1),
      ev = eventsOf(l);
    if (!ev.length) return;
    const ms = ev.filter((e) => !e.pad).map((e) => e.midi),
      lo = ms.length ? Math.min(...ms) : 0,
      hi = ms.length ? Math.max(...ms) : 1,
      r = Math.max(6, hi - lo);
    g.fillStyle = IN(l.inst).c;
    g.globalAlpha = l.mute ? 0.35 : 0.9;
    g.fillStyle = "rgba(143,214,255,.12)";
    for (let x = 3; x < w; x += 6) g.fillRect(x, h - 2, 1, 1);
    g.fillStyle = IN(l.inst).c;
    ev.forEach((e) => {
      const x = (e.start / span) * w,
        ww = Math.max(1.5, (e.dur / span) * w);
      const y = e.pad ? h / 2 - 1.5 : h - 4 - ((e.midi - lo) / r) * (h - 8);
      g.fillRect(x, y - 1.5, ww, 3);
    });
    g.globalAlpha = 1;
  });
}

/* start.js calls this: taps on the layer cards */
function wireStrip() {
  $("strip").onclick = (e) => {
    if (e.target.closest("#addLay")) {
      addEmptyLayer();
      return;
    }
    if (e.target.closest("#humLay")) {
      openHum();
      return;
    }
    const pk = e.target.closest("[data-picklay]");
    if (pk) {
      e.stopPropagation();
      const l = layers.find((x) => x.id === pk.dataset.picklay);
      if (l) {
        l.pk = !PICK(l);
        renderStrip();
        save();
      }
      return;
    }
    const p = e.target.closest("[data-playlay]");
    if (p) {
      e.stopPropagation();
      playLayer(p.dataset.playlay);
      return;
    }
    const m = e.target.closest("[data-mutelay]");
    if (m) {
      e.stopPropagation();
      const l = layers.find((x) => x.id === m.dataset.mutelay);
      if (l) {
        l.mute = !l.mute;
        renderStrip();
        if (view === "layers") paint();
        save();
      }
      return;
    }
    const b = e.target.closest("[data-lay]");
    if (!b) return;
    if (b.dataset.lay !== selL) {
      selN = -1;
      selNs = [];
    }
    selL = b.dataset.lay;
    if (view !== "shape") setView("layers");
    renderStrip();
    paint();
  };
}

/* the last line, so a file cut short never says it */
window.SCRIBE_FILES.arrived("strip", "1.3.1c");
