"use strict";
/* The Scribe · start.js: what happens when the page opens. the only file that does anything by itself */

/* α1.3.1c: the Scribe comes in files. None of them does anything while it loads: they only say how things are done. This one
   starts it all in one go, in the order the single file had, so no tap, closing page or other tab can land on half a Scribe.
   And with a file missing nothing starts at all, so nothing that was made can be written over. */
if (!window.SCRIBE_FILES.allHere("1.5"))
  throw new Error("a file of the Scribe did not arrive, or is from another version, so nothing was started");
wireUndo();
wireShelf();
wireField();
wireStrip();
wireKeys();
wireTyping();
wireOctave();
wireViews();
wireSongPage();
wireParts();
wireFaders();
wirePanel();
wireTransport();
wireHum();
wireSing();
wireFolding();
wireSheet();
wireHelp();
wireSoundPicker();
wireSound();
wireFind();
wireDownloads();
wireProjects();
wireTabs();
wireBackups();
wireRecover();
wireWriteDown();
wireMidiIn();
wireTell();
wireMenu();
wireTrackCode();
wireTour();
wireVoiceFile();
wireGuide();
wireGuard();

/* =========================== INIT ====================================== */
const standalone = () => window.matchMedia("(display-mode:standalone)").matches || window.navigator.standalone === true;
/* makes room for the browser's own bars on the phone */
function fitChrome() {
  const vv = window.visualViewport;
  if (!vv || standalone()) {
    document.documentElement.style.setProperty("--chrome-t", "0px");
    document.documentElement.style.setProperty("--chrome-b", "0px");
    return;
  }
  const top = Math.max(0, Math.round(vv.offsetTop));
  const bot = Math.max(0, Math.round(window.innerHeight - (vv.height + vv.offsetTop)));
  document.documentElement.style.setProperty("--chrome-t", top + "px");
  document.documentElement.style.setProperty("--chrome-b", bot + "px");
}
fitChrome();
if (window.visualViewport) {
  window.visualViewport.addEventListener("resize", fitChrome);
  window.visualViewport.addEventListener("scroll", fitChrome);
}
let reT;
window.addEventListener("resize", () => {
  clearTimeout(reT);
  reT = setTimeout(() => {
    fitChrome();
    kbFold();
    buildKB();
    renderStrip();
    if (view === "layers" || view === "shape") drawScope();
  }, 140);
});
window.addEventListener("orientationchange", () =>
  setTimeout(() => {
    fitChrome();
    buildKB();
  }, 220),
);
document.addEventListener(
  "pointerdown",
  () => {
    if (ctx && ctx.state === "suspended") ctx.resume();
  },
  { passive: true },
);
document.addEventListener("visibilitychange", () => {
  if (document.visibilityState === "visible" && ctx && ctx.state === "suspended") ctx.resume();
});
document.addEventListener("gesturestart", (e) => e.preventDefault());
try {
  const c = JSON.parse(getLS(LS.col) || "null");
  if (c && typeof c === "object") collapsed = { ...collapsed, ...c };
} catch (e) {}
if (getLS(LS.click) === "0") clickOn = false;
if (getLS(LS.bars) === "0") barSnap = false;
{
  const z = parseInt(getLS(LS.zoom));
  if ([24, 36, 48, 72, 96, 144, 192].includes(z)) songBW = z;
}
{
  const cv = parseFloat(getLS(LS.clickVol)),
    mv = parseFloat(getLS(LS.vol));
  if (isFinite(cv)) clickVol = Math.min(1, Math.max(0, cv));
  if (isFinite(mv)) vol = Math.min(1, Math.max(0, mv));
}
if (getLS(LS.fitkeys) === "0") fitKeys = false;
/* the app opens: the quick save first, because it is there at once */
function openQuick() {
  const saved = getLS(LS.auto);
  if (!saved) return null;
  try {
    adopt(unpack(saved), "restored", null, true);
    SAVED.body = sketchBody();
    SAVED.t = stampNow();
    SEEN.add(SAVED.t);
    openedAt = SAVED.t;
    return "read";
  } catch (e) {
    /* set aside, and proven to be there, before anything can be written over it */
    if (!setLS(LS_UNREAD, saved) || getLS(LS_UNREAD) !== saved) kvPut("state", "unread", saved);
    return "unread";
  }
}
let shelfRead = false,
  openedAt = 0; /* the stamp of the quick save the app opened with */
/* then the shelf. it wins when it is newer (the quick save was full), when the phone cleared the quick save, and when
   the quick save could not be read. if he has already changed something, is in the middle of a take, or left too early
   last time, the shelf's copy goes to Recover instead. only after this is anything written. */
