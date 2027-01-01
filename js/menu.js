"use strict";
/* The Scribe · menu.js: his mark in a sheet, the Menu, Settings, the track code sheet */

/* his mark, as it sits in a sheet: the runic th in its chip seat, a trace into the name, the version */
function markHtml() {
  return (
    '<div class="mark in-sheet" aria-hidden="true">' +
    '<span class="seat"><svg class="rune"><use href="#rune"></use></svg></span>' +
    '<svg class="lead"><use href="#i-lead"></use></svg>' +
    '<span class="name"><span class="n1">The <b>Scribe</b></span><span class="n2">' +
    DB.version +
    " \u00b7 alpha</span></span></div>"
  );
}
/* menu is three things: this sketch, sending it somewhere, the app itself.
   write it down and settings are their own sheets; help can come back here. */
function openMenu() {
  const ready = DB.IDS.filter((i) => IN(i).sf && (packState(i) === "ready" || packKept(i))).length,
    all = DB.IDS.filter((i) => IN(i).sf).length;
  sheet(
    "<h2>Menu</h2>" +
      markHtml() +
      '<div class="lbl mh">This sketch \u00b7 ' +
      esc(fragName) +
      "</div>" +
      '<div class="grid2" style="margin-bottom:6px">' +
      '<button class="btn sm" data-m="save">Save this sketch</button>' +
      '<button class="btn sm" data-m="load">Open a sketch</button></div>' +
      '<div class="grid2" style="margin-bottom:6px">' +
      '<button class="btn sm" data-m="copy">Copy track code</button>' +
      '<button class="btn sm" data-m="paste">Paste track code</button></div>' +
      '<p class="note">The track code is the whole sketch as one string: paste it anywhere, load it anywhere.</p>' +
      '<div class="grid2" style="margin-bottom:6px">' +
      '<button class="btn sm" data-m="midiin">Open a MIDI file</button>' +
      '<button class="qm" data-help="midiIn" aria-label="What opening a MIDI file does" style="justify-self:start">?</button></div>' +
      '<div class="grid2" style="margin-bottom:6px">' +
      '<button class="btn sm go" data-m="savenow">Save now</button>' +
      '<button class="btn sm" data-m="recover">Recover</button></div>' +
      '<p class="note">Saving is always on: after every change and when you leave. Save now also keeps a backup; Recover lists the last twelve. <button class="qm" data-help="savenow" aria-label="How saving works">?</button></p>' +
      '<div class="lbl mh">Send it somewhere</div>' +
      '<button class="btn sm on" data-m="export" style="width:100%;margin-bottom:6px">Write it down: sheet music, MIDI, audio, stems</button>' +
      '<button class="btn sm" data-m="share" style="width:100%;margin-bottom:6px">Share the MIDI file</button>' +
      '<div class="lbl mh">The app</div>' +
      '<div class="grid2" style="margin-bottom:6px">' +
      '<button class="btn sm" data-m="settings">Settings</button>' +
      '<button class="btn sm" data-m="guide">Tour and guide</button></div>' +
      '<button class="btn sm zap" data-m="tell" style="width:100%;margin-bottom:6px">Tell Nate: something odd, broken or brilliant</button>' +
      '<p class="note">' +
      ready +
      " of " +
      all +
      " sounds on this device. " +
      (HELD.quick || HELD.shelf
        ? "Saved on this device automatically."
        : '<b class="unsaved-line">NOT saved: this browser has no room or blocks it. Copy track code keeps it.</b>') +
      "</p>" +
      '<button class="btn sm dan" data-m="wipe" style="width:100%;margin-top:4px">New sketch (deletes every layer)</button>' +
      '<button class="big ghost" data-close>Close</button>',
  );
}
/* the tempo number with its minus and plus */
function tempoBlock() {
  return (
    '<div class="tempo"><button class="btn sm" data-x="tdn" aria-label="Slower">&minus;</button>' +
    '<div class="tv"><span id="tv">' +
    bpm +
    "</span><small>beats per minute</small></div>" +
    '<button class="btn sm" data-x="tup" aria-label="Faster">+</button></div>' +
    '<div class="row" style="margin-bottom:10px"><button class="btn sm" data-x="tap">tap the beat</button>' +
    '<button class="qm" data-help="tempo" aria-label="What tempo does">?</button></div>'
  );
}
/* one slider row on a sheet */
function sliderRow(key, label, help, val) {
  return (
    '<div class="sl"><div class="st"><span>' +
    label +
    '</span><span class="sv" id="sv_set_' +
    key +
    '">' +
    Math.round(val * 100) +
    "%</span>" +
    '<button class="qm" data-help="' +
    help +
    '" aria-label="What this does">?</button></div>' +
    '<input type="range" min="0" max="100" step="1" id="set_' +
    key +
    '" data-set="' +
    key +
    '" value="' +
    Math.round(val * 100) +
    '" aria-label="' +
    label +
    '"></div>'
  );
}
/* the Settings sheet */
function openSettings() {
  sheet(
    "<h2>Settings</h2>" +
      '<div class="lbl mh">Loudness</div>' +
      sliderRow("vol", "Everything", "vol", vol) +
      sliderRow("clickVol", "The click", "clickVol", clickVol) +
      '<div class="lbl mh">Recording</div>' +
      '<div class="row" style="margin-bottom:10px"><button class="btn sm' +
      (clickOn ? " on" : "") +
      '" data-x="click" id="clickB">' +
      (clickOn ? "click while recording: on" : "click while recording: off") +
      "</button>" +
      '<button class="qm" data-help="click" aria-label="What the click is">?</button></div>' +
      '<div class="row" style="margin-bottom:10px"><button class="btn sm' +
      (barSnap ? " on" : "") +
      '" data-x="bars" id="barsB">' +
      (barSnap ? "repeats on whole bars: on" : "repeats on whole bars: off") +
      "</button>" +
      '<button class="qm" data-help="barsnap" aria-label="What bar repeats are">?</button></div>' +
      '<div class="lbl mh">Keyboard</div>' +
      '<div class="row" style="margin-bottom:10px"><button class="btn sm' +
      (fitKeys ? " on" : "") +
      '" data-x="fitkeys" id="fitB">' +
      (fitKeys ? "mark the keys that fit: on" : "mark the keys that fit: off") +
      "</button>" +
      '<button class="qm" data-help="fitkeys" aria-label="What the marks are">?</button></div>' +
      '<div class="row" style="margin-bottom:10px"><button class="btn sm' +
      (rate < 1 ? " on" : "") +
      '" data-x="half" id="halfB">' +
      (rate < 1 ? "half speed: on" : "half speed: off") +
      "</button>" +
      '<button class="qm" data-help="half" aria-label="What half speed is">?</button></div>' +
      '<div class="lbl mh">The beat</div>' +
      tempoBlock() +
      '<p class="note">The tempo belongs to the sketch and rides in the track code. It never changes what you played, only the count-in, the click, and how it is written down.</p>' +
      '<div class="lbl mh">Sounds</div>' +
      '<div class="grid2" style="margin-bottom:6px"><button class="btn sm" data-m="sounds">Download all sounds</button>' +
      '<button class="btn sm" data-m="guide">Show the guide</button></div>' +
      '<div class="row" style="margin-top:8px"><button class="qm" data-help="settings" aria-label="What settings is">?</button>' +
      '<button class="big ghost" data-m="menu" style="margin:0">Back to menu</button></div>',
  );
}
/* moves the Settings sliders to where the loudness is */
function syncSheetSliders() {
  const a = $("set_vol"),
    b = $("set_clickVol");
  if (a) {
    a.value = Math.round(vol * 100);
    $("sv_set_vol").textContent = Math.round(vol * 100) + "%";
  }
  if (b) {
    b.value = Math.round(clickVol * 100);
    $("sv_set_clickVol").textContent = Math.round(clickVol * 100) + "%";
  }
}
/* writes the saved sketches back, never over a list that could not be read and has not been set aside */
function putSlots(s) {
  const raw = getLS(LS.slots);
  try {
    JSON.parse(raw || "{}");
  } catch (e) {
    if (getLS(LS_SLOTS_UNREAD) !== raw) return false;
  }
  return setLS(LS.slots, JSON.stringify(s));
}
/* the menu, This sketch: save, open, copy and paste the track code */
function menuTapSketch(a) {
  if (a === "save") {
    const nm = (prompt("Name this sketch:", fragName) || "").trim();
    if (!nm) return true;
    const s = slots();
    if (Object.hasOwn(s, nm) && !confirm('"' + nm + '" is already saved. Replace it with this one?')) return true;
    fragName = nm;
    s[nm] = { t: Date.now(), n: layers.length, code: pack() };
    toast(putSlots(s) ? 'saved "' + nm + '"' : "NOT saved: no room. Copy track code keeps it", 2600);
    save();
    return true;
  }
  if (a === "load") {
    const s = slots(),
      k = Object.keys(s).sort((x, y) => s[y].t - s[x].t);
    sheet(
      "<h2>Open a sketch</h2>" +
        (k.length
          ? k
              .map(
                (n) =>
                  '<div class="slot">' +
                  '<span class="sn">' +
                  esc(n) +
                  '<br><span class="lbl">' +
                  (s[n].n | 0) +
                  " layers</span></span>" +
                  '<button class="mini" data-open="' +
                  encodeURIComponent(n) +
                  '">open</button>' +
                  '<button class="mini" data-drop="' +
                  encodeURIComponent(n) +
                  '" style="border-color:var(--rec);color:var(--rec)">delete</button></div>',
              )
              .join("")
          : "<p>No saved sketches yet.</p>") +
        '<button class="big ghost" data-close>Close</button>',
    );
    return true;
  }
  if (a === "copy") {
    const c = pack();
    (navigator.clipboard ? navigator.clipboard.writeText(c) : Promise.reject())
      .then(() => {
        toast("code copied");
        showCode(c, true);
      })
      .catch(() => showCode(c, true));
    return true;
  }
  if (a === "paste") {
    showCode("", false);
    return true;
  }
}
/* everything out: one empty project, no name, no notes */
function emptySketch() {
  fragName = "sketch";
  notepad = "";
  layers = [];
  song = [];
  selB = null;
  selN = -1;
  selL = null;
  anchorId = null;
  joins = [];
  projects = [{ id: newId(), name: "Project 1", data: null }];
  projIdx = 0;
  clearSteps();
  renderStrip();
  paint();
  save();
  closeSheet();
  toast("new sketch");
}
/* the menu, the rest: save now, recover, the sub-sheets, download sounds, new sketch */
function menuTapAppAndWipe(a) {
  if (a === "savenow") {
    saveNow();
    return true;
  }
  if (a === "recover") {
    openRecover();
    return true;
  }
  if (a === "export") {
    openExport();
    return true;
  }
  if (a === "settings") {
    openSettings();
    return true;
  }
  if (a === "menu") {
    openMenu();
    return true;
  }
  if (a === "guide") {
    openGuide();
    return true;
  }
  if (a === "tell") {
    openTell();
    return true;
  }
  if (a === "midiin") {
    pickMidi();
    return true;
  }
  if (a === "share") {
    doShare();
    return true;
  }
  if (a === "sounds") {
    closeSheet();
    loadAll();
    return true;
  }
  if (a === "wipe") {
    if (confirm("Start a new sketch? Every project and every layer goes. Recover keeps a backup of this one.")) {
      if (playing) stop();
      keepBefore("before new sketch", emptySketch);
    }
    return true;
  }
}
/* the track code sheet: to copy, or to paste into */
function showCode(val, ro) {
  sheet(
    "<h2>" +
      (ro ? "Track code" : "Paste a track code") +
      "</h2>" +
      '<textarea id="cd" spellcheck="false" autocapitalize="off" autocorrect="off" ' +
      'aria-label="Track code"' +
      (ro ? " readonly" : "") +
      ">" +
      esc(val) +
      "</textarea>" +
      (ro
        ? '<div class="row" style="margin-top:8px"><button class="btn sm zap" data-cd="all">Select all</button><button class="btn sm zap" data-cd="copy">Copy</button></div>'
        : '<div class="row" style="margin-top:8px"><button class="btn sm zap" data-cd="paste">Paste from clipboard</button><button class="btn sm" data-cd="clear">Clear</button></div>') +
      "<p>" +
      (ro
        ? "This one string is the whole sketch. Copy it, paste it into Notes or message it to yourself, then Paste from clipboard on the other device."
        : "Paste from clipboard fills the box from what you last copied; then Load it. Or tap in the box and paste by hand.") +
      "</p>" +
      (ro ? "" : '<button class="big" data-cdgo>Load it</button>') +
      '<button class="big ghost" data-close>Close</button>',
  );
  if (ro)
    setTimeout(() => {
      selectCode();
    }, 60);
}
/* selects the whole track code */
function selectCode() {
  const t = $("cd");
  if (!t) return false;
  t.focus();
  t.select();
  try {
    t.setSelectionRange(0, t.value.length);
  } catch (e) {}
  return true;
}
/* a pasted track code becomes the sketch; the open one goes to Recover first */
function takeCode(code) {
  const next = unpack(code);
  keepBefore("before pasting a code", () => {
    adopt(next, "pasted");
    closeSheet();
  });
}
/* Share the MIDI file */
async function doShare() {
  if (!mix().length) return toast("nothing to share yet");
  const f = new File([midiBytes()], fragName + ".mid", { type: "audio/midi" });
  try {
    if (navigator.canShare && navigator.canShare({ files: [f] })) {
      await navigator.share({ files: [f], title: fragName });
      return;
    }
    if (navigator.share) {
      await navigator.share({ title: fragName, text: pack() });
      return;
    }
  } catch (err) {
    if (err && err.name === "AbortError") return;
  }
  dl(fragName + ".mid", midiBytes(), "audio/midi");
}

