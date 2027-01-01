"use strict";
/* The Scribe · shape-sound.js: how a shape and its touches become sound */

/* ---- the shape, as audio -------------------------------------------------
   α1.4: nothing overwrites anything. every option is a step of its own, and the
   steps add up instead of setting the same value:
     the pitch   one bus. each thing that moves it is its own source on that bus
     the tone    filters and colours in a row: darken, grit, digital's rub, swirl, double, wub, wah
     the loudness   one gain each in a row: how it starts, fade, pulse, swell, the fade touch, roll, choke
     out         how loud the note is, and letting go of it. nothing else touches it */
function lfoTo(param, hz, depth, t, nodes, type) {
  const o = ctx.createOscillator();
  o.type = type || "sine";
  o.frequency.value = hz;
  const g = ctx.createGain();
  g.gain.value = depth;
  o.connect(g);
  g.connect(param);
  o.start(t);
  nodes.push(o);
  return o;
}
/* the soft-clip curve behind Grit */
function curveGrit(k) {
  const n = 513,
    c = new Float32Array(n),
    d = Math.tanh(k);
  for (let i = 0; i < n; i++) {
    const x = (i / (n - 1)) * 2 - 1;
    c[i] = Math.tanh(x * k) / d;
  }
  return c;
}
const SPAN = 4800; /* four octaves either way is as far as it goes */
const speedCurve = Float32Array.from({ length: 1025 }, (_, i) => Math.pow(2, (((i / 1024) * 2 - 1) * SPAN) / 1200) - 1);
/* the pitch bus: everybody adds to it in hundredths of a key. half of it is worked out as speed for a recording (Safari
   has no detune on recordings), the other half goes as it is to anything that has one */
function pitchBus() {
  const bus = ctx.createGain(),
    small = ctx.createGain(),
    speed = ctx.createWaveShaper();
  small.gain.value = 1 / SPAN;
  speed.curve = speedCurve;
  bus.connect(small);
  small.connect(speed);
  bus.speed = speed;
  return bus;
}
/* does anything on this note move its pitch? most notes stand still, and then there is no bus at all */
const moves = (sh, fx, from) =>
  sh.tune > 0.45 ||
  sh.warp > 0.03 ||
  (sh.tune > 0.03 && runsOn(from)) ||
  (!!fx && ["b", "sl", "h", "st", "t", "v"].some((k) => !!fx[k]));
