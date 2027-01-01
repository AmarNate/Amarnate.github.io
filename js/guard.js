"use strict";
/* The Scribe · guard.js: the cloth gives way when frames run short while something plays */

/* =========================== THE GUARD ================================== */
/* while the Scribe plays or records, the guard counts frames a second. Two counts in a row under the budget and the cloth in
   the background steps down: first it is drawn coarser, and if that wasn't enough it holds still for the rest of the visit.
   Nothing else ever steps down. The budget is the statute's: 50 frames a second on a computer, 28 on the phone. (α1.3.1; α1.5: it was the glass) */
const GUARD = { pc: 50, phone: 28, low: 0, done: false };
/* one count: a second of frames, only while something is playing and the page can be seen */
function guardWatch() {
  if (GUARD.done || document.hidden || !(playing || recording)) {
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
/* what a count means: under the budget twice in a row, the cloth gives way one step */
function guardJudge(fps) {
  if (document.hidden || !(playing || recording)) {
    GUARD.low = 0;
    return;
  }
  GUARD.low = fps < (isDesk() ? GUARD.pc : GUARD.phone) ? GUARD.low + 1 : 0;
  if (GUARD.low < 2) return;
  GUARD.low = 0;
  GUARD.done = !fieldEases();
  if (FIELD.rests && !GUARD.done) toast("this device was falling behind, so the background holds still");
}

/* start.js calls this: counts frames while it plays */
function wireGuard() {
  setInterval(guardWatch, 1500);
}

/* the last line, so a file cut short never says it */
window.SCRIBE_FILES.arrived("guard", "1.5");
