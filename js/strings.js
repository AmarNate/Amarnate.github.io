"use strict";
/* The Scribe · strings.js: every layer is a string: how it is drawn, and how it moves while it sounds */

/* =========================== THE STRINGS (α1.5) =========================
   a layer is a string across the instrument. it rises and falls with the melody, it is lit where there is a note and dark where
   there is none. a drum hit is a pluck in it. while it sounds, the part that is sounding shakes: three of it at once, because that
   is what an eye makes of something that moves too fast. */
const SOUNDING = []; /* what is sounding now, or in a moment: { lay, from, to, at, long } on the audio clock */
const STRUNG = new Map(); /* every string already drawn, until something in its layer changes */
let stringRaf = 0;
/* play has booked a note: its string will shake when it comes */
function stringHears(ev, when, dur) {
  if (OFF || !ev.lay || ev.at == null) return;
  SOUNDING.push({ lay: ev.lay, from: when, to: when + dur, at: ev.at, long: ev.a != null, colour: IN(playInst(ev)).c });
  if (!stringRaf) stringRaf = requestAnimationFrame(stringTick);
}
/* how high a pad sits on its string, and how hard it is plucked */
const PLUCK = { kick: -0.95, tomL: -0.6, tomM: -0.45, tomH: 0.5, snare: 0.8, hhc: 0.32, hho: 0.42, crash: 1 };
/* the shape of a layer's string: a row of points, each with how lit it is there. u = 0..1 along it */
function stringPoints(l, n) {
  const { tIn, tOut } = trimWindow(l),
    span = Math.max(1, tOut - tIn),
    ev = eventsOf(l),
    y = new Float32Array(n),
    lit = new Float32Array(n);
  const ms = ev.filter((e) => !e.pad).map((e) => e.midi),
    lo = ms.length ? Math.min(...ms) : 0,
    hi = ms.length ? Math.max(...ms) : 1,
    wide = Math.max(5, hi - lo),
    mid = (lo + hi) / 2;
  ev.forEach((e) => {
    const a = (e.start / span) * (n - 1),
      b = ((e.start + e.dur) / span) * (n - 1);
    if (e.pad) {
      const w = Math.max(2.2, n * 0.011),
        g = PLUCK[e.pad] || 0.5;
      for (let i = Math.max(0, Math.ceil(a - w)); i <= Math.min(n - 1, a + w * 2.4); i++) {
        const d = i < a ? 1 - (a - i) / w : Math.max(0, 1 - (i - a) / (w * 2.4));
        if (Math.abs(g * d) > Math.abs(y[i])) y[i] = g * d * d;
        lit[i] = Math.max(lit[i], d);
      }
      return;
    }
    const g = (2 * (e.midi - mid)) / wide;
    for (let i = Math.max(0, Math.floor(a)); i <= Math.min(n - 1, Math.max(a + 1, b)); i++) {
      y[i] = lit[i] ? Math.max(y[i], g) : g;
      lit[i] = 1;
    }
  });
  /* a melody glides from note to note; a pluck stays sharp */
  const soft = l.inst === "drums" ? n / 200 : n / 46;
  return { y: softened(softened(y, Math.max(1, Math.round(soft))), Math.max(1, Math.round(soft / 2))), lit };
}
/* corners become bends: a string can't jump */
function softened(a, r) {
  const o = new Float32Array(a.length);
  for (let i = 0; i < a.length; i++) {
    let s = 0,
      w = 0;
    for (let j = -r; j <= r; j++) {
      const k = i + j,
        g = r + 1 - Math.abs(j);
      if (k < 0 || k >= a.length) continue;
      s += a[k] * g;
      w += g;
    }
    o[i] = s / w;
  }
  return o;
}
/* "#rrggbb" and how see-through, as a colour the canvas takes */
function seeThrough(hex, a) {
  const n = parseInt(hex.slice(1), 16);
  return "rgba(" + ((n >> 16) & 255) + "," + ((n >> 8) & 255) + "," + (n & 255) + "," + a + ")";
}
/* draws one string into a picture of its own, once */
function stringPicture(l, w, h, dpr) {
  const off = l.mute ? 0.25 : PICK(l) ? 1 : 0.45,
    key = [
      w,
      h,
      dpr,
      l.inst,
      off,
      l.trimIn,
      l.trimOut,
      l.ev.length,
      l.ev.map((e) => e.start + ":" + e.midi + ":" + e.dur).join(),
    ].join("|"),
    had = STRUNG.get(l.id);
  if (had && had.key === key) return had;
  const cv = document.createElement("canvas"),
    n = Math.max(8, Math.floor(w / 1.5)),
    { y, lit } = stringPoints(l, n),
    g = cv.getContext("2d"),
    c = IN(l.inst).c;
  cv.width = Math.round(w * dpr);
  cv.height = Math.round(h * dpr);
  g.scale(dpr, dpr);
  g.lineCap = g.lineJoin = "round";
  const px = (i) => 2 + (i / (n - 1)) * (w - 4),
    py = (i) => h / 2 - y[i] * (h / 2 - 7);
  const whole = new Path2D();
  for (let i = 0; i < n; i++) whole.lineTo(px(i), py(i));
  /* at rest: it runs from its colour where it is struck into the dark where it rings out */
  const flow = g.createLinearGradient(0, 0, w, 0);
  flow.addColorStop(0, seeThrough(c, 0.5 * off));
  flow.addColorStop(0.45, seeThrough(c, 0.24 * off));
  flow.addColorStop(1, "rgba(70,150,160," + 0.22 * off + ")");
  g.strokeStyle = flow;
  g.lineWidth = 1;
  g.stroke(whole);
  /* where there is a note: the light in it, tight, with a readable core */
  const held = new Path2D();
  for (let i = 1; i < n; i++)
    if (lit[i] > 0.12 && lit[i - 1] > 0.12) {
      held.moveTo(px(i - 1), py(i - 1));
      held.lineTo(px(i), py(i));
    }
  [
    [9, 0.07],
    [5, 0.16],
    [2.2, 0.95],
  ].forEach(([wide, a]) => {
    g.strokeStyle = seeThrough(c, a * off);
    g.lineWidth = wide;
    g.stroke(held);
  });
  const pic = { key, cv, px, py, n, w, h };
  STRUNG.set(l.id, pic);
  return pic;
}
/* the part of a string that is sounding right now, shaking */
function drawShaking(g, pic, l, s, now, left, top) {
  const { tIn, tOut } = trimWindow(l),
    span = Math.max(1, tOut - tIn),
    gone = (now - s.from) * 1000 * rate,
    c = s.colour;
  let a = s.at,
    b = s.at + (s.to - s.from) * 1000 * rate;
  if (s.long) {
    /* a voice is one long run: the note he is in right now is the part that shakes */
    const t = tIn + s.at + gone,
      e = l.ev.find((x) => t >= x.start && t < x.start + x.dur);
    a = e ? e.start - tIn : s.at + gone;
    b = e ? a + e.dur : a + 1;
  }
  const i0 = Math.max(0, Math.round((a / span) * (pic.n - 1))),
    i1 = Math.min(pic.n - 1, Math.max(i0 + 5, Math.round((b / span) * (pic.n - 1)))),
    fade = Math.exp(-gone / 900) * 0.7 + 0.3,
    tall = Math.min(7, 2.4 + (i1 - i0) * 0.06) * fade,
    half = Math.max(1, Math.round((i1 - i0) / 60));
  [1, -1, 0].forEach((side) => {
    g.beginPath();
    for (let i = i0; i <= i1; i++) {
      const u = (i - i0) / (i1 - i0),
        bow = Math.sin(Math.PI * u) * Math.cos(Math.PI * 2 * half * u) * tall * side * Math.cos(now * 34);
      g.lineTo(left + pic.px(i), top + pic.py(i) + bow);
    }
    g.strokeStyle = side ? seeThrough(c, 0.42 * fade) : seeThrough(c, 0.95);
    g.lineWidth = side ? 1.4 : 2.6;
    g.stroke();
  });
  /* where the sound is: the one bright point */
  const k = Math.min(1, Math.max(0, (s.at + gone) / span)),
    i = Math.round(k * (pic.n - 1)),
    x = left + pic.px(i),
    y = top + pic.py(i),
    halo = g.createRadialGradient(x, y, 0, x, y, 15);
  halo.addColorStop(0, seeThrough(c, 0.55));
  halo.addColorStop(0.22, seeThrough(c, 0.2));
  halo.addColorStop(1, seeThrough(c, 0));
  g.fillStyle = halo;
  g.fillRect(x - 15, y - 15, 30, 30);
  g.fillStyle = "#dff6ee";
  g.beginPath();
  g.arc(x, y, 1.9, 0, 7);
  g.fill();
}
/* draws every string where its row is. now = the audio clock, when something sounds */
function drawStrings(now) {
  const cv = $("strings"),
    box = $("strip");
  if (!cv || !box.clientWidth) return;
  const dpr = Math.min(3, window.devicePixelRatio || 1),
    w = box.clientWidth,
    h = box.scrollHeight;
  if (cv.width !== Math.round(w * dpr) || cv.height !== Math.round(h * dpr)) {
    cv.width = Math.round(w * dpr);
    cv.height = Math.round(h * dpr);
    cv.style.height = h + "px";
  }
  const g = cv.getContext("2d");
  g.setTransform(dpr, 0, 0, dpr, 0, 0);
  g.clearRect(0, 0, w, h);
  g.lineCap = g.lineJoin = "round";
  const seen0 = box.scrollTop - 80,
    seen1 = box.scrollTop + box.clientHeight + 80;
  box.querySelectorAll(".string").forEach((el) => {
    const l = layOf(el.dataset.string),
      row = el.parentNode,
      top = row.offsetTop + el.offsetTop,
      left = row.offsetLeft + el.offsetLeft;
    if (!l || top > seen1 || top + el.offsetHeight < seen0) return;
    if (!l.ev.length) {
      g.strokeStyle = "rgba(90,170,178,.3)";
      g.lineWidth = 1;
      g.setLineDash([2, 6]);
      g.beginPath();
      g.moveTo(left + 2, top + el.offsetHeight / 2);
      g.lineTo(left + el.offsetWidth - 2, top + el.offsetHeight / 2);
      g.stroke();
      g.setLineDash([]);
      return;
    }
    const pic = stringPicture(l, el.offsetWidth, el.offsetHeight, dpr);
    g.drawImage(pic.cv, left, top, pic.w, pic.h);
    if (now == null) return;
    SOUNDING.filter((s) => s.lay === l.id && s.from <= now && s.to > now).forEach((s) =>
      drawShaking(g, pic, l, s, now, left, top),
    );
  });
}
/* one frame, for as long as anything is sounding */
function stringTick() {
  stringRaf = 0;
  const now = ctx ? ctx.currentTime : 0;
  for (let i = SOUNDING.length - 1; i >= 0; i--) if (SOUNDING[i].to < now) SOUNDING.splice(i, 1);
  /* the cloth takes the colour of whatever came in last */
  const last = SOUNDING.reduce((m, s) => (s.from <= now && (!m || s.from > m.from) ? s : m), null);
  if (last) fieldHears(0, last.colour, 0.5);
  drawStrings(now);
  drawWeaves(now);
  if (SOUNDING.length) stringRaf = requestAnimationFrame(stringTick);
}
/* what a row says about its layer, in a few words */
function layerWords(l) {
  if (!l.ev.length) return "empty \u00b7 red records here";
  const f = l.round ? null : loopFit(l),
    says = [l.loop ? "goes round" : "once"];
  if (l.mute) says.unshift("silenced");
  if (f && !f.ok) says.push('<b class="offbar">comes back ' + (f.off > 0 ? "early" : "late") + "</b>");
  if (layVol(l) < 0.99) says.push(Math.round(layVol(l) * 100) + "%");
  if (l.takes && l.takes.length) says.push("take " + ((l.take | 0) + 1) + " of " + (l.takes.length + 1));
  if (l.hum) says.push("your hum is kept");
  return says.join(" \u00b7 ");
}
/* one layer's row: its lamp, its name, its string, silence and play */
function layerRowHtml(l) {
  const on = playing && soloId === l.id,
    cls = [l.id === selL && "sel", l.mute && "off", layerAudible(l) && "live", !l.ev.length && "empty"].filter(Boolean);
  return (
    '<div class="lay ' +
    cls.join(" ") +
    '" data-lay="' +
    l.id +
    '" role="button" tabindex="0" aria-label="Open ' +
    esc(laneName(l)) +
    '" style="--c:' +
    IN(l.inst).c +
    '"><span class="lay-pick' +
    (PICK(l) ? " on" : "") +
    '" data-picklay="' +
    l.id +
    '" role="checkbox" aria-checked="' +
    PICK(l) +
    '" aria-label="Play this layer with play"><i></i></span><span class="ln">' +
    esc(laneName(l)) +
    '</span><span class="lm">' +
    layerWords(l) +
    '</span><span class="string" data-string="' +
    l.id +
    '"></span><span class="lay-mute' +
    (l.mute ? " on" : "") +
    '" data-mutelay="' +
    l.id +
    '" role="button" aria-label="' +
    (l.mute ? "Unsilence" : "Silence") +
    '"><svg class="ic" aria-hidden="true"><use href="#i-' +
    (l.mute ? "mute" : "sound") +
    '"></use></svg></span><span class="lay-play' +
    (on ? " on" : "") +
    '" data-playlay="' +
    l.id +
    '" role="button" aria-label="' +
    (on ? "Stop" : "Play this layer") +
    '"><svg class="ic" aria-hidden="true"><use href="#i-' +
    (on ? "stop" : "play") +
    '"></use></svg></span></div>'
  );
}
/* what stands where the strings will be, before there is one: the three ways in */
const arrivalHtml = () =>
  '<div class="arrival"><p class="arr-h">What\'s in your head?</p>' +
  '<button class="way play" data-way="play"><b>Play it</b><span>on the keys, or punch it on the drums</span></button>' +
  '<button class="way sing" data-way="sing"><b>Sing it</b><span>it stays your voice, and you can tune it after</span></button>' +
  '<button class="way hum" data-way="hum"><b>Hum it</b><span>it turns into notes, for any instrument</span></button></div>';
