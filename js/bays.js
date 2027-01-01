"use strict";
/* The Scribe · bays.js: the bay a fold sits in, its band, the lit sliders, the rail over the note picture */

/* ---- α1.2: a fold is a bay ---------------------------------------------------
   a chamfered, pinned frame; a band of Matherin glyphs down its left edge (the
   Rosh'Aran towers - an homage, the apps sit outside the universe for now); the
   content in a black console well with a prompt line that says where you are. */
const BAND_GLYPHS = ["q", "x", "Q", "q", "X", "x", "q"];
let bandSeq = 0;
/* the glyph band down the side of a bay */
function bandHtml(lit) {
  return (
    '<i class="band" aria-hidden="true">' +
    BAND_GLYPHS.map((g, i) => "<b" + (i === lit ? ' class="lit"' : "") + ">" + g + "</b>").join("") +
    "</i>"
  );
}
/* the console line at the top of a bay: where you are */
function promptLine(title) {
  const l = layers.find((x) => x.id === selL),
    s = curShape(),
    st = (s && s.st) || [];
  const parts = [view === "layers" ? "layers" : view === "shape" ? "shape" : view];
  parts.push(String(title).toLowerCase());
  if (l) parts.push(IN(l.inst).n.toLowerCase());
  if (view === "shape" && st.length) parts.push(st.length + (st.length === 1 ? " stamp" : " stamps"));
  return (
    '<div class="prm" aria-hidden="true"><b>&gt;</b> ' + parts.map(esc).join(" <b>/</b> ") + '<i class="cur"></i></div>'
  );
}
/* one bay: its head, its band, its console line and what is inside */
function foldBox(id, title, inner) {
  const lit = bandSeq++ % BAND_GLYPHS.length;
  return (
    '<div class="fold bay' +
    (folds[id] ? " open" : "") +
    '" data-f="' +
    id +
    '"><i class="face" aria-hidden="true"></i><i class="pins" aria-hidden="true"></i>' +
    bandHtml(lit) +
    '<button type="button" class="fold-h" data-fold="' +
    id +
    '"><span class="cut">' +
    cut(title) +
    "</span></button>" +
    (folds[id] ? '<div class="fold-b well">' + promptLine(title) + inner + "</div>" : "") +
    "</div>"
  );
}
/* cut lettering: the signature's language - straight strokes, mitred joins, no
   curves. A-Z and a few marks on a 12x16 grid; anything else falls back to text. */
const CUT = {
  A: "M0,16 6,0 12,16 M2.5,10 9.5,10",
  B: "M0,0 V16 H8 L11,13 V10 L8,8 H0 M8,8 L10.5,6 V2 L8,0 H0",
  C: "M12,3 9,0 H3 L0,3 V13 L3,16 H9 L12,13",
  D: "M0,0 H8 L12,4 V12 L8,16 H0 Z",
  E: "M12,0 H0 V16 H12 M0,8 H9",
  F: "M12,0 H0 V16 M0,8 H9",
  G: "M12,3 9,0 H3 L0,3 V13 L3,16 H9 L12,13 V9 H7",
  H: "M0,0 V16 M0,8 H12 M12,0 V16",
  I: "M3,0 H9 M6,0 V16 M3,16 H9",
  J: "M12,0 V13 L9,16 H3 L0,13 V10",
  K: "M0,0 V16 M12,0 L0,9 M4,6 L12,16",
  L: "M0,0 V16 H12",
  M: "M0,16 V0 L7,9 L14,0 V16",
  N: "M0,16 V0 L12,16 V0",
  O: "M3,0 H9 L12,3 V13 L9,16 H3 L0,13 V3 Z",
  P: "M0,16 V0 H9 L12,3 V7 L9,10 H0",
  Q: "M3,0 H9 L12,3 V13 L9,16 H3 L0,13 V3 Z M8,12 L13,17",
  R: "M0,16 V0 H9 L12,3 V7 L9,10 H0 M6,10 L12,16",
  S: "M12,3 9,0 H3 L0,3 V6 L3,8 H9 L12,10 V13 L9,16 H3 L0,13",
  T: "M0,0 H12 M6,0 V16",
  U: "M0,0 V13 L3,16 H9 L12,13 V0",
  V: "M0,0 6,16 12,0",
  W: "M0,0 3,16 7,6 11,16 14,0",
  X: "M0,0 12,16 M12,0 0,16",
  Y: "M0,0 6,7 12,0 M6,7 V16",
  Z: "M0,0 H12 L0,16 H12",
  0: "M3,0 H9 L12,3 V13 L9,16 H3 L0,13 V3 Z M0,13 12,3",
  1: "M3,3 6,0 V16 M3,16 H9",
  2: "M0,3 3,0 H9 L12,3 V6 L0,16 H12",
  3: "M0,0 H12 L6,7 H8 L12,10 V13 L9,16 H3 L0,13",
  4: "M9,16 V0 L0,11 H12",
  5: "M12,0 H0 V7 H9 L12,10 V13 L9,16 H3 L0,13",
  6: "M12,0 H3 L0,3 V13 L3,16 H9 L12,13 V10 L9,7 H0",
  7: "M0,0 H12 L4,16",
  8: "M3,0 H9 L12,3 V6 L9,8 H3 L0,10 V13 L3,16 H9 L12,13 V10 L9,8 M3,8 L0,6 V3 Z",
  9: "M12,9 H3 L0,6 V3 L3,0 H9 L12,3 V13 L9,16 H0",
  "-": "M2,8 H10",
  ".": "M5,13 H7 V16 H5 Z",
  "'": "M6,0 V4",
  ":": "M5,4 H7 V6 H5 Z M5,12 H7 V14 H5 Z",
};
const CUT_W = { M: 14, W: 14, " ": 5, "-": 12, ".": 12, "'": 12, ":": 12 };
/* a title in cut, angular lettering */
function cut(text, h) {
  h = h || 11;
  const T = String(text || "");
  let x = 0;
  const g = [];
  const sc = h / 16;
  for (const ch of T) {
    const u = ch.toUpperCase();
    if (ch === " ") {
      x += CUT_W[" "] + 2;
      continue;
    }
    const d = CUT[u];
    if (!d) return esc(T);
    g.push('<path transform="translate(' + x + ',0)" d="' + d + '"/>');
    x += (CUT_W[u] || 12) + 3.5;
  }
  const w = Math.max(1, x - 3.5);
  return (
    '<svg class="cutsvg" viewBox="-1 -1 ' +
    (w + 2) +
    ' 18" width="' +
    ((w + 2) * sc).toFixed(1) +
    '" height="' +
    (18 * sc).toFixed(1) +
    '" aria-hidden="true" focusable="false">' +
    '<g fill="none" stroke="currentColor" stroke-width="2.1" stroke-linejoin="miter" stroke-linecap="square">' +
    g.join("") +
    '</g></svg><span class="cut-t">' +
    esc(T) +
    "</span>"
  );
}
/* faders: the lit filament is the part of the rail behind the head. WebKit cannot draw
   it on its own, so the rail reads --p from the input */
