"use strict";
/* The Scribe · transport.js: play, stop, the red button */

/* =========================== TRANSPORT ================================= */
function applyJoins(list) {
  if (!joins.length) return list;
  const out = list.map((e) => ({ ...e, fx: e.fx ? { ...e.fx } : undefined, sh: e.sh ? { ...e.sh } : e.sh }));
  joins.forEach((j) => {
    const A = out.filter((e) => e.lay === j.from),
      B = out.filter((e) => e.lay === j.to);
    if (!A.length || !B.length) return;
    const last = A.reduce((m, e) => (e.start + e.dur > m.start + m.dur ? e : m));
    const first = B.reduce((m, e) => (e.start < m.start ? e : m));
    if (j.kind === "hand" || j.kind === "hall") {
      last.fx = { ...(last.fx || {}), f: Math.max((last.fx && last.fx.f) || 0, 0.75) };
      first.fx = { ...(first.fx || {}), s: Math.max((first.fx && first.fx.s) || 0, 0.7) };
    }
    if (j.kind === "echo" || j.kind === "hall") {
      last.sh = { ...(last.sh || {}), echo: Math.max((last.sh && last.sh.echo) || 0, 0.55) };
      first.sh = { ...(first.sh || {}), room: Math.max((first.sh && first.sh.room) || 0, 0.5) };
    }
  });
  return out;
}
/* 0.23: a note asks its layer which sound to use at the moment it fires, so a
   sound swapped while play runs is heard on the very next note (Try it as).
   half speed stretches every start and hold by 1/rate; pitch is untouched. */
function playInst(ev) {
  const L = ev.lay ? layers.find((x) => x.id === ev.lay) : null;
  return L ? L.inst : ev.inst;
}
let playGate = 0,
  waitingFor = null; /* the play that is waiting for its sounds, so the same button can call it off */
