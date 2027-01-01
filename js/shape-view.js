"use strict";
/* The Scribe · shape-view.js: the Shape view, the notepad, and the stack of stamps */

/* draws the Shape view */
function paintShape() {
  const l = layers.find((x) => x.id === selL);
  const notes = l ? picked(l) : [];
  const target = notes.length
    ? notes.length === 1
      ? "Just this note"
      : "Just these " + notes.length + " notes"
    : l
      ? "Every note in " + IN(l.inst).n
      : "The keyboard: " + IN(inst).n;
  return (
    (l ? scopeRail(l) : "") +
    '<div class="panel-rest"><div style="display:flex;align-items:center;gap:7px;margin-bottom:8px">' +
    '<span class="lbl" style="flex:1">' +
    esc(target) +
    "</span>" +
    '<button class="qm" data-help="dressNotes" aria-label="What the sliders change">?</button></div>' +
    (l && notes.length
      ? foldBox("touch", "Touches for this note", touchStrip(l))
      : l && l.ev.length
        ? '<p class="note">Tap a note in the picture to give just that note a touch (vibrato, swell, bend) or its own shape.</p>'
        : "") +
    (l
      ? '<div class="sl"><div class="st"><span>Layer volume</span><span class="sv" id="svLayVol">' +
        Math.round(layVol(l) * 100) +
        "%</span>" +
        '<button class="qm" data-help="layVol" aria-label="What layer volume does">?</button></div>' +
        '<input type="range" min="0" max="100" step="1" id="layVol" value="' +
        Math.round(layVol(l) * 100) +
        '" aria-label="Layer volume"></div>'
      : "") +
    stackBox() +
    DB.SHAPE_GROUPS.map((g, i) => {
      const id = ["start", "stay", "space", "colour", "machine"][i] || "g" + i;
      const sl = g.ids.map((k) => DB.SLIDERS.find((s) => s.k === k)).filter(Boolean);
      return foldBox(
        id,
        g.n,
        '<div class="glass">' +
          sl
            .map(
              (s) =>
                '<div class="sl">' +
                '<div class="st"><span>' +
                esc(s.n) +
                "</span>" +
                '<span class="sv" id="sv_' +
                s.k +
                '"></span>' +
                '<button class="qm" data-help="' +
                s.h +
                '" aria-label="What ' +
                esc(s.n) +
                ' does">?</button></div>' +
                '<input type="range" min="0" max="100" step="1" id="sk_' +
                s.k +
                '" data-k="' +
                s.k +
                '" ' +
                'aria-label="' +
                esc(s.n) +
                '"></div>',
            )
            .join("") +
          "</div>",
      );
    }).join("") +
    '<div class="row" style="margin-top:6px"><button class="btn sm go" data-act="hearit">' +
    (l && picked(l).length
      ? picked(l).length === 1
        ? "Hear this note"
        : "Hear these notes"
      : l && l.ev.length
        ? "Hear the layer like this"
        : "Hear it") +
    "</button>" +
    (l && picked(l).length ? '<button class="btn sm" data-act="undress">back to the layer\'s shape</button>' : "") +
    "</div></div>"
  );
}
/* draws the Notes view: the notepad */
function paintNotes() {
  return (
    '<div class="panel-rest"><div style="display:flex;align-items:center;gap:7px;margin-bottom:7px">' +
    '<span class="lbl" style="flex:1">Notepad</span>' +
    '<button class="qm" data-help="notes" aria-label="What the notepad is">?</button></div>' +
    '<textarea id="np" spellcheck="false" autocapitalize="off" autocorrect="off" ' +
    'aria-label="Notepad" placeholder="TaTaTaTaTaTaTaTa&#10;M&mdash; M-m-m- &mdash;&#10;M&ndash;M&ndash; M^&mdash;M^__&#10;. .. .. ...."></textarea>' +
    '<p style="font-size:13px;color:var(--dim);margin:8px 2px 0">Your own shorthand. Saved with everything else, and it rides along in the track code.</p></div>'
  );
}
/* the shape the sliders are showing: the picked note's, or the layer's */
function curShape() {
  const l = layers.find((x) => x.id === selL);
  const notes = l ? picked(l) : [];
  if (notes.length) return noteSh(l, notes[0]);
  return l ? l.sh : shape;
}
/* ---- α1.2: the stamp stack ----------------------------------------------------
   a shape carries two extra keys: st = the stamps on it, in order (indexes into
   STAMPS), and you = the sliders you moved by hand. The slider values themselves
   stay plain keys, so the audio never learned anything new. Rules he set:
   stamps in order, later wins on a shared slider; a slider you move is yours until
   a later stamp sets it; x takes a stamp off and its values fall back to whatever
   is left under them; "As it is" clears the whole stack. */
