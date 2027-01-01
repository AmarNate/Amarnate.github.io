"use strict";
/* The Scribe · hum.js: hum it first: the microphone, and notes read out of a hum */

/* =========================== HUM IT FIRST =============================== */
/* the mic records a hum. two things come out of it: the hum itself, kept on
   this device as a memo (never in the mix, never in a file), and the notes it
   heard, on the nearest key, in a new layer. he WILL be off: fit to key and
   the up/down steps are the second half of this feature. */
const HUM_SR = 16000,
  HUMS = {};
let humSrc = null;
/* Hum it first: asks for the microphone */
function openHum() {
  if (recording || (hum && hum.live)) return;
  if (!(navigator.mediaDevices && navigator.mediaDevices.getUserMedia)) {
    toast("this browser has no microphone for web pages");
    return;
  }
  hum = { live: false, chunks: [], n: 0, others: false, lvl: 0 };
  sheet(
    "<h2>Hum it first</h2>" +
      '<p>Hum, whistle or sing the line. It lands in a new layer as notes, and the hum itself is kept so you can check against it. Being off is fine: <b style="color:var(--blue)">fit to key</b> on the layer fixes most of it, the up and down steps fix the rest.</p>' +
      '<div class="row" style="margin-bottom:6px"><button class="btn sm" data-hum="others">play the other layers while I hum: off</button>' +
      '<button class="qm" data-help="hum" aria-label="What hum it first does">?</button></div>' +
      '<p class="note">With the others on, use headphones, or the mic hears them too and they end up in the notes. The click stays on either way if it is on in Settings.</p>' +
      '<div class="humlvl"><i id="humLvl"></i></div>' +
      '<button class="big rec" data-hum="go" id="humGo">start humming</button>' +
      '<button class="big ghost" data-close>Cancel</button>',
  );
}
/* starts recording the hum */
function humStartRec() {
  boot();
  if (ctx.resume) ctx.resume();
  allOff();
  if (playing) stop();
  /* pressed twice, or closed while the phone was still asking: one microphone at a time, and never one left on */
  if (hum.asking) return;
  const mine = hum;
  mine.asking = true;
  navigator.mediaDevices
    .getUserMedia({ audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false } })
    .then((stream) => {
      if (hum !== mine) {
        stream.getTracks().forEach((t) => t.stop());
        return;
      }
      const src = ctx.createMediaStreamSource(stream);
      const proc = ctx.createScriptProcessor(4096, 1, 1),
        mute = ctx.createGain();
      mute.gain.value = 0;
      hum.stream = stream;
      hum.src = src;
      hum.proc = proc;
      hum.mute = mute;
      hum.sr = ctx.sampleRate;
      hum.chunks = [];
      hum.n = 0;
      proc.onaudioprocess = (ev) => {
        if (!hum || !hum.live) return;
        const d = ev.inputBuffer.getChannelData(0);
        hum.chunks.push(new Float32Array(d));
        hum.n += d.length;
        let s = 0;
        for (let i = 0; i < d.length; i += 4) s += d[i] * d[i];
        hum.lvl = Math.sqrt(s / (d.length / 4));
      };
      src.connect(proc);
      proc.connect(mute);
      mute.connect(master);
      hum.live = true;
      hum.t0 = performance.now();
      const g = $("humGo");
      if (g) {
        g.textContent = "stop · I have it";
        g.classList.add("live");
      }
      $("bRec").classList.add("live");
      $("bRec").innerHTML = "<svg class=ic-stop aria-hidden=true><use href=#i-stop></use></svg>";
      clickStart();
      if (hum.others) {
        const guide = mix(0, PICK);
        if (guide.length) play(guide, true);
      }
      const tick = () => {
        if (!hum || !hum.live) return;
        const el = $("humLvl");
        if (el) el.style.width = Math.min(100, Math.round(hum.lvl * 420)) + "%";
        requestAnimationFrame(tick);
      };
      tick();
      toast("humming… tap stop when you have it");
    })
    .catch(() => {
      mine.asking = false;
      toast("no microphone: allow it in the browser and try again");
    });
}
/* ends the hum: a new layer with the notes it heard, the hum kept as a memo */
function humStopRec() {
  if (!hum || !hum.live) return;
  hum.live = false;
  clickStop();
  stop();
  try {
    hum.src.disconnect();
    hum.proc.disconnect();
    hum.mute.disconnect();
  } catch (e) {}
  try {
    hum.stream.getTracks().forEach((t) => t.stop());
  } catch (e) {}
  $("bRec").classList.remove("live");
  $("bRec").innerHTML = "<svg class=ic-rec aria-hidden=true><use href=#i-rec></use></svg>";
  const g = $("humGo");
  if (g) {
    g.textContent = "listening…";
    g.classList.remove("live");
  }
  const h = hum;
  hum = null;
  setTimeout(() => {
    try {
      humFinish(h);
    } catch (e) {
      toast("could not read the hum");
      closeSheet();
    }
  }, 30);
}
/* 48k (or whatever the phone runs at) down to 16k mono, then YIN per 20ms */
function humFinish(h) {
  const total = h.n;
  if (total < h.sr * 0.3) {
    toast("too short to hear anything");
    closeSheet();
    return;
  }
  const all = new Float32Array(total);
  let o = 0;
  h.chunks.forEach((c) => {
    all.set(c, o);
    o += c.length;
  });
  const ratio = h.sr / HUM_SR,
    n = Math.floor(total / ratio),
    pcm = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const a = Math.floor(i * ratio),
      b = Math.min(total, Math.floor((i + 1) * ratio));
    let s = 0;
    for (let j = a; j < b; j++) s += all[j];
    pcm[i] = s / Math.max(1, b - a);
  }
  const notes = humNotes(pcm, HUM_SR);
  const id = inst === "drums" ? "ooh" : inst;
  const l = blankLayer();
  l.inst = id;
  l.sh = cloneSh(shape);
  l.ev = notes.map((x) => ({ midi: x.midi, pad: null, start: x.start, dur: x.dur }));
  l.hum = { k: newId(), sr: HUM_SR, n: n };
  layers.push(l);
  selL = l.id;
  selN = -1;
  selNs = [];
  if (l.ev.length) {
    const first = firstAttack(l);
    if (first > 80) l.trimIn = first;
  }
  /* keep the hum: in memory now, on the shelf for next time */
  const buf = ctx.createBuffer(1, n, HUM_SR);
  buf.getChannelData(0).set(pcm);
  HUMS[l.hum.k] = buf;
  const i16 = new Int16Array(n);
  for (let i = 0; i < n; i++) i16[i] = Math.max(-32768, Math.min(32767, Math.round(pcm[i] * 32767)));
  kvPut("hums", l.hum.k, { sr: HUM_SR, pcm: i16.buffer, t: Date.now() });
  closeSheet();
  ensure(id, true);
  renderStrip();
  setView("layers");
  paint();
  save();
  markFitKeys();
  toast(
    l.ev.length
      ? l.ev.length + (l.ev.length === 1 ? " note heard" : " notes heard") + " · fit to key if it is off"
      : "nothing with pitch heard: the hum is kept",
  );
}
/* pitch per frame: YIN, cumulative mean normalised difference, threshold .15,
   70..1000 Hz. then frames become notes: same pitch held = one note. */
