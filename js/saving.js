"use strict";
/* The Scribe · saving.js: autosave, backups, Recover, two tabs, the place you were */

/* =========================== SAVING, ALWAYS ============================
   0.23. autosave stays on after every change (no switch, ever). on top of it:
   a mirror in IndexedDB, a save when the page is hidden or closed, a ring of
   the last distinct saves, and Save now / Recover in the menu.
   α1.3.1b: rebuilt around four rules, each one a way work was lost in the health check of 23 Dec 2026.
   1. Both places carry the same stamp, the newer one opens, and nothing is written before both were looked at.
   2. A tab writes only what it changed, and never over something newer from another tab.
   3. "Saved" is said after the device said so.
   4. Anything that swaps the whole sketch puts the one that was open in Recover first. */
const RING = 12;
/* what this tab last wrote to the device, or read from it: the sketch, and its stamp */
const SAVED = { body: "", t: 0 };
/* the stamps of every save this tab wrote or took over. a save on the shelf with any other stamp is somebody's work it
   never saw */
const SEEN = new Set();
/* what the device said to the last try: the quick save (the browser's small store, about 5 MB, shared by every
   app on this address) and the shelf (IndexedDB, which has room) */
const HELD = { quick: true, shelf: true, told: 0, toldFull: false };
/* false until the quick save and the shelf have both been read */
let looked = false;
let saveT = 0,
  touched = false,
  tabNews = null;
/* α1.2.1: the place. a reload (the phone dropping the page) used to come back on
   Layers with the keyboard on Ooh choir and nothing picked. the layers were always
   saved; the place was not. now it is, after every change and every paint. */
const LS_PLACE = "scribe.v6.place";
/* a save that could not be read is kept here, untouched */
const LS_UNREAD = "scribe.v6.unread";
/* set when he left before the shelf had answered */
const LS_EARLY = "scribe.v6.early";
/* the line to the same app in another tab */
const TABS = "BroadcastChannel" in window ? new BroadcastChannel("scribe") : null;
/* remembers where you are, so a reload comes back to it */
function keepPlace() {
  try {
    setLS(LS_PLACE, JSON.stringify(readPlaceNow()));
  } catch (e) {}
}
/* where you are, this moment */
const readPlaceNow = () => ({ inst, octave, view, selL, selN, selNs, folds, proj: projIdx });
/* reads where you were */
function readPlace() {
  let p = null;
  try {
    p = JSON.parse(getLS(LS_PLACE) || "null");
  } catch (e) {}
  return p && typeof p === "object" ? p : null;
}
/* read before the sketch is adopted (adopting paints, and a paint keeps the place),
   applied after it, once the layers exist to pick from */