/* 0.23.1: while red or hum is live, nothing but the take's own guide plays */
const takeLive = () => recording || !!(hum && hum.live) || !!(sing && sing.live);
/* when a layer's own sound is still on its way, play waits for it and starts by itself */
function playWaitsForSounds(isGuide, list, sid, mode, off) {
  /* every layer's own sound first, so nothing plays through the stand-in */
  if (
    !isGuide &&
    layers.some(
      (l) =>
        IN(l.inst).sf &&
        (packState(l.inst) === "none" || packState(l.inst) === "loading") &&
        list.some((e) => e.lay === l.id),
    )
  ) {
    const gate = ++playGate;
    waitingFor = (sid || "") + (mode || "");
    toast("getting the sounds first… press again to call it off", 3000);
    ensureLayers(true).then(() => {
      if (gate !== playGate || playing) return;
      waitingFor = null;
      play(list, isGuide, sid, mode, off);
    });
    return true;
  }
}
/* an iPhone only lets sound begin while a finger is pressing. whatever has to wait first wakes it in that moment */
function wake() {
  boot();
  if (ctx.resume) ctx.resume();
}
/* α1.5: a voice comes off the shelf of the device, and that takes a moment. whatever was pressed is done again when they are here */
function voicesFirst(again) {
  if (layers.every((l) => l.inst !== "sing" || voxKnown(l))) return false;
  wake();
  toast("getting your voice\u2026");
  loadVoices().then(again);
  return true;
}
/* 0.25: a loop stretch on the song goes round again from inside play, so it also works after a wait for sounds */
function songAgain(lp) {
  clearTimeout(loopT);
  loopT = setTimeout(
    () => {
      if (!playing || playMode !== "song" || songLoop !== lp) return;
      stop();
      startSong();
    },
    ((lp.b - lp.a) * barMs()) / rate,
  );
}
/* plays a list of notes, in time. at = the moment it starts, when that was already settled */
function play(list, isGuide, sid, mode, off, at) {
  if (!isGuide && takeLive()) {
    toast("stop the take first");
    return;
  }
  if (playing && !isGuide) {
    stop();
    return;
  }
  if (!list.length) {
    toast("nothing to play yet");
    return;
  }
  if (!isGuide && waitingFor === (sid || "") + (mode || "")) {
    playGate++;
    waitingFor = null;
    toast("called off");
    return;
  }
  if (!isGuide && counting) callOffCount();
  if (playWaitsForSounds(isGuide, list, sid, mode, off)) return;
  if (!isGuide) {
    const gate = ++playGate,
      used = new Set(list.map((e) => e.lay));
    if (
      tuneFirst(
        (l) => used.has(l.id),
        () => gate === playGate && !playing && play(list, isGuide, sid, mode, off),
      )
    )
      return;
  }
  list = applyJoins(list);
  boot();
  if (ctx.resume) ctx.resume();
  if (!isGuide) {
    playing = true;
    soloId = sid || null;
    playOrigin = performance.now() + LEAD * 1000;
    playMode = sid ? "solo" : mode || "ticked";
    playOffset = off || 0;
    if (playMode === "song" && songLoop) songAgain(songLoop);
    $("bPlay").classList.toggle("on", !soloId && playMode === "ticked");
    renderStrip();
    if (view !== "notes") paint();
    scopeOn();
  }
  const k = 1 / rate,
    end = Math.max(...list.map((e) => e.start + e.dur)) * k;
  linkFrom(list, k);
  /* 0.26: notes are booked on the audio clock a moment ahead, a few at a time.
     the timer only decides WHEN to book; the sound starts at its exact time. */
  const t0 = at || ctx.currentTime + LEAD,
    q = list.slice().sort((a, b) => a.start - b.start);
  let i = 0;
  const pump = () => {
    const lim = ctx.currentTime + (document.hidden ? 1.6 : 0.18);
    while (i < q.length) {
      const ev = q[i],
        when = t0 + (ev.start * k) / 1000;
      if (when > lim) break;
      i++;
      fireEv(ev, when, k);
    }
    if (i >= q.length) {
      clearInterval(pt);
      pumps = pumps.filter((x) => x !== pt);
    }
  };
  const pt = setInterval(pump, 25);
  pumps.push(pt);
  pump();
  timers.push(setTimeout(stop, end + 1100 + (t0 - ctx.currentTime) * 1000));
}
const LEAD = 0.06;
let pumps = [];
/* auto-tune needs to know the note before each note in the same line */
function linkFrom(list, k) {
  const last = {};
  list
    .slice()
    .sort((a, b) => a.start - b.start)
    .forEach((ev) => {
      if (ev.inst === "drums" || ev.pad) return;
      const p = last[ev.lay];
      ev.from = p ? { d: ev.midi - p.midi, gap: (ev.start - (p.start + p.dur)) * k } : null;
      last[ev.lay] = ev;
    });
}
/* sounds one note of what is playing */
function fireEv(ev, when, k) {
  const id = playInst(ev),
    dur = (ev.dur * k) / 1000;
  stringHears(ev, when, dur);
  if (ev.pad === "wind") {
    windUp(ev, when, dur);
    return;
  }
  if (id === "drums") {
    const d = drum(ev.pad || "kick", ev.sh, ev.vol, when, ev.fx, dur, ev.from);
    if (OFF) return;
    playVoices.add(d);
    timers.push(setTimeout(() => playVoices.delete(d), Math.max(0, (when - ctx.currentTime + dur) * 1000 + 4000)));
    return;
  }
  /* a voice that isn't on this device is sung by the choir, from its notes */
  const v =
    id === "sing" && ev.a != null
      ? singVoice(ev, when, k)
      : voice(id === "sing" ? "ooh" : id, ev.midi, ev.sh, ev.fx, dur, ev.vol, ev.from, when);
  if (!v) return;
  if (OFF) {
    releaseAt(v, when + dur);
    return;
  }
  /* 0.23.1: every note that sounds is on the list stop() sweeps */
  playVoices.add(v);
  releaseAt(v, when + dur);
  timers.push(setTimeout(() => playVoices.delete(v), Math.max(0, (when - ctx.currentTime + dur) * 1000 + 1500)));
}
/* 0.23.1: the notes play() started and has not let go of yet. stop() used to
   cancel their "let go" timers without letting go, so a held note rang out its
   whole recording (seconds) and a stand-in never stopped at all. */
