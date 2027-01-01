"use strict";
/* The Scribe · projects.js: several projects in one sketch */

/* =========================== PROJECTS (0.24) =========================== */
function loadProj(i) {
  const d = projects[i].data || { layers: [], song: [], bpm: DB.BPM0, anchorId: null, joins: [], notepad: "" };
  layers = d.layers || [];
  song = d.song || [];
  bpm = d.bpm || DB.BPM0;
  anchorId = d.anchorId || null;
  joins = d.joins || [];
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
    data: { layers: [], song: [], bpm: bpm, anchorId: null, joins: [], notepad: "" },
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
      data: { layers: [], song: [], bpm: bpm, anchorId: null, joins: [], notepad: "" },
    });
    i = projects.length - 1;
  }
  if (i === projIdx || !projects[i] || !projects[i].data) return;
  if (playing) stop();
  layers = layers.filter((x) => x !== l);
  song = song.filter((b) => b.lay !== l.id);
  joins = joins.filter((j) => j.from !== l.id && j.to !== l.id);
  if (anchorId === l.id) anchorId = null;
  const d = projects[i].data;
  l.pk = true;
  d.layers.push(l);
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
  sheet(
    '<h2>Projects</h2><p class="note">Each project keeps its own layers, song and tempo. Play and the red button work inside the one you are in. <button class="qm" data-help="proj" aria-label="What projects are">?</button></p>' +
      projects
        .map((p, i) => {
          const n = i === projIdx ? layers.length : ((p.data && p.data.layers) || []).length;
          return (
            '<div class="slot"><span class="sn">' +
            esc(p.name) +
            '<br><span class="lbl">' +
            n +
            (n === 1 ? " layer" : " layers") +
            (i === projIdx ? " \u00b7 open now" : "") +
            "</span></span>" +
            (i === projIdx ? "" : '<button class="mini" data-proj="' + i + '">open</button>') +
            "</div>"
          );
        })
        .join("") +
      (() => {
        const l = layers.find((x) => x.id === selL);
        if (!l) return "";
        return (
          '<div class="lbl mh" style="margin-top:12px">Move ' +
          esc(laneName(l)) +
          ' to</div><div class="row">' +
          projects
            .map((p, i) =>
              i === projIdx ? "" : '<button class="btn sm" data-movep2="' + i + '">' + esc(p.name) + "</button>",
            )
            .join("") +
          '<button class="btn sm zap" data-movep2="new">+ new project</button></div>'
        );
      })() +
      '<div class="grid2" style="margin-top:10px"><button class="btn sm go" data-pj="new">New project</button><button class="btn sm" data-pj="rename">Rename this one</button></div>' +
      '<div class="grid2" style="margin-top:6px"><button class="btn sm" data-pj="copy">Copy this one</button><button class="btn sm dan" data-pj="del">Delete this one</button></div>' +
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
window.SCRIBE_FILES.arrived("projects", "1.3.1c");