function restorePlace(p) {
  if (!p) return false;
  try {
    if (p.inst && IN(p.inst) && DB.IDS.includes(p.inst)) {
      inst = p.inst;
      octave = typeof p.octave === "number" ? p.octave : IN(inst).o;
    }
    if (p.folds && typeof p.folds === "object")
      Object.keys(folds).forEach((k) => {
        if (typeof p.folds[k] === "boolean") folds[k] = p.folds[k];
      });
    if (typeof p.selL === "string" && layers.some((l) => l.id === p.selL)) {
      selL = p.selL;
      const l = layers.find((x) => x.id === selL);
      if (Array.isArray(p.selNs)) selNs = p.selNs.filter((i) => Number.isInteger(i) && l.ev[i]);
      selN = Number.isInteger(p.selN) && l.ev[p.selN] ? p.selN : selNs[0] != null ? selNs[0] : -1;
    }
    return ["layers", "shape", "notes", "song"].includes(p.view) ? p.view : false;
  } catch (e) {
    return false;
  }
}
/* the sketch without where you are in it: two tabs on different projects still hold the same sketch */
function sketchBody() {
  return JSON.stringify({ ...sketchObj(), pi: 0 });
}
/* saves the sketch on the device, after every change */
function save() {
  keepPlace();
  keepStep();
  touched = true;
  if (looked) writeSketch();
}
/* the writing itself: the quick save now, the shelf a moment later */
function writeSketch() {
  const body = sketchBody(),
    code = pack();
  if (body === SAVED.body && HELD.quick) {
    /* only the open project moved. it goes with the sketch, unless another tab has written since */
    if (stampNow() === SAVED.t) setLS(LS.auto, code);
    return;
  }
  keepOtherTab();
  const t = Math.max(Date.now(), SAVED.t + 1);
  SAVED.body = body;
  SAVED.t = t;
  SEEN.add(t);
  HELD.quick = setLS(LS.auto, code) && setLS(LS.autoT, String(t));
  if (TABS) TABS.postMessage({ t, code });
  clearTimeout(saveT);
  if (HELD.quick) saveT = setTimeout(() => shelve(code, t), 400);
  else shelve(code, t);
}
/* the stamp of the quick save on this device, whoever wrote it */
const stampNow = () => +getLS(LS.autoT) || 0;
/* a promise that is not waited for longer than this. on some phones the shelf never answers at all */
const within = (ms, p) => Promise.race([p, new Promise((res) => setTimeout(() => res(false), ms))]);
/* the shelf's copy, and what to say when neither place took the sketch. a copy lying there that this tab never saw
   goes to Recover first */
function shelve(code, t) {
  clearTimeout(saveT);
  saveT = 0;
  markFitKeys();
  let unseen = null;
  const put = kvChange("state", "auto", (old) => {
    if (old && old.code && old.code !== code && !SEEN.has(old.t)) unseen = old;
    return { code, t };
  }).then((v) => {
    if (unseen) {
      SEEN.add(unseen.t);
      ringAdd(unseen.code, "from the device shelf");
      toast("a sketch this tab never saw was on the shelf: it is in Recover", 4200);
    }
    HELD.shelf = !!v;
    tellHeld();
    return !!v;
  });
  return within(6000, put).then((ok) => {
    if (ok) return true;
    HELD.shelf = false;
    tellHeld();
    return false;
  });
}
/* says it where he is looking when the device did not keep the sketch; quiet when it did */
function tellHeld() {
  const lost = !HELD.quick && !HELD.shelf;
  $("bMenu").classList.toggle("unsaved", lost);
  if (lost && Date.now() - HELD.told > 8000) {
    HELD.told = Date.now();
    toast("NOT saved: this browser has no room or blocks it. Menu, Copy track code keeps it", 5200);
  } else if (!lost && !HELD.quick && !HELD.toldFull) {
    HELD.toldFull = true;
    toast("the quick save is full, the sketch is kept on the device shelf", 3200);
  }
}
/* another tab saved something this tab never saw: it goes to Recover before anything is written over it */
function keepOtherTab() {
  const news = tabNews;
  tabNews = null;
  let code = news && news.t > SAVED.t ? news.code : null;
  const t = stampNow();
  if (!code && t > SAVED.t) code = getLS(LS.auto);
  if (!code) return;
  SAVED.t = Math.max(SAVED.t, t, news ? news.t : 0);
  SEEN.add(SAVED.t);
  ringAdd(code, "from the other tab");
  toast("the Scribe is open in another tab: its sketch is in Recover", 4200);
}
/* fingers and mouse buttons that are down right now */
const DOWN = new Set();
const typing = () => document.hasFocus() && !!document.activeElement && document.activeElement.matches("textarea");
/* is this tab in the middle of something that must not be swapped under his hands */
function tabBusy() {
  const hands = takeLive() || counting || live.size > 0 || DOWN.size > 0 || typing();
  return hands || playing || !$("sheet").classList.contains("hidden");
}
/* another tab saved: this one takes the newer sketch over, now or when it is free, and stays where it is */
function takeTabNews(n) {
  if (!n || !n.code || n.t <= SAVED.t) return;
  tabNews = n;
  if (tabBusy() || !looked) return;
  tabNews = null;
  const at = projIdx,
    place = readPlaceNow();
  try {
    adopt(unpack(n.code), null, at, true);
    restorePlace(place);
    renderStrip();
    paint();
  } catch (e) {
    return;
  }
  SAVED.body = sketchBody();
  SAVED.t = n.t;
  SEEN.add(n.t);
  HELD.quick = true;
  $("bMenu").classList.remove("unsaved");
}
/* he comes back to this tab: the phone may have had it asleep while another one saved, so both places are asked */
function lookAgain() {
  if (!looked) return;
  if (tabNews) takeTabNews(tabNews);
  if (stampNow() > SAVED.t) takeTabNews({ t: stampNow(), code: getLS(LS.auto) });
  kvGet("state", "auto").then((v) => v && takeTabNews(v));
  forgetFailed();
  if (layers.length) ensureLayers(true);
}
let BK = [];
/* the last backups, newest first */
function backups() {
  return BK;
}
/* reads the ring, adds to it and writes it back in one go, so two tabs never drop each other's backups */
function ringAdd(code, why, name, n) {
  if (name == null) {
    try {
      const o = unpack(code);
      name = o.name;
      n = o.projects[o.pi].st.layers.length;
    } catch (e) {
      return Promise.resolve(false);
    }
  }
  const entry = { t: Date.now(), n, name, code, why };
  const add = (list) => [entry, ...(Array.isArray(list) ? list : []).filter((b) => b.code !== code)].slice(0, RING);
  BK = add(BK);
  return kvChange("state", "backups", add).then((v) => {
    if (v) BK = v;
    return !!v;
  });
}
/* keeps a backup, unless it is the same as the last one (null). resolves true once the shelf has it */
function backupNow(label) {
  const code = pack();
  if (code === lastBackup) return null;
  return ringAdd(code, label || "save", fragName, layers.length).then((ok) => {
    if (ok) lastBackup = code;
    return ok;
  });
}
/* is there anything in the sketch: a layer in any project, or words in any notepad */
const anyWork = () =>
  allLayers().length > 0 || projects.some((p, i) => !!(i === projIdx ? notepad : (p.data || {}).notepad || "").trim());