const playVoices = new Set();
/* stops play */
function stop() {
  playing = false;
  SOUNDING.length = 0;
  partOn = null;
  soloId = null;
  playOrigin = null;
  playGate++;
  waitingFor = null;
  counting = false;
  playMode = null;
  playOffset = 0;
  clearTimeout(loopT);
  pumps.forEach(clearInterval);
  pumps = [];
  timers.forEach(clearTimeout);
  timers = [];
  playVoices.forEach((v) => {
    try {
      release(v);
    } catch (e) {}
  });
  playVoices.clear();
  echoVoices.forEach((v) => {
    try {
      release(v);
    } catch (e) {}
  });
  echoVoices.clear();
  auxVoices.forEach((v) => {
    try {
      release(v);
    } catch (e) {}
  });
  auxVoices = [];
  humStop();
  $("bPlay").classList.remove("on");
  $("countVeil").classList.add("hidden");
  renderStrip();
  if (view === "layers" || view === "song") paint();
  const tb = $("tryPlay");
  if (tb) {
    tb.classList.remove("on");
    tb.textContent = "play while you try";
  }
}
/* 0.24: play = the ticked layers of this project. play all = every layer. the song has its own play. */
/* 0.25: play from a point. everything that starts at or after `from` (ms), moved
   so it begins at once. a note that started before and is still ringing is left out; a voice is one long run, so it goes on from
   the middle of it (α1.5). */
