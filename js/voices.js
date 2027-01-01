"use strict";
/* The Scribe · voices.js: one note, one drum hit, one tick of the click */

/* from = the note before this one in the same line: {d: semitones from it, gap: ms
   between its end and this start}. auto-tune and slide from read it. */
/* 0.26: `when` is a time on the audio clock. play() books every note a moment
   ahead at its exact time, so a busy screen can no longer push a note late. */
function voice(id, midi, sh, fx, dur, vol, from, when) {
  boot();
  meterOn();
  sh = sh || shape;
  dur = dur || 1;
  vol = vol == null ? 1 : Math.max(0, Math.min(1, vol));
  const hit = packState(id) === "ready" ? nearest(id, midi) : null;
  if (!hit) return fallback(id, midi, sh, fx, dur, vol, from, when);
  const t = Math.max(ctx.currentTime, when || 0),
    hub = ctx.createGain(),
    nodes = [],
    bus = pitchOf(sh, fx, t, dur, from, nodes);
  /* a big drum that rolls is struck again and again, like the pads; anything else rolls like an R */
  const strokes = !!(IN(id).struck && fx && fx.r);
  if (strokes) rollRecording(hub, hit, midi, sh, fx, t, dur, nodes, bus);
  else playRecording(hub, hit, 1, sh, t, nodes, bus, IN(id).hold);
  /* harmonies: the same recording again at the fifth, the octave, the third, the
     sub-octave, each a hair off pitch so the stack breathes */
  choir(sh.harm).forEach(([d, g], k) => {
    const h = nearest(id, midi + d);
    if (!h) return;
    h.rate *= Math.pow(2, (k % 2 ? -6 : 6) / 1200);
    playRecording(hub, h, g, sh, t, nodes, bus, IN(id).hold);
  });
  const out = throughTheRow(hub, sh, fx, t, dur, nodes, {
    level: 0.95 * vol,
    hold: IN(id).hold || strokes,
    strokes,
    up: sh.chrome > 0.6 ? 0 : upAt(hit) - skipped(hit, sh),
    peak: Math.min(1.5, hit.peak * hit.gain),
    from: hit,
    eq: EQ[id],
  });
  fxEcho(id, midi, sh, fx, dur, vol, from, t);
  if (IN(id).hold || sh.chrome > 0.03) endBy(nodes, t + Math.max(dur, 1) + 60);
  return { out, nodes, sh, at: t };
}
/* the two grands with a touch of their own */
const shelfEq = (type, hz, db) => (node) => {
  const f = ctx.createBiquadFilter();
  f.type = type;
  f.frequency.value = hz;
  f.gain.value = db;
  node.connect(f);
  return f;
};
const EQ = { bright: shelfEq("highshelf", 2600, 6.5), piano: shelfEq("lowshelf", 420, 2.2) };
/* a roll on a timpani or a taiko: every stroke is the same recording, let in softly so no hit is heard starting over, and
   it lies over the three or four before it */
function rollRecording(hub, h, midi, sh, fx, t, dur, nodes, bus) {
  const ring = 0.6,
    wave = 1 / mFreq(midi);
  drumRoll(fx, t, dur, (when, level) => {
    /* a whole number of waves after the first one, so the strokes carry each other instead of cancelling out */
    const at = t + Math.round((when - t) / wave) * wave;
    const g = ctx.createGain(),
      first = at === t;
    g.gain.setValueAtTime(0, at);
    g.gain.linearRampToValueAtTime(level * 0.45, at + (first ? 0.02 : 0.045));
    g.gain.setTargetAtTime(0, at + 0.09, ring / 4);
    g.connect(hub);
    const before = nodes.length;
    playRecording(g, h, 1, sh, at, nodes, bus, 0);
    nodes.slice(before).forEach((n) => (n.ownEnd = at + ring * 2));
  });
}
/* some recordings take half a second to come up (a string orchestra, a choir). Bite, past the middle, jumps over that, so
   a note that should smack does */
