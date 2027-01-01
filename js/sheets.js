"use strict";
/* The Scribe · sheets.js: folding things away, the sheet itself, the ? notes, the sound picker, find the note by ear */

/* =========================== COLLAPSE ================================== */
function applyCollapse() {
  ["Lay", "Kb"].forEach((z) => {
    $("b" + z).classList.toggle("hidden", !!collapsed[z]);
    const c = document.querySelector('.chev[data-z="' + z + '"]');
    if (c)
      c.innerHTML = collapsed[z]
        ? "<svg class=ic-right aria-hidden=true><use href=#i-right></use></svg>"
        : "<svg class=ic-down aria-hidden=true><use href=#i-down></use></svg>";
  });
  setLS(LS.col, JSON.stringify(collapsed));
}
/* 0.25: the tools get the screen. in Layers, Shape and Notes the keyboard is a
   strip until you open it; the red button opens it for the take on its own. */
function foldViews(v) {
  return !isDesk() && (v === "layers" || v === "shape" || v === "notes");
}
/* folds the keyboard away in the views that want the room */
function kbFold() {
  const f = foldViews(view) && !kbOpen && !recKb;
  const was = document.body.classList.contains("kb-fold"),
    wasTall = document.body.classList.contains("kb-tall");
  document.body.classList.toggle("kb-fold", f);
  document.body.classList.toggle("kb-tall", recKb && !isDesk());
  const c = document.querySelector('.chev[data-z="Kb"]');
  if (c)
    c.innerHTML =
      f || collapsed.Kb
        ? "<svg class=ic-right aria-hidden=true><use href=#i-right></use></svg>"
        : "<svg class=ic-down aria-hidden=true><use href=#i-down></use></svg>";
  if ((was && !f) || (wasTall !== recKb && !isDesk())) setTimeout(buildKB, 30);
}

