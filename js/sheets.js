"use strict";
/* The Scribe · sheets.js: folding things away, the sheet itself, the ? notes, the sound picker, find the note by ear */

/* =========================== COLLAPSE ================================== */
function applyCollapse() {
  $("bKb").classList.toggle("hidden", !!collapsed.Kb);
  chevron();
  setLS(LS.col, JSON.stringify(collapsed));
}
/* the little arrow on the keyboard points to where it will go */
function chevron() {
  const shut = document.body.classList.contains("kb-fold") || collapsed.Kb;
  document.querySelector('.chev[data-z="Kb"]').innerHTML = icon(shut ? "up" : "down");
}
/* on the phone the keyboard is a drawer: it slides up when it is opened, and by itself for a take */
const foldViews = () => !isDesk();
/* folds the keyboard away in the views that want the room */
function kbFold() {
  const f = foldViews() && !kbOpen && !recKb;
  const was = document.body.classList.contains("kb-fold"),
    wasTall = document.body.classList.contains("kb-tall");
  document.body.classList.toggle("kb-fold", f);
  document.body.classList.toggle("kb-tall", recKb && !isDesk());
  chevron();
  if ((was && !f) || (wasTall !== recKb && !isDesk())) setTimeout(buildKB, 30);
}

/* =========================== SHEETS ==================================== */
function sheet(html) {
  $("sheetIn").innerHTML = html;
  $("sheetIn").scrollTop = 0;
  const h = $("sheetIn").querySelector("h2");
  $("sheetIn").setAttribute("aria-label", h ? h.textContent : "The Scribe"); /* a screen reader says where you are */
  $("sheet").classList.remove("hidden");
  lightFaders($("sheetIn"));
}
/* closes whatever sheet is open */
function closeSheet() {
  $("sheet").classList.add("hidden");
}
/* a tap beside the sheet, or Esc. a take that is running is not thrown away by that: it stops and lands. Only Cancel drops it */
function sheetAway() {
  closeSheet();
  soundFor = null;
  pruneSounds();
  if (sing && sing.live) singStop();
  else if (sing) singCancel();
  if (hum && hum.live) humStopRec();
  else if (hum) humCancel();
}
let helpBack = null;
/* a ? was tapped: shows the note for that thing, and remembers the sheet to go back to */
function openHelp(k) {
  const t = DB.HELP[k] || "No note for this one yet.";
  helpBack = $("sheet").classList.contains("hidden") ? null : $("sheetIn").innerHTML;
  sheet(
    '<h2>What this does</h2><p class="lead-p">' +
      esc(t) +
      "</p>" +
      '<button class="big ghost" ' +
      (helpBack ? "data-back" : "data-close") +
      ">Got it</button>",
  );
}
/* the picker serves two things: the keyboard (as before) and, from a layer's
   card, that layer. for a layer the sheet stays open so a sound can be tried
   with play running (Try it as), then kept or put back. */
let soundWas = null;
/* one sound in the picker: its name in its colour, and what you hear */
function soundRowHtml(id, cur) {
  const I = IN(id),
    here = !I.sf || packState(id) === "ready" || packKept(id);
  return (
    '<button class="ins' +
    (here ? " rdy" : "") +
    (id === cur ? " on" : "") +
    '" data-ins="' +
    id +
    '" style="--c:' +
    I.c +
    '"><b>' +
    esc(I.n) +
    "</b><span>" +
    esc(DB.SAYS[id] || "") +
    "</span></button>"
  );
}
let soundFam = null; /* the family that is open in the picker */
/* the sound picker, for the keyboard or for one layer */
function openSound(forLayer) {
  soundFor = forLayer || null;
  const L = soundFor ? layOf(soundFor) : null;
  soundWas = L ? L.inst : null;
  soundFam = null;
  drawSounds();
}
/* draws the picker: the families on top, the sounds of the open one under them */
function drawSounds() {
  const L = soundFor ? layOf(soundFor) : null,
    cur = L ? L.inst : inst,
    fam = soundFam || (DB.GROUPS.find((g) => g.ids.includes(cur)) || DB.GROUPS[0]).g,
    g = DB.GROUPS.find((x) => x.g === fam),
    runs = playing && !soloId;
  sheet(
    "<h2>" +
      (L ? "Sound for this layer" : "Pick a sound") +
      "</h2>" +
      (L
        ? '<div class="row"><button class="btn sm go' +
          (runs ? " on" : "") +
          '" id="tryPlay" data-try="play">' +
          (runs ? "stop" : "play while you try") +
          '</button><button class="btn sm" data-try="back">back to ' +
          esc(IN(soundWas).n) +
          "</button>" +
          qm("laySound", "What this is") +
          "</div>"
        : "") +
      '<div class="fams">' +
      DB.GROUPS.map(
        (x) =>
          '<button class="rname' +
          (x.g === fam ? " on" : "") +
          '" data-fam="' +
          esc(x.g) +
          '">' +
          esc(x.g) +
          "</button>",
      ).join("") +
      '</div><div class="sounds">' +
      (L && L.aud ? soundRowHtml("sing", cur) : "") +
      g.ids.map((id) => soundRowHtml(id, cur)).join("") +
      "</div>" +
      (fam === "Voices" ? '<p class="note">' + esc(DB.HELP.voices) + "</p>" : "") +
      '<p class="note">A lit dot: it is on this device. The others download the first time you tap them, then stay. ' +
      qm("soundsKept", "Where the sounds live") +
      '</p><div class="row"><button class="btn" data-loadall>download all of them now</button></div><button class="big ghost" data-close>' +
      (L ? "Keep" : "Close") +
      "</button>",
  );
}
/* gives a layer another sound (drums stay drums) */
function setLayerSound(l, id) {
  if (l.inst === id) return true;
  if (l.inst === "drums" || id === "drums") {
    toast(
      l.inst === "drums"
        ? "drums are a kit: duplicate the layer and record the other sound"
        : "a played layer cannot become drums",
    );
    return false;
  }
  l.inst = id;
  ensure(id);
  renderStrip();
  if (view === "layers" || view === "shape") paint();
  save();
  pruneSounds();
  return true;
}

