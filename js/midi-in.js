"use strict";
/* The Scribe · midi-in.js: a MIDI file comes in as a project */

/* =========================== MIDI IN (0.26) =============================
   A MIDI file from FL Studio (or anywhere) comes back in as a new project: one
   layer per track and channel, channel 10 as drums on the nearest pads, the
   instrument picked from the program number, the tempo from the file. */
function readMidi(ab) {
  const R = { d: new Uint8Array(ab), p: 0 };
  if (midiTag(R) !== "MThd") throw new Error("not a MIDI file");
  const hl = midiU32(R),
    fmt = midiU16(R),
    nt = midiU16(R),
    div = midiU16(R);
  R.p += hl - 6;
  if (div & 0x8000) throw new Error("this MIDI file counts in frames, not beats");
  const out = { notes: [], names: {}, tempo: 500000 };
  for (let t = 0; t < nt && R.p < R.d.length; t++) {
    if (midiTag(R) !== "MTrk") {
      break;
    }
    readMidiTrack(R, t, out);
  }
  return { notes: out.notes, tempo: out.tempo, div, names: out.names, fmt };
}
/* the MIDI reader's small steps. R is the reader: the file's bytes (d) and the place it has got to (p) */
/* four bytes as one number */
function midiU32(R) {
  const d = R.d,
    p = R.p;
  const v = ((d[p] << 24) | (d[p + 1] << 16) | (d[p + 2] << 8) | d[p + 3]) >>> 0;
  R.p += 4;
  return v;
}
/* two bytes as one number */
function midiU16(R) {
  const v = (R.d[R.p] << 8) | R.d[R.p + 1];
  R.p += 2;
  return v;
}
/* four bytes as four letters: the name of a chunk */
function midiTag(R) {
  const d = R.d,
    p = R.p;
  const t = String.fromCharCode(d[p], d[p + 1], d[p + 2], d[p + 3]);
  R.p += 4;
  return t;
}
/* a number that says by itself how many bytes long it is */
function midiVlq(R) {
  let v = 0,
    b;
  do {
    b = R.d[R.p++];
    v = (v << 7) | (b & 127);
  } while (b & 128 && R.p < R.d.length);
  return v;
}
/* one track of a MIDI file: its notes, its name, and the tempo if this track is the first to set it */
function readMidiTrack(R, t, out) {
  const d = R.d;
  const len = midiU32(R),
    end = R.p + len;
  let tick = 0,
    run = 0;
  const on = {},
    prog = {};
  while (R.p < end) {
    tick += midiVlq(R);
    let st = d[R.p];
    if (st & 128) {
      R.p++;
      if (st < 0xf0) run = st;
    } else st = run;
    if (st === 0xff) {
      const ty = d[R.p++],
        l = midiVlq(R);
      if (ty === 0x51 && l === 3 && out.tempo === 500000) out.tempo = (d[R.p] << 16) | (d[R.p + 1] << 8) | d[R.p + 2];
      if (ty === 0x03) {
        out.names[t] = new TextDecoder().decode(d.slice(R.p, R.p + l));
      }
      R.p += l;
      continue;
    }
    if (st === 0xf0 || st === 0xf7) {
      R.p += midiVlq(R);
      continue;
    }
    const hi = st & 0xf0,
      ch = st & 15;
    if (hi === 0xc0 || hi === 0xd0) {
      const v = d[R.p++];
      if (hi === 0xc0) prog[ch] = v;
      continue;
    }
    const a = d[R.p++],
      b = d[R.p++];
    if (hi === 0x90 && b > 0) {
      (on[ch * 128 + a] = on[ch * 128 + a] || []).push(tick);
    } else if (hi === 0x80 || (hi === 0x90 && b === 0)) {
      const q = on[ch * 128 + a];
      if (q && q.length) {
        const s0 = q.shift();
        out.notes.push({ t, ch, m: a, s: s0, e: tick, prog: prog[ch] || 0 });
      }
    }
  }
  R.p = end;
}
/* the Scribe sound nearest to a MIDI program number */
function instForProg(pg) {
  const ids = DB.IDS.filter((id) => id !== "drums");
  return (
    ids.find((id) => IN(id).pg === pg) || ids.find((id) => Math.floor(IN(id).pg / 8) === Math.floor(pg / 8)) || "piano"
  );
}
/* the most notes one track of a MIDI file brings in; past this a phone cannot draw it. when it cuts, it says so */
const MIDI_MOST = 10000;
/* the drum pad closest to a MIDI drum number */
function padNear(m) {
  let best = DB.PADS[0],
    bd = 99;
  DB.PADS.forEach((pd) => {
    const dd = Math.abs(pd.m - m);
    if (dd < bd) {
      bd = dd;
      best = pd;
    }
  });
  return best;
}
/* a MIDI file comes in as a new project */
function importMidi(file) {
  if (takeLive()) {
    toast("stop the take first");
    return;
  }
  file
    .arrayBuffer()
    .then((ab) => {
      const m = readMidi(ab);
      if (!m.notes.length) {
        toast("that MIDI file has no notes in it");
        return;
      }
      const msPerTick = m.tempo / 1000 / m.div,
        groups = {};
      m.notes.forEach((n) => {
        const k = n.t + "_" + n.ch;
        (groups[k] = groups[k] || []).push(n);
      });
      const L = Object.keys(groups)
        .slice(0, MOST.layers)
        .map((k) => {
          const g = groups[k],
            drums = g[0].ch === 9;
          const inst = drums ? "drums" : instForProg(g[0].prog);
          return {
            id: newId(),
            inst,
            sh: { ...DB.SHAPE0 },
            loop: false,
            mute: false,
            trimIn: 0,
            trimOut: null,
            vol: 1,
            even: 0,
            pk: true,
            ev: g
              .slice(0, MIDI_MOST)
              .map((n) => {
                const start = Math.round(n.s * msPerTick),
                  dur = Math.max(40, Math.round((n.e - n.s) * msPerTick));
                if (drums) {
                  const best = padNear(n.m);
                  return { midi: best.m, pad: best.id, start, dur: Math.min(dur, 400) };
                }
                return { midi: clampM(n.m), pad: null, start, dur };
              })
              .sort((a, b) => a.start - b.start),
          };
        });
      if (playing) stop();
      projects[projIdx].data = liveState();
      const nm = file.name.replace(/\.midi?$/i, "").slice(0, 40) || "MIDI";
      projects.push({
        id: newId(),
        name: nm,
        data: { layers: L, song: [], bpm: clampBpm(60000000 / m.tempo), anchorId: null, joins: [], notepad: "" },
      });
      loadProj(projects.length - 1);
      const came = L.reduce((a, l) => a + l.ev.length, 0),
        all = m.notes.length;
      afterProj(
        nm +
          " · " +
          L.length +
          (L.length === 1 ? " layer" : " layers") +
          " from MIDI" +
          (came < all ? " · too big to take whole: " + came + " of " + all + " notes came in" : ""),
      );
      closeSheet();
    })
    .catch((err) => toast("could not read that MIDI file: " + ((err && err.message) || err)));
}
/* asks for a MIDI file */
function pickMidi() {
  const i = document.createElement("input");
  i.type = "file";
  i.accept = ".mid,.midi,audio/midi,audio/x-midi";
  i.onchange = () => {
    if (i.files && i.files[0]) importMidi(i.files[0]);
  };
  i.click();
}

/* start.js calls this: a file dropped on the page */
function wireMidiIn() {
  /* on a computer: drop a MIDI file anywhere on the app */
  document.addEventListener("dragover", (e) => {
    if (e.dataTransfer && [...(e.dataTransfer.items || [])].some((x) => x.kind === "file")) {
      e.preventDefault();
      document.body.classList.add("drop");
    }
  });
  document.addEventListener("dragleave", (e) => {
    if (!e.relatedTarget) document.body.classList.remove("drop");
  });
  document.addEventListener("drop", (e) => {
    document.body.classList.remove("drop");
    const f = e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files[0];
    if (!f) return;
    e.preventDefault();
    if (/\.midi?$/i.test(f.name)) importMidi(f);
    else toast("drop a MIDI file (.mid) here");
  });
}

/* the last line, so a file cut short never says it */
window.SCRIBE_FILES.arrived("midi-in", "1.3.1c");
