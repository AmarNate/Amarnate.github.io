"use strict";
/* The Scribe · panel.js: the work panel: which view is open, and drawing it */

/* =========================== PANELS ==================================== */
function setView(v) {
  document.body.classList.toggle("song-view", v === "song");
  document.body.classList.toggle("tool-view", v === "layers" || v === "shape");
  view = v;
  kbFold();
  [...$("seg").children].forEach((b) => b.classList.toggle("on", b.dataset.v === v));
  paint();
  if (!isDesk()) buildKB();
}
/* draws the work panel for the view that is open, keeping its scroll */
function paint() {
  const el = $("panel");
  bandSeq = 0;
  const old = el.querySelector(".panel-rest");
  if (old && paintedView) panelScroll[paintedView] = old.scrollTop;
  const oldTl = $("tl");
  if (oldTl) {
    panelScroll.tlX = oldTl.scrollLeft;
    panelScroll.tlY = oldTl.scrollTop;
  }
  el.dataset.view = view;
  if (view === "layers") el.innerHTML = paintLayers();
  else if (view === "shape") el.innerHTML = paintShape();
  else if (view === "song") el.innerHTML = paintSong();
  else el.innerHTML = paintNotes();
  if (view === "notes") {
    const t = $("np");
    if (t) t.value = notepad;
  }
  if (view === "shape") syncSliders();
  if (view === "layers" || view === "shape") {
    drawScope();
    bindScopeDrag();
    if (playing) scopeOn();
  }
  if (view === "song") {
    bindSong();
    if (playing) scopeOn();
    const tl = $("tl");
    if (tl) {
      if (panelScroll.tlX) tl.scrollLeft = panelScroll.tlX;
      if (panelScroll.tlY) tl.scrollTop = panelScroll.tlY;
    }
  }
  const nu = el.querySelector(".panel-rest");
  if (nu) nu.scrollTop = panelScroll[view] || 0;
  lightFaders(el);
  paintedView = view;
  keepPlace();
}

/* start.js calls this: Layers, Shape, Notes, Song */
function wireViews() {
  $("seg").onclick = (e) => {
    const b = e.target.closest("[data-v]");
    if (b) setView(b.dataset.v);
  };
}

/* the last line, so a file cut short never says it */
window.SCRIBE_FILES.arrived("panel", "1.3.1c");