/* the bus of one note, with everything that moves it */
function pitchOf(sh, fx, t, dur, from, nodes) {
  if (!moves(sh, fx, from)) return null;
  const bus = pitchBus();
  pitchShape(bus, sh, fx, t, dur, from, nodes);
  fxPitch(bus, sh, fx, t, dur, from, nodes);
  return bus;
}
/* a recording follows the bus */
function follow(bus, src) {
  if (!bus) return;
  const g = ctx.createGain();
  g.gain.value = src.playbackRate.value;
  bus.speed.connect(g);
  g.connect(src.playbackRate);
}
/* a value of its own on the pitch bus (in hundredths of a key), to be moved without anybody else knowing */
function pitchPart(bus, t, nodes) {
  const c = ctx.createConstantSource();
  c.offset.value = 0;
  c.connect(bus);
  c.start(t);
  nodes.push(c);
  return c.offset;
}
/* from one height to another: a slide, or a stair when Auto-tune or Digital is on */
function glide(part, from, t, len, stair) {
  part.setValueAtTime(from, t);
  if (!stair) {
    part.linearRampToValueAtTime(0, t + len);
    return;
  }
  const n = Math.max(1, Math.round(Math.abs(from) / 100));
  for (let k = 1; k <= n; k++) part.setValueAtTime((from * (n - k)) / n, t + (len * k) / n);
}
/* is this note climbing out of the one before it? */
const runsOn = (from) => !!from && !!from.d && from.gap != null && from.gap < 280 && Math.abs(from.d) <= 12;
/* what the sliders do to the pitch: Auto-tune's steps and flicks, Drift's slow waver */
function pitchShape(bus, sh, fx, t, dur, from, nodes) {
  if (sh.tune > 0.03 && runsOn(from) && !(fx && fx.sl))
    glide(pitchPart(bus, t, nodes), -from.d * 100, t, Math.max(0.018 * Math.abs(from.d), 0.28 - 0.2 * sh.tune), true);
  if (sh.tune > 0.45) {
    const part = pitchPart(bus, t, nodes),
      every = 0.95 - sh.tune * 0.55;
    for (let tt = t + Math.min(0.28, dur * 0.4), k = 0; tt < t + dur - 0.05 && k < 40; tt += every, k++) {
      part.setValueAtTime(k % 3 === 1 ? -100 : 100, tt);
      part.setValueAtTime(0, tt + 0.045);
    }
  }
  if (sh.warp > 0.03) {
    const g = ctx.createGain();
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(14 + sh.warp * 62, t + 0.12);
    lfoTo(g, 0.55 + sh.warp * 2.8, 1, t, nodes);
    g.connect(bus);
  }
}
/* what the touches do to the pitch. each one is its own part, so they all happen */
function fxPitch(bus, sh, fx, t, dur, from, nodes) {
  if (!fx) return;
  const stair = sh.tune > 0.03 || sh.chrome > 0.03,
    part = () => pitchPart(bus, t, nodes);
  if (fx.b) glide(part(), -fx.b * (60 + 140 * Math.abs(fx.b)), t, 0.1 + 0.3 * Math.abs(fx.b), stair);
  if (fx.sl && from && from.d) glide(part(), -from.d * 100, t, 0.05 + 0.4 * fx.sl, stair);
  if (fx.h) {
    const h = part();
    h.setValueAtTime(1200, t);
    h.setValueAtTime(0, t + 0.055);
  }
  if (fx.st) {
    const n = 1 + Math.round(fx.st * 11),
      span = Math.min(Math.max(0.25, dur * 0.85), 0.3 + fx.st * 1.1),
      st = part();
    for (let k = 1; k <= n; k++) st.setValueAtTime(-100 * k, t + 0.05 + (span * k) / n);
  }
  if (fx.t) {
    const tr = part();
    for (
      let tt = t + Math.min(0.06, dur * 0.1), k = 0;
      tt < t + dur - 0.03 && k < 80;
      tt += Math.min(0.072, dur * 0.16), k++
    )
      tr.setValueAtTime(k % 2 ? 200 : 0, tt);
  }
  if (fx.v) {
    const vr = fx.vr == null ? 0.5 : fx.vr,
      g = ctx.createGain(),
      on = Math.min(0.05 + (1 - vr) * 0.35, Math.max(0.03, dur * 0.3));
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(8 + 92 * fx.v, t + on);
    lfoTo(g, 3.2 + vr * 6.5, 1, t, nodes);
    g.connect(bus);
  }
}
/* ---- Digital -----------------------------------------------------------------
   the rustic digital of the late 90s: a sampler that holds one tiny slice of the sound and repeats it. the pitch is a ruler
   line, because it is the same few waves every time, and every time round the line rubs against itself, 25 to 52 times a
   second: too close together to see until you zoom in. not vibrato (the pitch never waves), not a wobble (the tone never
   opens and closes). moves between notes are stairs, see glide(). */
const RUB = 36; /* how many rubs a second it aims for */
/* how many waves of this note fit in one rub, and so how often it rubs. a low bass rubs once per wave, as they do */
function rubOf(midi) {
  const f = mFreq(midi),
    waves = Math.max(1, Math.round(f / RUB));
  return { waves, rate: f / waves };
}
/* the slice: starts where the sound has come up, on a wave's own zero, and is a whole number of waves long. a voice is never
   exactly on its pitch at any one moment, so the slice is measured right there: where the sound lies best over itself.
   fix = how much faster it has to go round so the line sits on the key */
