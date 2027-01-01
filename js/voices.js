"use strict";
/* The Scribe · voices.js: one note, one drum hit, one tick of the click */

/* from = the note before this one in the same line: {d: semitones from it, gap: ms
   between its end and this start}. auto-tune reads it; nothing else does. */
/* 0.26: `when` is a time on the audio clock. play() books every note a moment
   ahead at its exact time, so a busy screen can no longer push a note late. */
function voice(id, midi, sh, fx, dur, vol, from, when) {
  boot();
  meterOn();
  sh = sh || shape;
  dur = dur || 1;
  vol = vol == null ? 1 : Math.max(0, Math.min(1, vol));
  const I = IN(id);
  if (packState(id) !== "ready") return fallback(id, midi, sh, fx, dur, vol, from, when);
  const hit = nearest(id, midi);
  if (!hit) return fallback(id, midi, sh, fx, dur, vol, from, when);
  const t = Math.max(ctx.currentTime, when || 0),
    hub = ctx.createGain();
  const out = ctx.createGain();
  out.gain.value = 0;
  const nodes = [];
  const addSrc = (h, gain) => {
    const src = ctx.createBufferSource();
    src.buffer = h.buf;
    src.playbackRate.value = h.rate;
    const g = ctx.createGain();
    g.gain.value = gain;
    src.connect(g);
    g.connect(hub);
    fxPitch(src.playbackRate, h.rate, fx, t, dur, nodes, false, from);
    pitchShape(src.playbackRate, h.rate, sh, t, dur, false, from, nodes);
    nodes.push(src);
    src.start(t);
    return src;
  };
  addSrc(hit, 1);
  /* harmonies: the same recording again at the fifth, the octave, the third, the
     sub-octave, each a hair off pitch so the stack breathes */
  if (sh.harm > 0.03) {
    const n = Math.min(4, Math.ceil(sh.harm * 4));
    for (let k = 0; k < n; k++) {
      const h = nearest(id, midi + HARM[k]);
      if (!h) continue;
      addSrc(
        { buf: h.buf, rate: h.rate * Math.pow(2, (k % 2 ? -6 : 6) / 1200) },
        (k === 3 ? 0.5 : 0.6) * Math.min(1, sh.harm * 4 - k),
      );
    }
  }
  breath(hub, sh, t, dur);
  let node = darken(hub, sh, t);
  if (id === "bright") {
    const hs = ctx.createBiquadFilter();
    hs.type = "highshelf";
    hs.frequency.value = 2600;
    hs.gain.value = 6.5;
    node.connect(hs);
    node = hs;
  } else if (id === "piano") {
    const ls = ctx.createBiquadFilter();
    ls.type = "lowshelf";
    ls.frequency.value = 420;
    ls.gain.value = 2.2;
    node.connect(ls);
    node = ls;
  }
  node = colour(node, sh, t, nodes, dur);
  node = fxTone(node, fx, t, dur, nodes);
  node.connect(out);
  wire(out, sh);
  const atk = env(out, sh, t, (0.95 * vol) / (1 + (sh.harm > 0.03 ? sh.harm * 0.6 : 0)), I.hold);
  fxGain(out, t, 0.95 * vol, fx, dur, atk);
  fxEcho(id, midi, sh, fx, dur, vol, from, t);
  return { out, nodes, sh };
}
/* lets a held note go, with its tail */
function release(v) {
  const t = ctx.currentTime,
    sh = v.sh || shape;
  const tail = 0.04 + sh.len * 0.9;
  try {
    v.out.gain.cancelScheduledValues(t);
    v.out.gain.setValueAtTime(Math.max(v.out.gain.value, 0.0001), t);
    v.out.gain.exponentialRampToValueAtTime(0.0006, t + tail);
  } catch (e) {}
  v.nodes.forEach((n) => {
    try {
      n.stop(t + tail + 0.04);
    } catch (e) {}
  });
}
/* let go at a booked time, without reading the gain (which is not known yet for a
   note that has not started): a smooth fall from wherever the envelope is. */
