"use strict";
/* The Scribe · guard.js: the glass goes flat when frames run short while playing */

/* =========================== THE GUARD ================================== */
/* α1.3.1: the glass costs frames on a device that draws without a graphics card. While the Scribe plays or
   records, the guard counts frames a second. Two counts in a row under the budget and the glass goes flat
   (its rim stops reading the field behind it) for the rest of the visit. Nothing else ever steps down.
   The budget is the statute's: 50 frames a second on a computer, 28 on the phone. */
const GUARD = { pc: 50, phone: 28, low: 0, flat: false };
/* one count: a second of frames, only while something is playing and the page can be seen */
function guardWatch() {
  if (GUARD.flat || document.hidden || !(playing || recording)) {
    GUARD.low = 0;
    return;
  }
  const t0 = performance.now();
  let frames = 0;
  const tick = (now) => {
    frames++;
    if (now - t0 < 1000) requestAnimationFrame(tick);
    else guardJudge((frames * 1000) / (now - t0));
  };
  requestAnimationFrame(tick);
}
/* what a count means: under the budget twice in a row, the glass goes flat and says so once */
function guardJudge(fps) {
  if (document.hidden || !(playing || recording)) {
    GUARD.low = 0;
    return;
  }
  GUARD.low = fps < (isDesk() ? GUARD.pc : GUARD.phone) ? GUARD.low + 1 : 0;
  if (GUARD.low < 2) return;
  GUARD.flat = true;
  document.body.classList.add("glass-flat");
  toast("frames ran short \u00b7 the glass went flat");
}

/* start.js calls this: counts frames while it plays */
function wireGuard() {
  setInterval(guardWatch, 1500);
}

/* the last line, so a file cut short never says it */
window.SCRIBE_FILES.arrived("guard", "1.3.1c");
