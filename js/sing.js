"use strict";
/* The Scribe · sing.js: the singing layer: his voice, kept as a voice */

/* =========================== SINGING (α1.5) =============================
   the other layers play in his ears while he sings. what comes out is a layer like any other: it can be trimmed, repeated, shaped,
   put in parts, and every note in it can be picked and given a touch. l.aud = { k: where the voice is on the shelf, sr, n }.
   l.ev = the notes that were heard in it: o = how high it was sung, z = the key that was nearest, midi = where it goes now.
   l.inTune = how far it is pulled onto its notes. l.nud = the whole voice earlier or later, in ms. */
const VOX = {}; /* the voices that are in memory: { sr, x: the sound, hz: how high, puffs } */
const SUNG = new Map(); /* the same voices at the heights that were asked for, newest last */
let sing = null;
/* a voice from memory, or from the shelf */
async function voxGet(l) {
  if (!l.aud || !l.aud.k) return null;
  const k = l.aud.k;
  if (VOX[k]) return VOX[k];
  const v = await kvGet("hums", k);
  if (!v || !v.pcm) {
    NOT_HERE.add(k);
    return null;
  }
  NOT_HERE.delete(k);
  const x = fromInt16(v.pcm),
    hz = v.hz ? new Float32Array(v.hz) : await pitchTrack(x, v.sr);
  let pk = 0.001;
  for (let i = 0; i < x.length; i += 2) pk = Math.max(pk, Math.abs(x[i]));
  return (VOX[k] = { sr: v.sr, x, hz, pk, puffs: puffsOf(x, v.sr, hz) });
}
/* every voice in these layers, ready to sound */
const loadVoices = (list) =>
  Promise.all(
    (list || layers).filter((l) => l.inst === "sing" && l.aud).map((l) => voxGet(l).catch(() => NOT_HERE.add(l.aud.k))),
  );
const voxHere = (l) => !!(l.aud && VOX[l.aud.k]);
const NOT_HERE = new Set(); /* voices this device was asked for and doesn't have */
/* was this voice looked for already, found or not */
const voxKnown = (l) => !l.aud || !!VOX[l.aud.k] || NOT_HERE.has(l.aud.k);
let toldGone = "";
/* the voices were looked for. one that isn't on this device is said once: the choir sings its notes meanwhile */
function voicesCame() {
  const gone = layers.filter((l) => l.inst === "sing" && !voxHere(l));
  const names = gone.map((l) => l.id).join();
  if (gone.length && names !== toldGone)
    toast("your voice isn't on this device, so the choir sings it. A file with your voice in it brings it here", 6000);
  toldGone = names;
  if (layers.some((l) => l.inst === "sing")) {
    renderStrip();
    if (view === "layers") drawScope();
  }
}
/* how hard a shape pulls a voice onto its notes, on top of In tune */
const pullOf = (sh) => (sh.chrome > 0.03 ? 1 : sh.tune > 0.03 ? Math.min(1, 0.25 + sh.tune * 0.85) : 0);
const tuneOf = (l) => (l.inTune == null ? 0.7 : l.inTune);
/* what one tuned copy of a voice is called on the shelf of them */
const sungName = (l, sh, up, slow) =>
  [l.aud.k, tuneOf(l).toFixed(2), pullOf(sh).toFixed(2), up, slow, l.ev.map((e) => e.midi).join(",")].join("|");
/* the tuned copies these layers will need that aren't made yet */
function voicesToMake(keep) {
  const out = new Map();
  layers
    .filter((l) => l.inst === "sing" && l.ev.length && voxHere(l) && keep(l))
    .forEach((l) =>
      singRuns(l).forEach((r) => {
        const sh = noteSh(l, r);
        [0, ...choir(sh.harm).map((c) => c[0])].forEach((up) => {
          const name = sungName(l, sh, up, 1 / rate);
          if (!SUNG.has(name)) out.set(name, () => sungBuffer(l, sh, up, 1 / rate));
        });
      }),
    );
  return [...out.values()];
}
let justMade = false;
/* α1.5: a copy is made before anything starts to sound, never at the moment it should already be heard: that moment would be
   over, and the voice would come in late. when something has to be made, `again` does what was pressed once it is there */
