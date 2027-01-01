"use strict";
/* The Scribe · tour.js: the guide and the tour */

/* =========================== GUIDE ===================================== */
/* =========================== THE TOUR (0.26) ===========================
   First visit: the screen dims and one control at a time is lit, with a card
   that says what it is. Back, next, skip, Esc. When it is done it folds into the
   guide as an index: tap a line and the app lights that control again. */
const TOUR = [
  {
    sel: "#strip",
    h: "Your layers",
    t: "Every layer is a string, and its melody is drawn in it. Tap one to open it. The lamp on the left says whether play includes it, \u25b6 plays it alone. Under them: an empty one, sing, hum.",
  },
  {
    sel: "#bRec",
    h: "Record",
    t: "The first take starts right away: just play. From the second one on, the rest plays along, round and round, and four ticks count you in. Press it again to stop.",
  },
  {
    sel: "#zKb",
    desk: true,
    h: "The keyboard",
    t: "Your computer keys play it: the letters are printed on the keys (Z to M, then Q to U). Its name picks the instrument; the arrows move the octaves.",
  },
  {
    sel: "#zKb",
    desk: false,
    h: "The keyboard",
    t: "Tap this strip and it slides up. It comes up by itself when you record. Its name picks the instrument; the arrows move the octaves.",
  },
  {
    sel: "#seg",
    h: "Three screens",
    t: "Layers is where you play them in. Song turns them into parts, and the parts into a song. Notes is a notepad.",
  },
  {
    sel: "#panel",
    desk: true,
    h: "An open layer",
    t: "The picture is its notes: tap one to pick it, drag it to move it. Layer is the take itself. Shape is how it sounds: try a stamp first.",
  },
  {
    sel: "#bPlay",
    h: "Play",
    t: "Plays the lit layers. \u00bd is half speed, the arrow takes back the last thing you did.",
  },
  {
    sel: "#bPlay",
    desk: true,
    h: "Your hands stay on the keys",
    t: "Space plays, Enter records, Ctrl+Z undoes. Esc closes whatever is open.",
  },
  {
    sel: "#bFind",
    h: "Find a note by ear",
    t: "It plays a note and asks higher or lower until it matches what is in your head, then names it.",
  },
  {
    sel: "#bMenu",
    h: "The menu",
    t: "Your sketches, what's new, Settings, and Write it down: audio, one file for every layer, MIDI, sheet music. Tell Nate is here too, for anything odd, broken or brilliant.",
  },
  {
    sel: "#bHelp",
    h: "This ? brings it all back",
    t: "The tour lives here. And every small ? in the app explains only the thing next to it. Have fun.",
  },
];
const tourSteps = () => TOUR.filter((st) => st.desk == null || st.desk === isDesk());
let tour = { on: false, i: 0, spot: null, card: null, list: null };
/* the control a tour step points at, if it is on screen */
function tourEl(st) {
  const el = document.querySelector(st.sel);
  if (!el) return null;
  const r = el.getBoundingClientRect();
  return r.width > 2 && r.height > 2 ? el : null;
}
/* starts the tour */
function startTour(at) {
  if (tour.on) endTour(false);
  closeSheet();
  layOpen = false;
  setView("layers");
  tour.on = true;
  tour.list = tourSteps();
  tour.i = at || 0;
  tour.spot = document.createElement("div");
  tour.spot.className = "tour-spot";
  tour.card = document.createElement("div");
  tour.card.className = "tour-card";
  document.body.appendChild(tour.spot);
  document.body.appendChild(tour.card);
  tourShow(0);
  window.addEventListener("resize", tourPlace);
}
/* ends the tour */
function endTour(done) {
  if (!tour.on) return;
  tour.on = false;
  tour.spot.remove();
  tour.card.remove();
  window.removeEventListener("resize", tourPlace);
  setLS(LS.tour, "1");
  if (done) toast("the tour lives under ? now");
}
/* shows one step of the tour */
function tourShow(dir) {
  const L = tour.list;
  let guard = 0;
  while (!tourEl(L[tour.i]) && guard++ < L.length) {
    tour.i += dir < 0 ? -1 : 1;
    if (tour.i < 0 || tour.i >= L.length) {
      endTour(true);
      return;
    }
  }
  const st = L[tour.i];
  tour.card.innerHTML =
    '<div class="ts">' +
    (tour.i + 1) +
    " of " +
    L.length +
    '</div><div class="th">' +
    esc(st.h) +
    "</div><p>" +
    esc(st.t) +
    "</p>" +
    '<div class="tb">' +
    (tour.i ? '<button class="btn sm" data-tour="back">back</button>' : "") +
    '<button class="btn sm go" data-tour="next">' +
    (tour.i === L.length - 1 ? "done" : "next") +
    "</button>" +
    '<button class="btn sm" data-tour="skip">skip</button></div>';
  tourPlace();
  const n = tour.card.querySelector('[data-tour="next"]');
  if (n) n.focus({ preventScroll: true });
}
/* puts the tour's ring and card where the control is */
function tourPlace() {
  if (!tour.on) return;
  const el = tourEl(tour.list[tour.i]);
  if (!el) return;
  const r = el.getBoundingClientRect(),
    p = 6;
  Object.assign(tour.spot.style, {
    top: r.top - p + "px",
    left: r.left - p + "px",
    width: r.width + 2 * p + "px",
    height: r.height + 2 * p + "px",
  });
  const cw = tour.card.offsetWidth || 340,
    ch = tour.card.offsetHeight || 170,
    W = innerWidth,
    H = innerHeight;
  let top = r.bottom + 14,
    left = r.left + r.width / 2 - cw / 2;
  if (top + ch > H - 10) top = r.top - ch - 14;
  if (top < 10) {
    top = Math.max(10, Math.min(H - ch - 10, r.top + r.height / 2 - ch / 2));
    left = r.right + 14;
    if (left + cw > W - 10) left = r.left - cw - 14;
  }
  left = Math.max(10, Math.min(W - cw - 10, left));
  Object.assign(tour.card.style, { top: top + "px", left: left + "px" });
}
/* the index: one line per stop; tapping it lights that control for a moment */
function tourPoint(i) {
  const st = tourSteps()[i];
  if (!st) return;
  closeSheet();
  layOpen = false;
  setView("layers");
  const el = tourEl(st);
  if (!el) {
    toast("that one lives in the menu on this screen");
    return;
  }
  el.classList.remove("pulse");
  void el.offsetWidth;
  el.classList.add("pulse");
  setTimeout(() => el.classList.remove("pulse"), 2600);
  toast(st.h + ": " + st.t.split(". ")[0] + ".");
}
/* the whole thing, in the order he would meet it */
const GUIDE = [
  "<b>Get it out of your head.</b> Play it, sing it or hum it. Play goes in on the keys or the drum pads. Sing keeps your voice. Hum turns it into notes for any instrument.",
  "<b>Nobody counts.</b> The first thing you play that has a beat in it tells the Scribe how fast this is. Everything after that fits itself around it.",
  "<b>Stack it.</b> Press red again, or sing, and what you already have plays along, round and round, until you stop. That is the next layer.",
  "<b>Open a layer</b> by tapping its string. Move a note, trim it, let it go round, move it up or down, fit it to the key, give it another sound.",
  "<b>Shape</b> is how it sounds. Put a stamp on first and nudge the sliders after. With a note picked, only that note changes: it shakes, grows, slides in. <b>Without any of it</b> lets you hear what the shape is really doing.",
  "<b>Tune your voice.</b> In a sung layer, In tune pulls it onto its notes. Tap one of its notes and move it up or down, and your singing goes there. Auto-tune and Digital are in Shape.",
  "<b>Song.</b> A new part takes the lit layers. Add the next one. The knot between them says how one goes into the other: straight in, melting, echoing, a held breath, a drum roll, a wind.",
  "<b>Take it with you.</b> Menu, then Write it down: audio to listen to, stems for FL Studio, MIDI, sheet music. Everything is saved on this device by itself.",
];
/* the Tour and guide sheet */
function openGuide() {
  sheet(
    "<h2>Tour and guide</h2>" +
      '<button class="big" data-tourgo>Take the tour</button>' +
      '<ol class="guide">' +
      GUIDE.map((g) => "<li>" + g + "</li>").join("") +
      "</ol>" +
      headHtml("Where is it? Tap a line and it lights up", "tour") +
      '<div class="tindex">' +
      tourSteps()
        .map((st, i) => '<button type="button" data-tstep="' + i + '">' + esc(st.h) + "</button>")
        .join("") +
      "</div>" +
      (isDesk()
        ? '<p class="note">On this computer: Space plays, Enter records, Ctrl+Z undoes, Esc closes. ' +
          qm("keysPC", "Which keys play what") +
          "</p>"
        : "") +
      '<p class="note">If you hear nothing at all, check the silent switch: an iPhone keeps web pages quiet with it on.</p>' +
      '<button class="big ghost" data-close>Close</button>',
  );
}

/* start.js calls this: the tour's own taps */
function wireTour() {
  document.addEventListener("click", (e) => {
    const b = e.target.closest("[data-tour]");
    if (!b || !tour.on) return;
    const a = b.dataset.tour;
    if (a === "next") {
      if (tour.i >= tour.list.length - 1) endTour(true);
      else {
        tour.i++;
        tourShow(1);
      }
    } else if (a === "back") {
      if (tour.i > 0) {
        tour.i--;
        tourShow(-1);
      }
    } else if (a === "skip") endTour(false);
  });
  $("sheetIn").addEventListener("click", (e) => {
    const b = e.target.closest("[data-tstep]");
    if (b) {
      tourPoint(+b.dataset.tstep);
      return;
    }
    if (e.target.closest("[data-tourgo]")) startTour(0);
  });
}

/* start.js calls this: the ? and the Tell Nate button */
function wireGuide() {
  $("bHelp").onclick = openGuide;
}

/* the last line, so a file cut short never says it */
window.SCRIBE_FILES.arrived("tour", "1.5");
