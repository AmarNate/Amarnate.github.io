"use strict";
/* The Scribe · keys.js: the keys and the pads, held notes, the keys that fit */

/* =========================== KEYBOARD ================================== */
const isDesk = () => window.matchMedia("(min-width:960px) and (min-aspect-ratio:5/4)").matches;
/* the white keys, then the black keys on top of them */
function keyboardKeysHtml(h, oc, base, W, H, col, cap, BW) {
  for (let o = 0; o < oc; o++)
    DB.WHITE.forEach((s, i) => {
      const m = base + o * 12 + s;
      h +=
        '<div class="wk" data-m="' +
        m +
        '" style="left:' +
        (o * 7 + i) * W +
        "px;width:" +
        W +
        "px;height:" +
        H +
        "px;--hi:" +
        col +
        '">' +
        cap(m) +
        mName(m) +
        "</div>";
    });
  for (let o = 0; o < oc; o++)
    DB.BLACK.forEach(([s, wi]) => {
      const m = base + o * 12 + s;
      h +=
        '<div class="bk" data-m="' +
        m +
        '" style="left:' +
        ((o * 7 + wi) * W - BW / 2) +
        "px;width:" +
        BW +
        "px;height:" +
        Math.round(H * 0.62) +
        "px;--hi:" +
        col +
        '">' +
        cap(m) +
        mName(m) +
        "</div>";
    });
  return h;
}
/* builds the keyboard to fit the room it has */
function buildKB() {
  const kb = $("kb"),
    desk = isDesk(),
    wide = !desk && window.innerWidth >= 820;
  /* phone: one octave. tablet: two. desktop: three, measured against the right
     column itself rather than the window, and as tall as the column allows. */
  const octs = desk ? 3 : wide ? 2 : 1;
  const phoneLand = window.matchMedia("(orientation:landscape) and (max-height:560px) and (max-width:959px)").matches;
  let avail = Math.min(window.innerWidth, 760) - 16 - 22,
    H = phoneLand ? 88 : wide ? 176 : document.body.classList.contains("kb-tall") ? 186 : 158;
  /* measure the card the keys sit in, not the window: on the phone on its side the
     island's safe area and the grid decide the width, and keys must not fall off it */
  const box = $("bKb").getBoundingClientRect();
  if (box.width > 120) {
    const cs = getComputedStyle($("bKb"));
    avail = Math.floor(box.width - (parseFloat(cs.paddingLeft) || 0) - (parseFloat(cs.paddingRight) || 0)) - 2;
  }
  if (desk) {
    /* 0.26: on a computer the keyboard runs along the bottom like an instrument:
       as many octaves as fit at a comfortable key width, a fixed playable height */
    avail = Math.max(300, Math.floor(box.width) - 32);
    H = Math.round(Math.max(132, Math.min(200, window.innerHeight * 0.165)));
  }
  /* 0.24: sideways, the card may be capped shorter than the keys; the keys follow the cap, so the note names stay in view */
  /* α1.3.1b: upright too. in Layers and Shape the card is lower than the keys, and it cut 54 of their 150 pixels off the
     bottom: the names, and all of a white key that isn't between two black ones */
  if (!desk) {
    const mh = parseFloat(getComputedStyle($("bKb")).maxHeight);
    if (isFinite(mh)) H = Math.max(40, Math.min(H, Math.floor(mh) - 6));
  }
  const oc = desk ? Math.max(2, Math.min(5, Math.floor(avail / (7 * 48)))) : octs;
  const W = Math.max(44, Math.floor(avail / (oc * 7))),
    BW = Math.round(W * 0.62);
  /* with four or more octaves the computer keys sit in the middle two */
  const base = (octave + 1 - (oc >= 4 ? 1 : 0)) * 12,
    col = IN(inst).c,
    kb0 = (octave + 1) * 12;
  const cap = (m) => {
    if (!desk) return "";
    const k = KEY_AT[m - kb0];
    return k ? '<i class="kk">' + k.toUpperCase() + "</i>" : "";
  };
  let h = "";
  h = keyboardKeysHtml(h, oc, base, W, H, col, cap, BW);
  /* a key held while the keyboard is drawn again ends here: the phone sends its finger-up to a key that is gone */
  [...live.keys()].filter((k) => k[0] === "k" && !k.startsWith("kb_")).forEach(noteOff);
  kb.style.height = H + "px";
  kb.style.width = oc * 7 * W + "px";
  kb.innerHTML = h;
  $("kbLbl").dataset.span = mName(base) + " \u2013 " + mName(base + oc * 12 - 1);
  markFitKeys();
  markRange();
  $("bSound").textContent = IN(inst).n;
  $("bSound").style.setProperty("--c", IN(inst).c);
  const d = inst === "drums";
  $("kb").classList.toggle("hidden", d);
  $("dpads").classList.toggle("hidden", !d);
}
/* which computer key plays which offset from the keyboard's first C (0.26: printed on the keys on a computer) */
const KEY_AT = (() => {
  const o = {};
  Object.keys(DB.KEYS).forEach((k) => {
    const v = DB.KEYS[k];
    if (o[v] == null) o[v] = k;
  });
  return o;
})();
/* =========================== KEYS THAT FIT ============================== */
/* the key the sketch is in, read from every pitched note in it. null when there
   is nothing with pitch yet. pc = the root, minor = which scale. */
