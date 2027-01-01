"use strict";
/* The Scribe · audio.js: the audio system and its buses */

/* =========================== AUDIO ===================================== */
/* 0.26: OFF is true only while a sketch is being written into an offline
   context (the mix and the stems). the meter and the live-only helpers skip it. */
let OFF = false;
/* α1.5: tells an iPhone what this is: music, so the silent switch leaves it alone, or music with a microphone */
function soundIs(kind) {
  if (navigator.audioSession) navigator.audioSession.type = kind;
}
/* starts the audio system, once, on the first sound */
function boot() {
  if (ctx) return;
  soundIs("playback");
  ctx = new (window.AudioContext || window.webkitAudioContext)();
  buildGraph(vol);
  ana = ctx.createAnalyser();
  ana.fftSize = 4096;
  ana.smoothingTimeConstant = 0.72;
  master.connect(ana);
}
/* the room every note goes through: dry, the hall, the short tail, the echo.
   built on whatever `ctx` is at the time, so the offline writer gets the same room. */
function buildGraph(level) {
  master = ctx.createGain();
  master.gain.value = level;
  master.connect(ctx.destination);
  dry = ctx.createGain();
  dry.connect(master);
  const ir = (sec, pw) => {
    const n = Math.floor(ctx.sampleRate * sec),
      b = ctx.createBuffer(2, n, ctx.sampleRate);
    for (let c = 0; c < 2; c++) {
      const d = b.getChannelData(c);
      for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / n, pw);
    }
    return b;
  };
  const cv = ctx.createConvolver();
  cv.buffer = ir(2.4, 2.6);
  revB = ctx.createGain();
  revB.connect(cv);
  cv.connect(master);
  const cv2 = ctx.createConvolver();
  cv2.buffer = ir(0.3, 3.4);
  tailB = ctx.createGain();
  tailB.connect(cv2);
  cv2.connect(master);
  const dl = ctx.createDelay(1.2);
  dl.delayTime.value = 0.3;
  const fb = ctx.createGain();
  fb.gain.value = 0.4;
  echoB = ctx.createGain();
  echoB.connect(dl);
  dl.connect(fb);
  fb.connect(dl);
  dl.connect(master);
}
const PACKS = {};
const packState = (id) => (PACKS[id] ? PACKS[id].state : "none");

/* the last line, so a file cut short never says it */
window.SCRIBE_FILES.arrived("audio", "1.5");