/* start.js calls this: the Menu and Settings */
function wireMenu() {
  $("sheetIn").addEventListener("input", (e) => {
    const r = e.target.closest("[data-set]");
    if (!r) return;
    const v = Math.min(1, Math.max(0, (+r.value || 0) / 100));
    if (r.dataset.set === "vol") {
      vol = v;
      if (master) master.gain.value = vol;
      setLS(LS.vol, String(vol));
    } else {
      clickVol = v;
      setLS(LS.clickVol, String(clickVol));
    }
    $("sv_set_" + r.dataset.set).textContent = Math.round(v * 100) + "%";
  });
  $("sheetIn").addEventListener("change", (e) => {
    const r = e.target.closest("[data-set]");
    if (!r) return;
    boot();
    if (ctx.resume) ctx.resume();
    if (r.dataset.set === "clickVol") click(true);
    else hear(voice(inst === "drums" ? "piano" : inst, 60, DB.SHAPE0), 220);
  });
  $("bMenu").onclick = openMenu;
  $("sheetIn").addEventListener("click", (e) => {
    const b = e.target.closest("[data-m]");
    if (!b) return;
    const a = b.dataset.m;
    if (menuTapSketch(a)) return;
    if (menuTapAppAndWipe(a)) return;
  });
  $("sheetIn").addEventListener("click", (e) => {
    const o = e.target.closest("[data-open]"),
      d = e.target.closest("[data-drop]");
    const s = slots();
    if (o) {
      const n = decodeURIComponent(o.dataset.open);
      try {
        const next = unpack(s[n].code);
        keepBefore('before opening "' + n + '"', () => {
          adopt(next, '"' + n + '"');
          closeSheet();
        });
      } catch (err) {
        toast("that sketch will not read");
      }
    }
    if (d) {
      const n = decodeURIComponent(d.dataset.drop);
      if (!confirm('Delete the saved sketch "' + n + '"? This one does not come back.')) return;
      delete s[n];
      toast(putSlots(s) ? "deleted" : "could not delete it");
      closeSheet();
    }
  });
}

