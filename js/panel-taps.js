"use strict";
/* The Scribe · panel-taps.js: what every tap and slider in the work panel does */

/* a touch slider moved: the picked notes take the new amount */
function panelSlideTouch(e) {
  const fxr = e.target.closest("[data-fx]");
  if (fxr) {
    const l = layers.find((x) => x.id === selL),
      ev = l && l.ev[selN];
    if (!ev || !ev.fx) return true;
    const k = fxr.dataset.fx,
      v = Math.max(0, Math.min(1, (+fxr.value || 0) / 100));
    /* α1.4: swell, fade and bend each have their own amount. one slider used to set all three at once */
    const least = ["v", "s", "f", "b"].includes(k) ? Math.max(0.05, v) : v;
    ev.fx[k] = k === "b" ? Math.sign(ev.fx.b) * least : least;
    /* α1.2: the same knob on every picked note */
    picked(l).forEach((o) => {
      if (o === ev || !o.fx) return;
      /* α1.4: an amount only reaches a note that has that touch, and a bend keeps its own direction */
      if (["v", "s", "f", "b", "w", "wa", "st", "sl", "c", "e"].includes(k) && !o.fx[k]) return;
      o.fx[k] = k === "b" ? Math.sign(o.fx.b) * Math.abs(ev.fx.b) : ev.fx[k];
    });
    const kd = Object.values(DB.TOUCH_KNOBS)
      .flat()
      .find((d) => d.k === k);
    $("svFx" + k).textContent =
      k === "vr"
        ? vibWord(v) + " \u00b7 " + (3.2 + v * 6.5).toFixed(1) + "/s"
        : k === "v"
          ? Math.round(ev.fx.v * 100) + "%"
          : kd
            ? knobWord(kd, Math.abs(ev.fx[k]), strikes(l, ev))
            : Math.round(v * 100) + "%";
    lightFaders($("panel"));
    document
      .querySelectorAll("[data-vp]")
      .forEach((b, i) => b.classList.toggle("on", k === "vr" && Math.abs(v - VIB[i].vr) < 0.09));
    save();
    return true;
  }
}
/* a shape slider, the layer volume, even out the holds */
function panelSlideShapeAndVolume(e) {
  const r = e.target.closest("[data-k]");
  if (r) {
    setShape(r.dataset.k, (+r.value || 0) / 100);
    syncSliders();
    save();
    return true;
  }
  if (e.target.id === "layVol") {
    const l = layers.find((x) => x.id === selL);
    if (!l) return true;
    l.vol = Math.max(0, Math.min(1, (+e.target.value || 0) / 100));
    const sv = $("svLayVol");
    if (sv) sv.textContent = Math.round(l.vol * 100) + "%";
    renderStrip();
    save();
    return true;
  }
  if (e.target.id === "evenHolds") {
    const l = layers.find((x) => x.id === selL);
    if (!l) return true;
    l.even = Math.max(0, Math.min(1, (+e.target.value || 0) / 100));
    applyEven(l);
    const sv = $("svEven");
    if (sv) sv.textContent = Math.round(l.even * 100) + "%";
    drawScope();
    save();
    return true;
  }
}
let typedAt = 0;
/* make them this long, the notepad, start from and cut after */
function panelSlideHoldsAndTrim(e) {
  if (e.target.id === "holdLen") {
    const l = layers.find((x) => x.id === selL);
    if (!l) return true;
    l.holdMs = Math.max(80, Math.min(1600, +e.target.value || 240));
    if (!(l.even > 0)) {
      l.even = 1;
      const ev = $("evenHolds"),
        se = $("svEven");
      if (ev) ev.value = 100;
      if (se) se.textContent = "100%";
    }
    applyEven(l);
    const sv = $("svHold");
    if (sv) sv.textContent = (l.holdMs / 1000).toFixed(2) + "s";
    drawScope();
    save();
    return true;
  }
  if (e.target.id === "inTune" || e.target.id === "nud") {
    const l = layOf(selL);
    if (e.target.id === "nud") {
      l.nud = +e.target.value;
      $("svNud").textContent = nudWord(l.nud);
    } else {
      l.inTune = +e.target.value / 100;
      $("svTune").textContent = tuneWord(l.inTune);
    }
    save();
    return true;
  }
  if (e.target.id === "np") {
    /* a pause in the typing ends one undo step and starts the next */
    if (Date.now() - typedAt > 1500) snap();
    typedAt = Date.now();
    notepad = e.target.value;
    save();
  }
  const tr = e.target.closest("[data-trim]");
  if (tr) {
    const l = layers.find((x) => x.id === selL);
    if (!l) return true;
    const tw = trimWindow(l);
    if (tr.dataset.trim === "in") setTrim(+tr.value, tw.tOut, true);
    else setTrim(tw.tIn, +tr.value, true);
  }
}
/* a tap on the ruler under the note picture: play starts from there */
function panelTapPlayStart(e) {
  const sx = e.target.closest("#scopeX");
  if (sx) {
    const l = layers.find((x) => x.id === selL);
    if (!l) return true;
    const r = sx.getBoundingClientRect(),
      tw = trimWindow(l);
    const raw = Math.max(0, Math.min(1, (e.clientX - r.left) / r.width)) * tw.raw,
      u = unitMs();
    let f = Math.round(Math.max(0, raw - tw.tIn) / u) * u;
    if (f < 150) f = 0;
    mainFrom = f;
    if (playing && !soloId && playMode !== "song") {
      const m = playMode;
      stop();
      if (m === "all") playAll();
      else togglePlay();
    }
    paint();
    toast(
      f ? "play starts at " + (f / 1000).toFixed(2) + "s \u00b7 tap near 0s for the top" : "play starts from the top",
    );
    return true;
  }
}
/* a ? button, a stamp put on, a stamp taken off, the stamp pool opened or closed */
function panelTapStamps(e) {
  const h = e.target.closest("[data-help]");
  if (h) {
    openHelp(h.dataset.help);
    return true;
  }
  const pre = e.target.closest("[data-pre]");
  if (pre) {
    const i = +pre.dataset.pre,
      p = STAMPS[i];
    if (!p) return true;
    snap();
    withShape((sh) => stampOn(sh, i));
    paint();
    save();
    toast(i === 0 ? "stack cleared" : p.n + " stamped");
    hearIt();
    return true;
  }
  const un = e.target.closest("[data-unstamp]");
  if (un) {
    const pos = +un.dataset.unstamp;
    let nm = "";
    snap();
    withShape((sh) => {
      const i = (sh.st || [])[pos];
      nm = STAMPS[i] ? STAMPS[i].n : "";
      return stampOff(sh, pos);
    });
    paint();
    save();
    toast(nm ? nm + " off" : "stamp off");
    hearIt();
    return true;
  }
  const pl = e.target.closest("[data-act=pool]");
  if (pl) {
    poolOpen = !poolOpen;
    paint();
    return true;
  }
}
/* step to the next note, a vibrato word, a touch switched on or off */
function panelTapTouches(e) {
  const nn = e.target.closest("[data-nn]");
  if (nn) {
    const l = layers.find((x) => x.id === selL);
    if (!l || !l.ev.length) return true;
    const order = l.ev.map((x, i) => i).sort((a, b) => l.ev[a].start - l.ev[b].start);
    let k = order.indexOf(selN);
    k = (k + +nn.dataset.nn + order.length) % order.length;
    selN = order[k];
    selNs = [selN];
    paint();
    hearNote(l, l.ev[selN]);
    return true;
  }
  const vp = e.target.closest("[data-vp]");
  if (vp) {
    const l = layers.find((x) => x.id === selL),
      ev = l && l.ev[selN];
    if (!ev || !ev.fx) return true;
    const P = VIB[+vp.dataset.vp];
    ev.fx.vr = P.vr;
    ev.fx.v = P.v;
    paint();
    save();
    hearNote(l, ev);
    return true;
  }
  const tk = e.target.closest("[data-tk]");
  if (tk) {
    const l = layers.find((x) => x.id === selL),
      notes = picked(l);
    if (!notes.length) return true;
    snap();
    notes.forEach((ev) => setTouch(ev, tk.dataset.tk, !tk.classList.contains("on")));
    paint();
    save();
    hearNote(l, notes[0]);
    return true;
  }
}
/* a handed ending taken off, notes moved up or down in pitch */
function panelTapHandAndPitch(e) {
  /* an ending handed over before α1.5: it can be taken off */
  if (e.target.closest("[data-hand]")) {
    snap();
    joins = joins.filter((j) => j.from !== selL);
    paint();
    save();
    return true;
  }
  const pt = e.target.closest("[data-pitch]");
  if (pt) {
    const l = layers.find((x) => x.id === selL);
    if (!l) return true;
    if (l.inst === "drums") {
      toast("drums have no pitch");
      return true;
    }
    const notes = pt.dataset.all ? l.ev : picked(l);
    if (!notes.length) {
      toast("tap a note in the picture first");
      return true;
    }
    snap();
    transpose(notes, +pt.dataset.pitch);
    renderStrip();
    paint();
    save();
    const first = notes.slice().sort((a, b) => a.start - b.start)[0];
    if (first) hearNote(l, first);
    return true;
  }
}
/* a fold opened or closed, the layer moved to a project, a take picked or dropped */
function panelTapFoldsAndTakes(e) {
  const fd = e.target.closest("[data-fold]");
  if (fd) {
    openRoom(fd.dataset.fold);
    panelScroll[view] = 0;
    paint();
    const rest = $("panel").querySelector(".panel-rest");
    if (rest) rest.scrollTop = 0;
    return true;
  }
  const mp = e.target.closest("[data-movep]");
  if (mp) {
    const l = layers.find((x) => x.id === selL);
    if (l) moveLayerTo(l, mp.dataset.movep === "new" ? "new" : +mp.dataset.movep);
    return true;
  }
  const tk2 = e.target.closest("[data-take]");
  if (tk2) {
    const l = layers.find((x) => x.id === selL);
    if (!l) return true;
    snap();
    switchTake(l, +tk2.dataset.take);
    renderStrip();
    paint();
    save();
    toast("take " + ((l.take | 0) + 1));
    return true;
  }
  const dt = e.target.closest("[data-droptake]");
  if (dt) {
    const l = layers.find((x) => x.id === selL);
    if (!l) return true;
    snap();
    dropTake(l, +dt.dataset.droptake);
    renderStrip();
    paint();
    save();
    toast("take dropped");
    return true;
  }
}
/* hear it, the layer's sound, another take, keep adding, hear my hum, fit to key, back to the layer's shape */
function panelActHearAndFit(act, l) {
  if (act === "hearit" || act === "hearbare") {
    hearIt(act === "hearbare");
    return true;
  }
  if (act === "tolist") {
    toList();
    return true;
  }
  if (act === "laysound") {
    if (!l) return true;
    openSound(l.id);
    return true;
  }
  if (act === "retake") {
    if (!l) return true;
    if (l.inst === "sing") openSing(l);
    else armRec("take", l.id);
    return true;
  }
  if (act === "overdub") {
    if (!l || !l.loop) return true;
    armRec("over", l.id);
    return true;
  }
  if (act === "hearhum") {
    if (!l) return true;
    humHear(l);
    return true;
  }
  if (act === "fitkey") {
    if (!l || !l.ev.length) return true;
    const k = fitKeyOf(l);
    if (!k) {
      toast("nothing with pitch to fit to yet");
      return true;
    }
    snap();
    const moved = fitToKey(l, k);
    renderStrip();
    paint();
    save();
    markFitKeys();
    toast(moved ? moved + (moved === 1 ? " note" : " notes") + " moved into " + k.name : "already in " + k.name);
    const f = l.ev.slice().sort((a, b) => a.start - b.start)[0];
    if (f) hearNote(l, f);
    return true;
  }
  if (act === "undress") {
    if (!l) return true;
    snap();
    picked(l).forEach((e) => {
      e.sh = undefined;
    });
    paint();
    save();
    toast("back to the layer's shape");
    return true;
  }
  if (act === "toshape") {
    setView("shape");
    return true;
  }
}
/* hear one note, tempo from this layer, tighten to the beat, nudge and stretch the picked notes */
function panelActTiming(act, l) {
  if (act === "hearnote") {
    const ev = l.ev[selN];
    if (ev) hearNote(l, ev);
    return true;
  }
  if (act === "tempofrom") {
    const f = findBeat(hitsOf(l));
    if (!f) {
      toast("there are too few notes in it to hear a beat");
      return true;
    }
    snap();
    leadWith(l, f);
    settleRound(l);
    renderStrip();
    paint();
    save();
    toast("the beat comes from here now");
    return true;
  }
  if (act === "tighten") {
    if (!l.ev.length) return true;
    snap();
    tighten(l);
    renderStrip();
    paint();
    save();
    toast("tightened to the beat");
    return true;
  }
  if (act === "nudgeL") {
    snap();
    if (nudgePicked(l, -unitMs())) {
      renderStrip();
      paint();
      save();
    }
    return true;
  }
  if (act === "nudgeR") {
    snap();
    if (nudgePicked(l, unitMs())) {
      renderStrip();
      paint();
      save();
    }
    return true;
  }
  if (act === "shorten") {
    snap();
    if (stretchPicked(l, -unitMs())) {
      paint();
      save();
    }
    return true;
  }
  if (act === "lengthen") {
    snap();
    if (stretchPicked(l, unitMs())) {
      paint();
      save();
    }
    return true;
  }
}
/* pick many, all, none; undo and redo; reset the shape or the song; touches copied or cleared */
function panelActPicksAndResets(act, l) {
  if (act === "pickmore") {
    pickMore = !pickMore;
    paint();
    return true;
  }
  if (act === "pickall") {
    if (!l.ev.length) {
      toast("nothing to pick yet");
      return true;
    }
    selNs = l.ev.map((x, i) => i);
    selN = selNs[0];
    paint();
    toast(selNs.length + (selNs.length === 1 ? " note picked" : " notes picked"));
    return true;
  }
  if (act === "clearpick") {
    selNs = [];
    selN = -1;
    paint();
    return true;
  }
  if (act === "undo") {
    undo();
    return true;
  }
  if (act === "redo") {
    redo();
    return true;
  }
  if (act === "resetlay") {
    snap();
    l.sh = { ...DB.SHAPE0 };
    l.even = 0;
    l.holdMs = undefined;
    applyEven(l);
    l.ev.forEach((e) => {
      e.sh = undefined;
    });
    paint();
    save();
    toast("shape reset");
    return true;
  }
  if (act === "resetsong") {
    snap();
    song = [];
    arr = [];
    parts = [];
    selArr = null;
    selB = null;
    paint();
    save();
    toast("song cleared");
    return true;
  }
  if (act === "fxall") {
    const ev = l.ev[selN];
    if (!ev) return true;
    snap();
    l.ev.forEach((x) => {
      x.fx = ev.fx ? { ...ev.fx } : undefined;
    });
    paint();
    save();
    toast("copied to every note");
    return true;
  }
  if (act === "fxclear") {
    snap();
    picked(l).forEach((ev) => {
      ev.fx = undefined;
    });
    paint();
    save();
    return true;
  }
}
/* duplicate the layer, takes and touches included */
function panelActDuplicate(act, l) {
  if (act === "dup") {
    snap();
    const c = {
      ...l,
      id: newId(),
      sh: { ...l.sh },
      vol: layVol(l),
      ev: l.ev.map((x) => ({ ...x, fx: x.fx ? { ...x.fx } : undefined })),
      takes: (l.takes || []).map((t) => ({
        ev: t.ev.map((x) => ({ ...x, fx: x.fx ? { ...x.fx } : undefined })),
        ti: t.ti,
        to: t.to,
        hum: t.hum,
        aud: t.aud,
        round: t.round,
      })),
      take: l.take | 0,
    };
    const at = layers.indexOf(l);
    layers.splice(at + 1, 0, c);
    selL = c.id;
    selN = -1;
    selNs = [];
    renderStrip();
    paint();
    save();
    toast("layer copied · give it a sound");
    return true;
  }
}
/* repeats, anchor, mute, delete, empty, play this layer, trim silence */
function panelActLayerSwitches(act, l) {
  if (act === "loop") {
    snap();
    l.loop = !l.loop;
    if (l.loop && !anchorId) anchorId = l.id;
  } else if (act === "anchor") {
    snap();
    if (l.loop) anchorId = l.id;
  } else if (act === "mute") {
    snap();
    l.mute = !l.mute;
  } else if (act === "del") {
    snap();
    if (selLane === l.id) selLane = null;
    layers = layers.filter((x) => x.id !== l.id);
    song = song.filter((b) => b.lay !== l.id);
    joins = joins.filter((j) => j.from !== l.id && j.to !== l.id);
    tidyParts();
    beatAfterLoss();
    pruneSounds();
    selL = layers.length ? layers[0].id : null;
    layOpen = false;
    if (anchorId === l.id) anchorId = null;
    selN = -1;
    selNs = [];
    /* its hum stays on the shelf, so undo can bring all of it back; sweepHums() clears it later */
  } else if (act === "empty") {
    snap();
    l.ev = [];
    l.aud = undefined;
    l.round = undefined;
    l.trimIn = 0;
    l.trimOut = null;
    selN = -1;
    selNs = [];
  } else if (act === "playlay") {
    playLayer(l.id);
    return true;
  } else if (act === "trimsilence") {
    const first = firstAttack(l);
    setTrim(first, trimWindow(l).tOut);
    toast(first > 40 ? "start at " + (first / 1000).toFixed(2) + "s" : "already at the first note");
    return true;
  }
}
/* hear it: the picked notes, or the layer, exactly as laid out; on the keyboard four notes. bare = with no shape and no
   touches at all, so what they do can be heard by leaving them out */