const cloneSh = (sh) => ({ ...sh, st: (sh.st || []).slice(), you: { ...(sh.you || {}) } });
/* works a shape out again from its stamps, in order, with your own slider moves on top */
function restack(sh) {
  const st = (sh.st || []).filter((i) => STAMPS[i]),
    you = sh.you || {};
  const out = { ...DB.SHAPE0 };
  st.forEach((i) => Object.assign(out, STAMPS[i].s));
  Object.assign(out, you);
  out.st = st;
  out.you = { ...you };
  return out;
}
/* puts a stamp on the stack */
function stampOn(sh, i) {
  sh = cloneSh(sh);
  if (!STAMPS[i] || i === 0) {
    sh.st = [];
    sh.you = {};
    return restack(sh);
  }
  sh.st = sh.st.filter((x) => x !== i);
  sh.st.push(i);
  Object.keys(STAMPS[i].s).forEach((k) => {
    delete sh.you[k];
  });
  return restack(sh);
}
/* takes one stamp off the stack */
function stampOff(sh, pos) {
  sh = cloneSh(sh);
  sh.st.splice(pos, 1);
  return restack(sh);
}
/* a slider moved by hand: it wins over the stamps */
function stampSet(sh, k, v) {
  sh = cloneSh(sh);
  sh[k] = v;
  sh.you[k] = v;
  return sh;
}
/* who set a value: 0 = nobody (rest), -1 = you, n = the n-th stamp on the stack (1-based) */
function shOwner(sh, k) {
  if (sh.you && sh.you[k] != null) return -1;
  const st = sh.st || [];
  for (let p = st.length - 1; p >= 0; p--) {
    const S = STAMPS[st[p]];
    if (S && S.s[k] != null) return p + 1;
  }
  return 0;
}
/* changes the shape of the picked notes, or of the layer when none is picked */
function withShape(fn) {
  const l = layers.find((x) => x.id === selL);
  const notes = l ? picked(l) : [];
  if (notes.length) {
    notes.forEach((e) => {
      e.sh = fn(noteSh(l, e));
    });
    return;
  }
  if (l) l.sh = fn(l.sh);
  else shape = fn(shape);
}
/* one shape slider set */
function setShape(k, v) {
  withShape((sh) => stampSet(sh, k, v));
}
/* moves the shape sliders to where the shape is */
function syncSliders() {
  const s = curShape();
  DB.SLIDERS.forEach((d) => {
    const el = $("sk_" + d.k);
    if (!el) return;
    el.value = Math.round((s[d.k] || 0) * 100);
    const v = s[d.k] || 0,
      o = shOwner(s, d.k);
    $("sv_" + d.k).innerHTML =
      (v <= 0.02 ? d.lo : v >= 0.98 ? d.hi : Math.round(v * 100) + "%") +
      (o > 0
        ? ' <i class="own">\u00b7 ' + (o < 10 ? "0" + o : o) + "</i>"
        : o < 0
          ? ' <i class="own you">\u00b7 you</i>'
          : "");
  });
  lightFaders($("panel"));
}
/* the stamp stack as drawn: slots in order, an empty slot that opens the pool */
let poolOpen = false;
/* the stamp stack: what is on it, in order */
function stackBox() {
  const s = curShape(),
    st = s.st || [];
  return (
    '<div class="sec">Stamps<i class="mth">q</i><button class="qm" data-help="preset" aria-label="What stamps are">?</button></div>' +
    '<div class="stack">' +
    st
      .map(
        (i, p) =>
          '<span class="slot stamp"><i class="led"></i>' +
          esc(STAMPS[i].n) +
          '<b class="n">' +
          (p < 9 ? "0" + (p + 1) : p + 1) +
          "</b>" +
          '<button class="x" data-unstamp="' +
          p +
          '" aria-label="Take ' +
          esc(STAMPS[i].n) +
          ' off">\u00d7</button></span>',
      )
      .join("") +
    '<button class="slot empty' +
    (poolOpen ? " on" : "") +
    '" data-act="pool">' +
    (poolOpen ? "\u2212 close" : "+ stamp") +
    "</button></div>" +
    (poolOpen
      ? '<div class="pool">' +
        STAMPS.map(
          (p, i) =>
            '<button class="pchip' + (i === 0 ? " clear" : "") + '" data-pre="' + i + '">' + esc(p.n) + "</button>",
        ).join("") +
        "</div>"
      : "")
  );
}

/* the last line, so a file cut short never says it */
window.SCRIBE_FILES.arrived("shape-view", "1.3.1c");
