"use strict";
/* The Scribe · takes.js: another take, keep adding */

/* =========================== TAKES ====================================== */
/* a layer keeps every take. l.takes holds the ones you are not hearing, in
   order of birth; l.take is the number of the live one. switching swaps the
   notes, the trim and the hum in and out; the shape and the sound stay. */
/* 0.23.1: the take you are on goes back into its own place among the others and
   the new one is born at the end. it used to be pushed to the end, so after
   switching back to take 1 and recording again, take 1 became take 2. */
function stashTake(l) {
  l.takes = allTakes(l).map((x) => ({ ev: x.ev, ti: x.ti, to: x.to, hum: x.hum || null }));
  l.take = l.takes.length;
}
/* a layer's takes, the one in use included, in the order they were made */
function allTakes(l) {
  const all = (l.takes || []).slice();
  all.splice(l.take | 0, 0, {
    ev: l.ev,
    ti: l.trimIn || 0,
    to: l.trimOut == null ? null : l.trimOut,
    hum: l.hum || null,
    live: true,
  });
  return all;
}
/* puts a layer on one of its takes and keeps the others */
function setTakes(l, all, k) {
  const t = all[k];
  l.ev = t.ev;
  l.trimIn = t.ti;
  l.trimOut = t.to;
  l.hum = t.hum || null;
  l.takes = all.filter((x, i) => i !== k).map((x) => ({ ev: x.ev, ti: x.ti, to: x.to, hum: x.hum || null }));
  l.take = k;
  selN = -1;
  selNs = [];
}
/* picks another take */
function switchTake(l, k) {
  const all = allTakes(l);
  if (k < 0 || k >= all.length || k === (l.take | 0)) return;
  setTakes(l, all, k);
}
/* throws a take away */
function dropTake(l, k) {
  const all = allTakes(l);
  if (all.length < 2 || k < 0 || k >= all.length) return;
  all.splice(k, 1);
  const cur = l.take | 0,
    nk = k < cur ? cur - 1 : k === cur ? Math.min(cur, all.length - 1) : cur;
  setTakes(l, all, nk);
}
/* the row of take chips */
function takeChips(l) {
  if (!l.takes || !l.takes.length) return "";
  const all = allTakes(l),
    cur = l.take | 0;
  return (
    '<div class="lbl mh" style="display:flex;align-items:center;gap:6px"><span style="flex:1">Takes</span><button class="qm" data-help="takes" aria-label="What takes are">?</button></div><div class="takes">' +
    all
      .map(
        (t, k) =>
          '<button class="btn sm' +
          (k === cur ? " on" : "") +
          '" data-take="' +
          k +
          '">take ' +
          (k + 1) +
          " \u00b7 " +
          t.ev.length +
          (t.hum ? " \u00b7 hum" : "") +
          "</button>",
      )
      .join("") +
    '<button class="btn sm dan" data-droptake="' +
    cur +
    '">drop this take</button></div>'
  );
}

/* the last line, so a file cut short never says it */
window.SCRIBE_FILES.arrived("takes", "1.3.1c");
