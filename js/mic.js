"use strict";
/* The Scribe · mic.js: the microphone: what it hears is kept while it is being heard */

/* =========================== THE MICROPHONE (α1.5) ======================
   one recorder for both: the hum (which becomes notes) and the singing (which stays a voice). Every two seconds what has been sung so far
   goes onto the shelf on the device, so a phone that closes the page takes two seconds at the most. The next time the Scribe opens,
   the rest comes back as a layer. */
let mic = null;
const KEEP_EVERY = 2;
/* the small program that listens, on the sound system's own clock */
const EAR =
  "registerProcessor('ear',class extends AudioWorkletProcessor{constructor(){super();this.b=new Float32Array(2048);this.n=0;this.t=0}" +
  "process(i){const c=i[0]&&i[0][0];if(c){for(let k=0;k<c.length;k++){if(!this.n)this.t=currentTime+k/sampleRate;this.b[this.n++]=c[k];" +
  "if(this.n===2048){this.port.postMessage({d:this.b.slice(0),t:this.t});this.n=0}}}return true}});";
/* asks for the microphone. room = no headphones: the phone tries to take the other layers back out */
async function micOpen(room) {
  if (!(navigator.mediaDevices && navigator.mediaDevices.getUserMedia)) throw new Error("none");
  boot();
  if (ctx.resume) ctx.resume();
  soundIs("play-and-record");
  let stream = null;
  try {
    stream = await navigator.mediaDevices.getUserMedia({
      audio: { echoCancellation: !!room, noiseSuppression: false, autoGainControl: false },
    });
  } catch (err) {
    soundIs("playback");
    throw err;
  }
  const m = { stream, parts: [], n: 0, lvl: 0, from: null, k: null, kept: 0, first: null };
  m.src = ctx.createMediaStreamSource(stream);
  m.mute = ctx.createGain();
  m.mute.gain.value = 0;
  m.mute.connect(ctx.destination);
  await micEar(m);
  m.src.connect(m.ear);
  m.ear.connect(m.mute);
  const set = stream.getAudioTracks()[0].getSettings ? stream.getAudioTracks()[0].getSettings() : {};
  /* how late a voice arrives: the way out to his ears, and the way in from the microphone */
  m.late = (ctx.outputLatency || ctx.baseLatency || 0.01) + (set.latency || 0.012);
  return m;
}
/* the listener itself: the sound system's own, or the old kind where that isn't there */
async function micEar(m) {
  try {
    const u = URL.createObjectURL(new Blob([EAR], { type: "text/javascript" }));
    await ctx.audioWorklet.addModule(u);
    URL.revokeObjectURL(u);
    m.ear = new AudioWorkletNode(ctx, "ear", { numberOfInputs: 1, numberOfOutputs: 1, channelCount: 1 });
    m.ear.port.onmessage = (e) => micHears(m, e.data.d, e.data.t);
  } catch (err) {
    m.ear = ctx.createScriptProcessor(2048, 1, 1);
    m.ear.onaudioprocess = (e) =>
      micHears(m, new Float32Array(e.inputBuffer.getChannelData(0)), ctx.currentTime - 2048 / ctx.sampleRate);
  }
}
/* a little more was heard */
function micHears(m, d, t) {
  let s = 0;
  for (let i = 0; i < d.length; i += 4) s += d[i] * d[i];
  m.lvl = Math.sqrt(s / (d.length / 4));
  if (m.from == null || m.done || t + d.length / ctx.sampleRate <= m.from) return;
  if (m.first == null) m.first = t;
  m.parts.push(d);
  m.n += d.length;
  if (m.onwave) m.onwave(m.lvl);
  if (m.n - m.kept > KEEP_EVERY * ctx.sampleRate) micKeep(m);
}
/* from this moment on it counts. about = what the take is for, so it can be put back where it belongs */
function micFrom(m, at, about) {
  m.from = at;
  m.k = newId();
  m.about = { ...about, k: m.k, sr: ctx.sampleRate, late: m.late, from: at };
}
/* what was heard since the last time goes onto the shelf */
function micKeep(m) {
  const part = joined(m.parts.slice(m.upTo | 0)),
    i = m.bits | 0;
  m.bits = i + 1;
  m.upTo = m.parts.length;
  m.kept += part.length;
  kvPut("hums", m.k + "~" + i, { sr: ctx.sampleRate, pcm: toInt16(part).buffer, t: Date.now() });
  kvPut("state", "take~" + m.k, { ...m.about, first: m.first, bits: m.bits, t: Date.now() });
}
/* lets go of the microphone. returns what was sung since `from`, as one piece */
function micClose(m) {
  m.done = true;
  try {
    m.src.disconnect();
    m.ear.disconnect();
    m.mute.disconnect();
  } catch (e) {}
  m.stream.getTracks().forEach((t) => t.stop());
  soundIs("playback");
  return micCut(joined(m.parts), m.about || { sr: ctx.sampleRate }, m.first);
}
/* takes off what came before the take began, and the hair a voice is late by */
function micCut(x, about, first) {
  if (!x.length || about.from == null) return x;
  const gap = Math.round((about.from + (about.late || 0) - first) * about.sr);
  if (gap > 0) return x.slice(gap);
  const out = new Float32Array(x.length - gap);
  out.set(x, -gap);
  return out;
}
/* the pieces of a take that never ended are thrown away, or were turned into a layer */
async function micForget(k, bits) {
  for (let i = 0; i < (bits | 0) + 1; i++) await kvDel("hums", k + "~" + i);
  await kvDel("state", "take~" + k);
}
/* many pieces as one */
function joined(parts) {
  const out = new Float32Array(parts.reduce((n, p) => n + p.length, 0));
  let o = 0;
  parts.forEach((p) => {
    out.set(p, o);
    o += p.length;
  });
  return out;
}
/* sound as the shelf keeps it: half the room, nothing anybody hears is lost */
function toInt16(x) {
  const o = new Int16Array(x.length);
  for (let i = 0; i < x.length; i++) o[i] = Math.max(-32768, Math.min(32767, Math.round(x[i] * 32767)));
  return o;
}
/* and back */
function fromInt16(buf) {
  const a = new Int16Array(buf),
    o = new Float32Array(a.length);
  for (let i = 0; i < a.length; i++) o[i] = a[i] / 32767;
  return o;
}
/* the Scribe opens: was it closed in the middle of a take last time? then what was sung comes back */
async function micRescue() {
  for (const k of await kvKeys("state")) if (String(k).startsWith("take~")) await takeBack(await kvGet("state", k));
}
const backAlready = new Set();
/* one take that never ended, back as a layer. a fresh one may still be running in another tab: it waits for the next round */
async function takeBack(t) {
  if (!t || !t.k || backAlready.has(t.k) || Date.now() - t.t < 8000 || takeLive()) return;
  backAlready.add(t.k);
  const parts = [];
  for (let i = 0; i < t.bits; i++) {
    const p = await kvGet("hums", t.k + "~" + i);
    if (p && p.pcm) parts.push(fromInt16(p.pcm));
  }
  const x = micCut(joined(parts), t, t.first);
  if (x.length > t.sr * 0.4) {
    const kept =
      t.kind === "sing" ? await singLand(x, t.sr, { heard: t.heard, over: t.over }) : await humLand(x, t.sr, t.heard);
    if (!kept) return;
    toast("the Scribe was closed in the middle of your take. What it heard is here, in a new layer", 6500);
  }
  await micForget(t.k, t.bits);
}

/* the last line, so a file cut short never says it */
window.SCRIBE_FILES.arrived("mic", "1.5");