/* draws the rows and the small things that follow the layers around */
function renderStrip() {
  $("layN").textContent = layers.length === 1 ? "1 layer" : layers.length + " layers";
  $("projName").textContent = (projects[projIdx] || {}).name || "Project";
  $("playAll").classList.toggle("on", playing && playMode === "all");
  $("bPlay").innerHTML =
    '<svg class="ic" aria-hidden="true"><use href="#i-' + (playing ? "stop" : "play") + '"></use></svg>';
  const bare = document.body.classList.contains("no-layers");
  document.body.classList.toggle("no-layers", !layers.length);
  if (bare && layers.length) setTimeout(drawScope, 0); /* the picture had no room until now */
  const st = $("strip"),
    sy = st.scrollTop;
  st.innerHTML =
    '<canvas id="strings" aria-hidden="true"></canvas>' +
    (layers.length
      ? layers.map(layerRowHtml).join("") +
        '<div class="makers"><button class="addlay" id="addLay" aria-label="New empty layer">+ empty</button>' +
        '<button class="addlay sing" id="singLay" aria-label="Sing, and keep the voice">sing</button>' +
        '<button class="addlay hum" id="humLay" aria-label="Hum it first">hum</button></div>'
      : arrivalHtml());
  st.scrollTop = sy;
  const sl = layOf(selL);
  document.documentElement.style.setProperty("--selc", sl ? IN(sl.inst).c : "#7fd8d8");
  for (const id of STRUNG.keys()) if (!layOf(id)) STRUNG.delete(id);
  drawStrings(SOUNDING.length && ctx ? ctx.currentTime : null);
}
/* a tap on a row's own small controls. true when it was one of them */
function rowControl(e) {
  const pk = e.target.closest("[data-picklay]"),
    p = e.target.closest("[data-playlay]"),
    m = e.target.closest("[data-mutelay]");
  if (pk) {
    const l = layOf(pk.dataset.picklay);
    l.pk = !PICK(l);
    renderStrip();
    save();
  } else if (p) playLayer(p.dataset.playlay);
  else if (m) {
    const l = layOf(m.dataset.mutelay);
    l.mute = !l.mute;
    renderStrip();
    if (view === "layers") paint();
    save();
  }
  return !!(pk || p || m);
}
/* the three ways in, and the three small ones under the strings */
function rowMaker(e) {
  const way = e.target.closest("[data-way]"),
    w = way && way.dataset.way;
  if (e.target.closest("#addLay")) addEmptyLayer();
  else if (e.target.closest("#humLay") || w === "hum") openHum();
  else if (e.target.closest("#singLay") || w === "sing") openSing();
  else if (w === "play") {
    kbOpen = true;
    kbFold();
    toast("play something, or press red and play it in", 2600);
  } else return false;
  return true;
}
/* opens one layer: its tools come up */
function openLayer(id) {
  if (id !== selL) setPick(-1);
  selL = id;
  layOpen = true;
  if (view !== "shape") setView("layers");
  else setView("shape");
  renderStrip();
}

/* start.js calls this: taps on the strings */
function wireStrip() {
  $("strip").onclick = (e) => {
    if (rowMaker(e) || rowControl(e)) return;
    const b = e.target.closest("[data-lay]");
    if (b) openLayer(b.dataset.lay);
  };
  $("strip").addEventListener("keydown", (e) => {
    if (e.key === "Enter" && e.target.matches("[data-lay]")) {
      e.stopPropagation();
      openLayer(e.target.dataset.lay);
    }
  });
  $("strip").addEventListener("scroll", () => !SOUNDING.length && drawStrings(null), { passive: true });
}

/* the last line, so a file cut short never says it */
window.SCRIBE_FILES.arrived("strings", "1.5");
