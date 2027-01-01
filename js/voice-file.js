"use strict";
/* The Scribe · voice-file.js: the whole sketch as one file, his voice and his hums inside */

/* =========================== THE FILE (α1.5) ============================
   a track code is text, and a voice is far too big for it. this file is the track code with every recording it needs, so a sketch with
   his voice can go from the phone to the computer. */
const FILE_KIND = "scribe-sketch";
/* bytes as text, in pieces, so a long voice doesn't choke the page */
async function toText(buf) {
  const r = new FileReader();
  return new Promise((ok, no) => {
    r.onload = () => ok(String(r.result).split(",")[1] || "");
    r.onerror = no;
    r.readAsDataURL(new Blob([buf]));
  });
}
/* and back */
function toBytes(text) {
  const s = atob(text),
    o = new Uint8Array(s.length);
  for (let i = 0; i < s.length; i++) o[i] = s.charCodeAt(i);
  return o.buffer;
}
/* Save it as a file */
async function saveVoiceFile() {
  const keys = [...new Set(allLayers().flatMap(humKeys))],
    voices = {};
  let gone = 0;
  toast("packing it\u2026", 6000);
  for (const k of keys) {
    const v = await kvGet("hums", k);
    if (!v || !v.pcm) gone++;
    else voices[k] = { sr: v.sr, pcm: await toText(v.pcm), hz: v.hz ? await toText(v.hz) : undefined };
  }
  dl(
    safeName(fragName) + ".scribe",
    JSON.stringify({ kind: FILE_KIND, v: 1, code: pack(), voices }),
    "application/json",
  );
  toast(
    gone
      ? "saved, but " + gone + (gone === 1 ? " recording isn't" : " recordings aren't") + " on this device"
      : "saved, voice and all",
  );
}
/* a file came in: its recordings go on the shelf, and the sketch opens. what was open goes to Recover first */
async function openVoiceFile(f) {
  let o = null,
    next = null;
  const voices = [];
  try {
    o = JSON.parse(await f.text());
    if (o.kind !== FILE_KIND) throw new Error("other");
    next = unpack(o.code);
    /* every recording is read before anything changes here, so half a file never opens */
    for (const [k, v] of Object.entries(o.voices || {})) {
      if (!cleanId(k) || !v || typeof v.pcm !== "string") continue;
      const put = { sr: Math.max(8000, +v.sr || HUM_SR), pcm: toBytes(v.pcm), t: Date.now() };
      if (v.hz) put.hz = toBytes(v.hz);
      voices.push([cleanId(k), put]);
    }
  } catch (e) {
    toast("that isn't a whole file from the Scribe. Nothing here was changed", 3600);
    return;
  }
  let held = true;
  for (const [k, put] of voices) {
    /* a recording that is already here stays as it is */
    if (await kvGet("hums", k)) continue;
    held = (await kvPut("hums", k, put)) && held;
    NOT_HERE.delete(k);
    delete VOX[k];
  }
  keepBefore("before opening a file", () => {
    adopt(next, held ? "opened" : "opened, but this device has no room to keep the voice");
    closeSheet();
  });
}
/* asks for the file */
function pickVoiceFile() {
  $("voiceFile").value = "";
  $("voiceFile").click();
}

/* start.js calls this: the file that was picked */
function wireVoiceFile() {
  $("voiceFile").addEventListener("change", (e) => e.target.files[0] && openVoiceFile(e.target.files[0]));
}

/* the last line, so a file cut short never says it */
window.SCRIBE_FILES.arrived("voice-file", "1.5");
