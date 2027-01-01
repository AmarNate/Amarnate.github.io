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
        ? '<p class="note">Tap a note in the picture to give just that note a touch (make it shake, grow, slide in) or its own shape.</p>'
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
/* ---- the stamp stack ------------------------------------------------------------
   a shape carries extra keys: st = the stamps on it, in order (indexes into STAMPS),
   you = the sliders you moved by hand, at = how many stamps were on when you moved each,
   old = how many of them were put on before α1.4, when the last one won: they stay as they sounded.
   α1.4: stamps add up. it used to be "a later stamp wins on a shared slider", so two
   stamps left a third of the first one. now each one pushes the slider from where it is:
   two that push the same way go further than either, two that pull apart meet between.
   a slider you moved is where the later ones push from. x takes a stamp off and gives
   back exactly what was there; "As it is" clears the whole stack. */
const cloneSh = (sh) => ({
  ...sh,
  old: sh.old || 0,
  st: (sh.st || []).slice(),
  you: { ...(sh.you || {}) },
  at: { ...(sh.at || {}) },
});
/* where a slider ends up when several stamps push it */
function pushed(k, from, stamps) {
  const rest = DB.SHAPE0[k];
  let up = 1,
    down = 1;
  stamps.forEach((i) => {
    const v = STAMPS[i].s[k];
    if (v == null) return;
    if (v > rest) up *= 1 - (v - rest) / (1 - rest);
    else if (v < rest) down *= v / rest;
  });
  return Math.max(0, Math.min(1, from + (1 - up) * (1 - from) - (1 - down) * from));
}
/* works a shape out again from its stamps and your own slider moves */
function restack(sh) {
  const st = (sh.st || []).filter((i) => STAMPS[i]),
    you = sh.you || {},
    at = sh.at || {},
    old = Math.min(sh.old || 0, st.length),
    out = {};
  Object.keys(DB.SHAPE0).forEach((k) => {
    const mine = you[k] != null,
      last = st.slice(0, old).filter((i) => STAMPS[i].s[k] != null),
      rest = last.length ? STAMPS[last[last.length - 1]].s[k] : DB.SHAPE0[k];
    out[k] = mine ? pushed(k, you[k], st.slice(at[k] == null ? st.length : at[k])) : pushed(k, rest, st.slice(old));
  });
  return { ...out, st, you: { ...you }, at: { ...at }, old };
}
/* puts a stamp on the stack */
function stampOn(sh, i) {
  sh = cloneSh(sh);
  if (!STAMPS[i] || i === 0) return restack({ st: [], you: {}, at: {}, old: 0 });
  Object.keys(sh.you).forEach((k) => {
    if (sh.at[k] == null) sh.at[k] = sh.st.length;
  });
  const was = sh.st.indexOf(i);
  if (was >= 0) sh = stampOff(sh, was);
  sh.st.push(i);
  return restack(sh);
}
/* takes one stamp off the stack */
function stampOff(sh, pos) {
  sh = cloneSh(sh);
  Object.keys(sh.you).forEach((k) => {
    if (sh.at[k] == null) sh.at[k] = sh.st.length;
    if (sh.at[k] > pos) sh.at[k]--;
  });
  if (pos < sh.old) sh.old--;
  sh.st.splice(pos, 1);
  return restack(sh);
}
/* a slider moved by hand: it is there now, whatever stamps are on */
function stampSet(sh, k, v) {
  sh = cloneSh(sh);
  sh[k] = v;
  sh.you[k] = v;
  sh.at[k] = sh.st.length;
  return sh;
}
/* who moves a slider: "you", the stamps that push it by their place on the stack, or both */
function shOwner(sh, k) {
  const st = sh.st || [],
    mine = sh.you && sh.you[k] != null,
    from = mine ? (sh.at && sh.at[k] != null ? sh.at[k] : st.length) : 0,
    who = mine ? ["you"] : [];
  st.forEach((i, p) => {
    const covered = p < (sh.old || 0) && st.slice(p + 1, sh.old).some((x) => STAMPS[x].s[k] != null);
    if (p >= from && !covered && STAMPS[i] && STAMPS[i].s[k] != null) who.push(p < 9 ? "0" + (p + 1) : String(p + 1));
  });
  return who.join(" + ");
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
      (o ? ' <i class="own' + (o.startsWith("you") ? " you" : "") + '">\u00b7 ' + o + "</i>" : "");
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
window.SCRIBE_FILES.arrived("shape-view", "1.4");