const MAJ_SCALE = [0, 2, 4, 5, 7, 9, 11],
  MIN_SCALE = [0, 2, 3, 5, 7, 8, 10];
/* the key the other layers are in */
function sketchKey(exceptId) {
  const midis = layers
    .filter((l) => l.id !== exceptId && !l.mute)
    .flatMap((l) => l.ev.filter((e) => !e.pad).map((e) => e.midi));
  if (!midis.length) return null;
  return detectKey(midis);
}
/* the seven notes of a key */
function scaleSet(k) {
  const s = new Set();
  (k.minor ? MIN_SCALE : MAJ_SCALE).forEach((i) => s.add((k.pc + i) % 12));
  return s;
}
/* puts the dots on the keys that fit, and the green one on the root */
function markFitKeys() {
  const kb = $("kb");
  if (!kb) return;
  const k = fitKeys ? sketchKey() : null,
    set = k ? scaleSet(k) : null;
  kb.querySelectorAll("[data-m]").forEach((el) => {
    const pc = ((+el.dataset.m % 12) + 12) % 12;
    el.classList.toggle("fit", !!(set && set.has(pc)));
    el.classList.toggle("root", !!(k && pc === k.pc));
  });
  /* on the phone there is room for one of the two: the key the sketch is in, or how high the keyboard stands */
  const lbl = $("kbLbl"),
    span = lbl.dataset.span || "";
  lbl.textContent = !k ? span : isDesk() ? span + " \u00b7 fits " + k.name : "fits " + k.name;
}
/* 0.24: where a sound's real recordings stop. far = covered by a stretched
   neighbour; none = nothing within an octave, the rough stand-in plays. */
function markRange() {
  const kb = $("kb");
  if (!kb) return;
  const P = PACKS[inst],
    ok = !!(P && P.state === "ready");
  kb.querySelectorAll("[data-m]").forEach((el) => {
    const m = +el.dataset.m,
      has = ok && !!P.map[m],
      nb = ok && !has && !!nearest(inst, m);
    el.classList.toggle("far", ok && !has && nb);
    el.classList.toggle("none", ok && !has && !nb);
  });
}
const rangeTold = {};
/* says once when a key is past the instrument's real range */
function rangeNote(el) {
  if (!el || rangeTold[inst]) return;
  const far = el.classList.contains("far"),
    none = el.classList.contains("none");
  if (!far && !none) return;
  rangeTold[inst] = 1;
  toast(
    far
      ? IN(inst).n + " has no real recording here: the nearest real note is stretched"
      : IN(inst).n + " has no recording this far: a rough stand-in plays",
  );
}
/* a held key is lit from behind its own face (his pick C), and the lacquer above it takes the colour. nothing sits on the key */
function keyLit(el) {
  el.classList.add("hit");
  const r = el.getBoundingClientRect();
  fieldHears(0.75, IN(inst).c, (r.left + r.width / 2) / innerWidth);
}
/* what the keyboard sounds like: the selected layer's shape when there is one,
   the keyboard's own shape otherwise. while recording, the layer being recorded. */