let swapping = false;
/* before the whole sketch is swapped for another: the open one goes to Recover first, and only then the swap happens.
   if the device has no room for the backup, he is asked */
function keepBefore(label, go) {
  if (swapping) return; /* pressed twice while the backup is on its way: one press, one swap */
  const kept = anyWork() ? backupNow(label) : null;
  if (kept === null) {
    go();
    return;
  }
  swapping = true;
  within(2500, kept).then((ok) => {
    swapping = false;
    if (ok || confirm("There is no room to keep a backup of what is open now. Go on without one?")) go();
  });
}
/* Save now: saves, keeps a backup, and says what the device answered */
function saveNow() {
  if (!looked) {
    setTimeout(saveNow, 300); /* still opening */
    return;
  }
  save();
  const code = pack(),
    kept = backupNow("save now");
  shelve(code, SAVED.t).then((shelf) =>
    Promise.resolve(kept).then((bk) => {
      if (!shelf && !HELD.quick) {
        toast("NOT saved: this browser has no room or blocks it. Menu, Copy track code keeps it", 5200);
        return;
      }
      const n = layers.length + (layers.length === 1 ? " layer" : " layers");
      const more = kept === null ? "nothing new to back up" : bk ? "backup kept" : "no room for a backup";
      toast("saved \u00b7 " + n + " \u00b7 " + more);
    }),
  );
}
/* he is leaving the page: what this tab changed goes out now, and into Recover. a tab that changed nothing writes nothing */
function saveLeaving() {
  if (!touched) return;
  if (!looked) {
    /* the shelf has not answered yet: its copy is left alone, and the next opening is told to keep it */
    setLS(LS_EARLY, "1");
    setLS(LS.auto, pack());
    setLS(LS.autoT, String(Date.now()));
    return;
  }
  writeSketch();
  if (saveT) shelve(pack(), SAVED.t);
  backupNow("leaving");
}
let recoverList = []; /* the backups as the open sheet shows them; the real list can grow meanwhile */
/* the Recover sheet: the last backups */
function openRecover() {
  const ring = (recoverList = backups().slice());
  const when = (t) => {
    const d = new Date(t);
    return (
      d.toLocaleDateString(undefined, { day: "numeric", month: "short" }) +
      " " +
      d.toLocaleTimeString(undefined, { hour: "2-digit", minute: "2-digit" })
    );
  };
  sheet(
    '<h2>Recover</h2><p>The last saves on this device, newest first. Opening one replaces what is on screen (which gets a backup first). <button class="qm" data-help="recover" aria-label="What recover is">?</button></p>' +
      (ring.length
        ? ring
            .map(
              (b, i) =>
                '<div class="slot"><span class="sn">' +
                esc(b.name || "sketch") +
                " \u00b7 " +
                b.n +
                (b.n === 1 ? " layer" : " layers") +
                '<br><span class="lbl">' +
                when(b.t) +
                " \u00b7 " +
                esc(b.why || "") +
                "</span></span>" +
                '<button class="mini" data-recover="' +
                i +
                '">open</button></div>',
            )
            .join("")
        : "<p>No backups yet. Save now makes one.</p>") +
      '<button class="big ghost" data-m="menu" style="margin-top:12px">Back to menu</button>',
  );
}
/* a list of saved sketches that could not be read is kept here, untouched */
const LS_SLOTS_UNREAD = "scribe.v6.slots.unread";
/* the sketches saved by name */
const slots = () => {
  const raw = getLS(LS.slots);
  try {
    const s = JSON.parse(raw || "{}");
    if (s && typeof s === "object" && !Array.isArray(s)) return s;
  } catch (e) {}
  setLS(LS_SLOTS_UNREAD, raw);
  return {};
};
/* MIDI: which channel each sound goes on */
function chanMap(list) {
  const used = [...new Set(list.map((e) => e.inst))],
    m = {};
  let n = 0;
  used.forEach((id) => {
    if (id === "drums") {
      m[id] = 9;
      return;
    }
    m[id] = DB.MIDI_CH[n % DB.MIDI_CH.length];
    n++;
  });
  Object.defineProperty(m, "_over", { value: Math.max(0, n - DB.MIDI_CH.length), enumerable: false });
  return m;
}
/* one track per layer that sounds, for everything that is written down */
function layerTracks() {
  /* one track per layer that has sound. loops arrive already unrolled by mix(). */
  const mx = activeMix(),
    out = [];
  layers.forEach((l, i) => {
    const ev = mx.filter((e) => e.lay === l.id);
    if (!ev.length) return;
    out.push({ l, i, name: IN(l.inst).n + " " + (i + 1), ev });
  });
  return out;
}
/* the MIDI file, as bytes */
function midiBytes() {
  const tick = (ms) => Math.round((((ms / 1000) * bpm) / 60) * DB.PPQ);
  const vlq = (n) => {
    let b = [n & 0x7f];
    n >>= 7;
    while (n) {
      b.unshift((n & 0x7f) | 0x80);
      n >>= 7;
    }
    return b;
  };
  const meta = (type, bytes) => [...vlq(0), 0xff, type, ...vlq(bytes.length), ...bytes];
  const text = (s) =>
    meta(
      0x03,
      [...unescape(encodeURIComponent(s))].map((c) => c.charCodeAt(0) & 255),
    );
  const chunk = (trk) => {
    trk.push(...vlq(0), 0xff, 0x2f, 0x00);
    const L = trk.length;
    const o = [0x4d, 0x54, 0x72, 0x6b, (L >> 24) & 255, (L >> 16) & 255, (L >> 8) & 255, L & 255];
    for (let i = 0; i < L; i++) o.push(trk[i]);
    return o;
  };
  const CH = chanMap(activeMix()),
    tr = layerTracks(),
    us = Math.round(60000000 / bpm);
  const t0 = [
    ...text(fragName),
    ...vlq(0),
    0xff,
    0x51,
    0x03,
    (us >> 16) & 255,
    (us >> 8) & 255,
    us & 255,
    ...vlq(0),
    0xff,
    0x58,
    0x04,
    4,
    2,
    24,
    8,
  ];
  const tracks = [chunk(t0)];
  tr.forEach((t) => {
    const ch = CH[t.l.inst],
      list = [],
      trk = [...text(t.name)];
    if (t.l.inst !== "drums") trk.push(...vlq(0), 0xc0 | ch, IN(t.l.inst).pg);
    t.ev.forEach((e) => {
      const n = e.pad ? (DB.PADS.find((p) => p.id === e.pad) || {}).m || 36 : e.midi;
      list.push({ t: tick(e.start), d: [0x90 | ch, n & 127, 100] });
      list.push({ t: tick(e.start + e.dur), d: [0x80 | ch, n & 127, 0] });
    });
    list.sort((a, b) => a.t - b.t || (a.d[0] & 0xf0) - (b.d[0] & 0xf0));
    let last = 0;
    list.forEach((ev) => {
      trk.push(...vlq(ev.t - last), ...ev.d);
      last = ev.t;
    });
    tracks.push(chunk(trk));
  });
  const nt = tracks.length,
    out = [0x4d, 0x54, 0x68, 0x64, 0, 0, 0, 6, 0, 1, (nt >> 8) & 255, nt & 255, (DB.PPQ >> 8) & 255, DB.PPQ & 255];
  tracks.forEach((t) => {
    for (let i = 0; i < t.length; i++) out.push(t[i]);
  });
  return new Uint8Array(out);
}

