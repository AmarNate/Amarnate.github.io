"use strict";
/* The Scribe · layers-view.js: the Layers view */

/* The take, first half: layer volume, start from, cut after, play this layer, trim silence */
function layerTakeSlidersHtml(l, tw, max, soloOn) {
  return (
    '<div class="sl"><div class="st"><span>Layer volume</span>' +
    '<span class="sv" id="svLayVol">' +
    Math.round(layVol(l) * 100) +
    "%</span>" +
    '<button class="qm" data-help="layVol" aria-label="What layer volume does">?</button></div>' +
    '<input type="range" min="0" max="100" step="1" id="layVol" value="' +
    Math.round(layVol(l) * 100) +
    '" aria-label="Layer volume"></div>' +
    '<div class="sl"><div class="st"><span>Start from</span>' +
    '<span class="sv" id="svIn">' +
    (tw.tIn / 1000).toFixed(2) +
    "s</span>" +
    '<button class="qm" data-help="trim" aria-label="What trim does">?</button></div>' +
    '<input type="range" id="trIn" min="0" max="' +
    max +
    '" step="10" value="' +
    tw.tIn +
    '" data-trim="in" aria-label="Start from"></div>' +
    '<div class="sl"><div class="st"><span>Cut after</span>' +
    '<span class="sv" id="svOut">' +
    (tw.tOut / 1000).toFixed(2) +
    "s</span></div>" +
    '<input type="range" id="trOut" min="0" max="' +
    max +
    '" step="10" value="' +
    tw.tOut +
    '" data-trim="out" aria-label="Cut after"></div>' +
    '<div class="row" style="margin-bottom:6px">' +
    '<button class="btn sm go' +
    (soloOn ? " on" : "") +
    '" data-act="playlay">' +
    (soloOn ? "stop this layer" : "play this layer") +
    "</button>" +
    '<button class="btn sm" data-act="trimsilence">trim silence</button></div>' +
    (l.hum
      ? '<div class="row" style="margin-bottom:6px"><button class="btn sm zap" data-act="hearhum">hear my hum</button>' +
        '<button class="qm" data-help="hearHum" aria-label="What hear my hum does">?</button></div>'
      : "")
  );
}
/* The take, second half: takes, tempo from this layer, tighten, even out the holds */
function layerTakeToolsHtml(l) {
  return (
    '<div class="row" style="margin-bottom:6px">' +
    (l.ev.length ? '<button class="btn sm" data-act="retake">record another take</button>' : "") +
    (l.ev.length && l.loop ? '<button class="btn sm" data-act="overdub">keep adding</button>' : "") +
    (l.ev.length
      ? '<button class="qm" data-help="' + (l.loop ? "overdub" : "retake") + '" aria-label="What these do">?</button>'
      : "") +
    "</div>" +
    takeChips(l) +
    '<div class="row" style="margin-bottom:6px">' +
    '<button class="btn sm zap" data-act="tempofrom">tempo from this layer</button>' +
    '<button class="btn sm zap" data-act="tighten">tighten to the beat</button>' +
    '<button class="qm" data-help="tempofrom" aria-label="What tempo from this layer does">?</button></div>' +
    '<div class="sl"><div class="st"><span>Even out the holds</span>' +
    '<span class="sv" id="svEven">' +
    Math.round((l.even || 0) * 100) +
    "%</span>" +
    '<button class="qm" data-help="evenHolds" aria-label="What even the holds does">?</button></div>' +
    '<input type="range" min="0" max="100" step="1" id="evenHolds" value="' +
    Math.round((l.even || 0) * 100) +
    '" aria-label="Even the holds"></div>' +
    '<div class="sl"><div class="st"><span>Make them this long</span>' +
    '<span class="sv" id="svHold">' +
    ((l.holdMs || medianHold(l)) / 1000).toFixed(2) +
    "s</span>" +
    '<button class="qm" data-help="holdLen" aria-label="What this long does">?</button></div>' +
    '<input type="range" min="80" max="1600" step="10" id="holdLen" value="' +
    (l.holdMs || medianHold(l)) +
    '" aria-label="Hold length"></div>'
  );
}
/* The layer, first half: its sound, repeats, anchor, mute, duplicate, hum */
function layerSwitchesHtml(I, l, an) {
  return (
    '<div class="row" style="margin-bottom:6px">' +
    '<button class="btn sm" data-act="laysound" style="color:' +
    I.c +
    ";border-color:" +
    I.c +
    '">sound: ' +
    esc(I.n) +
    "</button>" +
    '<button class="qm" data-help="laySound" aria-label="What the layer sound is">?</button></div>' +
    '<div class="row" style="margin-bottom:6px">' +
    '<button class="btn sm' +
    (l.loop ? " on" : "") +
    '" data-act="loop">' +
    (l.loop ? "repeats" : "plays once") +
    "</button>" +
    '<button class="btn sm' +
    (an && an.id === l.id ? " on" : "") +
    '" data-act="anchor"' +
    (l.loop ? "" : " disabled") +
    ">anchor</button></div>" +
    '<div class="row" style="margin-bottom:6px">' +
    '<button class="btn sm' +
    (l.mute ? " on" : "") +
    '" data-act="mute">' +
    (l.mute ? "silenced" : "sounding") +
    "</button>" +
    '<button class="btn sm" data-act="dup">duplicate</button></div>' +
    (l.inst !== "drums"
      ? '<div class="lbl mh" style="display:flex;align-items:center;gap:6px"><span style="flex:1">Whole layer up or down</span><button class="qm" data-help="pitch" aria-label="What a step and an octave are">?</button></div>' +
        '<div class="row" style="margin-bottom:6px">' +
        '<button class="btn sm zap" data-pitch="-1" data-all="1"><svg class=ic-down aria-hidden=true><use href=#i-down></use></svg> a step</button>' +
        '<button class="btn sm zap" data-pitch="1" data-all="1"><svg class=ic-up aria-hidden=true><use href=#i-up></use></svg> a step</button>' +
        '<button class="btn sm zap" data-pitch="-12" data-all="1"><svg class=ic-down aria-hidden=true><use href=#i-down></use></svg> an octave</button>' +
        '<button class="btn sm zap" data-pitch="12" data-all="1"><svg class=ic-up aria-hidden=true><use href=#i-up></use></svg> an octave</button></div>' +
        '<div class="row" style="margin-bottom:6px">' +
        '<button class="btn sm zap" data-act="fitkey">fit to key' +
        (fitKeyOf(l) ? " (" + esc(fitKeyOf(l).name) + ")" : "") +
        "</button>" +
        '<button class="qm" data-help="fitkey" aria-label="What fit to key does">?</button></div>'
      : "")
  );
}
/* The layer, second half: move to a project, reset, empty, delete, hand the ending to */
function layerMoveAndHandHtml(others, hand) {
  return (
    '<div class="lbl mh" style="display:flex;align-items:center;gap:6px"><span style="flex:1">Move to project</span><button class="qm" data-help="moveproj" aria-label="What moving does">?</button></div>' +
    '<div class="row" style="margin-bottom:6px">' +
    projects
      .map((p, i) =>
        i === projIdx ? "" : '<button class="btn sm" data-movep="' + i + '">' + esc(p.name) + "</button>",
      )
      .join("") +
    '<button class="btn sm zap" data-movep="new">+ new project</button></div>' +
    '<div class="row" style="margin-bottom:6px">' +
    '<button class="btn sm" data-act="resetlay">reset shape</button>' +
    '<button class="btn sm" data-act="empty">empty it</button>' +
    '<button class="btn sm dan" data-act="del">delete</button></div>' +
    (others.length
      ? '<div class="lbl mh" style="display:flex;align-items:center;gap:6px"><span style="flex:1">Hand the ending to</span><button class="qm" data-help="handTo" aria-label="What handing the ending does">?</button></div>' +
        '<div class="row" style="margin-bottom:6px">' +
        '<button class="btn sm' +
        (hand ? "" : " on") +
        '" data-hand="">none</button>' +
        others
          .map(
            (o) =>
              '<button class="btn sm zap' +
              (hand && hand.to === o.id ? " on" : "") +
              '" data-hand="' +
              o.id +
              '">' +
              esc(IN(o.inst).n) +
              "</button>",
          )
          .join("") +
        "</div>" +
        (hand
          ? '<div class="chips">' +
            [
              ["hand", "fade into it"],
              ["echo", "echo into it"],
              ["hall", "hall into it"],
            ]
              .map(
                (p) =>
                  '<button class="btn sm' +
                  (hand.kind === p[0] ? " on" : "") +
                  '" data-handkind="' +
                  p[0] +
                  '">' +
                  p[1] +
                  "</button>",
              )
              .join("") +
            "</div>"
          : "")
      : "")
  );
}
/* draws the Layers view */
function paintLayers() {
  const l = layers.find((x) => x.id === selL);
  if (!layers.length)
    return (
      '<div class="panel-rest"><p style="font-size:14px;line-height:1.6;color:var(--dim);margin:6px 2px">' +
      'Nothing yet. <b style="color:var(--gold)">+</b> opens an empty layer so you can pick the sound first. ' +
      'The <b style="color:var(--rec)">red button</b> is what records. The take starts at your first note.</p></div>'
    );
  if (!l)
    return '<div class="panel-rest"><p style="font-size:14px;color:var(--dim);margin:6px 2px">Tap a layer above to work on it.</p></div>';
  const I = IN(l.inst),
    an = anchorLayer(),
    mx = layLen(l),
    tw = trimWindow(l),
    soloOn = playing && soloId === l.id;
  const max = Math.max(tw.raw, 40);
  const others = layers.filter((x) => x.id !== l.id);
  const hand = joins.find((j) => j.from === l.id);
  return (
    scopeRail(l) +
    '<div class="panel-rest">' +
    foldBox(
      "notes",
      picked(l).length ? picked(l).length + (picked(l).length === 1 ? " note picked" : " notes picked") : "Move a note",
      noteTools(l),
    ) +
    foldBox("fit", "The take", layerTakeSlidersHtml(l, tw, max, soloOn) + layerTakeToolsHtml(l)) +
    foldBox("layer", "The layer", layerSwitchesHtml(I, l, an) + layerMoveAndHandHtml(others, hand)) +
    "</div>"
  );
}

/* the last line, so a file cut short never says it */
window.SCRIBE_FILES.arrived("layers-view", "1.3.1c");