function kbShape() {
  const l = recording && recL ? recL : layers.find((x) => x.id === selL);
  return l && l.sh ? l.sh : shape;
}
let kbLast = { midi: null, off: 0 };
/* a key or pad goes down: it sounds, and while recording it is written into the take */
function noteOn(key, midi, padId) {
  if (live.has(key)) return;
  const t0 = recording
    ? Math.max(0, (performance.now() - recT0) * rate)
    : null; /* half speed: played slow, lands at real speed */
  let v = null,
    m = midi;
  const recVol = recL ? layVol(recL) : 1,
    sh = kbShape();
  if (inst === "drums") {
    drum(padId, sh, recVol);
    m = (DB.PADS.find((p) => p.id === padId) || DB.PADS[0]).m;
  } else {
    const from =
      kbLast.midi == null ? null : { d: midi - kbLast.midi, gap: live.size ? 0 : performance.now() - kbLast.off };
    v = voice(inst, midi, sh, null, 1, recVol, from);
    kbLast.midi = midi;
  }
  live.set(key, { v, midi: m, padId, t0, inst });
  showNote(m, padId);
  if (inst === "drums" && recording) addNote({ midi: m, pad: padId, start: t0, dur: 130 });
}
/* a key or pad comes up: the note ends */
function noteOff(key) {
  const h = live.get(key);
  if (!h) return;
  live.delete(key);
  kbLast.off = performance.now();
  if (h.v) release(h.v);
  if (recording && h.inst !== "drums" && h.t0 != null)
    addNote({ midi: h.midi, pad: null, start: h.t0, dur: Math.max(70, (performance.now() - recT0) * rate - h.t0) });
}
let overStep = 0,
  overIn = 0; /* keep adding: the cycle we are riding and where the layer's window starts */
function addNote(e) {
  if (!recL) return;
  /* 0.23.1: a drum layer only takes pads, a played layer only takes keys */
  if ((recL.inst === "drums") !== !!e.pad) return;
  let start = Math.round(e.start),
    dur = Math.round(e.dur);
  if (recMode === "over" && overStep > 0) {
    /* the loop came round: this note lands on its place inside the cycle */
    const pos = ((start % overStep) + overStep) % overStep;
    start = Math.round(overIn + pos);
    dur = Math.max(40, Math.min(dur, Math.round(overStep - pos)));
  }
  const n = { midi: e.midi | 0, pad: e.pad || null, start, dur };
  recL.ev.push(n);
  if (recMode === "over") overNew.push(n);
  recL.ev.sort((a, b) => a.start - b.start);
  renderStrip();
  if (view === "layers") paint();
  save();
}
let overNew = [];
/* every held note ends */
function allOff() {
  [...live.keys()].forEach(noteOff);
  document.querySelectorAll(".hit").forEach((el) => {
    el.classList.remove("hit");
  });
}
/* keys and pads under fingers: down, slide across, up */
function bindKeys(root, mk) {
  const down = (el, id) => {
    keyLit(el);
    rangeNote(el);
    const k = mk(el, id);
    el.dataset.live = k;
    noteOn(k, +el.dataset.m || 0, el.dataset.p || null);
  };
  root.addEventListener(
    "pointerdown",
    (e) => {
      const el = e.target.closest("[data-m],[data-p]");
      if (!el) return;
      e.preventDefault();
      try {
        root.setPointerCapture(e.pointerId);
      } catch (_) {}
      down(el, e.pointerId);
      onKeys.set(e.pointerId, el);
    },
    { passive: false },
  );
  /* α1.5: a finger that slides onto the next key plays it, and lets go of the one it came from */
  root.addEventListener("pointermove", (e) => {
    const was = onKeys.get(e.pointerId);
    if (!was) return;
    const at = document.elementFromPoint(e.clientX, e.clientY),
      el = at && root.contains(at) ? at.closest("[data-m],[data-p]") : null;
    if (!el || el === was) return;
    onKeys.set(e.pointerId, el);
    down(el, e.pointerId);
    noteOff(mk(was, e.pointerId));
    was.classList.remove("hit");
    delete was.dataset.live;
  });
}
const onKeys = new Map(); /* which key each finger is on */
/* a finger lifts, wherever it is by then: its own note ends and nobody else's. until α1.3.1b any finger lifting
   ended every held note, so a bass under a melody was cut, and written down short. */