function openShelf(quick, v) {
  if (shelfRead) return;
  shelfRead = true;
  const early = getLS(LS_EARLY) === "1",
    wins = v && v.code && (quick !== "read" || v.t > openedAt);
  let brought = false;
  if (v) SEEN.add(v.t);
  if (wins && !touched && !takeLive() && !counting) brought = bringBack(v, quick);
  else if (v && v.code && (wins || early) && v.code !== getLS(LS.auto)) {
    ringAdd(v.code, "from the device shelf");
    toast("the device shelf had another copy: it is in Recover", 4200);
  }
  if (early) localStorage.removeItem(LS_EARLY);
  if (quick === "unread" && !brought)
    toast("the last save could not be read. It is set aside; Recover has the ones before it", 6000);
  looked = true;
  if (touched) writeSketch();
  setTimeout(sweepHums, 9000);
}
/* the shelf's copy becomes the sketch */
function bringBack(v, quick) {
  let o = null;
  try {
    o = unpack(v.code);
  } catch (e) {
    return false;
  }
  if (quick === "read" && layers.length) backupNow("the older quick save");
  const place = readPlaceNow();
  adopt(
    o,
    quick === "unread" ? "the last save could not be read, this is the shelf's copy" : "brought back",
    null,
    true,
  );
  restorePlace(place);
  renderStrip();
  paint();
  SAVED.body = sketchBody();
  SAVED.t = v.t;
  HELD.quick = setLS(LS.auto, v.code) && setLS(LS.autoT, String(v.t));
  return true;
}
/* four seconds and no word from the shelf: saving starts without it. its answer still counts when it comes */
function openWithoutShelf() {
  if (looked) return;
  looked = true;
  if (touched) writeSketch();
}
/* the hums no sketch, backup or saved sketch knows any more go off the shelf, ninety days after they were made (a track
   code kept somewhere else may still ask for one). they used to go the moment a layer was deleted, so undo brought the
   layer back without its hum. (α1.3.1b) */
async function sweepHums() {
  const known = new Set(),
    codes = [...BK.map((b) => b.code), ...Object.values(slots()).map((s) => s && s.code)].filter(Boolean);
  const note = (list) => list.forEach((l) => humKeys(l).forEach((k) => known.add(k)));
  note(allLayers());
  [...hist, ...future].forEach((h) => note(JSON.parse(h.c).layers));
  try {
    codes.forEach((c) => unpack(c).projects.forEach((p) => note(p.st.layers)));
  } catch (e) {
    return; /* one that cannot be read may know a hum: nothing is thrown away */
  }
  if (getLS(LS_UNREAD) || getLS(LS_SLOTS_UNREAD)) return;
  for (const k of await kvKeys("hums")) {
    if (known.has(k)) continue;
    const h = await kvGet("hums", k);
    if (h && h.t && Date.now() - h.t > 90 * 86400000) await kvDel("hums", k);
  }
}
/* the keys of every hum a layer holds, its other takes included */
const humKeys = (l) =>
  [l.hum, l.aud, ...(l.takes || []).flatMap((t) => [t.hum, t.aud])].filter(Boolean).map((h) => h.k);
const placeSaved = readPlace();
clearSteps();
const quickSave = openQuick();
renderStrip();
const placeView = restorePlace(placeSaved);
buildKB();
applyCollapse();
setView(placeView || "layers");
renderStrip();
if (placeView) ensure(inst, true);
showNote((octave + 1) * 12, null);
/* 0.26: the tour replaces the eight lines on a first visit, and shows once to anyone who had 0.25 */
if (!getLS(LS.tour)) {
  setTimeout(() => {
    if (!tour.on && $("sheet").classList.contains("hidden")) startTour(0);
  }, 700);
  setLS(LS.seen, "1");
}
/* the shelf answers a moment later. a browser that never answers (it happens on phones) does not hold saving up */
kvGet("state", "auto").then((v) => openShelf(quickSave, v));
setTimeout(openWithoutShelf, 4000);
/* α1.5: was it closed in the middle of a take? what was sung comes back. asked twice, because another tab may be singing now */
setTimeout(micRescue, 1200);
setTimeout(micRescue, 11000);
setInterval(() => {
  if (tabNews && !tabBusy()) takeTabNews(tabNews);
}, 1000);

/* α1.5: as a home-screen app it opens without a network too. only where the site is a real one */
if ("serviceWorker" in navigator && location.protocol === "https:")
  navigator.serviceWorker.register("sw.js").catch(() => {});

/* everything is running */
window.SCRIBE_FILES.started();