function lightFaders(root) {
  (root || document).querySelectorAll("input[type=range]").forEach((el) => {
    const mn = +el.min || 0,
      mx = +el.max || 100,
      v = +el.value || 0;
    el.style.setProperty("--p", (Math.max(0, Math.min(1, (v - mn) / (mx - mn))) * 100).toFixed(1) + "%");
  });
}
/* the note picture and the row of buttons under it */
function scopeRail(l) {
  if (!l) return "";
  const tw = trimWindow(l),
    I = IN(l.inst),
    nPick = selNs.length;
  let ticks = "";
  const step = tw.raw / 1000 > 4 ? 1 : 0.5;
  for (let t = 0; t <= tw.raw / 1000 + 0.01; t += step) {
    const pc = ((t * 1000) / Math.max(tw.raw, 1)) * 100;
    ticks +=
      '<span style="left:' +
      pc +
      "%" +
      (pc > 94 ? ";transform:translateX(-100%)" : "") +
      '">' +
      t.toFixed(t % 1 ? 1 : 0) +
      "s</span>";
  }
  return (
    '<div class="sticky-scope">' +
    '<div class="scope-wrap"><div class="scope" id="scope">' +
    '<canvas id="scopeCv"></canvas>' +
    '<div class="scope-handle in" data-h="in" style="left:' +
    (tw.tIn / Math.max(tw.raw, 1)) * 100 +
    '%"></div>' +
    '<div class="scope-handle out" data-h="out" style="left:' +
    (tw.tOut / Math.max(tw.raw, 1)) * 100 +
    '%"></div>' +
    '<div class="scope-play" id="scopePlay">' +
    lampSvg(false) +
    "</div>" +
    '<div class="scope-ylab" aria-hidden><span>2k</span><span>500</span><span>100</span></div>' +
    '</div><div class="scope-x" id="scopeX" role="slider" aria-label="Where play starts">' +
    ticks +
    (mainFrom > 0
      ? '<i class="from" style="left:' + Math.min(100, ((tw.tIn + mainFrom) / Math.max(tw.raw, 1)) * 100) + '%"></i>'
      : "") +
    "</div></div>" +
    '<div class="rail-bar">' +
    '<button class="name" data-act="laysound" style="color:' +
    I.c +
    '" aria-label="Change this layer\'s sound">' +
    esc(I.n) +
    (nPick ? " ·" + nPick : "") +
    "</button>" +
    '<button class="btn sm zap' +
    (pickMore ? " on" : "") +
    '" data-act="pickmore">pick many</button>' +
    '<button class="btn sm zap" data-act="pickall">pick all</button>' +
    '<button class="btn sm" data-act="clearpick">pick none</button>' +
    '<button class="btn sm zap" data-act="undo" aria-label="Undo">↩</button>' +
    '<button class="btn sm zap" data-act="redo" aria-label="Redo">↪</button></div></div>'
  );
}

/* start.js calls this: a slider lights up to where it stands */
function wireFaders() {
  document.addEventListener(
    "input",
    (e) => {
      if (e.target && e.target.type === "range") lightFaders(e.target.parentNode);
    },
    true,
  );
}

/* the last line, so a file cut short never says it */
window.SCRIBE_FILES.arrived("bays", "1.3.1c");
