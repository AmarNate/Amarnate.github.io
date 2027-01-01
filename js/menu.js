"use strict";
/* The Scribe · menu.js: his mark in a sheet, the Menu, Settings, the track code sheet */

/* his mark, as it sits in a sheet: the runic th, the name, the version */
function markHtml() {
  return (
    '<div class="mark in-sheet"><svg class="rune" aria-hidden="true"><use href="#rune"></use></svg><span class="name">The <b>Scribe</b></span>' +
    '<button class="ver" data-m="news">' +
    DB.version +
    " \u00b7 what's new</button></div>"
  );
}
const mBtn = (m, text, cls) =>
  '<button class="btn' + (cls ? " " + cls : "") + '" data-m="' + m + '">' + text + "</button>";
/* where the sketch stands with this device, in one line */
function heldLine() {
  return HELD.quick || HELD.shelf
    ? "Saved on this device, by itself, after every change."
    : '<b class="unsaved-line">NOT saved: this browser has no room or blocks it. Copy track code keeps it.</b>';
}
/* the Menu: this sketch, taking it somewhere, the app */
function openMenu() {
  const sung = allLayers().some((l) => l.inst === "sing" || l.hum);
  sheet(
    markHtml() +
      headHtml("This sketch \u00b7 " + esc(fragName), "savenow") +
      '<p class="note">' +
      heldLine() +
      '</p><div class="grid2">' +
      mBtn("save", "Save with a name") +
      mBtn("load", "Open a sketch") +
      mBtn("savenow", "Save now + backup") +
      mBtn("recover", "Recover") +
      "</div>" +
      headHtml("Take it with you") +
      mBtn("export", "Write it down: audio, stems, MIDI, sheet music", "wide go") +
      '<div class="grid2">' +
      mBtn("copy", "Copy track code") +
      mBtn("paste", "Paste track code") +
      mBtn("savefile", "Save it as a file") +
      mBtn("openfile", "Open a file") +
      '</div><p class="note">' +
      (sung
        ? "The track code carries the notes, never your voice. The file carries both. "
        : "The track code is the whole sketch as one string. ") +
      qm("voicefile", "What the file is") +
      "</p>" +
      '<div class="grid2">' +
      mBtn("midiin", "Open a MIDI file") +
      mBtn("share", "Share the MIDI file") +
      "</div>" +
      headHtml("The app") +
      '<div class="grid2">' +
      mBtn("settings", "Settings") +
      mBtn("guide", "Tour and guide") +
      mBtn("news", "What's new") +
      mBtn("tell", "Tell Nate") +
      "</div>" +
      mBtn("wipe", "New sketch (everything in this one goes)", "wide dan") +
      '<button class="big ghost" data-close>Close</button>',
  );
}
/* the tempo number with its minus and plus, and who keeps it */
function tempoBlock() {
  return (
    '<p class="note" id="beatWho">' +
    beatSays() +
    '</p><div class="tempo"><button class="ib" data-x="tdn" aria-label="Slower">&minus;</button><div class="tv"><span id="tv">' +
    Math.round(bpm) +
    '</span><small>beats a minute</small></div><button class="ib" data-x="tup" aria-label="Faster">+</button></div>' +
    '<div class="row"><button class="btn sm" data-x="tap">tap the beat</button>' +
    '<button class="btn sm" data-x="beatauto">find it by yourself</button>' +
    qm("tempo", "What tempo does") +
    '</div><div id="fitList">' +
    fitRows() +
    "</div>"
  );
}
/* one slider on a sheet */
const sliderRow = (key, label, help, val) =>
  sliderHtml({
    name: label,
    says: "sv_set_" + key,
    now: perc(val),
    help,
    id: "set_" + key,
    more: 'data-set="' + key + '"',
    value: Math.round(val * 100),
  });
/* one switch in Settings: its words say what it is now */
const switchRow = (k, id, text, on, help) =>
  '<div class="row"><button class="btn sm' +
  (on ? " on" : "") +
  '" data-x="' +
  k +
  '" id="' +
  id +
  '">' +
  text +
  ": " +
  (on ? "on" : "off") +
  "</button>" +
  qm(help, "What this does") +
  "</div>";
/* the Settings sheet */
function openSettings() {
  sheet(
    "<h2>Settings</h2>" +
      headHtml("Loudness") +
      sliderRow("vol", "Everything", "vol", vol) +
      sliderRow("clickVol", "The click", "clickVol", clickVol) +
      headHtml("The beat") +
      tempoBlock() +
      switchRow("click", "clickB", "click while recording", clickOn, "click") +
      switchRow("bars", "barsB", "repeats on whole bars", barSnap, "barsnap") +
      headHtml("Keyboard") +
      switchRow("fitkeys", "fitB", "mark the keys that fit", fitKeys, "fitkeys") +
      switchRow("half", "halfB", "half speed", rate < 1, "half") +
      headHtml("Sounds") +
      '<div class="row">' +
      mBtn("sounds", "Download all sounds", "sm") +
      qm("settings", "What settings is") +
      '</div><button class="big ghost" data-m="menu">Back to menu</button>',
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
                  '<button class="btn sm" data-open="' +
                  encodeURIComponent(n) +
                  '">open</button>' +
                  '<button class="btn sm" data-drop="' +
                  encodeURIComponent(n) +
                  '">delete</button></div>',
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
  beat = { auto: true, by: null };
  parts = [];
  arr = [];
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
  if (a === "news") {
    openNews();
    return true;
  }
  if (a === "savefile") {
    saveVoiceFile();
    return true;
  }
  if (a === "openfile") {
    pickVoiceFile();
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
        ? '<div class="row"><button class="btn sm" data-cd="all">Select all</button><button class="btn sm" data-cd="copy">Copy</button></div>'
        : '<div class="row"><button class="btn sm" data-cd="paste">Paste from clipboard</button><button class="btn sm" data-cd="clear">Clear</button></div>') +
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
  const f = new File([asNotes(midiBytes)], fragName + ".mid", { type: "audio/midi" });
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
  dl(fragName + ".mid", asNotes(midiBytes), "audio/midi");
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
  $("bVer").onclick = openNews;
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
window.SCRIBE_FILES.arrived("menu", "1.5");