function releaseAt(v, at) {
  const sh = v.sh || shape,
    tail = 0.04 + sh.len * 0.9;
  try {
    v.out.gain.setTargetAtTime(0.0002, at, tail / 4);
  } catch (e) {}
  v.nodes.forEach((n) => {
    try {
      n.stop(at + tail + 0.08);
    } catch (e) {}
  });
}
/* plays one drum pad */
function drum(id, sh, vol, when) {
  boot();
  meterOn();
  sh = sh || shape;
  vol = vol == null ? 1 : Math.max(0, Math.min(1, vol));
  const t = Math.max(ctx.currentTime, when || 0),
    nodes = [];
  const hub = ctx.createGain();
  hub.gain.value = vol;
  wire(colour(darken(hub, sh, t), sh, t, nodes, 0.6), sh);
  nodes.forEach((n) => {
    try {
      n.stop(t + 2.2);
    } catch (e) {}
  });
  const noise = (dur, hz, ty, g0) => {
    const n = Math.floor(ctx.sampleRate * dur),
      b = ctx.createBuffer(1, n, ctx.sampleRate),
      d = b.getChannelData(0);
    for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
    const s = ctx.createBufferSource();
    s.buffer = b;
    const f = ctx.createBiquadFilter();
    f.type = ty;
    f.frequency.value = hz;
    const g = ctx.createGain();
    g.gain.setValueAtTime(g0, t);
    g.gain.exponentialRampToValueAtTime(0.0008, t + dur);
    s.connect(f);
    f.connect(g);
    g.connect(hub);
    s.start(t);
    s.stop(t + dur);
  };
  const tone = (f0, f1, dur, g0, ty) => {
    const o = ctx.createOscillator();
    o.type = ty || "sine";
    o.frequency.setValueAtTime(f0, t);
    o.frequency.exponentialRampToValueAtTime(f1, t + dur);
    const g = ctx.createGain();
    g.gain.setValueAtTime(g0, t);
    g.gain.exponentialRampToValueAtTime(0.0008, t + dur);
    o.connect(g);
    g.connect(hub);
    o.start(t);
    o.stop(t + dur + 0.02);
  };
  if (id === "kick") {
    tone(155, 44, 0.42, 1);
    noise(0.035, 2400, "highpass", 0.28);
  } else if (id === "snare") {
    noise(0.21, 1750, "highpass", 0.75);
    tone(215, 140, 0.13, 0.4, "triangle");
  } else if (id === "hhc") {
    noise(0.055, 9500, "highpass", 0.5);
  } else if (id === "hho") {
    noise(0.33, 8200, "highpass", 0.42);
  } else if (id === "tomL") {
    tone(145, 82, 0.3, 0.85);
  } else if (id === "tomM") {
    tone(210, 120, 0.26, 0.8);
  } else if (id === "tomH") {
    tone(295, 170, 0.22, 0.78);
  } else if (id === "crash") {
    noise(1.5, 5200, "highpass", 0.4);
  }
}

/* a tick that keeps the beat through the take. straight to master: not in the
   mix, not on any layer, never in a file. drift-corrected against the clock. */
function click(accent, when) {
  if (!ctx) return;
  const t = Math.max(ctx.currentTime, when || 0),
    o = ctx.createOscillator(),
    g = ctx.createGain();
  o.type = "sine";
  o.frequency.value = accent ? 2200 : 1600;
  const v = Math.max(0.0006, (accent ? 0.5 : 0.32) * clickVol);
  g.gain.setValueAtTime(v, t);
  g.gain.exponentialRampToValueAtTime(0.0005, t + 0.045);
  o.connect(g);
  g.connect(master);
  o.start(t);
  o.stop(t + 0.06);
}
/* 0.26: the take's click is booked on the audio clock too, starting on the same
   instant as the guide, so click, guide and your notes share one zero. */
function clickStart() {
  clickStop();
  if (!clickOn || !ctx) return;
  const t0 = ctx.currentTime + LEAD;
  clickN = 0;
  const pump = () => {
    if (!recording && !(hum && hum.live)) {
      clickStop();
      return;
    }
    const beat = 60 / (bpm * rate),
      lim = ctx.currentTime + (document.hidden ? 1.6 : 0.2); /* half speed: the click slows with it */
    while (t0 + clickN * beat < lim) {
      click(clickN % 4 === 0, t0 + clickN * beat);
      clickN++;
    }
  };
  clickT = setInterval(pump, 25);
  pump();
}
/* stops the click */
function clickStop() {
  clearInterval(clickT);
  clickT = 0;
}

/* the last line, so a file cut short never says it */
window.SCRIBE_FILES.arrived("voices", "1.3.1c");
