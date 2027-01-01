"use strict";
/* The Scribe · touches.js: the touches of a picked note, and hearing it */

/* Move a note: nudge, stretch, pitch up and down */
function noteTools(l) {
  const notes = picked(l);
  if (!notes.length)
    return '<p class="note" style="margin:4px 2px">Tap a note in the picture to pick it. Drag slides it. <button class="qm" data-help="dragNote" aria-label="How to move a note">?</button></p>';
  const label = notes.length > 1 ? notes.length + " notes picked" : noteLabel(l, notes[0]);
  return (
    '<div class="touch" style="margin-bottom:10px"><div style="display:flex;align-items:center;gap:6px;margin-bottom:6px">' +
    '<button class="qm" data-nn="-1" aria-label="Previous note"><svg class=ic-left aria-hidden=true><use href=#i-left></use></svg></button>' +
    '<span class="lbl" style="flex:1;color:var(--blue)">' +
    esc(label) +
    "</span>" +
    '<button class="qm" data-nn="1" aria-label="Next note"><svg class=ic-play aria-hidden=true><use href=#i-play></use></svg></button></div>' +
    '<div class="row" style="margin-bottom:6px">' +
    '<button class="btn sm zap" data-act="nudgeL">earlier</button>' +
    '<button class="btn sm zap" data-act="nudgeR">later</button>' +
    '<button class="btn sm zap" data-act="shorten">shorter</button>' +
    '<button class="btn sm zap" data-act="lengthen">longer</button>' +
    '<button class="qm" data-help="nudge" aria-label="What these buttons do">?</button></div>' +
    '<div class="row" style="margin-bottom:6px">' +
    '<button class="btn sm zap" data-pitch="-1"><svg class=ic-down aria-hidden=true><use href=#i-down></use></svg> a step</button>' +
    '<button class="btn sm zap" data-pitch="1"><svg class=ic-up aria-hidden=true><use href=#i-up></use></svg> a step</button>' +
    '<button class="btn sm zap" data-pitch="-12"><svg class=ic-down aria-hidden=true><use href=#i-down></use></svg> an octave</button>' +
    '<button class="btn sm zap" data-pitch="12"><svg class=ic-up aria-hidden=true><use href=#i-up></use></svg> an octave</button>' +
    '<button class="qm" data-help="pitch" aria-label="What a step and an octave are">?</button></div>' +
    '<div class="row"><button class="btn sm" data-act="hearnote">hear this note</button>' +
    '<button class="btn sm zap" data-act="toshape">touch it in Shape <svg class=ic-play aria-hidden=true><use href=#i-play></use></svg></button></div>' +
    "</div>"
  );
}
/* the selected note's touches. selN is an index into l.ev; -1 = none */
function noteLabel(l, e) {
  if (!e) return "";
  const bars = e.start / barMs();
  const name = e.pad ? (DB.PADS.find((p) => p.id === e.pad) || {}).n : mName(e.midi);
  return (
    name +
    " \u00b7 bar " +
    (Math.floor(bars) + 1) +
    "." +
    (Math.floor((bars % 1) * 4) + 1) +
    " \u00b7 " +
    (e.dur / 1000).toFixed(2) +
    "s"
  );
}
/* the touches for the picked note, as switches with lamps */
function touchStrip(l) {
  const notes = picked(l),
    e = notes[0];
  if (!e) return "";
  const fx = e.fx || {};
  const on = (k) => (k === "bu" ? fx.b > 0 : k === "bd" ? fx.b < 0 : !!fx[k]);
  return (
    '<div class="touch"><div style="display:flex;align-items:center;gap:6px;margin-bottom:6px">' +
    '<button class="qm" data-nn="-1" aria-label="Previous note"><svg class=ic-left aria-hidden=true><use href=#i-left></use></svg></button>' +
    '<span class="lbl" style="flex:1;color:var(--blue)">' +
    esc(noteLabel(l, e)) +
    "</span>" +
    '<button class="qm" data-nn="1" aria-label="Next note"><svg class=ic-play aria-hidden=true><use href=#i-play></use></svg></button>' +
    '<button class="qm" data-help="touches" aria-label="What touches are">?</button></div>' +
    '<div class="chips sw">' +
    DB.TOUCHES.filter((t) => !(e.pad && t.k !== "f" && t.k !== "s"))
      .map(
        (t) =>
          '<button class="btn sm' +
          (on(t.k) ? " on" : "") +
          '" data-tk="' +
          t.k +
          '" role="switch" aria-checked="' +
          (on(t.k) ? "true" : "false") +
          '"><i class="led"></i>' +
          t.n +
          "</button>",
      )
      .join("") +
    "</div>" +
    (fx.v ? vibStrip(fx) : "") +
    Object.keys(DB.TOUCH_KNOBS)
      .filter((k) => fx[k])
      .map((k) => knobStrip(k, fx))
      .join("") +
    '<div class="sl" style="margin:8px 0"><div class="st"><span>Amount' +
    (fx.v ? " (swell, fade, bend)" : "") +
    '</span><span class="sv" id="svAmt">' +
    Math.round(touchAmt * 100) +
    "%</span></div>" +
    '<input type="range" min="5" max="100" step="1" id="amt" value="' +
    Math.round(touchAmt * 100) +
    '" aria-label="Amount"></div>' +
    '<div class="row"><button class="btn sm" data-act="hearnote">hear this note</button>' +
    '<button class="btn sm" data-act="fxall">all notes</button>' +
    '<button class="btn sm" data-act="fxclear">clear</button></div></div>'
  );
}
/* switches one touch on or off on a note */
function setTouch(e, k, onOff) {
  const fx = { ...(e.fx || {}) };
  if (k === "bu") fx.b = onOff ? touchAmt : 0;
  else if (k === "bd") fx.b = onOff ? -touchAmt : 0;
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
  else fx[k] = onOff ? touchAmt : 0;
  e.fx = fxAny(fx) ? fx : undefined;
}
/* keeps a note's swell, fade and bend at the amount slider */
function scaleTouch(e) {
  const fx = e.fx;
  if (!fx) return;
  ["s", "f"].forEach((k) => {
    if (fx[k]) fx[k] = touchAmt;
  });
  if (fx.b) fx.b = Math.sign(fx.b) * touchAmt;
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
    '<div class="vib"><div class="sec">Vibrato<i class="mth">x</i></div>' +
    '<div class="row" style="margin-bottom:6px">' +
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
    '<div class="sl" style="margin:6px 0"><div class="st"><span>Speed</span><span class="sv" id="svFxvr">' +
    vibWord(vr) +
    " \u00b7 " +
    (3.2 + vr * 6.5).toFixed(1) +
    "/s</span></div>" +
    '<input type="range" min="0" max="100" step="1" data-fx="vr" value="' +
    Math.round(vr * 100) +
    '" aria-label="Vibrato speed"></div>' +
    '<div class="sl" style="margin:6px 0"><div class="st"><span>Width</span><span class="sv" id="svFxv">' +
    Math.round(fx.v * 100) +
    "%</span></div>" +
    '<input type="range" min="5" max="100" step="1" data-fx="v" value="' +
    Math.round(fx.v * 100) +
    '" aria-label="Vibrato width"></div></div>'
  );
}
/* α1.2: the knobs a switched-on touch carries. every one is a plain 0..1 in fx */
function knobStrip(k, fx) {
  const T = DB.TOUCHES.find((t) => t.k === k),
    K = DB.TOUCH_KNOBS[k];
  return (
    '<div class="vib"><div class="sec">' +
    esc(T.n) +
    '<i class="mth">' +
    (k.length > 1 ? "x" : "q") +
    "</i></div>" +
    K.map((d) => {
      const v = fx[d.k] == null ? 0.5 : fx[d.k];
      return (
        '<div class="sl" style="margin:6px 0"><div class="st"><span>' +
        esc(d.n) +
        '</span><span class="sv" id="svFx' +
        d.k +
        '">' +
        knobWord(d, v) +
        "</span></div>" +
        '<input type="range" min="0" max="100" step="1" data-fx="' +
        d.k +
        '" value="' +
        Math.round(v * 100) +
        '" aria-label="' +
        esc(T.n + " " + d.n) +
        '"></div>'
      );
    }).join("") +
    "</div>"
  );
}
/* what a touch slider says next to its number */
function knobWord(d, v) {
  if (d.k === "rb") return String(1 + Math.round(v * 4)) + (v < 0.13 ? " burst" : " bursts");
  if (d.k === "st") return String(1 + Math.round(v * 11)) + (v < 0.05 ? " step" : " steps");
  if (d.k === "rr") return (16 + 18 * v).toFixed(0) + "/s";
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
    drum(e.pad, noteSh(l, e), layVol(l));
    return;
  }
  hear(voice(l.inst, e.midi, noteSh(l, e), e.fx, e.dur / 1000, layVol(l)), e.dur);
}

/* the last line, so a file cut short never says it */
window.SCRIBE_FILES.arrived("touches", "1.3.1c");
