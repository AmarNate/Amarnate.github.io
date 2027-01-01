"use strict";
/* The Scribe · parts-view.js: the Song screen: the parts one after another, and the knots between them */

/* =========================== THE SONG (α1.5) ============================
   every part is a weave: its layers are the strands, twisted around each other for as long as it lasts. between two parts sits a
   knot, and the knot says how one goes into the other. tapping a part opens it right there. laying layers out by hand, the
   way it was before, is still there behind its own button. */
let byHand = false;
const clock = (ms) => Math.floor(ms / 60000) + ":" + String(Math.round((ms % 60000) / 1000)).padStart(2, "0");
/* how long something is, in seconds, said the short way */
const lasting = (bars) => {
  const ms = bars * barMs();
  return ms < 60000 ? (ms / 1000).toFixed(ms < 9950 ? 1 : 0) + "s" : clock(ms);
};
/* the top of the Song: how long it is, play, sing over it */
function songHeadHtml() {
  const on = playing && playMode === "song",
    len = songLenBars() * barMs();
  return (
    '<div class="song-h"><h2>Song</h2><span class="long">' +
    (len ? clock(len) : "") +
    "</span>" +
    qm("song", "What the song is") +
    (len ? '<button class="btn sm" data-sg="singover">sing over it</button>' : "") +
    '<button class="ib go' +
    (on ? " on" : "") +
    '" data-sg="play" aria-label="' +
    (on ? "Stop the song" : "Play the song") +
    '">' +
    icon(on ? "stop" : "play") +
    "</button></div>"
  );
}
/* what a layer does in this part, and the button that changes it */
function partLayerHtml(p, l) {
  const x = p.lays.find((y) => y.id === l.id),
    says = !x ? "not in it" : x.r ? "goes round" : "plays once";
  return (
    '<button class="plr' +
    (x ? (x.r ? " round" : " once") : "") +
    '" data-partlay="' +
    l.id +
    '" style="--c:' +
    IN(l.inst).c +
    '"><b>' +
    esc(laneName(l)) +
    "</b><span>" +
    says +
    "</span></button>"
  );
}
/* an open part: who is in it, how long, how many times, where it goes */
function partToolsHtml(a, p, at) {
  const times = arr.filter((x) => x.p === p.id).length,
    pa = (k, text, cls) =>
      '<button class="btn' + (cls ? " " + cls : "") + '" data-pa="' + k + '">' + text + "</button>";
  return (
    '<div class="part-t">' +
    headHtml("What plays in it", "partlayers") +
    '<div class="plrs">' +
    layers
      .filter((l) => l.ev.length)
      .map((l) => partLayerHtml(p, l))
      .join("") +
    "</div>" +
    '<div class="row two"><div class="count"><button class="ib" data-pa="shorter" aria-label="Shorter">&minus;</button><span><b>' +
    lasting(partBars(p)) +
    "</b>long</span>" +
    '<button class="ib" data-pa="longer" aria-label="Longer">+</button></div>' +
    '<div class="count"><button class="ib" data-pa="less" aria-label="One time less">&minus;</button><span><b>' +
    a.x +
    "</b>" +
    (a.x === 1 ? "time" : "times") +
    '</span><button class="ib" data-pa="more" aria-label="One time more">+</button></div></div>' +
    '<div class="row">' +
    pa("hear", playing && partOn === p.id ? "stop" : "hear it round and round", "go") +
    pa("from", "play the song from here") +
    "</div>" +
    '<div class="row">' +
    (at ? pa("earlier", "earlier") : "") +
    (at < arr.length - 1 ? pa("later", "later") : "") +
    pa("again", "again at the end") +
    pa("rename", "give it a name") +
    (times > 1 ? pa("own", "make this one different") : "") +
    pa("out", "take it out", "dan") +
    "</div>" +
    (times > 1
      ? '<p class="note">This part is in the song ' +
        times +
        " times. What you change here changes all of them, unless you make this one different first.</p>"
      : "") +
    "</div>"
  );
}
/* one part in the row */
function partCardHtml(a, at) {
  const p = partOf(a.p),
    on = a.id === selArr;
  return (
    '<article class="part' +
    (on ? " sel" : "") +
    '" data-part="' +
    a.id +
    '" style="--w:' +
    Math.min(16, arrBars(a)) +
    '"><button class="part-h" data-arr="' +
    a.id +
    '" aria-expanded="' +
    on +
    '"><b>' +
    esc(p.n) +
    "</b><span>" +
    (a.x > 1 ? "&times;" + a.x + " \u00b7 " : "") +
    lasting(arrBars(a)) +
    '</span><canvas class="weave" data-weave="' +
    a.id +
    '" aria-hidden="true"></canvas></button>' +
    (on ? partToolsHtml(a, p, at) : "") +
    "</article>"
  );
}
/* the knot between two parts: says how the second one comes in */
function knotHtml(a, at) {
  const t = TRANS.find((x) => x.k === a.tr) || TRANS[0];
  return (
    '<button class="knot' +
    (a.tr === "cut" ? "" : " tied") +
    '" data-knot="' +
    at +
    '"><i></i><span>' +
    t.n +
    "</span></button>"
  );
}
/* the sheet of a knot: the ways into the next part, each with what it sounds like */
function openKnot(at) {
  const a = arr[at];
  sheet(
    "<h2>Into " +
      esc(partOf(a.p).n) +
      "</h2>" +
      '<div class="ways">' +
      TRANS.map(
        (t) =>
          '<button class="wayin' +
          (t.k === a.tr ? " on" : "") +
          '" data-tr="' +
          t.k +
          '" data-at="' +
          at +
          '"><b>' +
          t.n +
          "</b><span>" +
          t.say +
          "</span></button>",
      ).join("") +
      "</div>" +
      '<p class="note">Tapping one plays you the moment.</p><button class="big ghost" data-close>Keep it</button>',
  );
}
/* plays just the moment between two parts */
function hearKnot(at) {
  if (playing) stop();
  const T = arrStarts()[at] * barMs(),
    w = Math.min(barMs() * 1.5, T);
  const list = fromList(songMix(), T - w).filter((e) => e.start < w + barMs());
  list.forEach((e) => {
    if (e.a != null) e.dur = Math.min(e.dur, w + barMs() - e.start);
  });
  if (list.length) play(list, false, null, "moment");
}
/* on the computer: how wide one bar is, so a short song fills the width and every part is drawn to the same measure */
const barWide = () =>
  Math.round(Math.max(84, Math.min(170, (innerWidth - 60 - 92 * (arr.length - 1)) / Math.max(1, arrEnd()))));