function fingerUp(e) {
  onKeys.delete(e.pointerId);
  [...live.keys()].filter((k) => !k.startsWith("kb_") && k.endsWith("_" + e.pointerId)).forEach(noteOff);
  document.querySelectorAll("[data-live]").forEach((el) => {
    if (live.has(el.dataset.live)) return;
    el.classList.remove("hit");
    delete el.dataset.live;
  });
}

/* start.js calls this: draws the pads and puts fingers on the keys */
function wireKeys() {
  $("dpads").innerHTML = DB.PADS.map(
    (p, i) =>
      '<button class="dpad" data-p="' +
      p.id +
      '"><i class="kk">' +
      String(KEY_AT[i] || "").toUpperCase() +
      "</i>" +
      p.n +
      "</button>",
  ).join("");
  bindKeys($("kb"), (el, p) => "k" + el.dataset.m + "_" + p);
  bindKeys($("dpads"), (el, p) => "p" + el.dataset.p + "_" + p);
  document.addEventListener("pointerup", fingerUp);
  document.addEventListener("pointercancel", fingerUp);
  window.addEventListener("blur", allOff);
}

/* start.js calls this: the computer's own keys: space, enter, undo, the letters that play */
function wireTyping() {
  document.addEventListener("keydown", (e) => {
    const tn = e.target.tagName;
    if (tn === "INPUT" || tn === "TEXTAREA" || tn === "SELECT") return;
    /* 0.26 on a computer: Space plays, Enter records, Ctrl/Cmd+Z undoes (Shift for redo), Esc closes a sheet or the tour */
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "z") {
      e.preventDefault();
      if (e.shiftKey) redo();
      else undo();
      return;
    }
    if (e.key === "Escape") {
      if (tour.on) endTour(false);
      else if (!$("sheet").classList.contains("hidden")) sheetAway();
      return;
    }
    if (!$("sheet").classList.contains("hidden") || tour.on) return;
    if (e.repeat || e.metaKey || e.ctrlKey || e.altKey) return;
    if (e.key === " ") {
      e.preventDefault();
      if (document.activeElement && document.activeElement.blur) document.activeElement.blur();
      if (view === "song") playSong();
      else togglePlay();
      return;
    }
    if (e.key === "Enter") {
      e.preventDefault();
      if (document.activeElement && document.activeElement.blur) document.activeElement.blur();
      startOrStop();
      return;
    }
    const k = e.key.toLowerCase();
    if (DB.KEYS[k] === undefined) return;
    e.preventDefault();
    if (inst === "drums") {
      const p = padAt(DB.KEYS[k]);
      noteOn("kb_" + k, 0, p.id);
      const el = $("dpads").querySelector('[data-p="' + p.id + '"]');
      if (el) {
        keyLit(el);
      }
      return;
    }
    const m = (octave + 1) * 12 + DB.KEYS[k];
    noteOn("kb_" + k, m, null);
    const el = $("kb").querySelector('[data-m="' + m + '"]');
    if (el) {
      keyLit(el);
    }
  });
  document.addEventListener("keyup", (e) => {
    const k = e.key.toLowerCase();
    if (DB.KEYS[k] === undefined) return;
    noteOff("kb_" + k);
    document.querySelectorAll(".hit").forEach((el) => {
      if (!el.dataset.live) {
        el.classList.remove("hit");
      }
    });
  });
}

/* start.js calls this: the octave buttons */
function wireOctave() {
  $("bDn").onclick = () => {
    if (octave > DB.OCT_MIN) {
      allOff();
      octave--;
      buildKB();
    }
  };
  $("bUp").onclick = () => {
    if (octave < DB.OCT_MAX) {
      allOff();
      octave++;
      buildKB();
    }
  };
}

/* the last line, so a file cut short never says it */
window.SCRIBE_FILES.arrived("keys", "1.5");