/* pitch finder */
function openFind() {
  boot();
  if (ctx.resume) ctx.resume();
  const l = layers.find((x) => x.id === selL),
    id = l ? l.inst : inst;
  if (id === "drums") {
    toast("drums have no pitch");
    return;
  }
  pf = { id, midi: (octave + 1) * 12, j: 2, dir: 0 };
  sheet(
    '<h2>Find the note by ear</h2><div id="pfN">&mdash;</div><div id="pfS"></div>' +
      '<div class="half"><button class="pfb" data-pf="dn">' +
      icon("down") +
      ' lower</button><button class="pfb" data-pf="up">' +
      icon("up") +
      ' higher</button></div><div class="row">' +
      '<button class="btn sm" data-pf="again">hear it again</button>' +
      '<button class="btn sm" data-pf="jump" id="pfJ">big steps</button></div>' +
      "<p>Tap higher or lower until it matches what you hear. It closes in on its own.</p>" +
      '<button class="big" data-pf="ok">That is the one</button>' +
      '<button class="big ghost" data-close>Cancel</button>',
  );
  drawPF();
  playPF();
}
/* Find the note by ear: shows where the search is */
function drawPF() {
  if (!pf || !$("pfN")) return;
  $("pfN").textContent = mName(pf.midi);
  $("pfS").textContent = IN(pf.id).n + " \u00b7 " + Math.round(mFreq(pf.midi)) + " hz";
  const j = DB.JUMPS[pf.j];
  $("pfJ").textContent = j >= 7 ? "big steps" : j >= 3 ? "small steps" : "tiny steps";
}
/* Find the note by ear: plays the note it is on */
function playPF() {
  if (!pf) return;
  hear(voice(pf.id, pf.midi, { ...DB.SHAPE0, len: 0.4 }), 700);
}

/* start.js calls this: folding the layers and the keyboard away */
function wireFolding() {
  document.querySelectorAll(".zhead").forEach((h) =>
    h.addEventListener("click", (e) => {
      if (e.target.closest("button") && !e.target.closest(".chev")) return;
      const z = h.dataset.z;
      /* 0.25: in a tool view the keyboard is folded; its strip opens and closes it */
      if (z === "Kb" && foldViews()) {
        kbOpen = !kbOpen;
        if (kbOpen && collapsed.Kb) {
          collapsed.Kb = false;
          applyCollapse();
        }
        kbFold();
        return;
      }
      collapsed[z] = !collapsed[z];
      applyCollapse();
    }),
  );
}

/* start.js calls this: closing the sheet */
function wireSheet() {
  /* beside it means pressed and let go beside it: a slider or a marked word that is dragged out of the sheet doesn't close it */
  let beside = false;
  $("sheet").addEventListener("pointerdown", (e) => {
    beside = e.target.id === "sheet";
  });
  $("sheet").addEventListener("click", (e) => {
    if (beside && e.target.id === "sheet") sheetAway();
  });
  $("sheetIn").addEventListener("click", (e) => {
    if (e.target.closest("[data-close]")) closeSheet();
  });
}