function sliceOf(h) {
  const r = h.pack;
  if (r.slice[h.key]) return r.slice[h.key];
  const d = h.buf.getChannelData(0),
    sr = h.buf.sampleRate,
    want = (sr * rubOf(h.key).waves) / mFreq(h.key);
  let i = Math.floor((upAt(h) + (h.hold ? 0.4 : 0.05)) * sr); /* a singer slides into the note: cut after that */
  while (i < d.length - 2 && !(d[i] <= 0 && d[i + 1] > 0)) i++;
  const like = (lag) => {
    let ab = 0,
      bb = 0;
    for (let k = i; k < i + want; k += 2) {
      ab += d[k] * d[k + lag];
      bb += d[k + lag] * d[k + lag];
    }
    return ab / (Math.sqrt(bb) || 1);
  };
  /* not further than a third of a key away, and never past the next wave along */
  const room = Math.ceil(Math.min(want * 0.02, (sr / mFreq(h.key)) * 0.45)),
    mid = Math.round(want);
  let best = mid,
    top = -Infinity;
  for (let lag = mid - room; lag <= mid + room; lag++) {
    const v = like(lag);
    if (v > top) {
      top = v;
      best = lag;
    }
  }
  return (r.slice[h.key] = { start: i / sr, end: (i + best) / sr, fix: best / want / Math.pow(2, -h.off / 1200) });
}
/* the rub itself: a sharp edge at the start of every round, gone again before the next one */
function rub(node, a, rate, t, nodes) {
  const n = Math.max(32, Math.round(ctx.sampleRate / rate)),
    b = ctx.createBuffer(1, n, ctx.sampleRate),
    d = b.getChannelData(0),
    deep = 0.3 + 0.4 * a;
  for (let i = 0; i < n; i++) d[i] = -deep * (1 - Math.exp((-5 * i) / n)) * Math.min(1, (n - i) / (n * 0.04));
  const s = ctx.createBufferSource();
  s.buffer = b;
  s.loop = true;
  const g = ctx.createGain();
  g.gain.value = 1 + deep * 0.55;
  s.connect(g.gain);
  s.start(t);
  nodes.push(s);
  node.connect(g);
  return g;
}
/* Swirl: four all-pass stages swept by a slow wave */
function colourSwirl(node, sh, t, nodes) {
  /* swirl: four all-pass stages swept by one slow lfo. a phaser. */
  if (sh.swirl > 0.03) {
    let n = node;
    const centre = 450 + sh.swirl * 750;
    const lf = ctx.createOscillator();
    lf.type = "sine";
    lf.frequency.value = 0.15 + sh.swirl * 0.9;
    const lg = ctx.createGain();
    lg.gain.value = centre * 0.8;
    lf.connect(lg);
    lf.start(t);
    nodes.push(lf);
    for (let k = 0; k < 4; k++) {
      const ap = ctx.createBiquadFilter();
      ap.type = "allpass";
      ap.frequency.value = centre * (1 + k * 0.6);
      ap.Q.value = 0.9;
      lg.connect(ap.frequency);
      n.connect(ap);
      n = ap;
    }
    const wet = ctx.createGain();
    wet.gain.value = 0.5 + 0.4 * sh.swirl;
    const sum = ctx.createGain();
    n.connect(wet);
    wet.connect(sum);
    node.connect(sum);
    node = sum;
  }
  return node;
}
/* how much the curve has to be turned down again: it is tried on a piece of the sound itself, or on a plain wave */
function evened(k, h) {
  const kept = h && h.pack.even,
    name = h && h.key + "/" + k.toFixed(2);
  if (kept && kept[name]) return kept[name];
  const d = h ? h.buf.getChannelData(0) : null,
    from = h ? Math.floor(upAt(h) * h.buf.sampleRate) : 0,
    d1 = Math.tanh(k);
  let a = 0,
    b = 0;
  for (let i = 0; i < 1500; i++) {
    const x = d ? ((d[(from + i * 7) % d.length] || 0) / h.peak) * 0.8 : 0.5 * Math.sin(i * 0.37);
    a += x * x;
    b += Math.pow(Math.tanh(x * k) / d1, 2);
  }
  const r = b ? Math.sqrt(a / b) : 1;
  if (kept) kept[name] = r;
  return r;
}
/* Grit: the sound is pushed into the curve by the same amount whatever it is, and comes out as loud as it went in */
function roughen(node, grit, peak, from) {
  const k = 1 + grit * 11,
    pre = ctx.createGain(),
    ws = ctx.createWaveShaper(),
    post = ctx.createGain();
  pre.gain.value = 0.8 / peak;
  ws.curve = curveGrit(k);
  ws.oversample = "2x";
  post.gain.value = (peak / 0.8) * evened(k, from);
  node.connect(pre);
  pre.connect(ws);
  ws.connect(post);
  return post;
}
/* what the Shape does to a note's tone: Grit, Swirl, Double */
function colour(node, sh, t, nodes, peak, from) {
  if (sh.grit > 0.03) node = roughen(node, sh.grit, peak, from);
  node = colourSwirl(node, sh, t, nodes);
  /* double: a second copy a few ms behind, wandering. a chorus. */
  if (sh.dbl > 0.03) {
    const dl = ctx.createDelay(0.06);
    dl.delayTime.value = 0.014 + sh.dbl * 0.01;
    lfoTo(dl.delayTime, 0.22 + sh.dbl * 0.5, 0.003 + sh.dbl * 0.004, t, nodes);
    const wet = ctx.createGain();
    wet.gain.value = 0.35 + 0.35 * sh.dbl;
    const sum = ctx.createGain();
    node.connect(dl);
    dl.connect(wet);
    wet.connect(sum);
    node.connect(sum);
    node = sum;
  }
  return node;
}
/* darken: duller from the first moment, then it keeps sinking */
function darken(node, sh, t) {
  if (!(sh.dark > 0.02)) return node;
  const lp = ctx.createBiquadFilter();
  lp.type = "lowpass";
  lp.Q.value = 1.5 + sh.dark * 4;
  lp.frequency.setValueAtTime(Math.max(900, 9000 - sh.dark * 7200), t);
  lp.frequency.exponentialRampToValueAtTime(Math.max(180, 1800 - sh.dark * 1650), t + 0.08 + (1 - sh.dark) * 0.6);
  node.connect(lp);
  return lp;
}
/* breath: air on the note. thin, high noise that follows the note in */
function breath(hub, sh, t, dur) {
  if (!(sh.breath > 0.03)) return;
  const n = Math.floor(ctx.sampleRate * Math.min(4, dur + 0.6)),
    b = ctx.createBuffer(1, n, ctx.sampleRate),
    d = b.getChannelData(0);
  for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
  const src = ctx.createBufferSource();
  src.buffer = b;
  const bp = ctx.createBiquadFilter();
  bp.type = "bandpass";
  bp.frequency.value = 2600;
  bp.Q.value = 0.5;
  const g = ctx.createGain();
  g.gain.setValueAtTime(0, t);
  g.gain.linearRampToValueAtTime(0.36 * sh.breath, t + 0.07);
  g.gain.exponentialRampToValueAtTime(0.07 * sh.breath, t + Math.max(0.3, dur * 0.6));
  src.connect(bp);
  bp.connect(g);
  g.connect(hub);
  src.start(t);
  src.stop(t + n / ctx.sampleRate);
}
const HARM = [7, 12, 4, -12]; /* fifth, octave, third, sub-octave: joining in that order as the slider rises */
/* which of them are in, and how loud: [semitones, level] */
const choir = (harm) =>
  harm > 0.03
    ? HARM.slice(0, Math.ceil(harm * 4)).map((d, k) => [d, (k === 3 ? 0.5 : 0.6) * Math.min(1, harm * 4 - k)])
    : [];
