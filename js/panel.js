"use strict";
/* The Scribe · panel.js: which screen is open, and drawing it */

/* =========================== SCREENS ====================================
   Layers is the strings; tapping one opens it, and then its two sides (Layer and Shape) stand in front of them. Song and Notes are
   the other two. on a computer the strings stay on the left and the open layer stands beside them. */
let layOpen = false;
/* opens a screen */
function setView(v) {
  view = v;
  kbFold();
  showWhat();
  paint();
  if (!isDesk()) buildKB();
}
/* tells the page what is in front: the strings, the tools of a layer, the song or the notepad */
function showWhat() {
  const tools = view === "shape" || (view === "layers" && layOpen && !!layOf(selL));
  document.body.dataset.show = view === "song" || view === "notes" ? view : tools ? "tools" : "list";
  [...$("seg").children].forEach((b) => b.classList.toggle("on", b.dataset.v === (view === "shape" ? "layers" : view)));
}
/* back to the strings */
function toList() {
  layOpen = false;
  setPick(-1);
  setView("layers");
  renderStrip();
}
const PAINTERS = {
  layers: () => paintLayers(),
  shape: () => paintShape(),
  song: () => paintSong(),
  notes: () => paintNotes(),
};
/* draws the work panel for the screen that is open, keeping its scroll */
function paint() {
  const el = $("panel"),
    old = el.querySelector(".panel-rest"),
    oldTl = $("tl");
  if (old && paintedView) panelScroll[paintedView] = old.scrollTop;
  if (oldTl) {
    panelScroll.tlX = oldTl.scrollLeft;
    panelScroll.tlY = oldTl.scrollTop;
  }
  showWhat();
  el.dataset.view = view;
  roomList = [];
  el.innerHTML = PAINTERS[view]();
  if (view === "notes") $("np").value = notepad;
  if (view === "shape") syncSliders();
  if (view === "layers" || view === "shape") {
    drawScope();
    bindScopeDrag();
  }
  if (view === "song") {
    bindSong();
    drawWeaves(null);
  }
  if (playing) scopeOn();
  const tl = $("tl"),
    nu = el.querySelector(".panel-rest");
  if (tl) {
    tl.scrollLeft = panelScroll.tlX || 0;
    tl.scrollTop = panelScroll.tlY || 0;
  }
  if (nu) nu.scrollTop = panelScroll[view] || 0;
  lightFaders(el);
  paintedView = view;
  keepPlace();
}

/* start.js calls this: Layers, Song, Notes, and the two sides of an open layer */
function wireViews() {
  document.addEventListener("click", (e) => {
    const b = e.target.closest("#seg [data-v], .sides [data-v]");
    if (!b) return;
    /* Layers again, while a layer is open: back to the strings */
    if (b.parentNode.id === "seg" && b.dataset.v === "layers") toList();
    else setView(b.dataset.v);
  });
}

/* the last line, so a file cut short never says it */
window.SCRIBE_FILES.arrived("panel", "1.5");
