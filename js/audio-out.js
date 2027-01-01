"use strict";
/* The Scribe · audio-out.js: the mix and the stems as audio */

/* =========================== AUDIO OUT (0.26) ===========================
   The sketch written to sound files, for a music app (FL Studio and friends):
   the whole mix as one .wav, or stems, one .wav per layer, zipped together.
   Nothing is recorded from the speakers: the same voices, the same shape, the
   same room are built again inside an offline context and rendered as fast as
   the device can go. 44.1 kHz, 16-bit, stereo. */
const WAV_SR = 44100;
/* plays a list of notes into a file instead of the speakers */
async function renderList(list, lenMs) {
  boot();
  if (ctx.resume) ctx.resume();
  await Promise.all([ensureLayers(true), loadVoices()]);
  const live = { ctx, master, dry, revB, echoB, tailB };
  const oc = new OfflineAudioContext(2, Math.ceil((lenMs / 1000 + 3.2) * WAV_SR), WAV_SR);
  OFF = true;
  ctx = oc;
  try {
    buildGraph(1);
    const q = applyJoins(list);
    linkFrom(q, 1);
    q.forEach((ev) => fireEv(ev, 0.02 + ev.start / 1000, 1));
  } finally {
    OFF = false;
    ({ ctx, master, dry, revB, echoB, tailB } = live);
  }
  return oc.startRendering();
}
/* audio as a .wav file */
function wavBytes(buf) {
  const ch = buf.numberOfChannels,
    n = buf.length,
    out = new DataView(new ArrayBuffer(44 + n * ch * 2));
  const w = (o, str) => {
    for (let i = 0; i < str.length; i++) out.setUint8(o + i, str.charCodeAt(i));
  };
  w(0, "RIFF");
  out.setUint32(4, 36 + n * ch * 2, true);
  w(8, "WAVE");
  w(12, "fmt ");
  out.setUint32(16, 16, true);
  out.setUint16(20, 1, true);
  out.setUint16(22, ch, true);
  out.setUint32(24, buf.sampleRate, true);
  out.setUint32(28, buf.sampleRate * ch * 2, true);
  out.setUint16(32, ch * 2, true);
  out.setUint16(34, 16, true);
  w(36, "data");
  out.setUint32(40, n * ch * 2, true);
  const data = [];
  for (let c = 0; c < ch; c++) data.push(buf.getChannelData(c));
  /* one peak for the whole file so nothing clips and the stems keep their balance */
  let o = 44;
  for (let i = 0; i < n; i++)
    for (let c = 0; c < ch; c++) {
      const v = Math.max(-1, Math.min(1, data[c][i]));
      out.setInt16(o, v < 0 ? v * 32768 : v * 32767, true);
      o += 2;
    }
  return new Uint8Array(out.buffer);
}
/* the loudest moment in a piece of audio */
function peakOf(buf) {
  let p = 0;
  for (let c = 0; c < buf.numberOfChannels; c++) {
    const d = buf.getChannelData(c);
    for (let i = 0; i < d.length; i += 2) {
      const v = d[i] < 0 ? -d[i] : d[i];
      if (v > p) p = v;
    }
  }
  return p;
}
/* makes a piece of audio louder or quieter */
function scaleBuf(buf, k) {
  if (k === 1) return;
  for (let c = 0; c < buf.numberOfChannels; c++) {
    const d = buf.getChannelData(c);
    for (let i = 0; i < d.length; i++) d[i] *= k;
  }
}
/* a plain zip, stored not compressed: audio does not compress anyway */
const CRC_T = (() => {
  const t = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    t[n] = c >>> 0;
  }
  return t;
})();
/* the checksum a zip file needs */
function crc32(b) {
  let c = 0xffffffff;
  for (let i = 0; i < b.length; i++) c = CRC_T[(c ^ b[i]) & 255] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}
