"use strict";
/* The Scribe · write-down.js: MIDI, sheet music, the text score, the note list, the tempo sheet */

/* =========================== WRITE IT DOWN ============================
   Free-timed ms events become notes on a grid: `grid` units per beat at
   `bpm`. Same note stream feeds MusicXML (a person) and ABC (an AI).
   One voice per layer: notes that start together become a chord, a chord
   ends when the next one starts. Ties across bar lines. Rests fill gaps. */
const unitMs = () => 60000 / bpm / grid;
const PC_STEP = ["C", "C", "D", "D", "E", "F", "F", "G", "G", "A", "A", "B"],
  PC_ALT = [0, 1, 0, 1, 0, 0, 1, 0, 1, 0, 1, 0];
/* puts notes on the grid they are written down on */
function quantize(ev) {
  const u = unitMs();
  const q = ev
    .map((e) => ({
      s: Math.round(e.start / u),
      d: Math.max(1, Math.round(e.dur / u)),
      midi: e.midi,
      pad: e.pad,
      fx: e.fx,
    }))
    .sort((a, b) => a.s - b.s || a.midi - b.midi);
  const g = [];
  q.forEach((n) => {
    const L = g[g.length - 1];
    if (L && L.s === n.s) {
      if (!L.n.some((x) => x.midi === n.midi && x.pad === n.pad)) L.n.push(n);
      L.d = Math.max(L.d, n.d);
    } else g.push({ s: n.s, d: n.d, n: [n] });
  });
  g.forEach((c, i) => {
    if (g[i + 1]) c.d = Math.max(1, Math.min(c.d, g[i + 1].s - c.s));
  });
  return g;
}
/* notes and rests in order, bar by bar, for the sheet music and the text score */
function tokens(groups) {
  const barU = 4 * grid,
    out = [];
  let pos = 0;
  const push = (tok) => {
    let left = tok.units,
      first = true;
    while (left > 0) {
      const take = Math.min(barU - (pos % barU), left);
      const t = { ...tok, units: take };
      if (!tok.rest) {
        t.tieE = !first;
        t.tieS = left > take;
      }
      out.push(t);
      pos += take;
      left -= take;
      first = false;
    }
  };
  groups.forEach((c) => {
    if (c.s > pos) push({ rest: true, units: c.s - pos });
    push({ n: c.n, units: c.d });
  });
  const tail = pos % barU;
  if (tail) push({ rest: true, units: barU - tail });
  return out;
}
/* a length as standard note values, largest first, tied together */
function stdPieces(units) {
  /* break a length into standard note values, largest first, tied together */
  const g = grid,
    STD = [
      [4, "whole", 0],
      [3, "half", 1],
      [2, "half", 0],
      [1.5, "quarter", 1],
      [1, "quarter", 0],
      [0.75, "eighth", 1],
      [0.5, "eighth", 0],
      [0.375, "16th", 1],
      [0.25, "16th", 0],
    ]
      .map(([q, t, d]) => [q * g, t, d])
      .filter(([u]) => u >= 1 && Number.isInteger(u));
  const out = [];
  let left = units;
  while (left > 0) {
    const p = STD.find(([u]) => u <= left) || STD[STD.length - 1];
    out.push({ units: p[0], type: p[1], dot: p[2] });
    left -= p[0];
  }
  return out;
}
/* the key the notes feel like */
function detectKey(midis) {
  if (!midis.length) return { fifths: 0, name: "C major" };
  const MAJ = [6.35, 2.23, 3.48, 2.33, 4.38, 4.09, 2.52, 5.19, 2.39, 3.66, 2.29, 2.88],
    MIN = [6.33, 2.68, 3.52, 5.38, 2.6, 3.53, 2.54, 4.75, 3.98, 2.69, 3.34, 3.17];
  const h = new Array(12).fill(0);
  midis.forEach((m) => h[((m % 12) + 12) % 12]++);
  const score = (p, r) => {
    let s = 0;
    for (let i = 0; i < 12; i++) s += h[(i + r) % 12] * p[i];
    return s;
  };
  let best = { v: -1, pc: 0, minor: false };
  for (let r = 0; r < 12; r++) {
    const a = score(MAJ, r),
      b = score(MIN, r);
    if (a > best.v) best = { v: a, pc: r, minor: false };
    if (b > best.v) best = { v: b, pc: r, minor: true };
  }
  const maj = best.minor ? (best.pc + 3) % 12 : best.pc;
  let f = (maj * 7) % 12;
  if (f > 6) f -= 12;
  const SH = ["C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B"],
    FL = ["C", "Db", "D", "Eb", "E", "F", "Gb", "G", "Ab", "A", "Bb", "B"];
  return {
    fifths: f,
    name: (f < 0 ? FL : SH)[best.pc] + (best.minor ? " minor" : " major"),
    pc: best.pc,
    minor: best.minor,
  };
}
/* every note with a pitch in what is written down */
function pitchedMidis() {
  return activeMix()
    .filter((e) => !e.pad)
    .map((e) => e.midi);
}
/* sheet music: the list of drum pads a drum part uses */
function xmlDrumInstruments(list, drums, t, pid, x, pi, I) {
  if (drums) {
    const used = [...new Set(t.ev.map((e) => e.pad))];
    used.forEach((p) => {
      const P = DB.PADS.find((q) => q.id === p) || DB.PADS[0];
      list +=
        '<score-instrument id="' +
        pid +
        "-I" +
        P.m +
        '"><instrument-name>' +
        x(P.n) +
        "</instrument-name></score-instrument>";
    });
    used.forEach((p) => {
      const P = DB.PADS.find((q) => q.id === p) || DB.PADS[0];
      list +=
        '<midi-instrument id="' +
        pid +
        "-I" +
        P.m +
        '"><midi-channel>10</midi-channel><midi-unpitched>' +
        (P.m + 1) +
        "</midi-unpitched></midi-instrument>";
    });
  } else
    list +=
      '<midi-instrument id="' +
      pid +
      '-I1"><midi-channel>' +
      ((pi % 15) + 1) +
      "</midi-channel><midi-program>" +
      (I.pg + 1) +
      "</midi-program></midi-instrument>";
  return list;
}
/* sheet music: a measure begins; the first one also carries the key, the time, the clef and the tempo */
function xmlMeasureOpen(cur, m, key, clef) {
  cur = '<measure number="' + m + '">';
  if (m === 1)
    cur +=
      "<attributes><divisions>" +
      grid +
      "</divisions><key><fifths>" +
      key.fifths +
      "</fifths></key>" +
      "<time><beats>4</beats><beat-type>4</beat-type></time>" +
      clef +
      "</attributes>" +
      '<direction placement="above"><direction-type><metronome><beat-unit>quarter</beat-unit><per-minute>' +
      bpm +
      '</per-minute></metronome></direction-type><sound tempo="' +
      bpm +
      '"/></direction>';
  return cur;
}
/* sheet music: one note, with its ties, its touches and its swell or fade */
function xmlNote(cur, ni, n, pc, tieE, tieS, pid, k, tok, pieces) {
  let s = "<note>" + (ni ? "<chord/>" : "");
  if (n.pad) {
    const st = DB.DRUM_STAFF[n.pad] || ["C", 5];
    s +=
      "<unpitched><display-step>" + st[0] + "</display-step><display-octave>" + st[1] + "</display-octave></unpitched>";
  } else {
    const p = ((n.midi % 12) + 12) % 12;
    s +=
      "<pitch><step>" +
      PC_STEP[p] +
      "</step>" +
      (PC_ALT[p] ? "<alter>1</alter>" : "") +
      "<octave>" +
      (Math.floor(n.midi / 12) - 1) +
      "</octave></pitch>";
  }
  s +=
    "<duration>" + pc.units + "</duration>" + (tieE ? '<tie type="stop"/>' : "") + (tieS ? '<tie type="start"/>' : "");
  if (n.pad) {
    const P = DB.PADS.find((q) => q.id === n.pad) || DB.PADS[0];
    s += '<instrument id="' + pid + "-I" + P.m + '"/>';
  }
  s += "<type>" + pc.type + "</type>" + (pc.dot ? "<dot/>" : "");
  if (n.pad) s += "<notehead>" + (/hh|crash/.test(n.pad) ? "x" : "normal") + "</notehead>";
  const fx = n.fx || {},
    orn =
      (fx.t ? "<trill-mark/>" : "") +
      (fx.v ? '<wavy-line type="start"/>' : "") +
      (fx.r ? '<tremolo type="single">3</tremolo>' : "");
  /* α1.2: slide from = scoop (from below) or plop (from above); stairs = falloff;
     choke = staccatissimo; hiccup = a doit is the nearest mark */
  const art =
    (fx.sl ? (n.from && n.from.d > 0 ? "<scoop/>" : "<plop/>") : "") +
    (fx.st ? "<falloff/>" : "") +
    (fx.c ? "<staccatissimo/>" : "") +
    (fx.h ? "<doit/>" : "");
  if (tieE || tieS || orn || art)
    s +=
      "<notations>" +
      (tieE ? '<tied type="stop"/>' : "") +
      (tieS ? '<tied type="start"/>' : "") +
      (orn ? "<ornaments>" + orn + "</ornaments>" : "") +
      (art ? "<articulations>" + art + "</articulations>" : "") +
      "</notations>";
  if (fx.s && !ni && k === 0)
    cur += '<direction placement="below"><direction-type><wedge type="crescendo"/></direction-type></direction>';
  if (fx.f && !ni && k === 0)
    cur += '<direction placement="below"><direction-type><wedge type="diminuendo"/></direction-type></direction>';
  cur += s + "</note>";
  if ((fx.s || fx.f) && ni === tok.n.length - 1 && k === pieces.length - 1)
    cur += '<direction placement="below"><direction-type><wedge type="stop"/></direction-type></direction>';
  return cur;
}
/* sheet music: the whole file, with the part list and the parts in it */
function xmlDocument(x, key, list, parts) {
  return (
    '<?xml version="1.0" encoding="UTF-8"?>\n<!DOCTYPE score-partwise PUBLIC "-//Recordare//DTD MusicXML 4.0 Partwise//EN" "http://www.musicxml.org/dtds/partwise.dtd">\n' +
    '<score-partwise version="4.0"><work><work-title>' +
    x(fragName) +
    "</work-title></work>" +
    "<identification><encoding><software>The Scribe " +
    DB.version +
    "</software></encoding>" +
    '<miscellaneous><miscellaneous-field name="scribe-key">' +
    x(key.name) +
    '</miscellaneous-field><miscellaneous-field name="scribe-code">' +
    x(pack()) +
    "</miscellaneous-field></miscellaneous></identification>" +
    "<part-list>" +
    list +
    "</part-list>" +
    parts +
    "</score-partwise>\n"
  );
}
/* the sheet music file (MusicXML) */
function musicXml() {
  const tr = layerTracks(),
    key = detectKey(pitchedMidis()),
    barU = 4 * grid,
    x = esc;
  let list = "",
    parts = "";
  tr.forEach((t, pi) => {
    const pid = "P" + (pi + 1),
      I = IN(t.l.inst),
      drums = t.l.inst === "drums";
    list += '<score-part id="' + pid + '"><part-name>' + x(t.name) + "</part-name>";
    list = xmlDrumInstruments(list, drums, t, pid, x, pi, I);
    list += "</score-part>";
    const toks = tokens(quantize(t.ev));
    let pos = 0,
      m = 1,
      body = "",
      cur = "";
    const clef = drums
      ? "<clef><sign>percussion</sign><line>2</line></clef>"
      : I.o <= 3
        ? "<clef><sign>F</sign><line>4</line></clef>"
        : "<clef><sign>G</sign><line>2</line></clef>";
    const open = () => {
      cur = xmlMeasureOpen(cur, m, key, clef);
    };
    const close = () => {
      body += cur + "</measure>";
      m++;
      cur = "";
    };
    open();
    toks.forEach((tok) => {
      const pieces = stdPieces(tok.units);
      pieces.forEach((pc, k) => {
        const tieE = tok.rest ? false : tok.tieE || k > 0,
          tieS = tok.rest ? false : tok.tieS || k < pieces.length - 1;
        if (tok.rest) {
          cur +=
            "<note><rest/><duration>" +
            pc.units +
            "</duration><type>" +
            pc.type +
            "</type>" +
            (pc.dot ? "<dot/>" : "") +
            "</note>";
        } else
          tok.n.forEach((n, ni) => {
            cur = xmlNote(cur, ni, n, pc, tieE, tieS, pid, k, tok, pieces);
          });
        pos += pc.units;
        if (pos % barU === 0) {
          close();
          open();
        }
      });
    });
    if (cur && cur !== '<measure number="' + m + '">') close();
    parts += '<part id="' + pid + '">' + body + "</part>";
  });
  return xmlDocument(x, key, list, parts);
}
/* text score: the lines at the top */
function abcHeader(key) {
  let s =
    "X:1\nT:" +
    fragName +
    "\nC:The Scribe " +
    DB.version +
    "\nM:4/4\nL:1/" +
    4 * grid +
    "\nQ:1/4=" +
    bpm +
    "\nK:C\n" +
    "% feels like " +
    key.name +
    ". every sharp is written on the note itself.\n" +
    "% drums voice: F=kick c=snare g=hats a=crash A=low tom d=mid tom e=high tom\n";
  return s;
}
/* the text score (ABC) */
function abcOut() {
  const tr = layerTracks(),
    key = detectKey(pitchedMidis()),
    barU = 4 * grid;
  let s = abcHeader(key);
  const abcPitch = (midi, bar) => {
    const p = ((midi % 12) + 12) % 12,
      oct = Math.floor(midi / 12) - 1,
      L = PC_STEP[p];
    let acc = "";
    if (PC_ALT[p]) {
      acc = "^";
      bar[L] = 1;
    } else if (bar[L]) {
      acc = "=";
      bar[L] = 0;
    }
    let n = oct >= 5 ? L.toLowerCase() : L;
    if (oct >= 6) n += "'".repeat(oct - 5);
    else if (oct <= 3) n += ",".repeat(4 - oct);
    return acc + n;
  };
  const drumPitch = (pad) => {
    const st = DB.DRUM_STAFF[pad] || ["C", 5];
    return st[1] >= 5 ? st[0].toLowerCase() : st[0];
  };
  tr.forEach((t, i) => {
    const drums = t.l.inst === "drums";
    s += "V:" + (i + 1) + ' name="' + t.name.replace(/"/g, "") + '"' + (drums ? " clef=perc" : "") + "\n";
    if (drums) s += "%%MIDI channel 10\n";
    let pos = 0,
      bar = {},
      line = "",
      bars = 0;
    tokens(quantize(t.ev)).forEach((tok) => {
      if (tok.rest) line += "z" + tok.units;
      else {
        const ns = tok.n.map((n) => (n.pad ? drumPitch(n.pad) : abcPitch(n.midi, bar))),
          fx = tok.n[0].fx || {};
        line +=
          (fx.t ? "!trill!" : "") +
          (fx.v ? "!vibrato!" : "") +
          (fx.r ? "!roll!" : "") +
          (fx.sl ? "!slide!" : "") +
          (fx.st ? "!falloff!" : "") +
          (fx.c ? "!staccatissimo!" : "") +
          (fx.h ? "!doit!" : "") +
          (fx.s ? "!<(!" : "") +
          (fx.f ? "!>(!" : "") +
          (ns.length > 1 ? "[" + ns.join("") + "]" : ns[0]) +
          tok.units +
          (tok.tieS ? "-" : "") +
          (fx.s ? "!<)!" : "") +
          (fx.f ? "!>)!" : "");
      }
      line += " ";
      pos += tok.units;
      if (pos % barU === 0) {
        line += "| ";
        bar = {};
        bars++;
        if (bars % 4 === 0) line += "\n";
      }
    });
    s += line.trim() + "\n";
  });
  return s;
}
let taps = [],
  tapStep = 0;
/* the Write it down sheet */
function openExport() {
  const key = detectKey(pitchedMidis());
  sheet(
    "<h2>Write it down</h2>" +
      '<div class="lbl mh">The beat it is written on</div>' +
      tempoBlock() +
      '<div class="row" style="margin-bottom:10px"><button class="btn sm" data-x="grid" id="gridB">' +
      (grid === 4 ? "detail: fine (16ths)" : "detail: coarse (8ths)") +
      "</button></div>" +
      "<p>" +
      (useSong()
        ? 'Writing the <b style="color:var(--blue)">Song</b> (' + songLenBars() + " bars). "
        : "Writing the sketch as it plays now. ") +
      'Feels like <b style="color:var(--blue)">' +
      esc(key.name) +
      "</b>. Nothing you played changes; this only decides how it is written down.</p>" +
      '<div class="xp"><div class="xt"><b>Sheet music</b><span>Opens in MuseScore (free) or any notation app and prints as a real score. For a human.</span></div><button class="mini" data-x="xml">save</button></div>' +
      '<div class="xp"><div class="xt"><b>MIDI</b><span>For a music app: GarageBand, Logic, Ableton. One track per layer, with the tempo.</span></div><button class="mini" data-x="midi">save</button></div>' +
      '<div class="xp"><div class="xt"><b>Audio: the mix</b><span>One .wav of everything as it plays now, with every shape and the room. For listening, or to send on.</span></div><button class="mini" data-x="wav">save</button></div>' +
      '<div class="xp"><div class="xt"><b>Stems</b><span>One .wav per layer, zipped, all starting on bar 1. Drop them into FL Studio or any music app and they line up. <button class="qm" data-help="stems" aria-label="What stems are">?</button></span></div><button class="mini" data-x="stems">save</button></div>' +
      '<div class="xp"><div class="xt"><b>Text score</b><span>Plain text an AI can read. Paste it straight into a prompt, or into abcjs.net to see it as notes.</span></div><button class="mini" data-x="abc">save</button></div>' +
      '<div class="xp"><div class="xt"><b>Note list</b><span>Everything as a readable list, plus the track code.</span></div><button class="mini" data-x="text">save</button></div>' +
      '<div class="row" style="margin-top:6px"><button class="qm" data-help="sheet" aria-label="Which one do I want">?</button>' +
      '<button class="big ghost" data-m="menu" style="margin:0">Back to menu</button></div>',
  );
}
/* sets the tempo, everywhere it shows */
function setBpm(v) {
  bpm = clampBpm(v);
  const t = $("tv");
  if (t) t.textContent = bpm;
  renderStrip();
  if (view === "layers") drawScope();
  if (view === "song") paint();
  const fl = $("fitList");
  if (fl) fl.innerHTML = fitRows();
  save();
}
/* 0.25: does a repeating layer's own pulse fit the bars at this tempo? its natural
   length is the last note plus the usual gap between notes; its cycle is whole bars.
   off > 0: the next round comes in early by that much. */
function loopFit(l) {
  if (!l.loop || !l.ev.length) return null;
  const ev = eventsOf(l)
    .map((e) => e.start)
    .sort((a, b) => a - b);
  if (ev.length < 3) return null;
  const g = [];
  for (let i = 1; i < ev.length; i++) {
    const d = ev[i] - ev[i - 1];
    if (d > 60) g.push(d);
  }
  if (g.length < 2) return null;
  g.sort((a, b) => a - b);
  const gap = g[g.length >> 1];
  if ((g[g.length - 1] - g[0]) / gap > 0.35) return null;
  const natural = ev[ev.length - 1] + gap;
  const cyc = barSnap ? loopBars(l) * barMs() : layLen(l),
    off = Math.round(natural - cyc);
  if (Math.abs(off) < 35 || Math.abs(off) > barMs() / 4) return { ok: true, off };
  const sug = [];
  for (let k = 1; k <= 8; k++) {
    const b = Math.round((4 * 60000 * k) / natural);
    if (b >= DB.BPM_MIN && b <= DB.BPM_MAX && !sug.includes(b)) sug.push(b);
  }
  sug.sort((a, b) => Math.abs(a - bpm) - Math.abs(b - bpm));
  return { ok: false, off, natural, sug: sug.slice(0, 3) };
}
/* the tempo sheet: which repeating layers do not fit this tempo, and the ones that would */
function fitRows() {
  const bad = layers.map((l) => ({ l, f: loopFit(l) })).filter((x) => x.f && !x.f.ok);
  if (!bad.length) return '<p class="note">Every repeating layer fits this tempo.</p>';
  return bad
    .map(
      ({ l, f }) =>
        '<div class="fitrow"><span style="color:' +
        IN(l.inst).c +
        '"><b>' +
        esc(laneName(l)) +
        "</b>" +
        (l.mute ? " (silenced)" : "") +
        "</span>" +
        '<span class="fitoff">comes back ' +
        Math.abs(f.off) +
        " ms " +
        (f.off > 0 ? "early" : "late") +
        "</span>" +
        '<span class="fitsug">fits at ' +
        f.sug.map((b) => '<button class="btn sm zap" data-x="bpmset" data-v="' + b + '">' + b + "</button>").join("") +
        "</span></div>",
    )
    .join("");
}
/* the Tempo sheet */
function openTempo() {
  sheet(
    '<h2>Tempo</h2><p class="note" style="font-size:14px;color:var(--ink)">' +
      esc(DB.HELP.tempo) +
      "</p>" +
      tempoBlock() +
      '<div class="lbl mh" style="display:flex;align-items:center;gap:6px"><span style="flex:1">Loops and this tempo</span><button class="qm" data-help="fit" aria-label="What this list is">?</button></div>' +
      '<div id="fitList">' +
      fitRows() +
      "</div>" +
      '<button class="big ghost" data-close>Done</button>',
  );
}
/* tempo set, down, up; the click, whole bars, detail, keys that fit, half speed, tap the beat */
function sheetTapTempoAndSwitches(a, b) {
  if (a === "bpmset") {
    setBpm(+b.dataset.v);
    toast(bpm + " a minute");
    return true;
  }
  if (a === "tdn") {
    setBpm(bpm - 1);
    return true;
  }
  if (a === "tup") {
    setBpm(bpm + 1);
    return true;
  }
  if (a === "click") {
    clickOn = !clickOn;
    setLS(LS.click, clickOn ? "1" : "0");
    const b = $("clickB");
    b.classList.toggle("on", clickOn);
    b.textContent = clickOn ? "click while recording: on" : "click while recording: off";
    return true;
  }
  if (a === "bars") {
    barSnap = !barSnap;
    setLS(LS.bars, barSnap ? "1" : "0");
    const b = $("barsB");
    b.classList.toggle("on", barSnap);
    b.textContent = barSnap ? "repeats on whole bars: on" : "repeats on whole bars: off";
    renderStrip();
    if (view === "layers") drawScope();
    return true;
  }
  if (a === "grid") {
    grid = grid === 4 ? 2 : 4;
    $("gridB").textContent = grid === 4 ? "detail: fine (16ths)" : "detail: coarse (8ths)";
    return true;
  }
  if (a === "fitkeys") {
    fitKeys = !fitKeys;
    setLS(LS.fitkeys, fitKeys ? "1" : "0");
    const b = $("fitB");
    b.classList.toggle("on", fitKeys);
    b.textContent = fitKeys ? "mark the keys that fit: on" : "mark the keys that fit: off";
    markFitKeys();
    return true;
  }
  if (a === "half") {
    if (takeLive()) {
      toast("stop the take first");
      return true;
    }
    $("bHalf").click();
    const b = $("halfB");
    b.classList.toggle("on", rate < 1);
    b.textContent = rate < 1 ? "half speed: on" : "half speed: off";
    return true;
  }
  if (a === "tap") {
    const now = performance.now();
    taps = taps.filter((t) => now - t < 3000);
    taps.push(now);
    if (taps.length >= 3) {
      if (taps.length > 3) stepId = tapStep; /* one tapped tempo is one step for undo */
      else tapStep = stepId;
      let d = 0;
      for (let i = 1; i < taps.length; i++) d += taps[i] - taps[i - 1];
      setBpm(60000 / (d / (taps.length - 1)));
      toast(bpm + " a minute");
    } else toast("keep tapping");
    return true;
  }
}
/* the saves on Write it down: sheet music, MIDI, text score, audio, stems, note list */
function sheetTapSaves(a) {
  if (a === "xml") {
    dl(fragName + ".musicxml", musicXml(), "application/vnd.recordare.musicxml+xml");
    toast("sheet music saved");
    return true;
  }
  if (a === "midi") {
    const CH = chanMap(activeMix());
    if (CH._over > 0) toast("more than 15 instruments, some will share a sound");
    dl(fragName + ".mid", midiBytes(), "audio/midi");
    toast("MIDI saved");
    return true;
  }
  if (a === "abc") {
    dl(fragName + ".abc", abcOut());
    toast("text score saved");
    return true;
  }
  if (a === "wav") {
    exportAudio(false);
    return true;
  }
  if (a === "stems") {
    exportAudio(true);
    return true;
  }
  if (a === "text") {
    dl(fragName + ".txt", textOut());
    toast("note list saved");
    return true;
  }
}
/* the note list */
function textOut() {
  let s =
    "THE SCRIBE - " +
    fragName +
    "\n" +
    DB.version +
    "\n" +
    bpm +
    " beats per minute \u00b7 feels like " +
    detectKey(pitchedMidis()).name +
    "\n\n";
  if (layers.length) {
    s += "LAYERS\n";
    layers.forEach((l, i) => {
      s +=
        "  " +
        (i + 1) +
        ". " +
        IN(l.inst).n.padEnd(11) +
        l.ev.length +
        " notes, " +
        (layLen(l) / 1000).toFixed(1) +
        "s" +
        (l.loop ? " (repeats)" : "") +
        (l.mute ? " (silenced)" : "") +
        "\n";
    });
  }
  if (notepad.trim())
    s +=
      "\nNOTEPAD\n" +
      notepad
        .split("\n")
        .map((x) => "  " + x)
        .join("\n") +
      "\n";
  s += "\nNOTES\n";
  const mx = mix();
  DB.IDS.forEach((id) => {
    const rows = mx.filter((e) => e.inst === id);
    if (!rows.length) return;
    s += "== " + IN(id).n.toUpperCase() + " ==\n";
    rows.forEach((e) => {
      const n = e.pad ? (DB.PADS.find((p) => p.id === e.pad) || {}).n || "drum" : mName(e.midi);
      s +=
        "  " +
        (e.start / 1000).toFixed(2).padStart(7) +
        "s  " +
        n.padEnd(9) +
        "  held " +
        (e.dur / 1000).toFixed(2) +
        "s\n";
    });
    s += "\n";
  });
  s += "\nTRACK CODE\n" + pack() + "\n";
  return s;
}

/* start.js calls this: the tempo button */
function wireTempo() {
  $("bTempo").onclick = () => {
    if (takeLive()) {
      toast("stop the take first");
      return;
    }
    openTempo();
  };
}

/* start.js calls this: the write it down sheet */
function wireWriteDown() {
  $("sheetIn").addEventListener("click", (e) => {
    const b = e.target.closest("[data-x]");
    if (!b) return;
    const a = b.dataset.x;
    if (sheetTapTempoAndSwitches(a, b)) return;
    if (!activeMix().length) {
      toast("nothing to write down yet");
      return;
    }
    if (sheetTapSaves(a)) return;
  });
}

/* the last line, so a file cut short never says it */
window.SCRIBE_FILES.arrived("write-down", "1.3.1c");
