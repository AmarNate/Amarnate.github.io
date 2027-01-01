"use strict";
/* The Scribe · touches.js: the touches of a picked note, and hearing it */

/* the note that is picked, with a step to the one before and the one after */
const noteBar = (l, text) =>
  '<div class="notebar"><button class="ib" data-nn="-1" aria-label="Previous note">' +
  icon("left") +
  "</button><span>" +
  esc(text) +
  '</span><button class="ib" data-nn="1" aria-label="Next note">' +
  icon("right") +
  "</button></div>";
/* Move a note: earlier, later, shorter, longer, up and down */
function noteTools(l) {
  const notes = picked(l);
  if (!l.ev.length) return '<p class="note">Nothing recorded in it yet. The red button records into this layer.</p>';
  if (!notes.length)
    return (
      '<p class="note">Tap a note in the picture to pick it. Drag slides it in time. ' +
      qm("dragNote", "How to move a note") +
      "</p>" +
      pickRow()
    );
  const voice = l.inst === "sing";
  return (
    noteBar(l, notes.length > 1 ? notes.length + " notes picked" : noteLabel(l, notes[0])) +
    (voice
      ? '<p class="note">Up and down moves your singing there. In time it stays where you sang it.</p>'
      : '<div class="row four">' +
        actBtn("nudgeL", "earlier") +
        actBtn("nudgeR", "later") +
        actBtn("shorten", "shorter") +
        actBtn("lengthen", "longer") +
        "</div>") +
    (l.inst === "drums" ? "" : pitchRow(false)) +
    '<div class="row">' +
    actBtn("hearnote", "hear this note", false, "go") +
    actBtn("toshape", "touch it in Shape") +
    qm("nudge", "What these buttons do") +
    "</div>" +
    pickRow()
  );
}
/* the selected note's touches. selN is an index into l.ev; -1 = none */
function noteLabel(l, e) {
  if (!e) return "";
  const name = e.pad ? (DB.PADS.find((p) => p.id === e.pad) || {}).n : mName(e.midi);
  return name + " \u00b7 at " + secs(Math.max(0, e.start - trimWindow(l).tIn)) + " \u00b7 " + secs(e.dur) + " long";
}
/* the touches for the picked note, as switches with lamps */
function touchStrip(l) {
  const notes = picked(l),
    e = notes[0];
  if (!e) return "";
  const fx = e.fx || {};
  const on = (k) => (k === "bu" ? fx.b > 0 : k === "bd" ? fx.b < 0 : !!fx[k]);
  return (
    noteBar(l, notes.length > 1 ? notes.length + " notes picked" : noteLabel(l, e)) +
    '<div class="chips">' +
    DB.TOUCHES.map(
      (t) =>
        '<button class="btn sm' +
        (on(t.k) ? " on" : "") +
        '" data-tk="' +
        t.k +
        '" role="switch" aria-checked="' +
        (on(t.k) ? "true" : "false") +
        '">' +
        t.n +
        "</button>",
    ).join("") +
    qm("touches", "What touches are") +
    "</div>" +
    (fx.v ? vibStrip(fx) : "") +
    Object.keys(DB.TOUCH_KNOBS)
      .filter((k) => fx[k])
      .map((k) => knobStrip(k, fx, strikes(l, e)))
      .join("") +
    '<div class="row">' +
    actBtn("hearnote", "hear this note", false, "go") +
    actBtn("fxall", "give it to every note") +
    actBtn("fxclear", "take them all off") +
    "</div>" +
    pickRow()
  );
}
/* how much of a swell, a fade or a bend a note gets when it is switched on */
const TOUCH0 = 0.6;
/* switches one touch on or off on a note */
function setTouch(e, k, onOff) {
  const fx = { ...(e.fx || {}) };
  if (k === "bu") fx.b = onOff ? Math.abs(fx.b) || TOUCH0 : 0;
  else if (k === "bd") fx.b = onOff ? -(Math.abs(fx.b) || TOUCH0) : 0;
  else if (k === "t") fx.t = onOff ? 1 : 0;
  else if (k === "v") {
    fx.v = onOff ? 0.45 : 0;
    if (onOff && fx.vr == null) fx.vr = 0.5;
  }
  /* α1.2: the new touches switch on with their own sensible knobs, kept when switched off
     so switching back on remembers them (the on/off is the main key) */
  else if (k === "r") {
    fx.r = onOff ? 1 : 0;
    if (onOff) {
      if (fx.rr == null) fx.rr = 0.5;
      if (fx.rb == null) fx.rb = 0.5;
      if (fx.rg == null) fx.rg = 0.5;
    }
  } else if (k === "w") {
    fx.w = onOff ? fx.w || 0.7 : 0;
    if (onOff && fx.wr == null) fx.wr = 0.5;
  } else if (k === "wa") fx.wa = onOff ? fx.wa || 0.6 : 0;
  else if (k === "st") fx.st = onOff ? fx.st || 0.35 : 0;
  else if (k === "sl") fx.sl = onOff ? fx.sl || 0.5 : 0;
  else if (k === "h") fx.h = onOff ? 1 : 0;
  else if (k === "c") fx.c = onOff ? fx.c || 0.5 : 0;
  else if (k === "e") fx.e = onOff ? fx.e || 0.6 : 0;
  else fx[k] = onOff ? TOUCH0 : 0;
  e.fx = fxAny(fx) ? fx : undefined;
}
/* the three words. speed is the thing that changes the word; width follows a little */
/* α1.2: "wooow" is the fourth word - the slow, wide sway (a warped record) */
const VIB = [
  { n: "wooow", vr: 0.02, v: 0.95 },
  { n: "vibrate", vr: 0.18, v: 0.6 },
  { n: "viBRate", vr: 0.5, v: 0.45 },
  { n: "viBRRRate", vr: 0.92, v: 0.3 },
];
const vibWord = (vr) => (vr < 0.1 ? "wooow" : vr < 0.34 ? "vibrate" : vr < 0.67 ? "viBRate" : "viBRRRate");
/* vibrato: the four words, speed and width */
function vibStrip(fx) {
  const vr = fx.vr == null ? 0.5 : fx.vr;
  return (
    '<div class="vib">' +
    headHtml("Vibrato") +
    '<div class="row four">' +
    VIB.map(
      (p, i) =>
        '<button class="btn sm' +
        (Math.abs(vr - p.vr) < 0.09 ? " on" : "") +
        '" data-vp="' +
        i +
        '">' +
        p.n +
        "</button>",
    ).join("") +
    "</div>" +
    sliderHtml({
      name: "Speed",
      label: "Vibrato speed",
      says: "svFxvr",
      now: vibWord(vr) + " \u00b7 " + (3.2 + vr * 6.5).toFixed(1) + "/s",
      more: 'data-fx="vr"',
      value: Math.round(vr * 100),
    }) +
    sliderHtml({
      name: "Width",
      label: "Vibrato width",
      says: "svFxv",
      now: perc(fx.v),
      min: 5,
      more: 'data-fx="v"',
      value: Math.round(fx.v * 100),
    }) +
    "</div>"
  );
}
/* is this note a stroke on something: a pad, a timpani, a taiko? those roll with sticks, not with a tongue */
const strikes = (l, e) => !!(e.pad || IN(l.inst).struck);
/* α1.2: the knobs a switched-on touch carries. every one is a plain 0..1 in fx */
function knobStrip(k, fx, struck) {
  const T = DB.TOUCHES.find((t) => t.k === (k === "b" ? (fx.b > 0 ? "bu" : "bd") : k)),
    K = DB.TOUCH_KNOBS[k];
  return (
    '<div class="vib">' +
    headHtml(esc(T.n)) +
    K.filter((d) => !struck || (d.k !== "rb" && d.k !== "rg"))
      .map((d) => {
        const v = fx[d.k] == null ? 0.5 : Math.abs(fx[d.k]);
        return sliderHtml({
          name: d.n,
          label: T.n + " " + d.n,
          says: "svFx" + d.k,
          now: knobWord(d, v, struck),
          more: 'data-fx="' + d.k + '"',
          value: Math.round(v * 100),
        });
      })
      .join("") +
    "</div>"
  );
}
/* what a touch slider says next to its number */
function knobWord(d, v, struck) {
  if (d.k === "rb") return String(1 + Math.round(v * 4)) + (v < 0.13 ? " burst" : " bursts");
  if (d.k === "st") return String(1 + Math.round(v * 11)) + (v < 0.05 ? " step" : " steps");
  if (d.k === "rr") return (struck ? 13 + 11 * v : 16 + 18 * v).toFixed(0) + "/s";
  if (d.k === "wr") return (1.2 + v * 9).toFixed(1) + "/s";
  if (d.k === "e") return v > 0.5 ? "three" : "twice";
  return v <= 0.02 ? d.lo : v >= 0.98 ? d.hi : Math.round(v * 100) + "%";
}
/* one voice, outside the transport: let go after ms, or when stop() sweeps. */
function hear(v, ms) {
  if (!v) return;
  auxVoices.push(v);
  setTimeout(() => {
    if (auxVoices.includes(v)) {
      auxVoices = auxVoices.filter((x) => x !== v);
      release(v);
    }
  }, ms);
}
/* plays one note the way it will sound */
function hearNote(l, e) {
  boot();
  if (ctx.resume) ctx.resume();
  if (e.pad) {
    hear(drum(e.pad, noteSh(l, e), layVol(l), 0, e.fx, e.dur / 1000), e.dur + 4000);
    return;
  }
  if (l.inst === "sing") {
    hearSung(l, e);
    return;
  }
  hear(voice(l.inst, e.midi, noteSh(l, e), e.fx, e.dur / 1000, layVol(l)), e.dur);
}

/* the last line, so a file cut short never says it */
window.SCRIBE_FILES.arrived("touches", "1.5");