const skipped = (h, sh) => Math.max(0, upAt(h) - 0.02) * Math.max(0, sh.bite - 0.5) * 2;
/* one recording into the note: as it is, or held still and rubbing (Digital), or some of each on the way up the slider */
function playRecording(hub, h, gain, sh, t, nodes, bus, hold) {
  const a = sh.chrome > 0.03 ? Math.min(1, sh.chrome * 1.6) : 0,
    start = (level, into, at, loop, fix) => {
      const src = ctx.createBufferSource(),
        g = ctx.createGain();
      src.buffer = h.buf;
      src.playbackRate.value = h.rate * (fix || 1);
      follow(bus, src);
      if (loop) Object.assign(src, { loop: true, loopStart: loop.start, loopEnd: loop.end });
      g.gain.value = level * h.gain * gain;
      src.connect(g);
      g.connect(into);
      nodes.push(src);
      src.start(t, at);
    };
  if (a < 1) start(1 - a, hub, skipped(h, sh), hold ? heldLoop(h) : null);
  if (!a) return;
  const held = ctx.createGain(),
    slice = sliceOf(h);
  start(a, held, slice.start, slice, slice.fix);
  rub(held, a, rubOf(h.key).rate * h.rate * Math.pow(2, h.off / 1200), t, nodes).connect(hub);
}
/* lets a held note go, with its tail */
function release(v) {
  const t = ctx.currentTime,
    tail = carriesOn(v.sh || shape),
    g = v.out.gain;
  /* α1.4: booked, but not sounding yet: it never starts */
  if (v.at > t) {
    g.cancelScheduledValues(0);
    g.setValueAtTime(0, t);
    endBy(v.nodes, t);
    return;
  }
  try {
    g.cancelScheduledValues(t);
    g.setValueAtTime(Math.max(g.value, 0.0001), t);
    g.exponentialRampToValueAtTime(0.0006, t + tail);
  } catch (e) {}
  endBy(v.nodes, t + tail + 0.04);
}
/* let go at a booked time, without reading the gain (which is not known yet for a
   note that has not started): a smooth fall from wherever the envelope is. */
function releaseAt(v, at) {
  const tail = carriesOn(v.sh || shape);
  try {
    v.out.gain.setTargetAtTime(0.0002, at, tail / 4);
  } catch (e) {}
  endBy(v.nodes, at + tail + 0.08);
}
/* what each pad is made of. noise: [how long, where its edge sits, which side is kept, level]. tone: [from Hz, to Hz, how
   long, level, wave] */