/* start.js calls this: fingers that are down, and news from another tab */
function wireTabs() {
  document.addEventListener("pointerdown", (e) => DOWN.add(e.pointerId), true);
  ["pointerup", "pointercancel"].forEach((n) => window.addEventListener(n, (e) => DOWN.delete(e.pointerId), true));
  window.addEventListener("blur", () => DOWN.clear());
  window.addEventListener("pageshow", (e) => e.persisted && lookAgain());
  if (TABS) TABS.onmessage = (e) => takeTabNews(e.data);
  window.addEventListener("storage", (e) => {
    if (e.key === LS.autoT) takeTabNews({ t: stampNow(), code: getLS(LS.auto) });
  });
}

/* start.js calls this: reads the backups, and saves when the page is put away */
function wireBackups() {
  kvGet("state", "backups").then((v) => {
    if (Array.isArray(v) && v.length) BK = BK.length ? BK : v;
    else {
      try {
        const old = JSON.parse(getLS(LS.backups) || "[]");
        if (Array.isArray(old) && old.length) {
          BK = old;
          kvPut("state", "backups", BK);
        }
      } catch (e) {}
    }
    try {
      localStorage.removeItem(LS.backups);
    } catch (e) {}
    if (!lastBackup) lastBackup = (BK[0] || {}).code || "";
  });
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "hidden") saveLeaving();
    else lookAgain();
  });
  window.addEventListener("pagehide", saveLeaving);
  setInterval(() => {
    if (layers.length && touched) backupNow("every few minutes");
  }, 5 * 60000);
}

/* start.js calls this: the Recover sheet */
function wireRecover() {
  $("sheetIn").addEventListener("click", (e) => {
    const r = e.target.closest("[data-recover]");
    if (!r) return;
    const b = recoverList[+r.dataset.recover];
    if (!b) return;
    try {
      const next = unpack(b.code);
      keepBefore("before recover", () => {
        adopt(next, "recovered");
        closeSheet();
      });
    } catch (err) {
      toast("that backup will not read");
    }
  });
}

/* the last line, so a file cut short never says it */
window.SCRIBE_FILES.arrived("saving", "1.3.1c");