/* start.js calls this: the track code sheet */
function wireTrackCode() {
  $("sheetIn").addEventListener("click", (e) => {
    const c = e.target.closest("[data-cd]");
    if (c) {
      const a = c.dataset.cd,
        t = $("cd");
      if (a === "all") {
        selectCode();
        toast("selected · now copy");
        return;
      }
      if (a === "copy") {
        const v = t ? t.value : "";
        (navigator.clipboard ? navigator.clipboard.writeText(v) : Promise.reject())
          .then(() => toast("code copied"))
          .catch(() => {
            selectCode();
            let ok = false;
            try {
              ok = document.execCommand("copy");
            } catch (_) {}
            toast(ok ? "code copied" : "selected · copy it by hand");
          });
        return;
      }
      if (a === "clear") {
        if (t) t.value = "";
        return;
      }
      if (a === "paste") {
        (navigator.clipboard && navigator.clipboard.readText ? navigator.clipboard.readText() : Promise.reject())
          .then((v) => {
            if (t) t.value = String(v || "").trim();
            if (!t || !t.value) {
              toast("nothing on the clipboard");
              return;
            }
            try {
              takeCode(t.value);
            } catch (err) {
              toast("that is not a Scribe code");
            }
          })
          .catch(() => {
            if (t) t.focus();
            toast("the browser will not hand over the clipboard: hold in the box and paste");
          });
        return;
      }
    }
    if (!e.target.closest("[data-cdgo]")) return;
    try {
      takeCode($("cd").value);
    } catch (err) {
      toast("that code will not read");
    }
  });
}

/* the last line, so a file cut short never says it */
window.SCRIBE_FILES.arrived("menu", "1.3.1c");