/* draws the Song: the parts, or the lanes when he lays them out by hand */
function paintSong() {
  if (byHand) return paintLanes();
  const some = layers.some((l) => l.ev.length),
    body = !some
      ? '<div class="empty-say"><p>Record something first. Then this is where your layers turn into parts, and the parts into a song.</p></div>'
      : !arr.length
        ? '<div class="empty-say"><p>A <b>part</b> is a few layers playing together: a beginning, the bit that comes back, the end. Put one in, then the next.</p></div>'
        : '<div class="weaves" style="--per:' +
          barWide() +
          '">' +
          arr.map((a, i) => (i ? knotHtml(a, i) : "") + partCardHtml(a, i)).join("") +
          "</div>";
  return (
    songHeadHtml() +
    '<div class="panel-rest">' +
    body +
    (some
      ? '<div class="adders"><button class="big" data-pa="new">+ a new part' +
        (layers.some((l) => l.ev.length && !PICK(l)) ? ", with the ticked layers" : "") +
        "</button>" +
        (parts.length
          ? '<div class="chips"><span class="says">again:</span>' +
            parts.map((p) => '<button class="btn sm" data-partadd="' + p.id + '">' + esc(p.n) + "</button>").join("") +
            "</div>"
          : "") +
        "</div>"
      : "") +
    '<div class="row quietrow">' +
    (song.length
      ? '<span class="says">' +
        song.length +
        (song.length === 1 ? " layer" : " layers") +
        " placed by hand play along</span>"
      : "") +
    '<button class="btn sm" data-sg="byhand">place layers by hand</button>' +
    (arr.length + song.length ? '<button class="btn sm dan" data-act="resetsong">clear the song</button>' : "") +
    "</div></div>"
  );
}
/* how a part is woven: each strand with its colour, its own slow swing, lit where its notes are */
function weaveStrands(a) {
  const p = partOf(a.p),
    len = partBars(p) * barMs();
  return p.lays
    .map((x) => ({ l: layOf(x.id), r: x.r }))
    .filter((x) => x.l && x.l.ev.length)
    .map(({ l, r }, i) => {
      const hits = [];
      const ev = eventsOf(l),
        cyc = cycleMs(l);
      for (let t = 0; t < len; t += cyc) {
        ev.forEach(
          (e) => t + e.start < len && hits.push([(t + e.start) / len, Math.min(1, (t + e.start + e.dur) / len)]),
        );
        if (!r) break;
      }
      return { c: l.mute ? "#3f747c" : IN(l.inst).c, hits, i };
    });
}
/* draws one weave. lit = how far play has come in it, or null */
function drawWeave(cv, a, lit) {
  const w = cv.clientWidth,
    h = cv.clientHeight,
    dpr = Math.min(3, window.devicePixelRatio || 1),
    g = cv.getContext("2d");
  if (!w || !partOf(a.p)) return;
  if (cv.width !== Math.round(w * dpr)) {
    cv.width = Math.round(w * dpr);
    cv.height = Math.round(h * dpr);
  }
  g.setTransform(dpr, 0, 0, dpr, 0, 0);
  g.clearRect(0, 0, w, h);
  g.lineCap = "round";
  const st = weaveStrands(a),
    turns = Math.max(1, Math.min(7, partBars(partOf(a.p)) * 0.75)) * a.x,
    y = (s, u) =>
      h / 2 +
      Math.sin(u * Math.PI * turns + (s.i * Math.PI * 2) / Math.max(2, st.length)) *
        (h / 2 - 5) *
        Math.min(1, u * 9, (1 - u) * 9);
  st.forEach((s) => {
    const line = (from, to, wide, al) => {
      g.beginPath();
      for (let x = from * w; x <= to * w; x += 2) g.lineTo(x, y(s, x / w));
      g.lineWidth = wide;
      g.strokeStyle = seeThrough(s.c, al);
      g.stroke();
    };
    line(0, 1, 1, 0.34);
    for (let k = 0; k < a.x; k++)
      s.hits.forEach(([from, to]) => {
        const f = (k + from) / a.x,
          t = Math.max(f + 2.5 / w, (k + to) / a.x),
          now = lit != null && lit >= f && lit <= t;
        line(f, t, 5, now ? 0.4 : 0.1);
        line(f, t, now ? 2.6 : 1.7, lit != null && lit < f ? 0.5 : 0.92);
      });
  });
  if (lit == null) return;
  const x = lit * w,
    halo = g.createLinearGradient(x - 16, 0, x + 1, 0);
  halo.addColorStop(0, "rgba(165,244,236,0)");
  halo.addColorStop(1, "rgba(165,244,236,.28)");
  g.fillStyle = halo;
  g.fillRect(x - 16, 0, 17, h);
  g.fillStyle = "#c9f7ee";
  g.fillRect(x, 0, 1.2, h);
}
/* draws every weave on the screen, with the light where play is */
function drawWeaves() {
  if (view !== "song" || byHand) return;
  const at = arrStarts(),
    t = playing && playOrigin != null ? ((performance.now() - playOrigin) * rate + playOffset) / barMs() : null;
  document.querySelectorAll("[data-weave]").forEach((cv) => {
    const i = arr.findIndex((a) => a.id === cv.dataset.weave);
    if (i < 0) return;
    const a = arr[i],
      len = arrBars(a);
    let lit = null;
    if (t != null && playMode === "song" && t >= at[i] && t < at[i] + len) lit = (t - at[i]) / len;
    if (t != null && playMode === "part" && partOn === a.p && a.id === selArr)
      lit = ((t % partBars(partOf(a.p))) / len) % 1;
    drawWeave(cv, a, lit);
  });
}
/* ---- taps on the Song screen ---- */
const PART_ACTS = {
  new: () => toast(newPart().n + " is in the song"),
  more: (a) => (a.x = Math.min(64, a.x + 1)),
  less: (a) => (a.x = Math.max(1, a.x - 1)),
  longer: (a, p) => (p.bars = Math.min(256, partBars(p) + (partBars(p) < 4 ? 1 : 2))),
  shorter: (a, p) => (p.bars = Math.max(1, partBars(p) - (partBars(p) <= 4 ? 1 : 2))),
  earlier: (a, p, i) => i > 0 && arr.splice(i - 1, 0, ...arr.splice(i, 1)),
  later: (a, p, i) => arr.splice(i + 1, 0, ...arr.splice(i, 1)),
  again: (a, p) => {
    selArr = null;
    addToSong(p);
  },
  own: (a) => toast(ownPart(a).n + ": this one is its own now"),
  out: (a, p, i) => {
    arr.splice(i, 1);
    tidyParts();
  },
};
/* a tap on one of a part's own buttons */
function partTap(k) {
  const i = arr.findIndex((a) => a.id === selArr),
    a = arr[i],
    p = a && partOf(a.p);
  if (k === "hear") {
    playPart(p.id);
    paint();
    return;
  }
  if (k === "from") {
    if (playing) stop();
    songLoop = null;
    startSong(arrStarts()[i]);
    return;
  }
  const name = k === "rename" ? (prompt("Call this part:", p.n) || "").trim() : "";
  if (k === "rename" && !name) return;
  snap();
  if (playing) stop();
  if (k === "rename") p.n = name.slice(0, 40);
  else PART_ACTS[k](a, p, i);
  paint();
  save();
}
/* any tap on the Song screen that belongs to the parts. true when it was one */
function songTapParts(e) {
  const q = (s) => e.target.closest("[data-" + s + "]"),
    pl = q("partlay"),
    pa = q("pa"),
    ad = q("partadd"),
    kn = q("knot"),
    card = q("arr");
  if (pl) {
    snap();
    if (playing) stop();
    turnLayer(partOf(arr.find((a) => a.id === selArr).p), layOf(pl.dataset.partlay));
    paint();
    save();
  } else if (pa) partTap(pa.dataset.pa);
  else if (ad) {
    snap();
    selArr = null;
    addToSong(partOf(ad.dataset.partadd));
    paint();
    save();
  } else if (kn) openKnot(+kn.dataset.knot);
  else if (card) {
    selArr = selArr === card.dataset.arr ? null : card.dataset.arr;
    paint();
  } else return false;
  return true;
}

/* start.js calls this: the sheet of a knot */
function wireParts() {
  $("sheetIn").addEventListener("click", (e) => {
    const b = e.target.closest("[data-tr]");
    if (!b) return;
    snap();
    arr[+b.dataset.at].tr = b.dataset.tr;
    b.parentNode.querySelectorAll(".wayin").forEach((x) => x.classList.toggle("on", x === b));
    paint();
    save();
    hearKnot(+b.dataset.at);
  });
}

/* the last line, so a file cut short never says it */
window.SCRIBE_FILES.arrived("parts-view", "1.5");
