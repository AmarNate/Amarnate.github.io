"use strict";
/* The Scribe · song-page.js: the Song page */

/* 0.24: the Song is its own page. the keyboard, the strip and the dock step
   aside; the lanes scroll both ways under a ruler that stays on top; every move
   is a sixteenth of a bar. a block is its layer's whole-bar cycle x repeats. */
const blkLen = (b) => {
  const l = layers.find((x) => x.id === b.lay);
  return b.reps * (l ? loopBars(l) : 1);
};
const songEnd = () => song.reduce((m, b) => Math.max(m, b.bar + blkLen(b)), 0);
const snap16 = (v) => Math.max(0, Math.min(999, Math.round(v * 16) / 16));
/* a layer's name on the Song page (numbered when two share a sound) */
function laneName(l) {
  const n = IN(l.inst).n,
    same = layers.filter((x) => x.inst === l.inst);
  return same.length > 1 ? n + " " + (same.indexOf(l) + 1) : n;
}
/* a place in the song as bar, beat and seconds */
function posText(bar) {
  const s16 = Math.round(bar * 16),
    B = Math.floor(s16 / 16) + 1,
    beat = Math.floor((s16 % 16) / 4) + 1,
    six = s16 % 4;
  return "bar " + B + " \u00b7 beat " + beat + (six ? " + " + six + "/16" : "");
}
/* the bar across the top of the Song page: back, length, tempo, zoom, loop, play */
function songTopBarHtml(sp) {
  const top =
    '<div class="sp-top"><button class="btn sm" data-sg="back" aria-label="Back to the layers"><svg class=ic-back aria-hidden=true><use href=#i-back></use></svg> back</button>' +
    '<span class="lbl sp-title"><span class="sp-word">Song &middot; </span>' +
    songLenBars() +
    (songLenBars() === 1 ? " bar" : " bars") +
    "</span>" +
    '<button class="btn sm tempo-mini" data-sg="tempo" aria-label="Tempo">' +
    bpm +
    "<small>/min</small></button>" +
    '<button class="qm" data-sz="-1" aria-label="Zoom out">&minus;</button><button class="qm" data-sz="1" aria-label="Zoom in">+</button>' +
    '<button class="qm" data-help="song" aria-label="What the song is">?</button>' +
    '<button class="qm' +
    (songLoop ? " on" : "") +
    '" data-sg="loop" aria-label="' +
    (songLoop ? "Clear the loop stretch" : "Loop stretch") +
    '"><svg class=ic-repeat aria-hidden=true><use href=#i-repeat></use></svg></button>' +
    '<button class="tbtn pl sp-play' +
    (sp ? " on" : "") +
    '" data-sg="play" aria-label="' +
    (sp ? "Stop the song" : "Play the song from the cursor") +
    '">' +
    (sp
      ? "<svg class=ic-stop aria-hidden=true><use href=#i-stop></use></svg>"
      : "<svg class=ic-play aria-hidden=true><use href=#i-play></use></svg>") +
    "</button></div>";
  return top;
}
/* one lane of the Song page: the layer's name and its blocks */
function songLaneHtml(l, BW, total, grid) {
  const I = IN(l.inst),
    cyc = l.ev.length ? loopBars(l) : 1;
  const blocks = song
    .filter((x) => x.lay === l.id)
    .map(
      (x) =>
        '<div class="blk' +
        (x.id === selB ? " sel" : "") +
        '" data-blk="' +
        x.id +
        '" style="--c:' +
        I.c +
        ";left:" +
        x.bar * BW +
        "px;width:" +
        Math.max(10, x.reps * cyc * BW - 3) +
        'px">' +
        esc(laneName(l)) +
        (x.reps > 1 ? " <b>&times;" + x.reps + "</b>" : "") +
        "</div>",
    )
    .join("");
  return (
    '<div class="lane' +
    (selLane === l.id ? " picked" : "") +
    '" style="color:' +
    I.c +
    '"><div class="lane-l" data-lanepick="' +
    l.id +
    '">' +
    esc(laneName(l)) +
    "<small>" +
    (l.ev.length ? cyc + (cyc === 1 ? " bar" : " bars") : "empty") +
    (l.mute ? " \u00b7 silenced" : "") +
    "</small></div>" +
    '<div class="lane-t" data-lane="' +
    l.id +
    '" style="width:' +
    total * BW +
    "px;" +
    grid +
    '">' +
    blocks +
    "</div></div>"
  );
}
/* the line that says where the cursor is */
function songCursorText() {
  const curTxt =
    '<div class="sp-pos"><span class="lbl">cursor</span> ' +
    posText(songCur) +
    " &middot; " +
    ((songCur * barMs()) / 1000).toFixed(2) +
    "s" +
    (songLoop
      ? ' &middot; <b style="color:var(--grn)">loop ' + posText(songLoop.a) + " \u2192 " + posText(songLoop.b) + "</b>"
      : "") +
    "</div>" +
    '<div class="row"><button class="btn sm zap" data-sc="-1" aria-label="Cursor a sixteenth earlier"><svg class=ic-left aria-hidden=true><use href=#i-left></use></svg> 1/16</button><button class="btn sm zap" data-sc="1" aria-label="Cursor a sixteenth later">1/16 <svg class=ic-play aria-hidden=true><use href=#i-play></use></svg></button>' +
    '<button class="btn sm' +
    (songSnap ? " on" : "") +
    '" data-sg="snap">stick to edges: ' +
    (songSnap ? "on" : "off") +
    '</button><button class="qm" data-help="snapedges" aria-label="What sticking does">?</button></div>';
  return curTxt;
}
/* the tools under the Song page: for the picked block, or for placing a new one */
function songToolsHtml(tools, b, curTxt) {
  if (b) {
    const l = layers.find((x) => x.id === b.lay),
      I = l ? IN(l.inst) : IN("piano");
    tools =
      '<div class="sp-tools"><div class="sp-pos"><b style="color:' +
      I.c +
      '">' +
      esc(l ? laneName(l) : "") +
      "</b> &middot; " +
      posText(b.bar) +
      " &middot; " +
      blkLen(b) +
      (blkLen(b) === 1 ? " bar long" : " bars long") +
      " &middot; ends " +
      posText(b.bar + blkLen(b)) +
      "</div>" +
      '<div class="row"><button class="btn sm zap" data-sb="left" aria-label="A sixteenth earlier"><svg class=ic-left aria-hidden=true><use href=#i-left></use></svg> 1/16</button><button class="btn sm zap" data-sb="right" aria-label="A sixteenth later">1/16 <svg class=ic-play aria-hidden=true><use href=#i-play></use></svg></button>' +
      '<span class="reps"><button class="btn sm" data-sb="rdn" aria-label="One repeat less">&minus;</button><span>&times;' +
      b.reps +
      '</span><button class="btn sm" data-sb="rup" aria-label="One repeat more">+</button></span></div>' +
      '<div class="row"><button class="btn sm zap" data-sb="tocur">to the cursor</button><button class="btn sm zap" data-sb="after">after the one before</button></div>' +
      '<div class="row"><button class="btn sm" data-sb="dup">again</button><button class="btn sm" data-sb="curend">cursor to its end</button>' +
      '<button class="btn sm dan" data-sb="del">remove</button><button class="qm" data-help="block" aria-label="What a block is">?</button></div>' +
      '<button class="btn sm" data-sb="done" style="width:100%">done with this block</button></div>';
  } else {
    const L = selLane && layers.find((x) => x.id === selLane),
      ok = layers.filter((l) => l.ev.length);
    tools =
      '<div class="sp-tools">' +
      curTxt +
      (L
        ? '<button class="big sp-place" data-sg="place" style="--c:' +
          IN(L.inst).c +
          '"' +
          (L.ev.length ? "" : " disabled") +
          ">+ place " +
          esc(laneName(L)) +
          " at the cursor</button>"
        : '<p class="note">Tap a lane to pick a layer, tap the numbers to move the cursor, drag along the numbers to loop a stretch.</p>') +
      '<div class="lbl">Add at the end of the song</div><div class="chips sp-add">' +
      (ok.length
        ? ok
            .map(
              (l) =>
                '<button class="btn sm" data-addend="' +
                l.id +
                '" style="color:' +
                IN(l.inst).c +
                '">' +
                esc(laneName(l)) +
                "</button>",
            )
            .join("")
        : '<p class="note">Record something first.</p>') +
      "</div>" +
      '<div class="row"><button class="btn sm" data-act="undo">undo</button><button class="btn sm" data-act="redo">redo</button><button class="btn sm" data-act="resetsong">clear song</button><button class="qm" data-help="cursor" aria-label="What the cursor does">?</button></div></div>';
  }
  return tools;
}
/* draws the Song page */
function paintSong() {
  const BW = songBW,
    b = song.find((x) => x.id === selB),
    sp = playing && playMode === "song";
  const top = songTopBarHtml(sp);
  if (!layers.length)
    return (
      '<div class="songpage">' +
      top +
      '<p class="note" style="margin:6px 2px">Record a layer first. Then this is where you lay layers out along the bars into a whole track.</p></div>'
    );
  const total = Math.max(
    12,
    Math.ceil(Math.max(songEnd(), songCur, songLoop ? songLoop.b : 0)) + 8,
    Math.ceil((window.innerWidth - 100) / BW) + 2,
  );
  let ruler = "";
  for (let i = 0; i < total; i++) ruler += '<span style="left:' + i * BW + 'px">' + (i + 1) + "</span>";
  const fine =
    BW >= 96 ? ",repeating-linear-gradient(90deg,rgba(143,214,255,.035) 0 1px,transparent 1px " + BW / 16 + "px)" : "";
  const grid =
    "background:repeating-linear-gradient(90deg,rgba(143,214,255,.2) 0 1px,transparent 1px " +
    BW +
    "px),repeating-linear-gradient(90deg,rgba(143,214,255,.07) 0 1px,transparent 1px " +
    BW / 4 +
    "px)" +
    fine;
  const lanes = layers
    .map((l) => {
      return songLaneHtml(l, BW, total, grid);
    })
    .join("");
  const loopBand = songLoop
    ? '<div class="sp-loop" style="left:' +
      (92 + songLoop.a * BW) +
      "px;width:" +
      (songLoop.b - songLoop.a) * BW +
      'px"></div>'
    : "";
  const cur = '<div class="sp-cur" style="left:' + (92 + songCur * BW) + 'px"></div>';
  const curTxt = songCursorText();
  let tools;
  tools = songToolsHtml(tools, b, curTxt);
  return (
    '<div class="songpage">' +
    top +
    '<div class="tl" id="tl"><div class="tl-in" style="width:' +
    (total * BW + 92) +
    'px"><div class="ruler" id="ruler"><div class="ruler-c"></div><div class="ruler-in" id="rulerIn" style="width:' +
    total * BW +
    "px;background:repeating-linear-gradient(90deg,rgba(143,214,255,.14) 0 1px,transparent 1px " +
    BW +
    'px)">' +
    ruler +
    "</div></div>" +
    lanes +
    loopBand +
    cur +
    '<div class="tl-play" id="tlPlay">' +
    lampSvg(false) +
    "</div></div></div>" +
    tools +
    "</div>"
  );
}
/* the numbers along the top of the Song page: tap moves the cursor, drag marks a loop stretch */
function bindSongRuler(tl) {
  /* the ruler: tap = cursor, drag = loop stretch */
  const ri = $("rulerIn");
  if (ri)
    ri.onpointerdown = (ev) => {
      const r = ri.getBoundingClientRect(),
        at = (x) => snap16(Math.max(0, (x - r.left) / songBW));
      const a0 = at(ev.clientX),
        x0 = ev.clientX;
      let span = null;
      try {
        ri.setPointerCapture(ev.pointerId);
      } catch (e) {}
      const band =
        tl.querySelector(".sp-loop") ||
        (() => {
          const d = document.createElement("div");
          d.className = "sp-loop";
          d.style.display = "none";
          tl.querySelector(".tl-in").appendChild(d);
          return d;
        })();
      const move = (e) => {
        if (Math.abs(e.clientX - x0) < 8 && !span) return;
        const b0 = at(e.clientX);
        span = [Math.min(a0, b0), Math.max(a0, b0)];
        band.style.display = "block";
        band.style.left = 92 + span[0] * songBW + "px";
        band.style.width = (span[1] - span[0]) * songBW + "px";
      };
      const up = () => {
        ri.removeEventListener("pointermove", move);
        ri.removeEventListener("pointerup", up);
        ri.removeEventListener("pointercancel", up);
        if (span && span[1] - span[0] >= 0.25) {
          songLoop = { a: span[0], b: span[1] };
          songCur = span[0];
          toast("loop " + posText(span[0]) + " \u2192 " + posText(span[1]));
        } else {
          songCur = a0;
        }
        selB = null;
        paint();
        if (playing && playMode === "song") {
          stop();
          startSong();
        }
      };
      ri.addEventListener("pointermove", move);
      ri.addEventListener("pointerup", up);
      ri.addEventListener("pointercancel", up);
    };
}
/* every block on the Song page: tap picks it, drag moves it */
function bindSongBlocks(tl) {
  tl.querySelectorAll(".blk").forEach((el) => {
    el.onpointerdown = (ev) => {
      const b = song.find((x) => x.id === el.dataset.blk);
      if (!b) return;
      const x0 = ev.clientX,
        bar0 = b.bar,
        len = blkLen(b);
      let bar = bar0;
      songDragged = false;
      const edges = songSnap
        ? [songCur, ...song.filter((o) => o !== b).flatMap((o) => [o.bar, o.bar + blkLen(o)])]
        : [];
      try {
        el.setPointerCapture(ev.pointerId);
      } catch (e) {}
      const move = (e) => {
        const dx = e.clientX - x0;
        if (Math.abs(dx) > 4) songDragged = true;
        bar = snap16(bar0 + dx / songBW);
        /* stick: the block's start or end jumps onto a nearby edge (a quarter of a bar) */
        if (edges.length) {
          let best = null,
            bd = 0.25;
          edges.forEach((g) => {
            const d1 = Math.abs(g - bar),
              d2 = Math.abs(g - (bar + len));
            if (d1 < bd) {
              bd = d1;
              best = g;
            }
            if (d2 < bd) {
              bd = d2;
              best = g - len;
            }
          });
          if (best != null) bar = snap16(best);
        }
        el.style.left = bar * songBW + "px";
      };
      const up = () => {
        el.removeEventListener("pointermove", move);
        el.removeEventListener("pointerup", up);
        el.removeEventListener("pointercancel", up);
        if (songDragged && bar !== bar0) {
          snap();
          b.bar = bar;
          selB = b.id;
          paint();
          save();
        }
      };
      el.addEventListener("pointermove", move);
      el.addEventListener("pointerup", up);
      el.addEventListener("pointercancel", up);
    };
  });
}
/* makes the Song page answer to fingers */
function bindSong() {
  const tl = $("tl");
  if (!tl) return;
  bindSongRuler(tl);
  bindSongBlocks(tl);
}
/* the Song page's own buttons: back, play, tempo, stick to edges, loop, place */
function songTapTopBar(e) {
  const sg = e.target.closest("[data-sg]");
  if (sg) {
    const a = sg.dataset.sg;
    if (a === "back") {
      setView("layers");
      return true;
    }
    if (a === "play") {
      playSong();
      return true;
    }
    if (a === "tempo") {
      openTempo();
      return true;
    }
    if (a === "snap") {
      songSnap = !songSnap;
      paint();
      return true;
    }
    if (a === "loop") {
      if (songLoop) {
        songLoop = null;
        paint();
        toast("loop cleared");
        if (playing && playMode === "song") {
          stop();
          startSong();
        }
      } else toast("drag along the bar numbers to mark a stretch");
      return true;
    }
    if (a === "place") {
      const l = layers.find((x) => x.id === selLane);
      if (!l || !l.ev.length) {
        toast("that layer is empty");
        return true;
      }
      snap();
      const c = { id: newId(), lay: l.id, bar: snap16(songCur), reps: 1 };
      song.push(c);
      selB = c.id;
      paint();
      save();
      toast(laneName(l) + " at " + posText(c.bar));
      return true;
    }
    return true;
  }
}
/* step the cursor, zoom, add a layer at the end of the song */
function songTapCursorZoomAdd(e) {
  const sc = e.target.closest("[data-sc]");
  if (sc) {
    songCur = snap16(songCur + +sc.dataset.sc / 16);
    paint();
    return true;
  }
  const sz = e.target.closest("[data-sz]");
  if (sz) {
    const Z = [24, 36, 48, 72, 96, 144, 192],
      k = Math.max(0, Math.min(Z.length - 1, Z.indexOf(songBW) + +sz.dataset.sz));
    songBW = Z[k];
    setLS(LS.zoom, String(songBW));
    paint();
    return true;
  }
  const ae = e.target.closest("[data-addend]");
  if (ae) {
    const l = layers.find((x) => x.id === ae.dataset.addend);
    if (!l || !l.ev.length) return true;
    snap();
    const c = { id: newId(), lay: l.id, bar: snap16(songEnd()), reps: 1 };
    song.push(c);
    selB = c.id;
    paint();
    save();
    const tl = $("tl");
    if (tl) tl.scrollLeft = Math.max(0, c.bar * songBW - 60);
    toast(laneName(l) + " at " + posText(c.bar));
    return true;
  }
}
/* the tools for the picked block: repeats, nudge, to the cursor, again, remove, done */
function songTapBlockTools(e) {
  const sb = e.target.closest("[data-sb]");
  if (sb) {
    const b = song.find((x) => x.id === selB);
    if (!b) return true;
    const a = sb.dataset.sb;
    if (a === "done") {
      selB = null;
      paint();
      return true;
    }
    if (a === "curend") {
      songCur = snap16(b.bar + blkLen(b));
      selB = null;
      paint();
      return true;
    }
    snap();
    if (a === "rdn") b.reps = Math.max(1, b.reps - 1);
    else if (a === "rup") b.reps = Math.min(64, b.reps + 1);
    else if (a === "left") b.bar = snap16(b.bar - 1 / 16);
    else if (a === "right") b.bar = snap16(b.bar + 1 / 16);
    else if (a === "tocur") b.bar = snap16(songCur);
    else if (a === "after") {
      /* starts exactly where the latest-ending block before it ends */
      const before = song.filter((o) => o !== b && o.bar <= b.bar + 1e-9);
      const at = before.length ? Math.max(...before.map((o) => o.bar + blkLen(o))) : 0;
      b.bar = snap16(at);
      toast(posText(b.bar));
    } else if (a === "dup") {
      const c = { id: newId(), lay: b.lay, bar: snap16(b.bar + blkLen(b)), reps: b.reps };
      song.push(c);
      selB = c.id;
    } else if (a === "del") {
      song = song.filter((x) => x.id !== b.id);
      selB = null;
    }
    paint();
    save();
    return true;
  }
}
/* a tap on a block, a lane's name, or a lane */
function songTapBlockOrLane(e) {
  const bk = e.target.closest("[data-blk]");
  if (bk) {
    if (songDragged) {
      songDragged = false;
      return true;
    }
    selB = selB === bk.dataset.blk ? null : bk.dataset.blk;
    paint();
    return true;
  }
  /* 0.25: a lane is picked, never placed on: the cursor goes where you tapped */
  const lp = e.target.closest("[data-lanepick]");
  if (lp) {
    selLane = selLane === lp.dataset.lanepick ? null : lp.dataset.lanepick;
    selB = null;
    paint();
    return true;
  }
  const ln = e.target.closest("[data-lane]");
  if (ln) {
    const r = ln.getBoundingClientRect();
    selLane = ln.dataset.lane;
    selB = null;
    songCur = snap16(Math.floor(((e.clientX - r.left) / songBW) * 16) / 16);
    paint();
    return true;
  }
}

/* start.js calls this: taps on the Song page */
function wireSongPage() {
  $("panel").addEventListener("click", (e) => {
    if (view !== "song") return;
    if (songTapTopBar(e)) return;
    if (songTapCursorZoomAdd(e)) return;
    if (songTapBlockTools(e)) return;
    if (songTapBlockOrLane(e)) return;
  });
}

/* the last line, so a file cut short never says it */
window.SCRIBE_FILES.arrived("song-page", "1.3.1c");
