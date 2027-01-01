"use strict";
/* The Scribe · shape-sound.js: how a shape and its touches become sound */

/* ---- the shape, as audio -------------------------------------------------
   one chain per note: sources -> hub -> darken -> instrument eq -> colour ->
   out (the envelope) -> dry + room / echo / tail sends.
   pitchShape() is everything that moves the pitch (auto-tune, drift).
   colour() is everything that reshapes the sound (grit, digital, swirl,
   double, pulse) and returns the last node of the chain.                  */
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
/* the stepped curve behind Digital's bit-crush */
function curveSteps(steps) {
  const n = 257,
    c = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const x = (i / (n - 1)) * 2 - 1;
    c[i] = Math.round(x * steps) / steps;
  }
  return c;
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
/* auto-tune: the note does not slide into place, it STEPS into place, one
   semitone at a time, from wherever the last note was (only when the last
   note was still ringing, so a run turns into the yodel). the harder the lock
   the faster the steps, and past half it flicks a semitone now and then. */
function autoTune(param, base, sh, t, dur, cents, from) {
  if (!param || !(sh.tune > 0.03)) return false;
  const at = (c) => (cents ? base + c : base * Math.pow(2, c / 1200));
  const d = from && from.d != null ? from.d : 0;
  const legato = !!from && from.gap != null && from.gap < 280 && d !== 0 && Math.abs(d) <= 12;
  if (legato) {
    const n = Math.abs(d),
      step = Math.max(0.018, Math.min(0.06, (0.28 - 0.2 * sh.tune) / n));
    param.setValueAtTime(at(-d * 100), t);
    for (let k = 1; k <= n; k++) param.setValueAtTime(at((k - n) * Math.sign(d) * 100), t + k * step);
  }
  if (sh.tune > 0.45) {
    const every = 0.95 - sh.tune * 0.55,
      on = 0.045,
      t0 = t + (legato ? 0.4 : 0.28);
    for (let tt = t0, k = 0; tt < t + dur - 0.1 && k < 40; tt += every, k++) {
      param.setValueAtTime(at(k % 3 === 1 ? -100 : 100), tt);
      param.setValueAtTime(at(0), tt + on);
    }
  }
  return legato;
}
/* what the Shape does to a note's pitch: auto-tune, or a slow waver when Warp is up */
function pitchShape(param, base, sh, t, dur, cents, from, nodes) {
  if (!sh || !param) return;
  const tuned = autoTune(param, base, sh, t, dur, cents, from);
  if (sh.warp > 0.03 && !tuned) {
    const depth = cents ? 18 + sh.warp * 70 : base * (Math.pow(2, (12 + sh.warp * 55) / 1200) - 1);
    const lfo = ctx.createOscillator();
    lfo.type = "sine";
    lfo.frequency.value = 0.55 + sh.warp * 2.8;
    const lg = ctx.createGain();
    lg.gain.setValueAtTime(0, t);
    lg.gain.linearRampToValueAtTime(depth, t + 0.12);
    lfo.connect(lg);
    lg.connect(param);
    lfo.start(t);
    nodes.push(lfo);
  }
}
/* Digital: a ring modulator, a bit-crush underneath, a metallic band on top */
function colourDigital(node, sh, t, nodes) {
  /* digital: a ring modulator (the note multiplied by a low tone: the dalek, the
     robot), a bit-crush underneath, a metallic band on top. the dry note steps back. */
  if (sh.chrome > 0.03) {
    const a = sh.chrome,
      sum = ctx.createGain();
    const dryG = ctx.createGain();
    dryG.gain.value = 1 - 0.72 * a;
    node.connect(dryG);
    dryG.connect(sum);
    const rm = ctx.createGain();
    rm.gain.value = 0;
    lfoTo(rm.gain, 28 + a * 92, 1, t, nodes, "sine");
    const rmG = ctx.createGain();
    rmG.gain.value = 0.15 + 0.6 * a;
    node.connect(rm);
    rm.connect(rmG);
    rmG.connect(sum);
    const cr = ctx.createWaveShaper();
    cr.curve = curveSteps(Math.pow(2, Math.round(6 - a * 4.5)));
    const bp = ctx.createBiquadFilter();
    bp.type = "bandpass";
    bp.frequency.value = 1600 + a * 1800;
    bp.Q.value = 1.4;
    const crG = ctx.createGain();
    crG.gain.value = 0.32 * a;
    node.connect(cr);
    cr.connect(bp);
    bp.connect(crG);
    crG.connect(sum);
    node = sum;
  }
  return node;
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
/* what the Shape does to a note's tone: Grit, Digital, Swirl, Double, Pulse */
function colour(node, sh, t, nodes, dur) {
  if (!sh) return node;
  dur = dur || 1;
  /* grit: soft clip, rasp in the throat. makeup gain so it does not just get louder */
  if (sh.grit > 0.03) {
    const ws = ctx.createWaveShaper();
    ws.curve = curveGrit(1 + sh.grit * 11);
    ws.oversample = "2x";
    const pre = ctx.createGain();
    pre.gain.value = 1 + sh.grit * 3;
    const post = ctx.createGain();
    post.gain.value = 1 / (1 + sh.grit * 1.7);
    node.connect(pre);
    pre.connect(ws);
    ws.connect(post);
    node = post;
  }
  node = colourDigital(node, sh, t, nodes);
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
  /* pulse: tremolo, the loudness beating */
  if (sh.pulse > 0.03) {
    const tg = ctx.createGain();
    tg.gain.value = 1 - 0.45 * sh.pulse;
    lfoTo(tg.gain, 3.5 + sh.pulse * 5.5, 0.45 * sh.pulse, t, nodes);
    node.connect(tg);
    node = tg;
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
  g.gain.linearRampToValueAtTime(0.18 * sh.breath, t + 0.07);
  g.gain.exponentialRampToValueAtTime(0.035 * sh.breath, t + Math.max(0.3, dur * 0.6));
  src.connect(bp);
  bp.connect(g);
  g.connect(hub);
  src.start(t);
  src.stop(t + n / ctx.sampleRate);
}
const HARM = [7, 12, 4, -12]; /* fifth, octave, third, sub-octave: joining in that order as the slider rises */
function fallback(id, midi, sh, fx, dur, vol, from, when) {
  const t = Math.max(ctx.currentTime, when || 0),
    f = mFreq(midi),
    I = IN(id);
  dur = dur || 1;
  vol = vol == null ? 1 : vol;
  const out = ctx.createGain();
  out.gain.value = 0;
  const nodes = [],
    hub = ctx.createGain();
  const lp = ctx.createBiquadFilter();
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
    g.connect(hub);
    o.start(t);
    nodes.push(o);
    fxPitch(o.detune, 0, fx, t, dur, nodes, true, from);
    pitchShape(o.detune, 0, sh, t, dur, true, from, nodes);
  };
  osc(f, 0.35, "sawtooth");
  osc(f, 0.25, "triangle");
  if (sh.harm > 0.03) {
    const n = Math.min(4, Math.ceil(sh.harm * 4));
    for (let k = 0; k < n; k++) osc(f * Math.pow(2, HARM[k] / 12), 0.22 * Math.min(1, sh.harm * 4 - k), "triangle");
  }
  breath(hub, sh, t, dur);
  hub.connect(lp);
  let node = colour(darken(lp, sh, t), sh, t, nodes, dur);
  node = fxTone(node, fx, t, dur, nodes);
  node.connect(out);
  wire(out, sh);
  const atk = env(out, sh, t, (0.55 * vol) / (1 + (sh.harm > 0.03 ? sh.harm * 0.6 : 0)), I.hold);
  fxGain(out, t, 0.55 * vol, fx, dur, atk);
  fxEcho(id, midi, sh, fx, dur, vol, from, t);
  /* 0.23.1: the stand-in is a synth with no end of its own. if nothing ever lets
     go of it, it still stops: a minute past its length at the very most. */
  nodes.forEach((n) => {
    try {
      n.stop(t + Math.max(dur, 1) + 60);
    } catch (e) {}
  });
  return { out, nodes, sh };
}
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
/* the envelope. bite: 0 is a slow swell in (0.7s), the middle eases, 1 smacks
   with a short overshoot so even a recording that has its own soft start hits.
   fade: squared, so the middle of the slider already shortens the note clearly. */
function env(out, sh, t, amp, hold) {
  const b = Math.max(0, Math.min(1, sh.bite)),
    atk = 0.002 + (1 - b) * (1 - b) * 0.7;
  out.gain.setValueAtTime(0, t);
  if (b > 0.6) {
    const over = 1 + (b - 0.6) * 1.4;
    out.gain.linearRampToValueAtTime(amp * over, t + atk);
    out.gain.linearRampToValueAtTime(amp, t + atk + 0.07);
  } else out.gain.linearRampToValueAtTime(amp, t + atk);
  const settled = t + atk + (b > 0.6 ? 0.07 : 0);
  if (sh.fade > 0.02) {
    const f = Math.min(1, sh.fade),
      d = 0.06 + (1 - f) * (1 - f) * 2.2;
    out.gain.setValueAtTime(amp, settled);
    out.gain.exponentialRampToValueAtTime(0.0008, settled + d);
  } else if (!hold) out.gain.exponentialRampToValueAtTime(0.0009, settled + 2.4);
  return atk;
}
/* touches on one note. fx = {v,s,f,b,t} each 0..1 (b is -1..1). dur in seconds.
   pitch things ride on the source's playbackRate (sample) or detune (fallback);
   loudness things re-shape the gain after the normal envelope. */
function fxPitch(param, base, fx, t, dur, nodes, cents, from) {
  if (!fx) return;
  const at = (c) => (cents ? base + c : base * Math.pow(2, c / 1200));
  let free = t + 0.02;
  if (fx.b) {
    const from = -fx.b * (60 + 140 * Math.abs(fx.b)),
      len = 0.1 + 0.3 * Math.abs(fx.b);
    param.setValueAtTime(at(from), t);
    param.linearRampToValueAtTime(at(0), t + len);
    free = t + len;
  }
  /* α1.2 slide from: start on the note before and glide here. nothing before = nothing to slide from */
  if (fx.sl && from && from.d && !fx.b) {
    const len = 0.05 + 0.4 * fx.sl;
    param.setValueAtTime(at(-from.d * 100), t);
    param.linearRampToValueAtTime(at(0), t + len);
    free = Math.max(free, t + len);
  }
  /* α1.2 hiccup: an octave up for a blink, then the real note */
  if (fx.h) {
    param.setValueAtTime(at(1200), t);
    param.setValueAtTime(at(1200), t + 0.045);
    param.linearRampToValueAtTime(at(0), t + 0.06);
    free = Math.max(free, t + 0.06);
  }
  /* α1.2 stairs: down in semitone steps. drop = how many, over most of the note */
  if (fx.st) {
    const n = 1 + Math.round(fx.st * 11),
      span = Math.min(Math.max(0.25, dur * 0.85), 0.3 + fx.st * 1.1),
      step = span / n,
      t0 = Math.max(free, t + 0.05);
    for (let k = 1; k <= n; k++) param.setValueAtTime(at(-100 * k), t0 + step * k);
    free = t0 + span;
  }
  if (fx.t) {
    const step = 0.072;
    let k = 0;
    for (let tt = Math.max(free, t + 0.06); tt < t + dur - 0.03 && k < 80; tt += step, k++)
      param.setValueAtTime(at(k % 2 ? 200 : 0), tt);
  }
  if (fx.v) {
    const vr = fx.vr == null ? 0.5 : fx.vr,
      c = 8 + 92 * fx.v; /* width in cents, speed in Hz */
    const lfo = ctx.createOscillator();
    lfo.type = "sine";
    lfo.frequency.value = 3.2 + vr * 6.5;
    const lg = ctx.createGain(),
      depth = cents ? c : base * (Math.pow(2, c / 1200) - 1);
    const on0 = Math.min(Math.max(free, t + 0.06), t + Math.max(0.02, dur * 0.15)),
      onset = Math.min(0.05 + (1 - vr) * 0.35, Math.max(0.03, dur * 0.22));
    lg.gain.setValueAtTime(0, t);
    lg.gain.linearRampToValueAtTime(depth, on0 + onset);
    lfo.connect(lg);
    lg.connect(param);
    lfo.start(t);
    nodes.push(lfo);
  }
}
/* a note's swell or fade, on its loudness */
function fxGain(out, t, amp, fx, dur, atk) {
  if (!fx || !(fx.s || fx.f)) return;
  atk = Math.min(atk || 0.012, Math.max(0.012, dur * 0.3));
  const g = out.gain;
  g.cancelScheduledValues(t);
  g.setValueAtTime(0, t);
  const rise = fx.s ? Math.max(atk + 0.1, dur * (0.3 + 0.6 * fx.s)) : atk;
  g.linearRampToValueAtTime(fx.s ? amp * 0.05 : amp, t + atk);
  g.linearRampToValueAtTime(amp, t + rise);
  if (fx.f) {
    const hold = Math.max(rise + 0.03, dur * (1 - 0.75 * fx.f));
    g.setValueAtTime(amp, t + hold);
    g.exponentialRampToValueAtTime(0.0008, t + Math.max(hold + 0.05, dur));
  }
}
/* α1.2: the touches that live between the sound and its envelope. roll and choke are a
   gate; wub and wah are a lowpass that moves. returned node replaces the one given. */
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
  if (fx.r || fx.c) {
    const g = ctx.createGain();
    g.gain.setValueAtTime(1, t);
    if (fx.r) {
      const rate = 16 + 18 * (fx.rr == null ? 0.5 : fx.rr),
        nb = 1 + Math.round((fx.rb == null ? 0.5 : fx.rb) * 4);
      const floor = (1 - (fx.rg == null ? 0.5 : fx.rg)) * 0.35,
        chopFloor = 0.06,
        p = 1 / rate,
        span = Math.max(0.35, dur),
        gap = 0.07;
      /* bursts shrink: len_i = L0*(1-.28*i); they and the gaps fill the note */
      let sum = 0;
      for (let i = 0; i < nb; i++) sum += Math.max(0.2, 1 - 0.28 * i);
      const L0 = Math.max(0.08, (span - gap * (nb - 1)) / sum);
      let tt = t;
      for (let i = 0; i < nb; i++) {
        const L = L0 * Math.max(0.2, 1 - 0.28 * i),
          nChop = Math.max(2, Math.round(L / p));
        for (let c = 0; c < nChop; c++) {
          const pos = (c + 0.5) / nChop,
            lvl = 0.28 + 0.72 * Math.pow(Math.sin(Math.PI * pos), 0.8),
            a = tt + c * p;
          g.gain.setValueAtTime(chopFloor, a);
          g.gain.linearRampToValueAtTime(lvl, a + 0.004);
          g.gain.setValueAtTime(lvl, a + p * 0.55);
          g.gain.linearRampToValueAtTime(chopFloor, a + p * 0.55 + 0.004);
        }
        tt += L;
        if (i < nb - 1) {
          g.gain.setValueAtTime(floor, tt + 0.004);
          g.gain.setValueAtTime(floor, tt + gap - 0.004);
          tt += gap;
        }
      }
      g.gain.setValueAtTime(1, tt + 0.004);
    }
    if (fx.c) {
      const at = t + Math.max(0.03, dur * Math.max(0.05, Math.min(1, fx.c)));
      g.gain.setValueAtTime(g.gain.value === undefined ? 1 : 1, at);
      g.gain.linearRampToValueAtTime(0, at + 0.006);
      g.gain.setValueAtTime(0, at + 60);
    }
    node.connect(g);
    node = g;
  }
  return node;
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
window.SCRIBE_FILES.arrived("shape-sound", "1.3.1c");