function tuneFirst(keep, again) {
  const todo = justMade ? [] : voicesToMake(keep);
  if (!todo.length) return false;
  wake();
  tuneThem(todo).then(() => {
    justMade = true;
    try {
      again();
    } finally {
      justMade = false;
    }
  });
  return true;
}
/* makes them, one after the other, with the page awake in between and the sound clock up to date at the end */
async function tuneThem(todo) {
  if (!todo.length) return;
  const nap = () => new Promise((ok) => setTimeout(ok, 0));
  toast("tuning your voice\u2026");
  await nap();
  for (const make of todo) {
    make();
    await nap();
  }
  await nap();
}
/* the voice as it has to sound now: on its notes, at other heights, slower. kept, so the same one is never made twice */
function sungBuffer(l, sh, up, slow) {
  const v = VOX[l.aud.k],
    hard = pullOf(sh),
    tune = tuneOf(l),
    name = sungName(l, sh, up, slow);
  const kept = SUNG.get(name);
  if (kept) {
    SUNG.delete(name);
    SUNG.set(name, kept);
    return kept;
  }
  const notes = l.ev.map((e) => ({ ...e, z: e.z == null ? e.midi : e.z, o: e.o == null ? e.midi : e.o })),
    still = !hard && !up && slow === 1 && !tune && notes.every((n) => n.midi === n.z),
    y = still ? v.x : singAgain(v.x, v.sr, v.puffs, movesOf(v.hz, notes, { tune, hard, up }), slow),
    b = ctx.createBuffer(1, Math.max(1, y.length), v.sr);
  b.getChannelData(0).set(y);
  SUNG.set(name, b);
  let held = 0;
  SUNG.forEach((s) => (held += s.length));
  /* at most about 100 MB of them; the oldest go first, never the one that was just made */
  for (const [n, s] of SUNG) {
    if (held < 26e6 || n === name) break;
    held -= s.length;
    SUNG.delete(n);
  }
  return b;
}
const voxMs = (l) => (l.aud ? (l.aud.n / l.aud.sr) * 1000 : 0);
/* a voice in the mix: one long run of it, cut only where a note has a touch or a shape of its own (or where Digital has to rub
   at each note's own speed). a = where in the recording */