/* one note goes through the whole row, from the mixed sources to the sends. o = { level, hold, peak, eq, quick, strokes, digital } */
function throughTheRow(hub, sh, fx, t, dur, nodes, o) {
  breath(hub, sh, t, dur);
  let node = darken(hub, sh, t);
  if (o.eq) node = o.eq(node);
  node = colour(node, sh, t, nodes, o.peak, o.from);
  node = fxTone(node, fx, t, dur, nodes);
  node = loudness(node, sh, fx, t, dur, { hold: o.hold, quick: o.quick, strokes: o.strokes, up: o.up, nodes });
  const out = ctx.createGain();
  out.gain.value = o.level / (1 + Math.max(0, sh.harm - 0.03) * 0.6);
  node.connect(out);
  wire(out, sh);
  return out;
}
/* the stand-in synth, while a recording is not here yet */
function fallback(id, midi, sh, fx, dur, vol, from, when) {
  const t = Math.max(ctx.currentTime, when || 0),
    f = mFreq(midi),
    nodes = [],
    hub = ctx.createGain(),
    bus = pitchOf(sh, fx, t, dur, from, nodes),
    lp = ctx.createBiquadFilter();
  lp.type = "lowpass";
  lp.Q.value = 3;
  lp.frequency.value = Math.min(f * 8, 7000);
  const osc = (hz, g0, ty) => {
    const o = ctx.createOscillator();
    o.type = ty;
    o.frequency.value = hz;
    const g = ctx.createGain();
    g.gain.value = g0;
    o.connect(g);
    g.connect(lp);
    if (bus) bus.connect(o.detune);
    o.start(t);
    nodes.push(o);
  };
  osc(f, 0.2, "sawtooth");
  osc(f, 0.14, "triangle");
  choir(sh.harm).forEach(([d, g]) => osc(f * Math.pow(2, d / 12), 0.2 * g, "triangle"));
  if (sh.chrome > 0.03) rub(lp, Math.min(1, sh.chrome * 1.6), rubOf(midi).rate, t, nodes).connect(hub);
  else lp.connect(hub);
  const out = throughTheRow(hub, sh, fx, t, dur, nodes, { level: 0.95 * vol, hold: IN(id).hold, peak: 0.4 });
  fxEcho(id, midi, sh, fx, dur, vol, from, t);
  endBy(nodes, t + Math.max(dur, 1) + 60);
  return { out, nodes, sh, at: t };
}
/* ends a source, never later than an end of its own (a stroke of a roll, a hit of a drum) */
function endAt(n, at) {
  try {
    n.stop(n.ownEnd ? Math.min(n.ownEnd, at) : at);
  } catch (e) {}
}
/* 0.23.1: whatever has no end of its own still stops: a minute past its length at the very most */
const endBy = (nodes, at) => nodes.forEach((n) => endAt(n, at));
/* connects a note to the dry path and sends some of it to the tail, the room and the echo */
function wire(out, sh) {
  out.connect(dry);
  const send = (bus, amt) => {
    if (amt <= 0.01) return;
    const g = ctx.createGain();
    g.gain.value = amt;
    out.connect(g);
    g.connect(bus);
  };
  send(tailB, sh.tail);
  send(revB, sh.room * 0.9);
  send(echoB, sh.echo * 0.8);
}
/* α1.2: the touches that live between the sound and its envelope. wub and wah are a
   lowpass that moves. returned node replaces the one given. */