/* several files as one zip (stored, not squeezed) */
function zipFiles(files) {
  const enc = new TextEncoder(),
    parts = [],
    cen = [];
  let off = 0;
  files.forEach((f) => {
    const nm = enc.encode(f.name),
      crc = crc32(f.data),
      sz = f.data.length;
    const h = new DataView(new ArrayBuffer(30));
    h.setUint32(0, 0x04034b50, true);
    h.setUint16(4, 20, true);
    h.setUint16(8, 0, true);
    h.setUint32(14, crc, true);
    h.setUint32(18, sz, true);
    h.setUint32(22, sz, true);
    h.setUint16(26, nm.length, true);
    parts.push(new Uint8Array(h.buffer), nm, f.data);
    const c = new DataView(new ArrayBuffer(46));
    c.setUint32(0, 0x02014b50, true);
    c.setUint16(4, 20, true);
    c.setUint16(6, 20, true);
    c.setUint32(16, crc, true);
    c.setUint32(20, sz, true);
    c.setUint32(24, sz, true);
    c.setUint16(28, nm.length, true);
    c.setUint32(42, off, true);
    cen.push(new Uint8Array(c.buffer), nm);
    off += 30 + nm.length + sz;
  });
  const cl = cen.reduce((a, b) => a + b.length, 0),
    e = new DataView(new ArrayBuffer(22));
  e.setUint32(0, 0x06054b50, true);
  e.setUint16(8, files.length, true);
  e.setUint16(10, files.length, true);
  e.setUint32(12, cl, true);
  e.setUint32(16, off, true);
  return new Blob([...parts, ...cen, new Uint8Array(e.buffer)], { type: "application/zip" });
}
const safeName = (s) =>
  String(s || "sketch")
    .replace(/[^\w\- ]+/g, "")
    .trim()
    .replace(/\s+/g, "_")
    .slice(0, 40) || "sketch";
let rendering = false;
/* what the note inside the stems' zip says */
function stemsNote() {
  return (
    "The Scribe " +
    DB.version +
    " · " +
    fragName +
    "\n" +
    bpm +
    " beats per minute · 4/4 · 44.1 kHz 16-bit stereo\n" +
    "Every stem starts at the same instant (bar 1, beat 1) and has the same length.\nDrop them all at the start of the playlist and they line up.\n" +
    "The notes are also in the MIDI file (Menu, Write it down).\n\nTrack code (paste it into the Scribe to open this sketch):\n" +
    pack() +
    "\n"
  );
}
/* writes the mix, or the stems, as audio */
async function exportAudio(stems) {
  if (rendering) {
    toast("already writing the audio");
    return;
  }
  if (voicesFirst(() => exportAudio(stems))) return;
  const mx = activeMix();
  if (!mx.length) {
    toast("nothing to write down yet");
    return;
  }
  if (playing) stop();
  rendering = true;
  const len = Math.max(...mx.map((e) => e.start + e.dur));
  try {
    if (!stems) {
      toast("writing the mix…");
      const buf = await renderList(mx, len),
        pk = peakOf(buf);
      if (pk > 0.98) scaleBuf(buf, 0.98 / pk);
      dl(safeName(fragName) + "_mix.wav", wavBytes(buf), "audio/wav");
      toast("mix saved · " + buf.duration.toFixed(1) + "s");
      return;
    }
    const tr = layerTracks();
    if (!tr.length) {
      toast("nothing to write down yet");
      return;
    }
    const bufs = [];
    for (let i = 0; i < tr.length; i++) {
      toast("stem " + (i + 1) + " of " + tr.length + " · " + tr[i].name);
      bufs.push(await renderList(tr[i].ev, len));
    }
    /* α1.5: what the song adds itself between two parts (a drum roll, the wind) is a stem of its own */
    const between = mx.filter((e) => e.tr);
    if (between.length) {
      tr.push({ name: "between the parts" });
      bufs.push(await renderList(between, len));
    }
    /* one shared gain for every stem, so dropped into a DAW at 0 dB they add back up to the mix */
    const pk = Math.max(...bufs.map(peakOf));
    const k = pk > 0.98 ? 0.98 / pk : 1;
    const files = bufs.map((b, i) => {
      scaleBuf(b, k);
      return { name: String(i + 1).padStart(2, "0") + "_" + safeName(tr[i].name) + ".wav", data: wavBytes(b) };
    });
    files.push({ name: "README.txt", data: new TextEncoder().encode(stemsNote()) });
    const z = zipFiles(files);
    dl(safeName(fragName) + "_stems.zip", z, "application/zip");
    toast(tr.length + " stems saved · " + Math.round(z.size / 1048576) + " MB");
  } catch (err) {
    toast("could not write the audio: " + ((err && err.message) || err));
  } finally {
    rendering = false;
  }
}

/* the last line, so a file cut short never says it */
window.SCRIBE_FILES.arrived("audio-out", "1.5");