/* start.js calls this: every ? */
function wireHelp() {
  /* any ? anywhere. the control panel has its own handler; everything else lands here. */
  document.addEventListener("click", (e) => {
    const b = e.target.closest("[data-back]");
    if (b) {
      if (helpBack) {
        $("sheetIn").innerHTML = helpBack;
        helpBack = null;
        syncSheetSliders();
      } else closeSheet();
      return;
    }
    const h = e.target.closest("[data-help]");
    if (!h || h.closest("#panel")) return;
    e.stopPropagation();
    openHelp(h.dataset.help);
  });
}

/* the two buttons over the list: hear it among the ticked layers, or go back to the sound it had */
function tryOn(what) {
  const L = layers.find((x) => x.id === soundFor);
  if (!L) return;
  if (what === "back") {
    if (soundWas && setLayerSound(L, soundWas)) openSound(L.id);
    return;
  }
  if (playing) {
    stop();
    return;
  }
  play(
    mix(0, (l) => PICK(l) || l.id === soundFor),
    false,
    null,
    "ticked",
  );
  const b = $("tryPlay");
  if (!b || !playing) return;
  b.classList.add("on");
  b.textContent = "stop";
}
/* the first notes of a layer, in the sound just tapped */
function hearSound(L, id) {
  const ev = eventsOf(L).slice(0, 6);
  if (playing || !ev.length) return;
  boot();
  if (ctx.resume) ctx.resume();
  ensure(id, true).then(() => {
    if (playing || soundFor !== L.id) return;
    play(
      ev.map((x) => ({ ...x, inst: id, sh: noteSh(L, x), lay: L.id, vol: layVol(L) })),
      false,
      L.id,
    );
  });
}
/* a sound tapped for a layer: it takes it at once, and the list shows which one is on */
function soundToLayer(id) {
  const L = layers.find((x) => x.id === soundFor);
  if (!L) {
    closeSheet();
    return;
  }
  if (!setLayerSound(L, id)) return;
  $("sheetIn")
    .querySelectorAll("[data-ins]")
    .forEach((b) => {
      const on = b.dataset.ins === id;
      b.classList.toggle("on", on);
      b.style.boxShadow = on ? "0 0 0 1.5px " + IN(id).c + ",0 0 12px var(--shine)" : "";
    });
  hearSound(L, id);
}
/* a sound tapped for the keys */
function soundToKeys(id) {
  allOff();
  inst = id;
  octave = IN(inst).o;
  pruneSounds();
  buildKB();
  showNote((octave + 1) * 12, inst === "drums" ? "kick" : null);
  closeSheet();
  ensure(inst);
}
/* every tap in the sound list */
function wireSoundPicker() {
  $("sheetIn").addEventListener("click", (e) => {
    const fm = e.target.closest("[data-fam]");
    if (fm) {
      soundFam = fm.dataset.fam;
      drawSounds();
      return;
    }
    const tr = e.target.closest("[data-try]");
    if (tr) {
      tryOn(tr.dataset.try);
      return;
    }
    const i = e.target.closest("[data-ins]");
    if (i) {
      if (soundFor) soundToLayer(i.dataset.ins);
      else soundToKeys(i.dataset.ins);
      return;
    }
    if (e.target.closest("[data-loadall]")) {
      closeSheet();
      loadAll();
    }
  });
}

/* start.js calls this: opening the sound picker, and what closing it puts back */
function wireSound() {
  $("bSound").onclick = () => openSound(null);
  $("sheetIn").addEventListener("click", (e) => {
    if (e.target.closest("[data-close]")) {
      soundFor = null;
      pruneSounds();
    }
  });
}

/* start.js calls this: find the note by ear */
function wireFind() {
  $("sheetIn").addEventListener("click", (e) => {
    const b = e.target.closest("[data-pf]");
    if (!b || !pf) return;
    const a = b.dataset.pf;
    if (a === "again") {
      playPF();
      return;
    }
    if (a === "jump") {
      pf.j = (pf.j + 1) % DB.JUMPS.length;
      drawPF();
      return;
    }
    if (a === "ok") {
      const m = pf.midi;
      octave = Math.min(DB.OCT_MAX, Math.max(DB.OCT_MIN, Math.floor(m / 12) - 1));
      buildKB();
      showNote(m, null);
      closeSheet();
      toast("that note is " + mName(m));
      pf = null;
      return;
    }
    const dir = a === "up" ? 1 : -1;
    if (pf.dir && dir !== pf.dir && pf.j < DB.JUMPS.length - 1) pf.j++;
    pf.dir = dir;
    pf.midi = clampM(pf.midi + dir * DB.JUMPS[pf.j]);
    drawPF();
    playPF();
  });
  $("bFind").onclick = openFind;
}

/* the last line, so a file cut short never says it */
window.SCRIBE_FILES.arrived("sheets", "1.5");