/* =========================== SHEETS ==================================== */
function sheet(html) {
  /* α1.2: a sheet is a bay too. its h2 becomes cut lettering with a prompt line under it */
  const m = /^<h2>([^<]*)<\/h2>/.exec(html);
  if (m) {
    const t = m[1].replace(/&amp;/g, "&");
    html =
      '<h2 class="cut">' +
      cut(t, 13) +
      '</h2><div class="prm" aria-hidden="true"><b>&gt;</b> ' +
      esc(t.toLowerCase()) +
      '<i class="cur"></i></div>' +
      html.slice(m[0].length);
  }
  $("sheetIn").innerHTML =
    '<i class="pins" aria-hidden="true"></i>' + bandHtml(2) + '<div class="sheet-w">' + html + "</div>";
  $("sheet").classList.remove("hidden");
  lightFaders($("sheetIn"));
}
/* closes whatever sheet is open */
function closeSheet() {
  $("sheet").classList.add("hidden");
}
let helpBack = null;
/* a ? was tapped: shows the note for that thing, and remembers the sheet to go back to */
function openHelp(k) {
  const t = DB.HELP[k] || "No note for this one yet.";
  helpBack = $("sheet").classList.contains("hidden") ? null : $("sheetIn").innerHTML;
  sheet(
    '<h2>What this does</h2><p style="font-size:15px;color:var(--ink)">' +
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
/* the sound picker, for the keyboard or for one layer */
function openSound(forLayer) {
  soundFor = forLayer || null;
  const L = soundFor ? layers.find((x) => x.id === soundFor) : null;
  soundWas = L ? L.inst : null;
  const cur = L ? L.inst : inst;
  sheet(
    "<h2>" +
      (L ? "Sound for this layer" : "Pick a sound") +
      "</h2>" +
      (L
        ? '<div class="row" style="margin-bottom:8px">' +
          '<button class="btn sm go' +
          (playing && !soloId ? " on" : "") +
          '" id="tryPlay" data-try="play">' +
          (playing && !soloId ? "stop" : "play while you try") +
          "</button>" +
          '<button class="btn sm" data-try="back">back to ' +
          esc(IN(soundWas).n) +
          "</button>" +
          '<button class="qm" data-help="laySound" aria-label="What this is">?</button></div>' +
          '<p class="note">Tap a sound and this layer speaks in it. With play running you hear it in place. Keep closes with what is lit.</p>'
        : "") +
      DB.GROUPS.map(
        (g) =>
          '<div class="lbl" style="margin:12px 0 6px">' +
          esc(g.g) +
          '</div><div class="grid3">' +
          g.ids
            .map((id) => {
              const I = IN(id);
              return (
                '<button class="ins' +
                (!I.sf || packState(id) === "ready" || packKept(id) ? " rdy" : "") +
                (id === cur ? " on" : "") +
                '" data-ins="' +
                id +
                '" style="color:' +
                I.c +
                (id === cur ? ";box-shadow:0 0 0 1.5px " + I.c + ",0 0 12px var(--shine)" : "") +
                '">' +
                esc(I.n) +
                "</button>"
              );
            })
            .join("") +
          "</div>" +
          (DB.GROUP_NOTES[g.g] ? '<p class="note" style="margin-top:6px">' + esc(DB.GROUP_NOTES[g.g]) + "</p>" : ""),
      ).join("") +
      '<p>A dot means it is on this device and ready. The rest download the first time you tap them, then stay. <button class="qm" data-help="soundsKept" aria-label="Where the sounds live">?</button></p>' +
      '<button class="big" data-loadall>Download all sounds now</button>' +
      '<button class="big ghost" data-close>' +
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
      '<div class="half" style="margin-top:14px">' +
      '<button class="pfb" data-pf="dn"><svg class=ic-down aria-hidden=true><use href=#i-down></use></svg> lower</button>' +
      '<button class="pfb" data-pf="up"><svg class=ic-up aria-hidden=true><use href=#i-up></use></svg> higher</button></div>' +
      '<div class="row" style="margin-top:6px">' +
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
      if (z === "Kb" && foldViews(view)) {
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
  $("sheet").addEventListener("click", (e) => {
    if (e.target.id === "sheet") closeSheet();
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

/* start.js calls this: taps in the sound picker */
function wireSoundPicker() {
  $("sheetIn").addEventListener("click", (e) => {
    const tr = e.target.closest("[data-try]");
    if (tr) {
      const L = layers.find((x) => x.id === soundFor);
      if (!L) return;
      if (tr.dataset.try === "play") {
        if (playing) stop();
        else {
          play(
            mix(0, (l) => PICK(l) || l.id === soundFor),
            false,
            null,
            "ticked",
          );
          const b = $("tryPlay");
          if (b && playing) {
            b.classList.add("on");
            b.textContent = "stop";
          }
        }
        return;
      }
      if (tr.dataset.try === "back") {
        if (soundWas && setLayerSound(L, soundWas)) openSound(L.id);
        return;
      }
    }
    const i = e.target.closest("[data-ins]");
    if (i) {
      const id = i.dataset.ins;
      if (soundFor) {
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
        if (!playing) {
          const ev = eventsOf(L).slice(0, 6);
          if (ev.length) {
            boot();
            if (ctx.resume) ctx.resume();
            ensure(id, true).then(() => {
              if (!playing && soundFor === L.id)
                play(
                  ev.map((x) => ({ ...x, inst: id, sh: noteSh(L, x), lay: L.id, vol: layVol(L) })),
                  false,
                  L.id,
                );
            });
          }
        }
        return;
      }
      allOff();
      inst = id;
      octave = IN(inst).o;
      pruneSounds();
      buildKB();
      showNote((octave + 1) * 12, inst === "drums" ? "kick" : null);
      closeSheet();
      ensure(inst);
      return;
    }
    if (e.target.closest("[data-loadall]")) {
      closeSheet();
      loadAll();
      return;
    }
  });
}

/* start.js calls this: opening the sound picker, and what closing it puts back */
function wireSound() {
  $("bSound").onclick = () => openSound(null);
  $("sheet").addEventListener("click", (e) => {
    if (e.target.id === "sheet") {
      soundFor = null;
      pruneSounds();
    }
  });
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
window.SCRIBE_FILES.arrived("sheets", "1.3.1c");
