"use strict";
/* The Scribe · downloads.js: download all sounds, and another go for one that failed */

/* =========================== PACK LOADING ============================== */
/* α1.3.1b: a sound that could not download gets another go: when the network is back, when he comes back to the app, or
   when it is picked again twenty seconds later. never in the middle of play. it used to stay on the rough stand-in until
   the app was opened again. */
function forgetFailed(now, only) {
  Object.keys(PACKS).forEach((id) => {
    const r = PACKS[id];
    if (only && id !== only) return;
    if (r.state === "failed" && (now || Date.now() - r.failedAt > 20000)) delete PACKS[id];
  });
}
/* gets one sound ready, from the device or from the network, and says so while it does */
function ensure(id, quiet) {
  const I = IN(id);
  if (!I || !I.sf) return Promise.resolve(false);
  forgetFailed(false, id);
  if (packState(id) === "ready") return Promise.resolve(true);
  if (packState(id) === "failed") {
    if (!quiet) toast(I.n + " could not download, using a rough stand-in");
    return Promise.resolve(false);
  }
  $("nSub").textContent = "getting " + I.n.toLowerCase() + "\u2026";
  return loadPack(id, (r) => {
    if (r.state === "loading" && r.total)
      $("nSub").textContent = "getting " + I.n.toLowerCase() + " " + Math.round((r.n / r.total) * 100) + "%";
  }).then((ok) => {
    $("nSub").textContent = IN(inst).n;
    if (id === inst) markRange();
    if (!quiet) toast(ok ? I.n.toLowerCase() + " ready" : I.n.toLowerCase() + " failed, rough stand-in for now");
    return ok;
  });
}
/* download all = put every sound on the shelf. nothing is decoded here: a
   sound is decoded the first time a layer or the keyboard needs it. one at a
   time, with a running count in the readout, and the view stays where it is. */
let loadingAll = false;
/* download all sounds */
function loadAll() {
  if (loadingAll) {
    toast("already downloading");
    return;
  }
  const ids = DB.IDS.filter((i) => IN(i).sf && !packKept(i) && packState(i) !== "ready");
  if (!ids.length) {
    toast("every sound is already on this device");
    return;
  }
  let i = 0,
    failed = 0;
  loadingAll = true;
  toast("keeping " + ids.length + " sounds on this device");
  const sub = $("nSub");
  const next = () => {
    if (i >= ids.length) {
      loadingAll = false;
      sub.textContent = IN(inst).n;
      toast(
        failed
          ? "done · " + failed + " didn't make it onto this device, they will try again later"
          : "all " + DB.IDS.filter((x) => IN(x).sf).length + " sounds are on this device",
      );
      return;
    }
    const id = ids[i++],
      I = IN(id);
    sub.textContent = "keeping " + I.n.toLowerCase() + " · " + i + " of " + ids.length;
    fetchRaw(I, (p) => {
      sub.textContent =
        "keeping " + I.n.toLowerCase() + " " + Math.round((p.n / p.total) * 100) + "% · " + i + " of " + ids.length;
    })
      .then((raw) => raw && PUTS[sfKey(I)])
      .then((kept) => {
        if (!kept) failed++;
        next();
      });
  };
  next();
}

/* start.js calls this: another go at a sound when the network is back */
function wireDownloads() {
  window.addEventListener("online", () => {
    forgetFailed(true);
    if (layers.length) ensureLayers(true);
    ensure(inst, true);
  });
}

/* the last line, so a file cut short never says it */
window.SCRIBE_FILES.arrived("downloads", "1.5");
