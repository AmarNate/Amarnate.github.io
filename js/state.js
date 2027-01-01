"use strict";
/* The Scribe · state.js: what the sketch is right now, and undo */

/* =========================== STATE ====================================== */
let ctx = null,
  master = null,
  dry = null,
  revB = null,
  echoB = null,
  tailB = null;
let inst = "ooh",
  octave = 4,
  view = "layers";
let layers = [],
  recL = null,
  selL = null,
  anchorId = null;
let live = new Map(),
  recording = false,
  recT0 = 0,
  playing = false,
  timers = [];
let soloId = null,
  playOrigin = null;
let bpm = DB.BPM0,
  grid = DB.GRID,
  ana = null,
  meterUntil = 0,
  meterRaf = 0,
  scopeRaf = 0,
  lastNote = { midi: 60, pad: null };
let shape = { ...DB.SHAPE0 },
  notepad = "",
  fragName = "sketch";
let collapsed = { Lay: false, Kb: false };
let pf = null;
const LS = {
  auto: "scribe.v6.auto",
  slots: "scribe.v6.slots",
  seen: "scribe.v6.seen",
  col: "scribe.v6.col",
  click: "scribe.v6.click",
  clickVol: "scribe.v6.clickvol",
  vol: "scribe.v6.vol",
  bars: "scribe.v6.bars",
  zoom: "scribe.v6.zoom",
  backups: "scribe.v6.backups",
  fitkeys: "scribe.v6.fitkeys",
  autoT: "scribe.v6.autot",
  tour: "scribe.v6.tour",
};
let clickOn = true,
  clickT = 0,
  clickAt = 0,
  clickN = 0,
  clickVol = 0.3,
  vol = 0.7,
  barSnap = true;
/* 0.23: half speed (1 or .5), keys-that-fit on/off, what the red button is about
   to do (a fresh take / keep adding into a looping layer), the sound picker's
   target layer, the hum recorder, and the last code we backed up */
let rate = 1,
  fitKeys = true,
  recMode = null,
  recTarget = null,
  soundFor = null,
  hum = null,
  lastBackup = "";
let song = [],
  selB = null,
  selN = -1,
  selNs = [],
  pickMore = false,
  songBW = DB.SONG_BW,
  songDragged = false;
let joins = [],
  hist = [],
  future = [],
  hushHist = false;
/* 0.24: projects. the one you are in lives in the globals (layers, song, bpm,
   anchorId, joins, notepad); every other project keeps the same shape in .data.
   playMode: what play is playing right now (ticked / all / song / solo). */
let projects = [{ id: "P1", name: "Project 1", data: null }],
  projIdx = 0,
  playMode = null;
/* 0.25: where play starts (mix time, ms) on the main page; the song's cursor,
   loop stretch and picked lane (in bars); whether the keyboard is open while a
   tool view has it folded; and the offset of what is playing now, for the playhead */
let mainFrom = 0,
  songCur = 0,
  songLoop = null,
  selLane = null,
  songSnap = true,
  kbOpen = false,
  recKb = false,
  playOffset = 0,
  loopT = 0;
const PICK = (l) => l.pk !== false;
let folds = {
  fit: true,
  notes: false,
  layer: false,
  touch: false,
  stamps: true,
  start: false,
  stay: false,
  space: false,
  colour: false,
  machine: false,
};
let panelScroll = {},
  paintedView = null,
  auxVoices = [];
const $ = (id) => document.getElementById(id);
const setLS = (k, v) => {
  try {
    localStorage.setItem(k, v);
    return true;
  } catch (e) {
    return false;
  }
};
const getLS = (k) => {
  try {
    return localStorage.getItem(k);
  } catch (e) {
    return null;
  }
};
/* the small message that shows for a moment at the bottom */
function toast(t, ms) {
  const el = $("toast");
  el.textContent = t;
  el.classList.add("show");
  clearTimeout(el._t);
  el._t = setTimeout(() => el.classList.remove("show"), ms || 1700);
}
/* α1.3.1b: undo remembers by itself. it used to rely on every button to say "remember this" before it changed
   something, and nine of the ten changes tried on 23 Dec never did: a recorded take, a Shape slider, the volume, the
   trim. so one undo skipped over them and took the change before as well. now every save compares the sketch with
   the last one it knew; if something changed, that is a step. one press, drag or take is one step, however many
   saves it makes. */