function singRuns(l) {
  const { tIn, tOut } = trimWindow(l),
    sh = l.sh || DB.SHAPE0,
    /* what happens once to every note needs every note by itself */
    each = [sh.chrome, sh.fade, sh.dark, Math.abs(sh.bite - 0.5)].some((v) => v > 0.03),
    cuts = [];
  l.ev.forEach((e, i) => {
    const next = l.ev[i + 1],
      from = i ? e.start : 0,
      to = next ? next.start : voxMs(l),
      own = fxAny(e.fx) || e.sh || each,
      last = cuts[cuts.length - 1];
    if (!own && last && !last.own) last.to = to;
    else cuts.push({ from, to, own, e });
  });
  if (!cuts.length) cuts.push({ from: 0, to: voxMs(l), e: { midi: 60 } });
  return cuts
    .map((c, i) => {
      const a = Math.max(c.from, tIn),
        z = Math.min(c.to, tOut),
        p = cuts[i - 1],
        at = a - tIn + (l.nud || 0),
        over = Math.max(0, -at); /* slid earlier than the start: it begins that much further into the recording */
      return {
        midi: c.e.midi,
        pad: null,
        fx: c.own ? c.e.fx : undefined,
        sh: c.own ? c.e.sh : undefined,
        start: at + over,
        dur: z - a - over,
        a: a + over,
        from: p ? { d: c.e.midi - p.e.midi, gap: 0 } : null,
      };
    })
    .filter((r) => r.dur > 5);
}
const SEAM = 0.006; /* two runs next to each other lie over each other for this long, so the cut can't be heard */
/* sounds one run of a voice, through the same row every other sound goes through */
function singVoice(ev, when, k) {
  const l = layOf(ev.lay);
  if (!l || !voxHere(l)) return null;
  boot();
  meterOn();
  const sh = ev.sh,
    began = performance.now();
  [0, ...choir(sh.harm).map((c) => c[0])].forEach((up) => sungBuffer(l, sh, up, k));
  /* it should have been sounding already (a copy had to be made in the middle, the page was busy): it joins in where it would be
     by now, so it stays in time with everything else */
  const now = ctx.currentTime + (OFF ? 0 : (performance.now() - began) / 1000),
    late = when && now - when > 0.012 ? now - when : 0,
    t = Math.max(now, when),
    dur = (ev.dur * k) / 1000 - late,
    at = (ev.a * k) / 1000 + late,
    nodes = [];
  if (dur < 0.02) return null;
  const hub = ctx.createGain(),
    bus = pitchOf({ ...sh, tune: 0 }, ev.fx, t, dur, ev.from, nodes),
    v = VOX[l.aud.k],
    even = Math.min(6, 0.5 / v.pk); /* quiet and loud singers sit at the same level as everything else */
  const one = (up, g) => {
    const s = ctx.createBufferSource(),
      e = ctx.createGain();
    s.buffer = sungBuffer(l, sh, up, k);
    follow(bus, s);
    e.gain.setValueAtTime(0, t);
    e.gain.linearRampToValueAtTime(g * even, t + SEAM);
    e.gain.setValueAtTime(g * even, t + dur);
    e.gain.linearRampToValueAtTime(0, t + dur + SEAM);
    s.connect(e);
    e.connect(hub);
    s.start(t, Math.max(0, at), dur + SEAM + 0.3);
    s.ownEnd = t + dur + 0.1;
    endAt(s, s.ownEnd);
    nodes.push(s);
  };
  one(0, 1);
  choir(sh.harm).forEach(([d, g]) => one(d, g));
  const into = sh.chrome > 0.03 ? rub(hub, Math.min(1, sh.chrome * 1.6), rubOf(ev.midi).rate, t, nodes) : hub,
    out = throughTheRow(into, sh, ev.fx, t, dur, nodes, {
      level: 0.95 * ev.vol,
      hold: 1,
      quick: 1,
      sung: 1,
      peak: 0.5,
    });
  singRepeats(ev, t, k, dur);
  endBy(nodes, t + dur + 4);
  return { out, nodes, sh, at: t };
}
/* repeats, on a sung note: the same piece again, quieter */
function singRepeats(ev, t, k, dur) {
  if (!ev.fx || !ev.fx.e) return;
  for (let i = 1; i <= (ev.fx.e > 0.5 ? 3 : 2); i++) {
    const at = t + 0.22 * i * k,
      v = singVoice({ ...ev, fx: { ...ev.fx, e: 0 }, vol: ev.vol * Math.pow(0.25 + 0.4 * ev.fx.e, i) }, at, k);
    if (!v) return;
    releaseAt(v, at + dur);
    if (OFF) continue;
    echoVoices.add(v);
    setTimeout(() => echoVoices.delete(v), (at - ctx.currentTime + dur) * 1000 + 3000);
  }
}

/* one note of a voice, by itself */
function hearSung(l, e) {
  if (!voxHere(l)) {
    hear(voice("ooh", e.midi, noteSh(l, e), e.fx, e.dur / 1000, layVol(l)), e.dur);
    return;
  }
  const a = Math.max(0, e.start - 60),
    dur = e.start + e.dur - a + 40;
  hear(
    singVoice({ midi: e.midi, fx: e.fx, a, dur, from: null, sh: noteSh(l, e), lay: l.id, vol: layVol(l) }, 0, 1),
    dur,
  );
}