function fxTone(node, fx, t, dur, nodes) {
  if (!fx) return node;
  if (fx.w) {
    const lp = ctx.createBiquadFilter();
    lp.type = "lowpass";
    lp.Q.value = 5.5;
    const depth = 140 + 900 * fx.w;
    lp.frequency.value = 180 + depth;
    const lfo = ctx.createOscillator();
    lfo.type = "sine";
    lfo.frequency.value = 1.2 + (fx.wr == null ? 0.5 : fx.wr) * 9;
    const lg = ctx.createGain();
    lg.gain.value = depth;
    lfo.connect(lg);
    lg.connect(lp.frequency);
    lfo.start(t);
    nodes.push(lfo);
    node.connect(lp);
    node = lp;
  }
  if (fx.wa) {
    const lp = ctx.createBiquadFilter();
    lp.type = "lowpass";
    lp.Q.value = 4.5;
    const len = Math.max(0.12, Math.min(dur, 0.15 + fx.wa * 1.4));
    lp.frequency.setValueAtTime(240, t);
    lp.frequency.exponentialRampToValueAtTime(5200, t + len);
    node.connect(lp);
    node = lp;
  }
  return node;
}
/* a gain of its own in the row */
function gainStep(node) {
  const g = ctx.createGain();
  node.connect(g);
  return g;
}
/* Length, for a sound that dies by itself: half as long at the bottom, twice as long at the top, as it was in the middle */
const lasts = (sh) => Math.pow(2, (sh.len - 0.5) * 2);
/* Length, for letting go of a key: how long the note carries on */
const carriesOn = (sh) => 0.04 + sh.len * 0.9 + 8 * Math.pow(Math.max(0, sh.len - 0.5), 2);
/* how a note starts and how fast it dies by itself. quick = it starts at once unless Bite is turned down (drums) */
function howItStarts(node, sh, t, hold, quick) {
  const b = Math.max(0, Math.min(1, sh.bite)),
    atk = quick ? 0.001 + Math.max(0, 0.5 - b) * 0.3 : 0.002 + (1 - b) * (1 - b) * 0.7,
    g = gainStep(node);
  g.gain.setValueAtTime(0, t);
  if (b > 0.6) {
    g.gain.linearRampToValueAtTime(1 + (b - 0.6) * 1.4, t + atk);
    g.gain.linearRampToValueAtTime(1, t + atk + 0.07);
  } else g.gain.linearRampToValueAtTime(1, t + atk);
  if (!hold && !quick) {
    const d = gainStep(g);
    d.gain.setValueAtTime(1, t + atk);
    d.gain.exponentialRampToValueAtTime(0.0009, t + atk + 2.4 * lasts(sh));
    return d;
  }
  return g;
}
/* everything that moves the loudness, one step each, so they multiply and none undoes another */
function loudness(node, sh, fx, t, dur, o) {
  node = howItStarts(node, sh, t, o.hold, o.quick);
  if (sh.fade > 0.02) {
    const f = Math.min(1, sh.fade);
    node = gainStep(node);
    /* it starts dying once the recording has come up, or a slow one would be gone before it was ever heard */
    const up = Math.max(0.01, o.up || 0);
    node.gain.setValueAtTime(1, t + up);
    node.gain.exponentialRampToValueAtTime(0.0008, t + up + 0.07 + (1 - f) * (1 - f) * (o.quick ? 0.9 : 2.3));
  }
  if (sh.pulse > 0.03) {
    node = gainStep(node);
    node.gain.value = 1 - 0.45 * sh.pulse;
    lfoTo(node.gain, 3.5 + sh.pulse * 5.5, 0.45 * sh.pulse, t, o.nodes);
  }
  if (!fx) return node;
  if (fx.s) {
    node = gainStep(node);
    node.gain.setValueAtTime(0.07, t);
    node.gain.exponentialRampToValueAtTime(1, t + Math.max(0.1, dur * (0.3 + 0.6 * fx.s)));
  }
  if (fx.f) {
    node = gainStep(node);
    /* a drum is gone so fast that its fade has to start with the hit */
    const from = dur * (1 - 0.8 * fx.f) * (o.quick && !o.strokes ? 0.15 : 1);
    node.gain.setValueAtTime(1, t + from);
    node.gain.exponentialRampToValueAtTime(
      0.0008,
      t + Math.max(from + 0.05, o.quick && !o.strokes ? dur * (1 - 0.5 * fx.f) : dur),
    );
  }
  if (fx.r && !o.strokes) node = rolledR(gainStep(node), fx, t, dur);
  if (fx.c) {
    const at = t + Math.max(0.03, dur * Math.max(0.05, Math.min(1, fx.c)));
    node = gainStep(node);
    node.gain.setValueAtTime(1, at);
    node.gain.linearRampToValueAtTime(0, at + 0.006);
  }
  return node;
}
/* the rolled R: bursts that shrink, each one chopped at the speed of a tongue and loudest in its middle */
function rolledR(g, fx, t, dur) {
  const or = (v) => (v == null ? 0.5 : v),
    p = 1 / (16 + 18 * or(fx.rr)),
    nb = 1 + Math.round(or(fx.rb) * 4),
    floor = (1 - or(fx.rg)) * 0.35,
    gap = 0.07,
    share = (i) => Math.max(0.2, 1 - 0.28 * i);
  let sum = 0;
  for (let i = 0; i < nb; i++) sum += share(i);
  const L0 = Math.max(0.08, (Math.max(0.35, dur) - gap * (nb - 1)) / sum);
  let tt = t;
  for (let i = 0; i < nb; i++) {
    const chops = Math.max(2, Math.round((L0 * share(i)) / p));
    for (let c = 0; c < chops; c++) {
      const a = tt + c * p,
        lvl = 0.28 + 0.72 * Math.pow(Math.sin((Math.PI * (c + 0.5)) / chops), 0.8);
      g.gain.setValueAtTime(0.06, a);
      g.gain.linearRampToValueAtTime(lvl, a + 0.004);
      g.gain.setValueAtTime(lvl, a + p * 0.55);
      g.gain.linearRampToValueAtTime(0.06, a + p * 0.55 + 0.004);
    }
    tt += L0 * share(i);
    if (i < nb - 1) {
      g.gain.setValueAtTime(floor, tt + 0.004);
      g.gain.setValueAtTime(floor, tt + gap - 0.004);
      tt += gap;
    }
  }
  g.gain.setValueAtTime(1, tt + 0.004);
  return g;
}
/* a drum roll: the drum is hit again and again, faster than it can die, with soft edges and no two hits alike, so what
   comes out is one rumble. hit(time, loudness) plays one stroke */