function fromList(list, from) {
  if (!(from > 0)) return list;
  return list
    .filter((e) => e.start >= from - 1 || (e.a != null && e.start + e.dur > from + 40))
    .map((e) => (e.start >= from - 1 ? { ...e, start: e.start - from } : restOf(e, from - e.start, 0)));
}
/* a voice from `gone` ms into its run on, sounding at `start` */
const restOf = (e, gone, start) => ({ ...e, a: e.a + gone, at: e.at + gone, dur: e.dur - gone, start, from: null });
/* plays from where play starts on the main page */
function playFromMain(list, mode, sid) {
  const f = fromList(list, mainFrom);
  if (!f.length) {
    toast(
      list.length
        ? "play starts at " + (mainFrom / 1000).toFixed(2) + "s, after everything ends: tap 0s to reset"
        : "nothing to play yet",
    );
    return false;
  }
  play(f, false, sid || null, mode, mainFrom);
  return true;
}
/* the play button: plays the ticked layers, or stops */
function togglePlay() {
  if (playing && !soloId) {
    stop();
    return;
  }
  if (playing) stop();
  if (voicesFirst(togglePlay)) return;
  const list = mix(0, PICK);
  if (!list.length) {
    toast(layers.some((l) => l.ev.length) ? "nothing ticked: tick a layer, or play all" : "nothing to play yet");
    return;
  }
  playFromMain(list, "ticked");
}
/* play all: every layer in this project, or stops */
function playAll() {
  if (playing && playMode === "all") {
    stop();
    return;
  }
  if (playing) stop();
  if (voicesFirst(playAll)) return;
  const list = mix(0, null);
  if (!list.length) {
    toast("nothing to play yet");
    return;
  }
  playFromMain(list, "all");
}
/* the song's play: from the cursor, or round and round the loop stretch */
function playSong() {
  if (playing && playMode === "song") {
    stop();
    return;
  }
  if (playing) stop();
  startSong();
}
/* plays the song from its cursor, or from the bar it is given */
function startSong(from) {
  if (voicesFirst(() => startSong(from))) return;
  const all = songMix();
  if (!all.length) {
    toast(layers.some((l) => l.ev.length) ? "make a part first" : "record something first");
    return;
  }
  const bm = barMs();
  let a = songLoop ? songLoop.a : from == null ? songCur : from,
    b = songLoop ? songLoop.b : null;
  if (!songLoop && a * bm >= Math.max(...all.map((e) => e.start + e.dur))) {
    toast("the cursor is past the end: playing from the top");
    a = 0;
  }
  let list = fromList(all, a * bm);
  if (b != null) list = list.filter((e) => e.start < (b - a) * bm);
  if (!list.length) {
    toast(songLoop ? "nothing starts inside this stretch" : "nothing to play from here");
    return;
  }
  play(list, false, null, "song", a * bm);
}
/* plays one layer by itself */
function playLayer(id) {
  const l = layers.find((x) => x.id === id);
  if (!l || !l.ev.length) {
    toast("nothing to play yet");
    return;
  }
  if (playing && soloId === l.id) {
    stop();
    return;
  }
  if (playing) stop();
  if (voicesFirst(() => playLayer(id))) return;
  const ev = soundsOf(l);
  if (!ev.length) {
    toast("this trim is empty");
    return;
  }
  playFromMain(
    ev.map((e) => mixed(l, e, 0)),
    null,
    l.id,
  );
}
/* a new, empty layer with the keyboard's sound */
function blankLayer() {
  return {
    id: newId(),
    inst: inst,
    sh: { ...kbShape() },
    ev: [],
    loop: false,
    mute: false,
    trimIn: 0,
    trimOut: null,
    vol: 1,
    even: 0,
    pk: true,
  };
}
/* the + button: an empty layer to pick a sound for */
function addEmptyLayer() {
  const l = blankLayer();
  layers.push(l);
  selL = l.id;
  setPick(-1);
  layOpen = true;
  renderStrip();
  setView("layers");
  paint();
  save();
  toast("empty layer \u00b7 the red button records into it");
}
/* the red button: counts in and starts a take */
function startRec() {
  counting = false;
  playGate++; /* a play still waiting for its sounds does not start into the take */
  waitingFor = null;
  snap();
  boot();
  if (ctx.resume) ctx.resume();
  allOff();
  const cur = layers.find((x) => x.id === selL);
  const target = recTarget && layers.find((x) => x.id === recTarget);
  if (recMode === "take" && target) {
    /* a fresh take into this same layer: what it had goes on the shelf of takes */
    snap();
    stashTake(target);
    target.ev = [];
    target.trimIn = 0;
    target.trimOut = null;
    target.hum = null;
    target.round = undefined;
    recL = target;
    selL = target.id;
  } else if (recMode === "over" && target && target.ev.length) {
    snap();
    recL = target;
    selL = target.id;
    overStep = roundOf(target);
    overIn = trimWindow(target).tIn;
    overNew = [];
  } else if (cur && !cur.ev.length) {
    recMode = null;
    recL = cur;
    recL.inst = inst;
  } else {
    recMode = null;
    recL = blankLayer();
    layers.push(recL);
    selL = recL.id;
  }
  recording = true;
  selN = -1;
  selNs = [];
  redOn(true);
  $("countVeil").classList.add("hidden");
  /* keep adding: the layer itself is in his ears too */
  const guide = guideMix((l) => (l.id === recL.id ? recMode === "over" : PICK(l)));
  recHeard = guide.length > 0;
  /* the guide, the click and the take share one zero, LEAD from now on the audio clock */
  const from = ctx.currentTime + LEAD;
  recT0 = performance.now() + LEAD * 1000;
  clickStart(from, guide);
  if (recHeard) play(guide, true, null, null, 0, from);
  renderStrip();
  setView("layers");
  toast(
    recMode === "over"
      ? "keep adding · stop when it is full"
      : recMode === "take"
        ? "recording take " + (recL.takes.length + 1)
        : "recording into this layer",
  );
}
/* ends the take and keeps it */
function stopRec() {
  recording = false;
  clickStop();
  allOff();
  stop();
  recKb = false;
  kbFold();
  let told = "layer saved";
  const mode = recMode;
  recMode = null;
  recTarget = null;
  if (recL && recL.ev.length && mode !== "over") {
    /* a beat that was just played in goes round by itself, until he says it shouldn't */
    if (mode !== "take" && recL.inst === "drums" && recL.ev.length > 2) recL.loop = true;
    told = settleTake(recL, recHeard) || told;
  }
  if (recL && mode === "over") {
    keepInside(recL, overNew);
    overNew = [];
  }
  /* 0.23.1: another take with nothing played in it is not a take: drop it and
     go back to the one you were on */
  let dropped = false;
  if (recL && mode === "take" && !recL.ev.length && recL.takes && recL.takes.length) {
    dropTake(recL, recL.take | 0);
    switchTake(recL, recFrom);
    dropped = true;
  }
  recL = null;
  redOn(false);
  renderStrip();
  paint();
  save();
  toast(dropped ? "nothing played · back to take " + (recFrom + 1) : mode === "over" ? "added to the layer" : told);
}
let recHeard = false; /* were the other layers playing while this take was made */
let counting = false; /* the four ticks are running */
/* red again during the four ticks: the take is called off. it used to start twice, and the second start moved the
   clock under the first notes. (α1.3.1b) */