function hearIt(bare) {
  boot();
  if (ctx.resume) ctx.resume();
  const l = layOf(selL),
    notes = l ? picked(l) : [],
    plain = (list) => (bare ? list.map((e) => ({ ...e, sh: { ...DB.SHAPE0 }, fx: undefined })) : list);
  if (playing) {
    stop();
    return;
  }
  if (notes.length) {
    if (l.inst === "sing") {
      hearSung(bare ? { ...l, sh: DB.SHAPE0 } : l, bare ? { ...notes[0], fx: undefined, sh: undefined } : notes[0]);
      return;
    }
    const t0 = Math.min(...notes.map((e) => e.start));
    play(plain(notes.map((e) => mixed(l, { ...e, start: e.start - t0 }, 0))), false, l.id);
    return;
  }
  if (l && l.ev.length) {
    if (voicesFirst(() => hearIt(bare))) return;
    play(plain(soundsOf(l).map((e) => mixed(l, e, 0))), false, l.id);
    return;
  }
  const id = l ? l.inst : inst,
    sh = bare ? { ...DB.SHAPE0 } : curShape();
  if (id === "drums") {
    drum("kick", sh);
    setTimeout(() => drum("snare", sh), 260);
    return;
  }
  const base = (IN(id).o + 1) * 12 + 7;
  [0, 260, 520, 780].forEach((d, i) => setTimeout(() => hear(voice(id, base + (i === 3 ? 5 : 0), sh), 200), d));
}

