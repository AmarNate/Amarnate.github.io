"use strict";
/* The Scribe · news.js: what every version brought, inside the app */

/* newest first. v = the version, d = the day, n = what it brought, in plain words */
const NEWS = [
  {
    v: "α1.5",
    d: "January 2027",
    n: [
      "You can sing into it. Your voice stays your voice, and you can tune it, move a single note of it, and put any shape or touch on it.",
      "Nobody asks you for a tempo any more. The Scribe hears it in the first thing you play.",
      "Song is new: layers become parts, parts become the song, and the knot between two parts says how one goes into the other.",
      "A new look. Every layer is a string with its melody in it, and it shakes when it sounds.",
      "A finger that slides across the keys plays them. What you are singing or humming is safe, even if the phone closes the page.",
      "The sketch can be saved as a file with your voice inside.",
    ],
  },
  {
    v: "α1.4",
    d: "1 January 2027",
    n: [
      "Nothing overwrites anything: every slider, stamp and touch works together with every other one.",
      "Every sound plays in tune, and as loud as the next one. Digital is new.",
      "Every sound and setting has a name you can understand.",
    ],
  },
  {
    v: "α1.3.1",
    d: "October to December 2026",
    n: [
      "Work can't be lost: saving was rebuilt, undo takes back exactly one thing, Recover keeps the last twelve saves.",
      "Tell Nate reaches him by mail, with the sketch in it.",
      "The app comes in files, and never starts with one missing.",
    ],
  },
  { v: "α1.2", d: "September 2026", n: ["Stamps. Nine more touches for a single note, all of them stackable."] },
  {
    v: "α1.0",
    d: "September 2026",
    n: ["The first one worth a number: layers, shapes, touches, the song, and everything it can be written down as."],
  },
];
/* the What's new sheet */
function openNews() {
  sheet(
    "<h2>What's new</h2>" +
      NEWS.map(
        (x, i) =>
          '<section class="news' +
          (i ? "" : " newest") +
          '"><h3>' +
          x.v +
          "<span>" +
          x.d +
          "</span></h3><ul>" +
          x.n.map((t) => "<li>" + t + "</li>").join("") +
          "</ul></section>",
      ).join("") +
      '<button class="big ghost" data-close>Close</button>',
  );
}

/* the last line, so a file cut short never says it */
window.SCRIBE_FILES.arrived("news", "1.5");
