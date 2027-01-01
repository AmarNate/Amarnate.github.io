"use strict";
/* The Scribe · projects.js: several projects in one sketch */

/* =========================== PROJECTS (0.24) =========================== */
function loadProj(i) {
  const d = projects[i].data || emptyProj();
  layers = d.layers || [];
  song = d.song || [];
  bpm = d.bpm || DB.BPM0;
  anchorId = d.anchorId || null;
  joins = d.joins || [];
  beat = d.beat || beatOf(layers);
  parts = d.parts || [];
  arr = d.arr || [];
  selArr = null;
  notepad = d.notepad || "";
  projects[i].data = null;
  projIdx = i;
  mainFrom = 0;
  songCur = 0;
  songLoop = null;
  selLane = null;
  selL = layers.length ? layers[0].id : null;
  selB = null;
  selN = -1;
  selNs = [];
  clearSteps();
  loadVoices().then(voicesCame);
}
/* what every project change ends with: redraw, save, the keys that fit */
function afterProj(label) {
  renderStrip();
  paint();
  save();
  markFitKeys();
  if (layers.length) ensureLayers(true);
  if (label) toast(label);
}
/* opens another project */
function switchProject(i) {
  if (i === projIdx || !projects[i]) return;
  if (takeLive()) {
    toast("stop the take first");
    return;
  }
  if (playing) stop();
  projects[projIdx].data = liveState();
  loadProj(i);
  afterProj(projects[i].name + " \u00b7 " + layers.length + (layers.length === 1 ? " layer" : " layers"));
}
/* a new, empty project */
function newProject() {
  if (takeLive()) {
    toast("stop the take first");
    return;
  }
  if (playing) stop();
  projects[projIdx].data = liveState();
  projects.push({
    id: newId(),
    name: "Project " + (projects.length + 1),
    data: emptyProj(),
  });
  loadProj(projects.length - 1);
  afterProj("new project");
}
/* moves a layer to another project */
function moveLayerTo(l, i) {
  if (takeLive()) {
    toast("stop the take first");
    return;
  }
  if (i === "new") {
    projects.push({
      id: newId(),
      name: "Project " + (projects.length + 1),
      data: emptyProj(),
    });
    i = projects.length - 1;
  }
  if (i === projIdx || !projects[i] || !projects[i].data) return;
  if (playing) stop();
  layers = layers.filter((x) => x !== l);
  song = song.filter((b) => b.lay !== l.id);
  joins = joins.filter((j) => j.from !== l.id && j.to !== l.id);
  if (anchorId === l.id) anchorId = null;
  tidyParts();
  beatAfterLoss();
  const d = projects[i].data;
  l.pk = true;
  d.layers.push(l);
  if (!d.beat || !d.beat.by) {
    /* the first one in an empty project brings its beat along */
    d.beat = { auto: true, by: "set" };
    d.bpm = bpm;
  }
  selL = layers.length ? layers[0].id : null;
  selN = -1;
  selNs = [];
  clearSteps();
  if (selLane === l.id) selLane = null;
  renderStrip();
  paint();
  save();
  markFitKeys();
  toast("moved to " + projects[i].name);
  if (!$("sheet").classList.contains("hidden") && $("sheetIn").querySelector("[data-pj]")) openProjects();
}
/* the Projects sheet */
function openProjects() {
  const l = layOf(selL),
    row = (x, i) => {
      const n = i === projIdx ? layers.length : ((x.data && x.data.layers) || []).length,
        here = i === projIdx;
      return (
        '<div class="slot' +
        (here ? " here" : "") +
        '"><span class="sn">' +
        esc(x.name) +
        "<small>" +
        n +
        (n === 1 ? " layer" : " layers") +
        (here ? " \u00b7 open now" : "") +
        "</small></span>" +
        (here ? "" : '<button class="btn sm go" data-proj="' + i + '">open</button>') +
        "</div>"
      );
    };
  sheet(
    '<h2>Projects</h2><p class="note">Each one keeps its own layers, song and beat. ' +
      qm("proj", "What projects are") +
      "</p>" +
      projects.map(row).join("") +
      '<div class="grid2"><button class="btn go" data-pj="new">New project</button><button class="btn" data-pj="rename">Rename this one</button>' +
      '<button class="btn" data-pj="copy">Copy this one</button><button class="btn dan" data-pj="del">Delete this one</button></div>' +
      (l
        ? headHtml("Move " + esc(laneName(l)) + " to") +
          '<div class="row">' +
          projects
            .map((x, i) =>
              i === projIdx ? "" : '<button class="btn sm" data-movep2="' + i + '">' + esc(x.name) + "</button>",
            )
            .join("") +
          '<button class="btn sm" data-movep2="new">+ new project</button></div>'
        : "") +
      '<button class="big ghost" data-close>Close</button>',
  );
}

/* start.js calls this: the projects sheet */
function wireProjects() {
  $("sheetIn").addEventListener("click", (e) => {
    const m2 = e.target.closest("[data-movep2]");
    if (m2) {
      const l = layers.find((x) => x.id === selL);
      if (l) moveLayerTo(l, m2.dataset.movep2 === "new" ? "new" : +m2.dataset.movep2);
      return;
    }
    const o = e.target.closest("[data-proj]");
    if (o) {
      switchProject(+o.dataset.proj);
      closeSheet();
      return;
    }
    const b = e.target.closest("[data-pj]");
    if (!b) return;
    const a = b.dataset.pj,
      cur = projects[projIdx];
    if (a === "new") {
      newProject();
      closeSheet();
      return;
    }
    if (a === "rename") {
      const nm = (prompt("Name this project:", cur.name) || "").trim();
      if (!nm) return;
      cur.name = nm.slice(0, 40);
      renderStrip();
      save();
      openProjects();
      return;
    }
    if (a === "copy") {
      if (takeLive()) {
        toast("stop the take first");
        return;
      }
      if (playing) stop();
      const copy = JSON.parse(JSON.stringify(liveState()));
      projects[projIdx].data = liveState();
      projects.push({ id: newId(), name: (cur.name + " copy").slice(0, 40), data: copy });
      loadProj(projects.length - 1);
      closeSheet();
      afterProj("copied");
      return;
    }
    if (a === "del") {
      if (projects.length < 2) {
        toast("the last project stays: use New sketch in the menu to start over");
        return;
      }
      if (!confirm('Delete "' + cur.name + '" and all its layers? Recover keeps a backup.')) return;
      if (playing) stop();
      keepBefore("before deleting " + cur.name, () => {
        projects.splice(projIdx, 1);
        loadProj(Math.max(0, Math.min(projIdx, projects.length - 1)));
        closeSheet();
        afterProj("project deleted");
      });
      return;
    }
  });
}

/* the last line, so a file cut short never says it */
window.SCRIBE_FILES.arrived("projects", "1.5");