function callOffCount() {
  stop();
  recMode = null;
  recTarget = null;
  recKb = false;
  kbFold();
  toast("called off");
}
/* the red button, whichever way it has to go */
function startOrStop() {
  if (counting) {
    callOffCount();
    return;
  }
  if (recording) {
    stopRec();
    return;
  }
  if (hum && hum.live) {
    humStopRec();
    return;
  }
  if (sing && sing.live) {
    singStop();
    return;
  }
  if (voicesFirst(startOrStop)) return;
  if (tuneFirst((l) => PICK(l) || l.id === recTarget, startOrStop)) return;
  recKb = true;
  kbFold(); /* 0.25: the keyboard comes up for the take */
  /* α1.5: nothing to play along to and no beat yet: it starts right away, no counting */
  const alone = !guideMix(PICK).length;
  if (beatUnknown() || (alone && !clickOn)) {
    startRec();
    return;
  }
  boot();
  if (ctx.resume) ctx.resume();
  let n = 0;
  counting = true;
  toast("get ready");
  $("countVeil").classList.remove("hidden");
  $("countNum").textContent = "1";
  const tick = () => {
    if (n < 4) {
      click(n === 0);
      n++;
      $("countNum").textContent = String(n);
      timers.push(setTimeout(tick, Math.round(60000 / (bpm * rate)) - (n === 4 ? LEAD * 1000 : 0)));
    } else startRec();
  };
  tick();
}
/* what the red button is about to do, chosen from the layer's own buttons */
/* 0.23.1: another take / keep adding play and record in the layer's own sound:
   the keyboard switches to it (pads for a drum layer) and stays there after */
function armRec(mode, id) {
  if (recording) return;
  if (playing) stop();
  recMode = mode;
  recTarget = id;
  const L = layers.find((x) => x.id === id);
  if (L && L.inst !== inst) {
    allOff();
    inst = L.inst;
    octave = IN(inst).o;
    buildKB();
    showNote((octave + 1) * 12, inst === "drums" ? "kick" : null);
    ensure(inst, true);
  }
  recFrom = L ? L.take | 0 : 0;
  startOrStop();
}
let recFrom = 0;

/* start.js calls this: play, half speed, undo, the red button */
function wireTransport() {
  $("playAll").onclick = (e) => {
    e.stopPropagation();
    playAll();
  };
  $("projBtn").onclick = openProjects;
  $("bHalf").onclick = () => {
    if (takeLive()) {
      toast("stop the take first");
      return;
    }
    const was = playing && !soloId ? playMode : null;
    rate = rate === 1 ? 0.5 : 1;
    $("bHalf").classList.toggle("on", rate < 1);
    if (playing) stop();
    toast(rate < 1 ? "half speed" : "full speed");
    if (was === "ticked") togglePlay();
    else if (was === "all") playAll();
    else if (was === "song") playSong();
  };
  /* on the Song screen play is the song's */
  $("bPlay").onclick = () => (view === "song" ? playSong() : togglePlay());
  $("bUndo").onclick = undo;
  $("bRedo").onclick = redo;
  $("bRec").onclick = startOrStop;
}

/* the last line, so a file cut short never says it */
window.SCRIBE_FILES.arrived("transport", "1.5");