/* one slice of the hum: the pitch that repeats in it, and how sure that is */
function humPitchAt(f0, conf, rms, d, tMax, W, x, p, c, tMin, sr) {
  if (rms > 0.004) {
    d[0] = 0;
    for (let t = 1; t <= tMax; t++) {
      let s = 0;
      for (let i = 0; i < W; i++) {
        const v = x[p + i] - x[p + i + t];
        s += v * v;
      }
      d[t] = s;
    }
    c[0] = 1;
    let run = 0;
    for (let t = 1; t <= tMax; t++) {
      run += d[t];
      c[t] = run > 0 ? (d[t] * t) / run : 1;
    }
    let tau = -1;
    for (let t = tMin; t <= tMax; t++) {
      if (c[t] < 0.15) {
        while (t + 1 <= tMax && c[t + 1] < c[t]) t++;
        tau = t;
        break;
      }
    }
    if (tau < 0) {
      let bt = tMin,
        bv = 9;
      for (let t = tMin; t <= tMax; t++)
        if (c[t] < bv) {
          bv = c[t];
          bt = t;
        }
      if (bv < 0.35) tau = bt;
    }
    if (tau > 0) {
      const a = c[tau - 1] || c[tau],
        b = c[tau],
        cc = c[tau + 1] || c[tau],
        den = a - 2 * b + cc;
      const sh = den ? (a - cc) / (2 * den) : 0;
      f0 = sr / (tau + sh);
      conf = b;
    }
  }
  return { f0, conf };
}
/* the hum's pitch, slice by slice, smoothed and cut into notes */
function humFramesToNotes(rmsMax, frames) {
  const thr = Math.max(0.006, rmsMax * 0.12);
  const midi = frames.map((f) => (f.f0 && f.rms > thr && f.conf < 0.3 ? 69 + 12 * Math.log2(f.f0 / 440) : null));
  /* a short median to calm the flicker, then runs of one pitch */
  const sm = midi.map((m, i) => {
    if (m == null) return null;
    const w = [];
    for (let k = -2; k <= 2; k++) {
      const v = midi[i + k];
      if (v != null) w.push(v);
    }
    w.sort((a, b) => a - b);
    return w[w.length >> 1];
  });
  const out = [];
  let cur = null;
  const close = (endT) => {
    if (!cur) return;
    const ms = cur.ms.slice().sort((a, b) => a - b),
      m = Math.round(ms[ms.length >> 1]);
    const dur = endT - cur.t;
    if (dur >= 90) out.push({ midi: clampM(m), start: Math.round(cur.t), dur: Math.round(dur) });
    cur = null;
  };
  let gap = 0;
  sm.forEach((m, i) => {
    const t = frames[i].t;
    if (m == null) {
      gap++;
      if (cur && gap >= 2) close(frames[i - gap + 1].t);
      return;
    }
    gap = 0;
    if (cur) {
      const ref = cur.ms.slice().sort((a, b) => a - b)[cur.ms.length >> 1];
      if (Math.abs(m - ref) >= 0.75) {
        close(t);
      }
    }
    if (!cur) cur = { t, ms: [m] };
    else cur.ms.push(m);
  });
  if (cur) close(frames[frames.length - 1].t + 20);
  /* same note twice with a hair between: one note */
  const merged = [];
  out.forEach((n) => {
    const p = merged[merged.length - 1];
    if (p && p.midi === n.midi && n.start - (p.start + p.dur) < 60) {
      p.dur = n.start + n.dur - p.start;
    } else merged.push(n);
  });
  return merged;
}
/* reads notes out of a hum */
function humNotes(x, sr) {
  const W = 1024,
    HOP = Math.round(sr * 0.02),
    tMin = Math.floor(sr / 1000),
    tMax = Math.ceil(sr / 70);
  const frames = [];
  const d = new Float32Array(tMax + 1),
    c = new Float32Array(tMax + 1);
  let rmsMax = 0;
  for (let p = 0; p + W + tMax < x.length; p += HOP) {
    let e = 0;
    for (let i = 0; i < W; i++) e += x[p + i] * x[p + i];
    const rms = Math.sqrt(e / W);
    if (rms > rmsMax) rmsMax = rms;
    let f0 = null,
      conf = 1;
    ({ f0, conf } = humPitchAt(f0, conf, rms, d, tMax, W, x, p, c, tMin, sr));
    frames.push({ t: (p * 1000) / sr, rms, f0, conf });
  }
  const merged = humFramesToNotes(rmsMax, frames);
  return merged;
}
/* a layer's hum memo, from memory or the shelf */
function humBuffer(l) {
  if (!l.hum || !l.hum.k) return Promise.resolve(null);
  if (HUMS[l.hum.k]) return Promise.resolve(HUMS[l.hum.k]);
  return kvGet("hums", l.hum.k).then((v) => {
    if (!v || !v.pcm) return null;
    const i16 = new Int16Array(v.pcm),
      buf = ctx.createBuffer(1, i16.length, v.sr || HUM_SR),
      ch = buf.getChannelData(0);
    for (let i = 0; i < i16.length; i++) ch[i] = i16[i] / 32767;
    HUMS[l.hum.k] = buf;
    return buf;
  });
}
/* hear my hum */
function humHear(l) {
  boot();
  if (ctx.resume) ctx.resume();
  if (playing) stop();
  humBuffer(l).then((buf) => {
    if (!buf) {
      toast("the hum is not on this device");
      return;
    }
    humStop();
    const s = ctx.createBufferSource();
    s.buffer = buf;
    const g = ctx.createGain();
    g.gain.value = 1.4;
    s.connect(g);
    g.connect(master);
    const off = (l.trimIn || 0) / 1000;
    s.start(0, Math.min(off, Math.max(0, buf.duration - 0.05)));
    humSrc = s;
    meterOn();
    s.onended = () => {
      if (humSrc === s) humSrc = null;
    };
    toast("your hum");
  });
}
/* stops the hum playing */
function humStop() {
  if (humSrc) {
    try {
      humSrc.stop();
    } catch (e) {}
    humSrc = null;
  }
}
/* cancel: the sheet went away mid-hum. nothing is kept. */
function humCancel() {
  if (!hum) return;
  if (hum.live) {
    hum.live = false;
    clickStop();
    stop();
    try {
      hum.src.disconnect();
      hum.proc.disconnect();
      hum.mute.disconnect();
    } catch (e) {}
    try {
      hum.stream.getTracks().forEach((t) => t.stop());
    } catch (e) {}
    $("bRec").classList.remove("live");
    $("bRec").innerHTML = "<svg class=ic-rec aria-hidden=true><use href=#i-rec></use></svg>";
    toast("hum dropped");
  }
  hum = null;
}

/* start.js calls this: the hum sheet, and letting go of the microphone when it closes */
function wireHum() {
  $("sheetIn").addEventListener("click", (e) => {
    const b = e.target.closest("[data-hum]");
    if (!b || !hum) return;
    const a = b.dataset.hum;
    if (a === "others") {
      hum.others = !hum.others;
      b.textContent = "play the other layers while I hum: " + (hum.others ? "on" : "off");
      b.classList.toggle("on", hum.others);
      return;
    }
    if (a === "go") {
      if (hum.live) humStopRec();
      else humStartRec();
    }
  });
  $("sheet").addEventListener("click", (e) => {
    if (e.target.id === "sheet") humCancel();
  });
  $("sheetIn").addEventListener("click", (e) => {
    if (e.target.closest("[data-close]")) humCancel();
  });
}

/* the last line, so a file cut short never says it */
window.SCRIBE_FILES.arrived("hum", "1.3.1c");