let stepNow = null, // the sketch as undo last saw it: c = what is in it, s = what was picked
  stepId = 0, // goes up with every press, key and named change
  stepKept = -1, // the press the newest step belongs to
  pressed = false;
// a finger or a key went down since the last click
/* the sketch, as undo keeps it */
function liveSnap() {
  return {
    c: JSON.stringify({ ...liveState(), shape, fragName }),
    s: { selL, selNs: selNs.slice() },
  };
}
/* every save comes past here: a change since the last look becomes a step back */
function keepStep() {
  const now = liveSnap();
  if (stepNow && !hushHist && now.c !== stepNow.c) {
    if (stepKept !== stepId) {
      hist.push(stepNow);
      if (hist.length > 40) hist.shift();
      stepKept = stepId;
    }
    future = [];
  }
  stepNow = now;
}
/* undo starts over: another project, or a whole other sketch */
function clearSteps() {
  hist = [];
  future = [];
  stepNow = liveSnap();
  stepId++;
}
/* a press or a key begins a new step, except inside a take (one take is one step) and while typing */
function newPress(e) {
  pressed = e.type !== "click";
  if (takeLive() || (e.target && e.target.matches && e.target.matches("textarea,input[type=text]"))) return;
  stepId++;
}
/* what comes next is a step of its own */
function snap() {
  if (stepNow) keepStep();
  stepId++;
}
/* puts a remembered moment back */
function loadSnap(snapped) {
  hushHist = true;
  const picks = snapped.s,
    o = JSON.parse(snapped.c);
  layers = o.layers || [];
  song = o.song || [];
  bpm = o.bpm || DB.BPM0;
  shape = o.shape || { ...DB.SHAPE0 };
  anchorId = o.anchorId || null;
  joins = o.joins || [];
  beat = o.beat || beatOf(layers);
  parts = o.parts || [];
  arr = o.arr || [];
  selL = layers.some((l) => l.id === picks.selL) ? picks.selL : (layers[0] && layers[0].id) || null;
  const on = layers.find((l) => l.id === selL);
  selNs = on ? picks.selNs.filter((i) => on.ev[i]) : [];
  selN = selNs.length ? selNs[0] : -1;
  if (o.notepad != null) notepad = o.notepad;
  if (o.fragName) fragName = o.fragName;
  renderStrip();
  paint();
  save();
  hushHist = false;
  stepId++;
}
/* one step back */
function undo() {
  /* 0.23.1: undo mid-take swapped the layers out from under the take and lost it */
  if (takeLive()) {
    toast("stop the take first");
    return;
  }
  keepStep();
  if (!hist.length) {
    toast("nothing to undo");
    return;
  }
  future.push(liveSnap());
  loadSnap(hist.pop());
  toast("undone");
}
/* one step forward again */
function redo() {
  if (takeLive()) {
    toast("stop the take first");
    return;
  }
  if (!future.length) {
    toast("nothing to redo");
    return;
  }
  hist.push(liveSnap());
  loadSnap(future.pop());
  toast("redone");
}

/* start.js calls this: on a computer every fold starts open; undo watches every press from here on */
function wireUndo() {
  /* 0.26: on a computer there is room for every fold at once, so they start open */
  if (window.matchMedia("(min-width:960px) and (min-aspect-ratio:5/4)").matches)
    Object.keys(folds).forEach((k) => {
      folds[k] = true;
    });
  document.addEventListener("pointerdown", newPress, true);
  document.addEventListener("keydown", (e) => !e.repeat && newPress(e), true);
  /* a click with no finger or key before it (VoiceOver does that) is a press too */
  document.addEventListener("click", (e) => (pressed ? (pressed = false) : newPress(e)), true);
}

/* the last line, so a file cut short never says it */
window.SCRIBE_FILES.arrived("state", "1.5");
