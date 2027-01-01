"use strict";
/* The Scribe · tell.js: Tell Nate: the report and its mail */

/* =========================== TELL NATE (0.26) ===========================
   A tester found something. This packs what Nate needs to see it himself:
   the version, the device, what they were doing, and the sketch as it is now.
   REPORT_TO: the address made for his apps; without one the "Email it" button hides.
   MADE_BY: who is behind the app, in one place. (α1.3.1a) */
const REPORT_TO = "innate.app.builds@gmail.com";
const MADE_BY = "InNate Corporus";
/* a mail link longer than about two thousand characters can fail to open without a word */
const MAIL_ROOM = 1900;
/* what Tell Nate sends: the version, the device, what happened */
function reportText(what, withCode) {
  const scr = window.screen || {},
    sa = standalone();
  return (
    "THE SCRIBE · report\n" +
    new Date().toString() +
    "\nversion " +
    DB.version +
    " (" +
    DB.code +
    ")\n" +
    "device: " +
    navigator.userAgent +
    "\nscreen " +
    scr.width +
    "×" +
    scr.height +
    " @" +
    (window.devicePixelRatio || 1) +
    "x · window " +
    innerWidth +
    "×" +
    innerHeight +
    (sa ? " · home-screen app" : "") +
    "\n" +
    "view " +
    view +
    " · " +
    layers.length +
    " layers · " +
    projects.length +
    " projects · " +
    bpm +
    "/min · sounds kept " +
    DB.IDS.filter((i) => IN(i).sf && packKept(i)).length +
    "\n\n" +
    "WHAT HAPPENED\n" +
    (what || "(nothing written)") +
    "\n" +
    (withCode ? "\nTRACK CODE\n" + pack() + "\n" : "")
  );
}
/* the link that opens a mail with this text already in it */
function mailLink(body) {
  const subject = encodeURIComponent("The Scribe " + DB.version + " report");
  return "mailto:" + REPORT_TO + "?subject=" + subject + "&body=" + encodeURIComponent(body);
}
/* a report too long for a mail: a line on where the whole of it is, then as much as fits */
function shortMail(what, whereItIs) {
  const letters = Array.from(whereItIs + "\n\n" + reportText(what, false));
  while (mailLink(letters.join("")).length > MAIL_ROOM) letters.splice(-20);
  return mailLink(letters.join(""));
}
/* Email it: the whole report when it fits, otherwise it is copied (or saved) and the mail says so */
function mailReport(what, withCode) {
  const txt = reportText(what, withCode),
    whole = mailLink(txt);
  if (whole.length <= MAIL_ROOM) {
    location.href = whole;
    return;
  }
  (navigator.clipboard ? navigator.clipboard.writeText(txt) : Promise.reject())
    .then(() => {
      toast("the whole report is copied · paste it in the mail");
      location.href = shortMail(what, "(The whole report did not fit here. It is copied: paste it below this line.)");
    })
    .catch(() => {
      dl("scribe-report.txt", txt);
      toast("the whole report is saved as a file · attach it to the mail");
      location.href = shortMail(
        what,
        "(The whole report did not fit here. It is saved as scribe-report.txt: please attach it.)",
      );
    });
}
/* the Tell Nate sheet */
function openTell() {
  sheet(
    "<h2>Tell Nate</h2><p>Something odd, broken or brilliant? Say what you did and what you expected. The version, your device and (if you like) the sketch go with it, so he can open exactly what you see.</p>" +
      '<textarea id="tellWhat" spellcheck="true" placeholder="I pressed play in the song and the drums came in a beat late…" style="height:130px;color:var(--ink);font-family:inherit;font-weight:600"></textarea>' +
      '<div class="row" style="margin:8px 0"><button class="btn sm on" data-tell="code" id="tellCode">send the sketch with it: yes</button><button class="qm" data-help="tell" aria-label="What gets sent">?</button></div>' +
      (REPORT_TO
        ? '<button class="btn sm go" data-tell="mail" style="width:100%;margin-bottom:6px">Email it</button>'
        : "") +
      '<div class="grid2"><button class="btn sm' +
      (REPORT_TO ? "" : " go") +
      '" data-tell="copy">Copy the report</button><button class="btn sm zap" data-tell="share">Share it…</button></div>' +
      '<button class="btn sm" data-tell="save" style="width:100%;margin-top:6px">Save it as a file</button>' +
      (REPORT_TO ? '<p class="note">It goes to ' + REPORT_TO + "<br>" + MADE_BY + "</p>" : "") +
      '<button class="big ghost" data-close>Close</button>',
  );
}
/* hands a file to the browser to save */
function dl(name, data, type) {
  const b = new Blob([data], { type: type || "text/plain" }),
    u = URL.createObjectURL(b);
  const a = document.createElement("a");
  a.href = u;
  a.download = name;
  a.rel = "noopener";
  document.body.appendChild(a);
  a.click();
  setTimeout(() => {
    a.remove();
    URL.revokeObjectURL(u);
  }, 1800);
}

/* start.js calls this: the Tell Nate sheet */
function wireTell() {
  $("sheetIn").addEventListener("click", (e) => {
    const b = e.target.closest("[data-tell]");
    if (!b) return;
    const a = b.dataset.tell,
      cb = $("tellCode"),
      withCode = !cb || cb.classList.contains("on"),
      txt = reportText(($("tellWhat") || {}).value, withCode);
    if (a === "code") {
      b.classList.toggle("on");
      b.textContent = "send the sketch with it: " + (b.classList.contains("on") ? "yes" : "no");
      return;
    }
    if (a === "copy") {
      (navigator.clipboard ? navigator.clipboard.writeText(txt) : Promise.reject())
        .then(() =>
          toast(REPORT_TO ? "report copied · paste it in a mail to Nate" : "report copied · paste it to Nate"),
        )
        .catch(() => {
          dl("scribe-report.txt", txt);
          toast("saved as a file instead");
        });
      return;
    }
    if (a === "share") {
      if (navigator.share) navigator.share({ title: "The Scribe report", text: txt }).catch(() => {});
      else {
        dl("scribe-report.txt", txt);
        toast("saved as a file");
      }
      return;
    }
    if (a === "mail") {
      mailReport(($("tellWhat") || {}).value, withCode);
      return;
    }
    if (a === "save") {
      dl("scribe-report.txt", txt);
      toast("report saved");
    }
  });
}

/* the last line, so a file cut short never says it */
window.SCRIBE_FILES.arrived("tell", "1.3.1c");