/* ---- singing it ---- */
/* opens the singing sheet: for a new layer, for another take of this one, or over the whole song */
function openSing(l, over) {
  if (takeLive() || counting) return;
  const others = layers.some((x) => x.ev.length && x !== l);
  sing = { into: l || null, over: !!over, room: false };
  sheet(
    "<h2>" +
      (over ? "Sing over the song" : l ? "Sing it again" : "Sing") +
      "</h2>" +
      (others
        ? "<p>" +
          (over ? "The song plays while you sing." : "The layers that are lit play while you sing.") +
          " Put headphones on, so the microphone hears you and nobody else.</p>"
        : "<p>Sing it. It stays your voice, and you can tune it after.</p>") +
      '<canvas class="wave" id="singWave" aria-hidden="true"></canvas>' +
      '<button class="big rec" data-sing="go" id="singGo">start singing</button>' +
      (others
        ? '<div class="row"><button class="btn sm" data-sing="room" aria-pressed="false">I have no headphones</button>' +
          '<button class="qm" data-help="sing" aria-label="What singing does">?</button></div>'
        : "") +
      '<button class="big ghost" data-close>Cancel</button>',
  );
}
/* start: microphone first, then a bar of counting when there is something to sing to, then it runs */
async function singStart() {
  const mine = sing;
  if (!mine || mine.asking) return;
  mine.asking = true;
  if (playing) stop();
  allOff();
  try {
    fullSpeed();
    await loadVoices();
    await ensureLayers(true);
    await tuneThem(voicesToMake((l) => l !== mine.into && (mine.over || PICK(l))));
    mine.mic = await micOpen(mine.room);
  } catch (e) {
    mine.asking = false;
    toast("no microphone: allow it in the browser and try again", 3200);
    return;
  }
  if (sing !== mine) {
    micClose(mine.mic);
    return;
  }
  mine.live = true;
  const guide = mine.over ? songMix() : guideMix((l) => PICK(l) && l !== mine.into);
  mine.heard = guide.length > 0;
  redOn(true);
  const g = $("singGo");
  if (g) g.textContent = "stop \u00b7 I have it";
  drawWave(mine);
  if (beatUnknown() || (!mine.heard && !clickOn)) {
    singGo(mine, guide);
    return;
  }
  /* four clicks first. red again during them calls it off */
  const q = 60 / (bpm * rate),
    t0 = ctx.currentTime + 0.12;
  for (let i = 0; i < 4; i++) click(i === 0, t0 + i * q);
  mine.wait = setTimeout(() => sing === mine && singGo(mine, guide, t0 + 4 * q), (4 * q + 0.12 - LEAD - 0.05) * 1000);
}
/* a voice can't be sung at half speed and come out whole, so the microphone always hears full speed */
function fullSpeed() {
  if (rate === 1) return;
  rate = 1;
  $("bHalf").classList.remove("on");
  toast("full speed, for your voice");
}
/* the take runs from here */
function singGo(s, guide, at) {
  const from = at || ctx.currentTime + LEAD;
  micFrom(s.mic, from, { kind: "sing", heard: s.heard, over: s.over });
  clickStart(from, guide);
  if (guide.length) play(guide, true, null, null, 0, from);
}
/* stop: the voice becomes a layer */
async function singStop() {
  const s = sing;
  if (!s || !s.live) return;
  s.live = false;
  clearTimeout(s.wait);
  clickStop();
  stop();
  redOn(false);
  const bits = s.mic.bits,
    k = s.mic.k,
    began = s.mic.from != null,
    x = micClose(s.mic),
    sr = ctx.sampleRate;
  if (!began || x.length < sr * 0.3) {
    sing = null;
    closeSheet();
    if (k) micForget(k, bits);
    toast(began ? "too short to keep" : "called off");
    return;
  }
  const g = $("singGo");
  if (g) {
    g.disabled = true;
    g.textContent = "listening to it\u2026";
  }
  const kept = await singLand(x, sr, { into: s.into, heard: s.heard, over: s.over });
  if (sing === s) {
    sing = null;
    closeSheet();
  }
  /* no room for the whole: the pieces that did fit stay, for the next time the Scribe opens */
  if (kept) micForget(k, bits);
}
/* a voice lands: on the shelf, and in a layer with the notes that were heard in it */
async function singLand(x, sr, { into, heard, over }) {
  const k = newId(),
    hz = await pitchTrack(x, sr, (p) => {
      const g = $("singGo");
      if (g && g.disabled) g.textContent = "listening to it\u2026 " + Math.round(p * 100) + "%";
    }),
    here = into && layers.includes(into);
  let pk = 0.001;
  for (let i = 0; i < x.length; i += 2) pk = Math.max(pk, Math.abs(x[i]));
  VOX[k] = { sr, x, hz, pk, puffs: puffsOf(x, sr, hz) };
  const held = await kvPut("hums", k, { sr, pcm: toInt16(x).buffer, hz: hz.buffer.slice(0), t: Date.now() });
  snap();
  const l = here ? into : blankLayer();
  if (here) stashTake(l);
  else {
    l.inst = "sing";
    l.sh = { ...DB.SHAPE0 };
    layers.push(l);
  }
  l.aud = { k, sr, n: x.length };
  l.ev = notesInVoice(hz, null); /* fit to key stays his own button */
  if (!l.ev.length) l.ev = [{ midi: 60, pad: null, start: 0, dur: Math.round(voxMs(l)), o: 60, z: 60 }];
  l.trimIn = 0;
  l.trimOut = null;
  settleTake(l, heard, over);
  if (!here) l.inTune = 0.7;
  /* sung over the song: it lies in the song where he sang it */
  if (over) song.push({ id: newId(), lay: l.id, bar: snap16(l.trimIn / barMs()), reps: 1 });
  selL = l.id;
  setPick(-1);
  layOpen = true;
  renderStrip();
  setView("layers");
  save();
  toast(
    held
      ? "your voice is a layer \u00b7 " + l.ev.length + (l.ev.length === 1 ? " note" : " notes") + " heard in it"
      : "NOT kept on this device: it has no room. Your voice is here until you close the Scribe",
    held ? 2600 : 7000,
  );
  return held;
}
/* Cancel: nothing is kept */
function singCancel() {
  const s = sing;
  sing = null;
  if (!s || !s.live) return;
  clearTimeout(s.wait);
  clickStop();
  stop();
  redOn(false);
  micClose(s.mic);
  if (s.mic.k) micForget(s.mic.k, s.mic.bits);
  toast("nothing kept");
}
/* the line that moves with the voice while it is being sung */
function drawWave(s) {
  const hist = [];
  const tick = () => {
    const cv = $(s.canvas || "singWave");
    if (!cv || !s.live) return;
    const w = cv.clientWidth,
      h = cv.clientHeight,
      dpr = Math.min(3, window.devicePixelRatio || 1),
      g = cv.getContext("2d");
    if (cv.width !== Math.round(w * dpr)) {
      cv.width = Math.round(w * dpr);
      cv.height = Math.round(h * dpr);
    }
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.clearRect(0, 0, w, h);
    hist.push(Math.min(1, s.mic.lvl * 5));
    if (hist.length > w / 3) hist.shift();
    const c = s.mic.from == null || ctx.currentTime < s.mic.from ? "#3f747c" : "#ff7f92";
    g.strokeStyle = c;
    g.lineCap = "round";
    g.lineWidth = 1.6;
    g.beginPath();
    hist.forEach((v, i) => {
      const x = w - (hist.length - i) * 3,
        y = Math.max(0.7, v * h * 0.46);
      g.moveTo(x, h / 2 - y);
      g.lineTo(x, h / 2 + y);
    });
    g.stroke();
    requestAnimationFrame(tick);
  };
  tick();
}
/* the red button shows that something is being taken down */
function redOn(on) {
  $("bRec").classList.toggle("live", on);
  $("bRec").innerHTML = icon(on ? "stop" : "rec");
}

/* start.js calls this: the singing sheet */
function wireSing() {
  $("sheetIn").addEventListener("click", (e) => {
    if (e.target.closest("[data-close]") && sing) singCancel();
    const b = e.target.closest("[data-sing]");
    if (!b || !sing) return;
    if (b.dataset.sing === "go") {
      if (sing.live) singStop();
      else singStart();
    } else if (b.dataset.sing === "room" && !sing.live) {
      sing.room = !sing.room;
      b.classList.toggle("on", sing.room);
      b.setAttribute("aria-pressed", sing.room);
      toast(sing.room ? "keep the phone quiet, or it ends up in your take" : "headphones it is");
    }
  });
}

/* the last line, so a file cut short never says it */
window.SCRIBE_FILES.arrived("sing", "1.5");
