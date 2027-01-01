"use strict";
/* The Scribe · layers-view.js: an open layer, its Layer side: moving a note, the take, the layer itself */

const secs = (ms) => (ms / 1000).toFixed(2) + "s";
const perc = (v) => Math.round(v * 100) + "%";
/* how loud this layer is. it stands on both sides of a layer */
const volumeHtml = (l) =>
  sliderHtml({
    name: "Layer volume",
    says: "svLayVol",
    now: perc(layVol(l)),
    help: "layVol",
    id: "layVol",
    value: Math.round(layVol(l) * 100),
  });
/* only for a voice: how far it is pulled onto its notes, and the whole of it earlier or later */
function voiceTuneHtml(l) {
  if (l.inst !== "sing") return "";
  const t = l.inTune == null ? 0.7 : l.inTune;
  return (
    sliderHtml({
      name: "In tune",
      says: "svTune",
      now: tuneWord(t),
      help: "inTune",
      id: "inTune",
      value: Math.round(t * 100),
    }) +
    sliderHtml({
      name: "Slide it in time",
      says: "svNud",
      now: nudWord(l.nud || 0),
      help: "nud",
      id: "nud",
      min: -200,
      max: 200,
      step: 5,
      value: l.nud || 0,
    })
  );
}
/* what the two say next to their number */
const tuneWord = (v) => (v < 0.02 ? "as you sang it" : v > 0.98 ? "right on the note" : perc(v));
const nudWord = (ms) => (!ms ? "where you sang it" : Math.abs(ms) + " ms " + (ms < 0 ? "earlier" : "later"));
/* The take, first half: how loud, its tune, where it starts and ends, its takes */
function layerTakeHtml(l, tw) {
  const max = Math.max(tw.raw, 40);
  return (
    volumeHtml(l) +
    voiceTuneHtml(l) +
    sliderHtml({
      name: "Start from",
      says: "svIn",
      now: secs(tw.tIn),
      help: "trim",
      id: "trIn",
      max,
      step: 10,
      value: tw.tIn,
      more: 'data-trim="in"',
    }) +
    sliderHtml({
      name: "Cut after",
      says: "svOut",
      now: secs(tw.tOut),
      id: "trOut",
      max,
      step: 10,
      value: tw.tOut,
      more: 'data-trim="out"',
    }) +
    '<div class="row">' +
    actBtn("trimsilence", "trim silence") +
    (l.hum ? actBtn("hearhum", "hear my hum") + qm("hearHum", "What hear my hum does") : "") +
    "</div>" +
    (l.ev.length
      ? '<div class="row">' +
        actBtn("retake", l.inst === "sing" ? "sing another take" : "record another take") +
        (l.loop && l.inst !== "sing" ? actBtn("overdub", "keep adding") : "") +
        qm(l.loop ? "overdub" : "retake", "What these do") +
        "</div>"
      : "") +
    takeChips(l)
  );
}
/* The take, second half: the beat, and how long the notes are held. a voice keeps its own time, so it has none of this */
function layerBeatHtml(l) {
  if (l.inst === "sing" || !l.ev.length) return "";
  const hold = l.holdMs || medianHold(l);
  return (
    headHtml("Its timing", "tempofrom") +
    '<div class="row">' +
    actBtn("tighten", "tighten to the beat") +
    actBtn("tempofrom", beat.by === l.id ? "the beat comes from here" : "take the beat from here", beat.by === l.id) +
    "</div>" +
    sliderHtml({
      name: "Even out the holds",
      says: "svEven",
      now: perc(l.even || 0),
      help: "evenHolds",
      id: "evenHolds",
      value: Math.round((l.even || 0) * 100),
    }) +
    sliderHtml({
      name: "Make them this long",
      says: "svHold",
      now: secs(hold),
      help: "holdLen",
      id: "holdLen",
      min: 80,
      max: 1600,
      step: 10,
      value: hold,
    })
  );
}
/* four steps up and down, for the whole layer or for what is picked */
const pitchRow = (all) =>
  '<div class="row four">' +
  [
    [-1, "down", "a step"],
    [1, "up", "a step"],
    [-12, "down", "an octave"],
    [12, "up", "an octave"],
  ]
    .map(
      ([d, i, n]) =>
        '<button class="btn" data-pitch="' +
        d +
        '"' +
        (all ? ' data-all="1"' : "") +
        ' aria-label="' +
        i +
        " " +
        n +
        '">' +
        icon(i) +
        " " +
        n +
        "</button>",
    )
    .join("") +
  "</div>";
/* The layer, first half: does it go round, does it sound, a copy of it, up and down, fit to key */
function layerSwitchesHtml(l) {
  const key = l.inst !== "drums" && fitKeyOf(l),
    an = anchorLayer(),
    oldLoop = l.loop && !l.round && layers.filter((x) => x.loop && !x.round).length > 1;
  return (
    '<div class="row">' +
    actBtn("loop", l.loop ? "goes round" : "plays once", l.loop) +
    actBtn("mute", l.mute ? "silenced" : "sounding", l.mute) +
    actBtn("dup", "duplicate") +
    qm("loop", "What going round means") +
    "</div>" +
    (oldLoop
      ? '<div class="row">' +
        actBtn("anchor", "the others follow this one", an === l) +
        qm("anchor", "What that means") +
        "</div>"
      : "") +
    (l.inst === "drums"
      ? ""
      : headHtml("The whole layer, up or down", "pitch") +
        pitchRow(true) +
        '<div class="row">' +
        actBtn("fitkey", "fit to key" + (key ? " (" + esc(key.name) + ")" : "")) +
        qm("fitkey", "What fit to key does") +
        "</div>")
  );
}
/* The layer, second half: into another project, an old handed ending, emptying and deleting */
function layerAwayHtml(l) {
  const hand = joins.find((j) => j.from === l.id),
    to = hand && layOf(hand.to);
  return (
    (to
      ? headHtml("From before there were parts", "handTo") +
        '<div class="row"><span class="says">its ending goes into ' +
        esc(laneName(to)) +
        '</span><button class="btn" data-hand="">take that off</button></div>'
      : "") +
    headHtml("Move it to another project", "moveproj") +
    '<div class="row">' +
    projects
      .map((p, i) => (i === projIdx ? "" : '<button class="btn" data-movep="' + i + '">' + esc(p.name) + "</button>"))
      .join("") +
    '<button class="btn" data-movep="new">+ new project</button></div>' +
    '<div class="row last">' +
    actBtn("resetlay", "reset shape") +
    actBtn("empty", "empty it") +
    actBtn("del", "delete", false, "dan") +
    "</div>"
  );
}
/* draws an open layer, Layer side */
function paintLayers() {
  const l = layOf(selL);
  if (!l)
    return (
      '<div class="panel-rest"><p class="note">' + (layers.length ? "Tap a string to open it." : "") + "</p></div>"
    );
  const n = picked(l).length;
  oneRoom(["notes", "fit", "layer"]);
  const inside =
    foldBox("notes", n ? n + (n === 1 ? " note picked" : " notes picked") : "Move a note", noteTools(l)) +
    foldBox("fit", "The take", layerTakeHtml(l, trimWindow(l)) + layerBeatHtml(l)) +
    foldBox("layer", "The layer", layerSwitchesHtml(l) + layerAwayHtml(l));
  return scopeRail(l) + roomRow() + '<div class="panel-rest"><div class="roomset">' + inside + "</div></div>";
}

/* the last line, so a file cut short never says it */
window.SCRIBE_FILES.arrived("layers-view", "1.5");