/* start.js calls this: sliders and taps in the work panel */
function wirePanel() {
  $("panel").addEventListener("input", (e) => {
    if (panelSlideTouch(e)) return;
    if (panelSlideShapeAndVolume(e)) return;
    if (panelSlideHoldsAndTrim(e)) return;
  });
  $("panel").addEventListener("change", (e) => {
    if (e.target.closest("[data-trim]")) {
      paint();
      save();
    }
    /* the first slider moved on a picked note gives it a shape of its own, and with it the way back */
    if (e.target.closest("[data-k]") && selNs.length) paint();
    if (e.target.closest("[data-fx]")) {
      const l = layers.find((x) => x.id === selL),
        ev = l && l.ev[selN];
      if (ev) hearNote(l, ev);
    }
  });
  $("panel").addEventListener("click", (e) => {
    if (panelTapPlayStart(e)) return;
    if (panelTapStamps(e)) return;
    if (panelTapTouches(e)) return;
    if (panelTapHandAndPitch(e)) return;
    if (panelTapFoldsAndTakes(e)) return;
    if (e.target.closest("[data-kbdown]")) $("np").blur();
    const a = e.target.closest("[data-act]");
    if (!a) return;
    const act = a.dataset.act,
      l = layers.find((x) => x.id === selL);
    if (panelActHearAndFit(act, l)) return;
    if (!l && act !== "resetsong") return;
    if (panelActTiming(act, l)) return;
    if (panelActPicksAndResets(act, l)) return;
    if (panelActDuplicate(act, l)) return;
    if (panelActLayerSwitches(act, l)) return;
    renderStrip();
    paint();
    save();
  });
}

/* the last line, so a file cut short never says it */
window.SCRIBE_FILES.arrived("panel-taps", "1.5");