const DRUMS = {
  kick: { tone: [155, 44, 0.42, 1], noise: [0.035, 2400, "highpass", 0.28] },
  snare: { noise: [0.21, 1750, "highpass", 0.75], tone: [215, 140, 0.13, 0.4, "triangle"] },
  hhc: { noise: [0.055, 9500, "highpass", 0.5] },
  hho: { noise: [0.33, 8200, "highpass", 0.42] },
  tomL: { tone: [145, 82, 0.3, 0.85] },
  tomM: { tone: [210, 120, 0.26, 0.8] },
  tomH: { tone: [295, 170, 0.22, 0.78] },
  crash: { noise: [1.5, 5200, "highpass", 0.4] },
};
const hiss = new WeakMap();
/* one second and a half of hiss, made once and used by every hit */
function hissOf() {
  if (!hiss.has(ctx)) {
    const b = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate),
      d = b.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    hiss.set(ctx, b);
  }
  return hiss.get(ctx);
}
/* one stroke: soft = the stick is rolling, so the edge of each hit is rounded and its ring a little longer */
function stroke(D, to, at, level, o) {
  const shape1 = (g0, len) => {
    const g = ctx.createGain(),
      rise = o.soft ? 0.012 : 0.0005;
    g.gain.setValueAtTime(0.0001, at);
    g.gain.linearRampToValueAtTime(g0 * level, at + rise);
    g.gain.exponentialRampToValueAtTime(0.0008, at + rise + len);
    g.connect(to);
    return g;
  };
  if (D.noise) {
    const [len, hz, type, g0] = D.noise,
      l = (o.soft ? Math.max(len, 0.24) : len) * o.long,
      s = ctx.createBufferSource(),
      f = ctx.createBiquadFilter();
    s.buffer = hissOf();
    s.loop = true;
    follow(o.bus, s);
    f.type = type;
    f.frequency.value = Math.min(hz * o.pitch, ctx.sampleRate / 2.2);
    if (o.bus) o.bus.connect(f.detune);
    s.connect(f);
    f.connect(shape1(g0, l));
    s.start(at, Math.random());
    s.ownEnd = at + l + 0.05;
    endAt(s, s.ownEnd);
    o.nodes.push(s);
  }
  if (D.tone) {
    const [f0, f1, len, g0, type] = D.tone,
      l =
        (o.soft && f1 > 70 ? len * 1.6 : len) *
        o.long /* the kick is so low that longer hits would cancel each other */,
      w = ctx.createOscillator();
    w.type = type || "sine";
    w.frequency.setValueAtTime((o.soft ? f1 * 1.25 : f0) * o.pitch, at);
    w.frequency.exponentialRampToValueAtTime(f1 * o.pitch, at + l);
    if (o.bus) o.bus.connect(w.detune);
    w.connect(shape1(g0, l));
    w.start(at);
    w.ownEnd = at + l + 0.05;
    endAt(w, w.ownEnd);
    o.nodes.push(w);
  }
}
/* plays one drum pad. α1.4: it goes through the same row as every other sound, so every slider and every touch works on it */
function drum(id, sh, vol, when, fx, dur, from) {
  boot();
  meterOn();
  sh = sh || shape;
  vol = vol == null ? 1 : Math.max(0, Math.min(1, vol));
  const D = DRUMS[id] || DRUMS.kick,
    t = Math.max(ctx.currentTime, when || 0),
    nodes = [],
    hub = ctx.createGain(),
    rolling = !!(fx && fx.r),
    long = lasts(sh),
    rings = Math.max(D.tone ? D.tone[2] : 0, D.noise ? D.noise[0] : 0) * long,
    len = rolling ? Math.max(rings, dur || 0.5) : Math.max(0.12, rings);
  /* a pad has no note before it to slide from, so it slides up from five keys below */
  from = from || { d: 5, gap: 999 };
  const bus = pitchOf(sh, fx, t, len, from, nodes);
  const hit = (at, level) => {
    stroke(D, hub, at, level, { soft: rolling, long, pitch: 1, bus, nodes });
    choir(sh.harm).forEach(([d, g]) =>
      stroke(D, hub, at, level * g, { soft: rolling, long, pitch: Math.pow(2, d / 12), bus, nodes }),
    );
  };
  if (rolling) drumRoll(fx, t, len, hit);
  else hit(t, 1);
  const into = sh.chrome > 0.03 ? rub(hub, Math.min(1, sh.chrome * 1.6), RUB, t, nodes) : hub,
    out = throughTheRow(into, sh, fx, t, len, nodes, {
      level: vol / (1 + sh.harm),
      hold: 1,
      quick: 1,
      strokes: rolling,
      peak: 0.7,
    });
  drumEcho(id, sh, vol, fx, dur, t);
  endBy(nodes, t + len + 2.2);
  return { out, nodes, sh, at: t };
}
/* one echo, on a drum: the same hit again, quieter */
function drumEcho(id, sh, vol, fx, dur, t) {
  if (!fx || !fx.e) return;
  for (let k = 1; k <= (fx.e > 0.5 ? 3 : 2); k++) {
    const v = drum(id, sh, vol * Math.pow(0.25 + 0.4 * fx.e, k), t + 0.19 * k, { ...fx, e: 0 }, dur);
    if (OFF) continue;
    echoVoices.add(v);
    setTimeout(() => echoVoices.delete(v), (t - ctx.currentTime + 0.19 * k) * 1000 + 4000);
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
  CLICKS.add(o);
  o.onended = () => CLICKS.delete(o);
}
const CLICKS = new Set(); /* clicks that are booked, so stopping also takes back the ones that haven't sounded yet */
/* 0.26: the take's click is booked on the audio clock too, starting on the same
   instant as the guide, so click, guide and your notes share one zero. */
function clickStart(from, guide) {
  clickStop();
  /* α1.5: no beat yet, nothing to click to; and drums in his ears keep the time better than a click does */
  if (!clickOn || !ctx || beatUnknown() || (guide || []).some((e) => e.pad)) return;
  const t0 = from || ctx.currentTime + LEAD;
  clickN = 0;
  const pump = () => {
    if (!takeLive()) {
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
  CLICKS.forEach((o) => {
    try {
      o.stop();
    } catch (e) {}
  });
  CLICKS.clear();
}

/* the last line, so a file cut short never says it */
window.SCRIBE_FILES.arrived("voices", "1.5");