function drumRoll(fx, t, dur, hit) {
  const every = 1 / (13 + 11 * (fx.rr == null ? 0.5 : fx.rr));
  for (let tt = t, k = 0; tt < t + Math.max(0.2, dur) && k < 400; k++) {
    hit(tt, k === 0 ? 0.75 : 0.66 + 0.16 * Math.abs(Math.sin(k * 2.4)));
    tt += every * (0.92 + 0.16 * Math.abs(Math.sin(k * 1.7)));
  }
}
/* α1.2 one echo: the same note again, quieter, two or three times. the copies are told
   to fade so a held sound still ends; they end on their own, or with stop() */
function fxEcho(id, midi, sh, fx, dur, vol, from, t) {
  if (!fx || !fx.e || fx._echo) return;
  const n = fx.e > 0.5 ? 3 : 2,
    gap = Math.max(0.13, Math.min(0.5, dur * 0.7)),
    lvl = 0.25 + 0.4 * fx.e;
  for (let k = 1; k <= n; k++) {
    const v = voice(
      id,
      midi,
      sh,
      { ...fx, e: 0, _echo: 1, f: Math.max(fx.f || 0, 0.55) },
      dur,
      vol * Math.pow(lvl, k),
      from,
      t + gap * k,
    );
    /* it is let go like any note, or a sound that goes round would go on in silence */
    releaseAt(v, t + gap * k + dur);
    if (OFF) continue;
    /* α1.3.1b: the copies are on a list too, so stop() can end them */
    echoVoices.add(v);
    setTimeout(() => echoVoices.delete(v), (t - ctx.currentTime + gap * k + dur) * 1000 + 6000);
  }
}
const echoVoices = new Set();
const FX_ON = ["v", "s", "f", "b", "t", "r", "w", "wa", "st", "sl", "h", "c", "e"];
const fxAny = (fx) => !!fx && FX_ON.some((k) => !!fx[k]);

/* the last line, so a file cut short never says it */
window.SCRIBE_FILES.arrived("shape-sound", "1.4");
