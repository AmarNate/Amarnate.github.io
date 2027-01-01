"use strict";
/* The Scribe · rooms.js: the rooms in the work panel, the lit sliders, the note picture with what hangs on it */

/* =========================== ROOMS (α1.5) ===============================
   the tools of a layer stand in rooms. on the phone one room is open at a time, and the row of names above it changes the
   room; on a computer there is space, so they all stand open next to each other. */
let roomList = [];
/* one room: its name goes into the row, its inside comes back */
function foldBox(id, title, inner) {
  roomList.push({ id, title, open: !!folds[id] });
  return (
    '<section class="room' +
    (folds[id] ? " open" : "") +
    '" data-f="' +
    id +
    '"><button type="button" class="room-h" data-fold="' +
    id +
    '">' +
    esc(title) +
    "</button>" +
    (folds[id] ? '<div class="room-b">' + inner + "</div>" : "") +
    "</section>"
  );
}
/* the row of names. asking for it empties it for the next screen */
function roomRow() {
  const row = roomList
    .map(
      (r) =>
        '<button type="button" class="rname' +
        (r.open ? " on" : "") +
        '" data-fold="' +
        r.id +
        '">' +
        esc(r.title) +
        "</button>",
    )
    .join("");
  roomList = [];
  return '<nav class="rooms" aria-label="Tools">' + row + "</nav>";
}
/* opens a room. on the phone the one that was open makes place */
function openRoom(id) {
  const was = folds[id];
  if (!isDesk()) [...$("panel").querySelectorAll(".room")].forEach((r) => (folds[r.dataset.f] = false));
  folds[id] = isDesk() ? !was : true;
}
/* when a screen comes up with no room open on the phone, its first one opens; and never two of them */
function oneRoom(ids) {
  if (isDesk()) return;
  const open = ids.filter((i) => folds[i]);
  if (open.length === 1) return;
  ids.forEach((i) => (folds[i] = false));
  folds[open[0] || ids[0]] = true;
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
/* one slider with its name, what it says now, and its ? */
function sliderHtml(o) {
  return (
    '<div class="sl"><div class="st"><span>' +
    esc(o.name) +
    '</span><span class="sv" id="' +
    o.says +
    '">' +
    (o.now == null ? "" : o.now) +
    "</span>" +
    (o.help
      ? '<button class="qm" data-help="' + o.help + '" aria-label="What ' + esc(o.name) + ' does">?</button>'
      : "") +
    '</div><input type="range" min="' +
    (o.min || 0) +
    '" max="' +
    (o.max || 100) +
    '" step="' +
    (o.step || 1) +
    '" ' +
    (o.id ? 'id="' + o.id + '" ' : "") +
    (o.more || "") +
    ' value="' +
    (o.value || 0) +
    '" aria-label="' +
    esc(o.label || o.name) +
    '"></div>'
  );
}
/* a button that does one thing: act = what it does, on = it is lit */
const actBtn = (act, text, on, cls) =>
  '<button class="btn' + (cls ? " " + cls : "") + (on ? " on" : "") + '" data-act="' + act + '">' + text + "</button>";
const icon = (n) => '<svg class="ic" aria-hidden="true"><use href="#i-' + n + '"></use></svg>';
const qm = (k, what) => '<button class="qm" data-help="' + k + '" aria-label="' + what + '">?</button>';
/* a small heading in a room, with its ? */
const headHtml = (text, k) =>
  '<div class="lbl mh"><span>' + text + "</span>" + (k ? qm(k, "What this is") : "") + "</div>";
/* the top of an open layer: back to the strings, its sound, its two sides, play */
function layerHead(l) {
  const on = playing && soloId === l.id;
  return (
    '<div class="open-h"><button class="ib back" data-act="tolist" aria-label="Back to the layers">' +
    icon("back") +
    '</button><button class="name" data-act="laysound" aria-label="Change this layer\'s sound">' +
    esc(laneName(l)) +
    (picked(l).length ? "<small>" + picked(l).length + " picked</small>" : "") +
    '</button><div class="sides"><button data-v="layers"' +
    (view === "layers" ? ' class="on"' : "") +
    '>Layer</button><button data-v="shape"' +
    (view === "shape" ? ' class="on"' : "") +
    '>Shape</button></div><button class="ib go' +
    (on ? " on" : "") +
    '" data-act="playlay" aria-label="' +
    (on ? "Stop this layer" : "Play this layer") +
    '">' +
    icon(on ? "stop" : "play") +
    "</button></div>"
  );
}
/* the seconds under the picture */
function scopeTicks(raw) {
  let ticks = "";
  const sec = raw / 1000,
    step = sec > 24 ? 5 : sec > 10 ? 2 : sec > 4 ? 1 : 0.5;
  for (let t = 0; t <= sec + 0.01; t += step) {
    const pc = ((t * 1000) / Math.max(raw, 1)) * 100;
    if (pc > 96) break;
    ticks += '<span style="left:' + pc.toFixed(2) + '%">' + t.toFixed(t % 1 ? 1 : 0) + "s</span>";
  }
  return ticks;
}
/* the note picture, with its two trim marks and what can be done with the picks under it */
function scopeRail(l) {
  if (!l) return "";
  const tw = trimWindow(l),
    raw = Math.max(tw.raw, 1),
    pc = (t) => (t / raw) * 100 + "%";
  return (
    layerHead(l) +
    '<div><div class="scope" id="scope"><canvas id="scopeCv"></canvas>' +
    '<div class="scope-handle in" data-h="in" style="left:' +
    pc(tw.tIn) +
    '"></div><div class="scope-handle out" data-h="out" style="left:' +
    pc(tw.tOut) +
    '"></div><div class="scope-play" id="scopePlay"></div></div>' +
    '<div class="scope-x" id="scopeX" role="slider" aria-label="Where play starts">' +
    scopeTicks(tw.raw) +
    (mainFrom > 0
      ? '<i class="from" style="left:' + Math.min(100, ((tw.tIn + mainFrom) / raw) * 100) + '%"></i>'
      : "") +
    "</div></div>"
  );
}
/* picking more than one note */
const pickRow = () =>
  '<div class="rail-bar">' +
  actBtn("pickmore", "pick many", pickMore, "sm") +
  actBtn("pickall", "pick all", false, "sm") +
  actBtn("clearpick", "pick none", false, "sm") +
  "</div>";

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
window.SCRIBE_FILES.arrived("rooms", "1.5");
