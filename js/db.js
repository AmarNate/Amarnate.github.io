"use strict";
/* The Scribe · db.js: what never changes: the sounds, pads, groups, sliders, stamps, help notes, track code names */

/* every knob on a sound, all at rest. new keys default to 0 so old codes read the same. */
const SHAPE0 = Object.freeze({
  fade: 0,
  bite: 0.5,
  dark: 0,
  tail: 0.12,
  room: 0,
  echo: 0,
  len: 0.5,
  warp: 0,
  chrome: 0,
  tune: 0,
  harm: 0,
  swirl: 0,
  dbl: 0,
  pulse: 0,
  breath: 0,
  grit: 0,
});
const P = (o) => Object.freeze({ ...SHAPE0, ...o });
/* α1.2: a preset is a stamp. STAMPS keeps what each one actually sets, so the stack
   can say which stamp owns a value and can take a stamp back off. "As it is" sets
   nothing: it is the one that clears the stack. */
const STAMPS = Object.freeze([
  Object.freeze({ n: "As it is", s: Object.freeze({}) }),
  Object.freeze({ n: "Pluck it", s: Object.freeze({ fade: 0.85, bite: 1, tail: 0.4, len: 0.2 }) }),
  Object.freeze({
    n: "Stutter",
    s: Object.freeze({ fade: 0.7, bite: 0.9, tail: 0.1, room: 0.1, echo: 0.75, len: 0.15 }),
  }),
  Object.freeze({
    n: "Ceremonial",
    s: Object.freeze({ fade: 0.15, bite: 0.45, tail: 0.35, room: 0.7, echo: 0.15, len: 0.7 }),
  }),
  Object.freeze({ n: "Long hum", s: Object.freeze({ bite: 0.2, dark: 0.1, tail: 0.3, room: 0.3, len: 1 }) }),
  Object.freeze({
    n: "Far away",
    s: Object.freeze({ fade: 0.2, bite: 0.4, dark: 0.5, tail: 0.3, room: 0.8, echo: 0.45, len: 0.7 }),
  }),
  Object.freeze({
    n: "Mythic",
    s: Object.freeze({
      bite: 0.25,
      tail: 0.4,
      room: 0.65,
      echo: 0.2,
      len: 0.9,
      harm: 0.55,
      breath: 0.45,
      dbl: 0.3,
      swirl: 0.15,
    }),
  }),
  Object.freeze({
    n: "Hide and seek",
    s: Object.freeze({ bite: 0.4, tail: 0.2, room: 0.35, len: 0.8, harm: 0.85, chrome: 0.12, breath: 0.3, dbl: 0.2 }),
  }),
  Object.freeze({
    n: "Robot",
    s: Object.freeze({ bite: 0.8, tail: 0.1, len: 0.5, chrome: 0.85, dark: 0.2, tune: 0.6 }),
  }),
  Object.freeze({ n: "Auto-tuned", s: Object.freeze({ tune: 0.9, len: 0.7, tail: 0.2, room: 0.2, breath: 0.2 }) }),
  Object.freeze({
    n: "Drifting",
    s: Object.freeze({ fade: 0.1, bite: 0.3, dark: 0.15, tail: 0.25, room: 0.35, len: 0.8, warp: 0.7 }),
  }),
  Object.freeze({
    n: "Broken digital",
    s: Object.freeze({
      fade: 0.2,
      bite: 0.75,
      dark: 0.15,
      tail: 0.15,
      room: 0.1,
      echo: 0.15,
      len: 0.4,
      chrome: 0.6,
      grit: 0.5,
    }),
  }),
]);
/* the second set of recordings on the sound server. α1.4: Contrabass and Timpani come from it too: the first set has
   no contrabass above the middle C at all, and its timpani drums are not in tune with each other */
const MUSYNG = "https://gleitz.github.io/midi-js-soundfonts/MusyngKite/";
/* =========================== THE DB ==================================== */
const DB = Object.freeze({
  version: "α1.3.1c",
  code: "SCR11",
  oldCodes: Object.freeze(["SCR10", "SCR9", "SCR8", "SCR7", "SCR6", "SCR5", "SCR4", "SCR3", "SCR2", "SCR1"]),
  SF: "https://gleitz.github.io/midi-js-soundfonts/FluidR3_GM/",
  A4: 440,
  A4_MIDI: 69,
  PPQ: 480,
  OCT_MIN: 1,
  OCT_MAX: 6,
  BPM0: 128,
  BPM_MIN: 40,
  BPM_MAX: 240,
  GRID: 4 /* 128 is the count-in that was already there (470ms a tick) */,
  /* where each drum sits on a percussion staff when written down: [step, octave] */
  DRUM_STAFF: Object.freeze({
    kick: Object.freeze(["F", 4]),
    snare: Object.freeze(["C", 5]),
    hhc: Object.freeze(["G", 5]),
    hho: Object.freeze(["G", 5]),
    tomL: Object.freeze(["A", 4]),
    tomM: Object.freeze(["D", 5]),
    tomH: Object.freeze(["E", 5]),
    crash: Object.freeze(["A", 5]),
  }),
  NAMES: Object.freeze(["C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B"]),
  WHITE: Object.freeze([0, 2, 4, 5, 7, 9, 11]),
  BLACK: Object.freeze([
    [1, 1],
    [3, 2],
    [6, 4],
    [8, 5],
    [10, 6],
  ]),
  IDS: Object.freeze([
    "piano",
    "synth",
    "pizz",
    "harp",
    "organ",
    "violin",
    "cello",
    "contrabass",
    "strings",
    "bass",
    "trumpet",
    "horn",
    "trombone",
    "brass",
    "timpani",
    "taiko",
    "aah",
    "ooh",
    "drums",
    "gclean",
    "gjazz",
    "gmuted",
    "gdrive",
    "gdist",
    "gharm",
    "bright",
    "epiano",
    "acoustic",
    "nylon",
    "svoice",
    "lvoice",
    "cpad",
    "halo",
    "whistle",
    "padwarm",
    "padnew",
    "padbow",
    "padsweep",
    "padpoly",
    "padmetal",
    "atmos",
    "sndtrk",
    "crystal",
    "echoes",
    "scifi",
    "rain",
    "cgrand",
  ]),
  V5_IDS: Object.freeze([
    "piano",
    "pluck",
    "saw",
    "violin",
    "cello",
    "contrabass",
    "strings",
    "harp",
    "trumpet",
    "horn",
    "trombone",
    "brass",
    "organ",
    "timpani",
    "taiko",
    "aah",
    "ooh",
    "bass",
    "drums",
  ]),
  V4_IDS: Object.freeze(["piano", "pluck", "saw", "violin", "strings", "bass", "aah", "ooh", "drums"]),
  V1_IDS: Object.freeze(["piano", "synth", "violin", "bass", "drums"]),
  ALIAS: Object.freeze({ pluck: "pizz", saw: "synth", lead: "synth", choir: "aah", voice: "ooh" }),
  INST: Object.freeze({
    piano: Object.freeze({ n: "Piano", c: "#4ad2ff", o: 4, pg: 0, sf: "acoustic_grand_piano", hold: 0 }),
    synth: Object.freeze({ n: "Synth", c: "#b96bff", o: 5, pg: 81, sf: "lead_2_sawtooth", hold: 1 }),
    pizz: Object.freeze({ n: "Pizzicato", c: "#ff8adf", o: 5, pg: 45, sf: "pizzicato_strings", hold: 0 }),
    harp: Object.freeze({ n: "Harp", c: "#9fe8c8", o: 4, pg: 46, sf: "orchestral_harp", hold: 0 }),
    organ: Object.freeze({ n: "Organ", c: "#d7a8ff", o: 4, pg: 19, sf: "church_organ", hold: 1 }),
    violin: Object.freeze({ n: "Violin", c: "#ffc24a", o: 4, pg: 40, sf: "violin", hold: 1 }),
    cello: Object.freeze({ n: "Cello", c: "#e8a33d", o: 3, pg: 42, sf: "cello", hold: 1 }),
    contrabass: Object.freeze({ n: "Contrabass", c: "#c98a2e", o: 2, pg: 43, sf: "contrabass", hold: 1, base: MUSYNG }),
    strings: Object.freeze({ n: "Strings", c: "#ffe08a", o: 4, pg: 48, sf: "string_ensemble_1", hold: 1 }),
    bass: Object.freeze({ n: "Bass", c: "#3affa3", o: 2, pg: 33, sf: "electric_bass_finger", hold: 1 }),
    trumpet: Object.freeze({ n: "Trumpet", c: "#ffd24a", o: 4, pg: 56, sf: "trumpet", hold: 1 }),
    horn: Object.freeze({ n: "Horn", c: "#f0b23c", o: 3, pg: 60, sf: "french_horn", hold: 1 }),
    trombone: Object.freeze({ n: "Trombone", c: "#e0952f", o: 3, pg: 57, sf: "trombone", hold: 1 }),
    brass: Object.freeze({ n: "Brass", c: "#ffb03a", o: 4, pg: 61, sf: "brass_section", hold: 1 }),
    timpani: Object.freeze({
      n: "Timpani",
      c: "#ff9a6b",
      o: 2,
      pg: 47,
      sf: "timpani",
      hold: 0,
      struck: 1,
      base: MUSYNG,
    }),
    taiko: Object.freeze({ n: "Taiko", c: "#ff7a5b", o: 2, pg: 116, sf: "taiko_drum", hold: 0, struck: 1 }),
    aah: Object.freeze({ n: "Choir", c: "#8affd8", o: 4, pg: 52, sf: "choir_aahs", hold: 1 }),
    ooh: Object.freeze({ n: "Ooh choir", c: "#a0e8ff", o: 4, pg: 53, sf: "voice_oohs", hold: 1 }),
    drums: Object.freeze({ n: "Drums", c: "#ff6b8a", o: 3, pg: 0, sf: null, hold: 0, ch: 9 }),
    /* 0.9.1 guitars: all electric, one family of reds */
    gclean: Object.freeze({ n: "Electric", c: "#ff6068", o: 3, pg: 27, sf: "electric_guitar_clean", hold: 0 }),
    gjazz: Object.freeze({ n: "Jazz gtr", c: "#ffa3a3", o: 3, pg: 26, sf: "electric_guitar_jazz", hold: 0 }),
    gmuted: Object.freeze({ n: "Muted gtr", c: "#d9455f", o: 3, pg: 28, sf: "electric_guitar_muted", hold: 0 }),
    gdrive: Object.freeze({ n: "Overdrive", c: "#ff2d3f", o: 3, pg: 29, sf: "overdriven_guitar", hold: 1 }),
    gdist: Object.freeze({ n: "Distortion", c: "#e01e37", o: 3, pg: 30, sf: "distortion_guitar", hold: 1 }),
    gharm: Object.freeze({ n: "Harmonics", c: "#ffc2cc", o: 4, pg: 31, sf: "guitar_harmonics", hold: 0 }),
    /* 0.10 */
    bright: Object.freeze({ n: "Bright piano", c: "#8fe9ff", o: 4, pg: 2, sf: "electric_grand_piano", hold: 0 }),
    epiano: Object.freeze({ n: "Electric piano", c: "#6fb0ff", o: 4, pg: 4, sf: "electric_piano_1", hold: 0 }),
    /* α1.3: the same grand from the other set of recordings on the server (MusyngKite). base = its own folder */
    cgrand: Object.freeze({
      n: "Clean grand",
      c: "#dff3ff",
      o: 4,
      pg: 0,
      sf: "acoustic_grand_piano",
      hold: 0,
      base: MUSYNG,
    }),
    acoustic: Object.freeze({ n: "Acoustic", c: "#fbe3c4", o: 3, pg: 25, sf: "acoustic_guitar_steel", hold: 0 }),
    nylon: Object.freeze({ n: "Nylon", c: "#d9b691", o: 3, pg: 24, sf: "acoustic_guitar_nylon", hold: 0 }),
    /* 0.21 voices: everything the FluidR3 set has that sings */
    lvoice: Object.freeze({ n: "Lead voice", c: "#b0f0ff", o: 4, pg: 85, sf: "lead_6_voice", hold: 1 }),
    svoice: Object.freeze({ n: "Synth choir", c: "#7fe0ea", o: 4, pg: 54, sf: "synth_choir", hold: 1 }),
    cpad: Object.freeze({ n: "Choir pad", c: "#8ad9c0", o: 4, pg: 91, sf: "pad_4_choir", hold: 1 }),
    halo: Object.freeze({ n: "Halo", c: "#d4fff2", o: 4, pg: 94, sf: "pad_7_halo", hold: 1 }),
    whistle: Object.freeze({ n: "Whistle", c: "#e0fbe8", o: 5, pg: 78, sf: "whistle", hold: 1 }),
    /* 0.25 air and space: pads, atmospheres and rain, the same FluidR3 set. a violet-to-ice family */
    padwarm: Object.freeze({ n: "Warm pad", c: "#c59bff", o: 4, pg: 89, sf: "pad_2_warm", hold: 1 }),
    padnew: Object.freeze({ n: "New age", c: "#a9b8ff", o: 4, pg: 88, sf: "pad_1_new_age", hold: 1 }),
    padbow: Object.freeze({ n: "Bowed pad", c: "#b98cdb", o: 4, pg: 92, sf: "pad_5_bowed", hold: 1 }),
    padsweep: Object.freeze({ n: "Sweep pad", c: "#8f9cff", o: 4, pg: 95, sf: "pad_8_sweep", hold: 1 }),
    padpoly: Object.freeze({ n: "Poly pad", c: "#d4a6ff", o: 4, pg: 90, sf: "pad_3_polysynth", hold: 1 }),
    padmetal: Object.freeze({ n: "Metal pad", c: "#a3b3cc", o: 4, pg: 93, sf: "pad_6_metallic", hold: 1 }),
    atmos: Object.freeze({ n: "Atmosphere", c: "#7fc4ff", o: 4, pg: 99, sf: "fx_4_atmosphere", hold: 1 }),
    sndtrk: Object.freeze({ n: "Soundtrack", c: "#9d8cff", o: 4, pg: 97, sf: "fx_2_soundtrack", hold: 1 }),
    crystal: Object.freeze({ n: "Crystal", c: "#cfe6ff", o: 5, pg: 98, sf: "fx_3_crystal", hold: 0 }),
    echoes: Object.freeze({ n: "Echoes", c: "#8aa4ff", o: 4, pg: 102, sf: "fx_7_echoes", hold: 1 }),
    scifi: Object.freeze({ n: "Sci-fi", c: "#a6f0ff", o: 4, pg: 103, sf: "fx_8_scifi", hold: 1 }),
    rain: Object.freeze({ n: "Rain", c: "#7fb4d6", o: 4, pg: 96, sf: "fx_1_rain", hold: 1 }),
  }),
  GROUPS: Object.freeze([
    Object.freeze({ g: "Voices", ids: Object.freeze(["ooh", "aah", "lvoice", "svoice", "cpad", "halo", "whistle"]) }),
    Object.freeze({
      g: "Air and space",
      ids: Object.freeze([
        "padwarm",
        "padnew",
        "padbow",
        "padsweep",
        "padpoly",
        "padmetal",
        "atmos",
        "sndtrk",
        "crystal",
        "echoes",
        "scifi",
        "rain",
      ]),
    }),
    Object.freeze({
      g: "Keys and plucked",
      ids: Object.freeze(["cgrand", "piano", "bright", "epiano", "harp", "organ", "pizz", "synth"]),
    }),
    Object.freeze({ g: "Strings", ids: Object.freeze(["violin", "cello", "contrabass", "strings", "bass"]) }),
    Object.freeze({
      g: "Guitars",
      ids: Object.freeze(["acoustic", "nylon", "gclean", "gjazz", "gmuted", "gdrive", "gdist", "gharm"]),
    }),
    Object.freeze({ g: "Mythic brass", ids: Object.freeze(["trumpet", "horn", "trombone", "brass"]) }),
    Object.freeze({ g: "Big hits", ids: Object.freeze(["timpani", "taiko", "drums"]) }),
  ]),
  /* one line under each family in the sound picker, so the names make sense */
  GROUP_NOTES: Object.freeze({
    Voices:
      "Ooh choir is closed-mouth singers, Choir is open-mouth, both a whole group. Lead voice is the closest thing to one singer. Synth choir and Choir pad are softer, wider. Halo is air. Whistle is a whistle. Nothing here is a solo woman or man: the recordings do not exist in this set, so gentle, feminine, raspy all come from Shape (Breath, Grit, Harmonies, the octave you play in).",
    "Keys and plucked":
      "Clean grand is the crisp, clean grand from the newer recordings: dry, so the room is yours to add. Piano is the wooden grand. Bright piano is a harder, glassier grand from the same recordings — same house, different room. Electric piano is the warm 70s one. Harp and Pizzicato are plucked strings; Synth is the only sound here that is not a recording of a real instrument.",
    Strings:
      "Bowed. Violin high, Cello mid, Contrabass low, Strings is a whole section. Bass is the electric bass guitar.",
    Guitars:
      "These are not effects: each is a real recording of a guitar played a different way. Acoustic and Nylon are unplugged (steel strings vs soft strings). Electric is plugged in and clean. Jazz is the hollow, round one. Muted is played with the palm resting on the strings. Overdrive and Distortion are through an amp turned up, gentle then heavy. Harmonics are the bell-like chimes you get by touching a string lightly.",
    "Mythic brass": "Trumpet bright, Horn round, Trombone low, Brass is the whole section.",
    "Big hits": "Timpani and Taiko are big drums with pitch. Drums is a kit: pads instead of keys.",
    "Air and space":
      "Beds, not melodies: hold a key and they fill the room. Warm pad is round and soft, New age is glassy, Bowed pad is strings played slowly, Sweep pad opens as it holds, Poly pad is a synth chord, Metal pad rings. Atmosphere, Soundtrack, Crystal, Echoes and Sci-fi are more a place than an instrument. Rain is rain tuned to the note. Put one on a repeating layer with long holds and everything else sits on top of it.",
  }),
  /* touches: things one note can do. k = key in the note's fx object */
  TOUCHES: Object.freeze([
    Object.freeze({ k: "v", n: "vibrato", h: "vibrato" }),
    Object.freeze({ k: "s", n: "swell", h: "swell" }),
    Object.freeze({ k: "f", n: "fade", h: "fadeout" }),
    Object.freeze({ k: "bu", n: "bend up", h: "bend" }),
    Object.freeze({ k: "bd", n: "bend down", h: "bend" }),
    Object.freeze({ k: "t", n: "trill", h: "trill" }),
    /* α1.2, his batch of 28 Sept: nine more, all stackable with the old ones */
    Object.freeze({ k: "r", n: "roll", h: "roll" }),
    Object.freeze({ k: "w", n: "wub", h: "wub" }),
    Object.freeze({ k: "wa", n: "wah", h: "wah" }),
    Object.freeze({ k: "st", n: "stairs", h: "stairs" }),
    Object.freeze({ k: "sl", n: "slide from", h: "slidefrom" }),
    Object.freeze({ k: "h", n: "hiccup", h: "hiccup" }),
    Object.freeze({ k: "c", n: "choke", h: "choke" }),
    Object.freeze({ k: "e", n: "one echo", h: "oneecho" }),
  ]),
  /* the extra knobs a touch carries once it is on. k = key in fx, lo/hi = the words at the ends */
  TOUCH_KNOBS: Object.freeze({
    s: Object.freeze([Object.freeze({ k: "s", n: "Grows for", lo: "a moment", hi: "the whole note" })]),
    f: Object.freeze([Object.freeze({ k: "f", n: "Starts going", lo: "at the end", hi: "right away" })]),
    b: Object.freeze([Object.freeze({ k: "b", n: "From how far", lo: "close", hi: "two keys away" })]),
    r: Object.freeze([
      Object.freeze({ k: "rr", n: "Speed", lo: "tongue slow", hi: "tongue fast" }),
      Object.freeze({ k: "rb", n: "Bursts", lo: "one", hi: "five" }),
      Object.freeze({ k: "rg", n: "Between bursts", lo: "a dip", hi: "dead silence" }),
    ]),
    w: Object.freeze([
      Object.freeze({ k: "wr", n: "Speed", lo: "slow wub", hi: "fast wub" }),
      Object.freeze({ k: "w", n: "Depth", lo: "a hint", hi: "all the way" }),
    ]),
    wa: Object.freeze([Object.freeze({ k: "wa", n: "Sweep", lo: "quick", hi: "the whole note" })]),
    st: Object.freeze([Object.freeze({ k: "st", n: "Drop", lo: "one step", hi: "an octave" })]),
    sl: Object.freeze([Object.freeze({ k: "sl", n: "Glide", lo: "snappy", hi: "lazy" })]),
    c: Object.freeze([Object.freeze({ k: "c", n: "Cut at", lo: "the start", hi: "the end" })]),
    e: Object.freeze([Object.freeze({ k: "e", n: "Echo", lo: "once, soft", hi: "three, loud" })]),
  }),
  SONG_BW: 48 /* px per bar on the song timeline */,
  PADS: Object.freeze([
    Object.freeze({ id: "kick", n: "Kick", m: 36 }),
    Object.freeze({ id: "snare", n: "Snare", m: 38 }),
    Object.freeze({ id: "hhc", n: "Hat", m: 42 }),
    Object.freeze({ id: "hho", n: "Open hat", m: 46 }),
    Object.freeze({ id: "tomL", n: "Low tom", m: 45 }),
    Object.freeze({ id: "tomM", n: "Mid tom", m: 47 }),
    Object.freeze({ id: "tomH", n: "High tom", m: 50 }),
    Object.freeze({ id: "crash", n: "Crash", m: 49 }),
  ]),
  KEYS: Object.freeze({
    z: 0,
    s: 1,
    x: 2,
    d: 3,
    c: 4,
    v: 5,
    g: 6,
    b: 7,
    h: 8,
    n: 9,
    j: 10,
    m: 11,
    q: 12,
    2: 13,
    w: 14,
    3: 15,
    e: 16,
    r: 17,
    5: 18,
    t: 19,
    6: 20,
    y: 21,
    7: 22,
    u: 23,
  }),
  JUMPS: Object.freeze([12, 7, 4, 3, 2, 1]),
  MIDI_CH: Object.freeze([0, 1, 2, 3, 4, 5, 6, 7, 8, 10, 11, 12, 13, 14, 15]),
  /* notation grammar, unchanged */
  DASH: Object.freeze({ "-": 1, "\u2013": 2, "\u2014": 3 }),
  MODS: "^-\u2013\u2014_",
  /* shaping - what used to be fake instruments */
  SHAPE0: SHAPE0,
  SHAPE_GROUPS: Object.freeze([
    Object.freeze({ n: "How it starts", ids: Object.freeze(["bite", "fade", "tune"]) }),
    Object.freeze({ n: "How long it stays", ids: Object.freeze(["len", "tail"]) }),
    Object.freeze({ n: "The space around it", ids: Object.freeze(["room", "echo", "dbl", "swirl"]) }),
    Object.freeze({ n: "The colour of it", ids: Object.freeze(["dark", "grit", "breath", "warp"]) }),
    Object.freeze({ n: "The machine", ids: Object.freeze(["chrome", "harm", "pulse"]) }),
  ]),
  PRESETS: Object.freeze(STAMPS.map((p) => Object.freeze({ n: p.n, s: P(p.s) }))),
  SLIDERS: Object.freeze([
    Object.freeze({ k: "bite", n: "Bite", lo: "soft in", hi: "smacks", h: "shapeBite" }),
    Object.freeze({ k: "fade", n: "Fade", lo: "rings on", hi: "collapses", h: "shapeFade" }),
    Object.freeze({ k: "tune", n: "Auto-tune", lo: "as played", hi: "full T-Pain", h: "shapeTune" }),
    Object.freeze({ k: "len", n: "Length", lo: "clipped", hi: "held", h: "shapeLen" }),
    Object.freeze({ k: "tail", n: "Tail", lo: "none", hi: "hangs", h: "shapeTail" }),
    Object.freeze({ k: "room", n: "Room", lo: "right here", hi: "a cathedral", h: "shapeRoom" }),
    Object.freeze({ k: "echo", n: "Echo", lo: "once", hi: "many times", h: "shapeEcho" }),
    Object.freeze({ k: "dbl", n: "Double", lo: "one of you", hi: "two of you", h: "shapeDouble" }),
    Object.freeze({ k: "swirl", n: "Swirl", lo: "still", hi: "whooshing", h: "shapeSwirl" }),
    Object.freeze({ k: "dark", n: "Darken", lo: "stays open", hi: "closes down", h: "shapeDark" }),
    Object.freeze({ k: "grit", n: "Grit", lo: "smooth", hi: "raspy", h: "shapeGrit" }),
    Object.freeze({ k: "breath", n: "Breath", lo: "none", hi: "all air", h: "shapeBreath" }),
    Object.freeze({ k: "warp", n: "Drift", lo: "still", hi: "seasick", h: "shapeWarp" }),
    Object.freeze({ k: "chrome", n: "Digital", lo: "clean", hi: "dalek", h: "shapeChrome" }),
    Object.freeze({ k: "harm", n: "Harmonies", lo: "alone", hi: "a choir of you", h: "shapeHarm" }),
    Object.freeze({ k: "pulse", n: "Pulse", lo: "steady", hi: "beating", h: "shapePulse" }),
  ]),
  HELP: Object.freeze({
    layers:
      "A layer is one pass. + opens an empty one so you can pick the sound and shape it first; the red button is what records. Layers stack, so a second part plays on top of the first. The tick on a card says whether play includes that layer.",
    proj: "A project is its own set of layers, with its own song and tempo. The name above the layers switches between them, makes a new one, renames, copies or deletes. Play and the red button only ever work inside the project you are in. The whole sketch, every project, rides in one track code.",
    pick: "Ticked layers are what play plays, and what you hear under the red button while you record. Untick a layer to leave it out without silencing it. Play all ignores the ticks and plays the whole project.",
    playall: "Plays every layer in this project together, ticked or not. Silenced layers stay quiet.",
    moveproj: "Moves this layer, with its takes and its hum, into another project. It leaves this project's song.",
    find: "Plays a note and asks higher or lower until it matches what you hear, then tells you which note it was.",
    sound: "Which instrument the keyboard plays. Real recordings, so each one downloads the first time you use it.",
    range: "Moves the keyboard up or down. The note names on the keys always tell you where you are.",
    rec: "Records into the selected empty layer, or starts a new one. Whatever you already recorded plays back so you can play along with it. + is not record: + only opens a blank layer.",
    play: "Plays the ticked layers of this project. Layers that are sounding light up. Play all, next to the project name, plays every layer; the Song has its own play on its page.",
    layVol:
      "How loud this layer is against the others. It does not touch the loudness of the whole app; that lives in Settings.",
    loop: "This layer repeats instead of playing once.",
    anchor:
      "Every repeating layer loops in whole bars at the tempo: a take that lasts 3.9 bars repeats every 4, so the next round waits for the bar line. That wait is the gap you hear after a take that ends early. The anchor is the one repeating layer whose cycle every other repeat follows, so they stay lined up. An empty layer never sets the cycle.",
    onoff: "Silences this layer without deleting it.",
    empty: "Removes the notes but keeps the layer, so you can record into it again.",
    shapeBite:
      "How the note starts, on every sound but drums. Low is a slow swell in (nearly a second). The middle eases. High smacks: the note comes in over its own loudness for a moment, so even a recording with a soft start hits.",
    shapeFade:
      "How fast a note dies on its own, on every sound but drums. Halfway already cuts a long note to half a second; all the way up and it collapses the instant you hit it.",
    shapeLen: "How long a note carries on after you let go of the key.",
    shapeTail: "A tiny bit of room right after the note, so silence never fully lands before the next one.",
    shapeRoom:
      "How big the room is. Low is the note sitting next to you. High is the note in a big stone hall, hanging in the air after.",
    shapeEcho: "The note answers itself a moment later, quieter each time.",
    shapeDark:
      "Closes the top of the sound down. A little and the note is duller from the first moment; all the way and it sinks into a muffled hum as it goes. Works on every sound, drums too.",
    shapeWarp:
      "The pitch drifts a little while the note sounds, like the take is breathing. Low is a slow sway, high is seasick. Auto-tune switches it off while it is stepping.",
    shapeHarm:
      "The same recording sung again on top of itself: first a fifth up, then an octave, then a third, then an octave below. Each copy sits a hair off pitch so the stack breathes. This is the Hide and Seek sound: one voice becoming a choir of itself.",
    shapeBreath:
      "Air on the note: a thin, high hiss that comes in with it and settles. What makes a voice sound close and gentle instead of clean and far.",
    shapeGrit:
      "Rasp. The sound is pushed until its edges roughen, then brought back down so it is not just louder. A little is warmth, a lot is a torn throat.",
    shapeSwirl:
      "A slow whoosh moving through the sound, like it is turning in the air. Low is a gentle turn, high is a jet going over.",
    shapeDouble:
      "A second copy of the note a few thousandths of a second behind, wandering. One voice becomes two people singing the same line.",
    shapePulse: "The loudness beats. Low is a slow shimmer, high is a hard throb.",
    shapeChrome:
      "The sci-fi voice. The note is multiplied by a low tone so it turns metallic and robotic, with a crunchy stepped copy underneath. Low is a hint of machine, high is a dalek. Stack it with Auto-tune for the full robot.",
    shapeTune:
      "The auto-tune sound. When one note runs straight into the next, the pitch does not slide there, it steps there, one semitone at a time: the yodel. Past halfway it also flicks a semitone now and then while a note holds. Play notes back to back (or hold one key while pressing the next) to hear it.",
    dressNotes:
      "If notes are picked in the picture, Shape changes only those notes and the rest of the layer stays as it was. If nothing is picked, Shape changes the whole layer. With no layer selected it shapes the keyboard.",
    pickMore:
      "Turn this on, then tap notes in the picture to pick several at once. Whatever you do next (move, hold, a touch, a shape) happens to all of them.",
    handTo:
      "Hands the ending of this layer to another one: the last note here fades out while the first note there swells in, so one part can walk into the next. Echo leaves an answer behind; hall leaves air between them.",
    undo: "Takes back the last thing you changed: a note, a slider, a take, the song. One press, drag or take is one step. The arrow beside it goes forward again. The arrow in the dock is the same undo.",
    resetLay:
      "Puts this layer's shape back to 'as it is', clears the evened holds and any shape given to single notes. The notes themselves stay.",
    resetSong: "Takes every block off the song line. The layers themselves stay.",
    evenHolds:
      "Some notes you held longer than others. This slides every hold toward one length so the layer speaks more evenly. 0 keeps what you played. 100 makes every note the length below.",
    holdLen:
      "The length every hold walks toward. Short is a tap, long is a sung note. Moving it evens the holds all the way if they were not evened yet.",
    nudge:
      "Moves only the picked notes, one step of the beat at a time. Earlier / later slide them. Shorter / longer change how long they ring. The rest of the layer stays put. If a note goes past the trim, the trim opens to keep it.",
    pitch:
      "Moves the picked notes (or the whole layer) up or down in pitch. A step is the next key on the keyboard, black keys included. An octave is the same note higher or lower: twelve steps. Drums have no pitch, so they stay.",
    dragNote:
      "Tap a note in the picture to pick it. Drag it to slide it in time. The buttons below move only the picked notes, so pick several if three of six should move together.",
    notes: "A notepad for writing a line down when you have no time to play it. Your own shorthand, nothing to learn.",
    preset:
      "A stamp is a whole shape in one tap. Stamps add up: put two on and you hear both, each one pushes the sliders further from where they are. A value shows who moved it (\u00b7 01 + 02 = the first and the second together). The x on a stamp takes it back off and gives back exactly what was there. As it is clears the whole stack. A slider you move yourself stays where you put it; a stamp you add after that pushes it on from there.",
    roll: "The rolled R. The note is held but chopped at tongue-trill speed, and every burst swells in the middle: quiet r's rising into hard R's and back. Then a gap, then the next burst, each one shorter. Speed is the tongue, Bursts how many, Between bursts runs from a dip to dead silence. Stack it with bend down for the drop.",
    wub: "The pitch holds, the tone opens and closes: muffled to bright to muffled, over and over. The dubstep bass thing. Speed is how fast it opens, Depth is how far.",
    wah: "One sweep, muffled to bright, across the note. Sweep is how much of the note it takes.",
    stairs: "A bend down that drops in semitone steps instead of sliding. A robotic fall. Drop is how far it falls.",
    slidefrom:
      "The note glides in from the pitch of the note before it instead of starting on its own. What your voice does when you hum. Glide is how long it takes to arrive. The first note of a line has nothing to slide from.",
    hiccup: "A tiny octave-up blip at the very start, then the real note.",
    choke: "The note is cut dead at a point you pick, instead of fading. Drums and stabs love it.",
    oneecho: "Just this note repeats, fading, two or three times, without the whole layer having echo.",
    trim: "The layer starts when the first note lands, so the second you spent getting ready is not part of the take. Drag the green marks on the picture, or use Start from and Cut after, to keep or cut more. A note you move outside the cut opens the cut back up.",
    playLayer: "Plays only this layer, with its trim. The big play button still plays everything together.",
    tempo:
      "How many beats go by in a minute. It sets the count-in and the click, where the bar lines fall, and so how long a repeating layer lasts: repeats snap to whole bars at this tempo. It never changes the notes you played. Tap the beat along with your take and it works it out.",
    fit: "A repeating layer played at one tempo and repeated at another comes back round a little early or late, every time. This list shows each loop that does not fit the tempo now, by how much, and the tempos where it would fit exactly. Tap one to use it, or tighten the layer to the beat after changing the tempo. It reads loops whose notes come at an even pace; a free rhythm, or a loop that clearly rests at its end, is left alone.",
    playfrom:
      "Tap the time numbers under the picture and play starts from there instead of from the top: play, play all and this layer's play. Tap near 0s to start from the top again.",
    cursor:
      "The cursor is where the song's play starts and where “place at the cursor” puts a layer. Tap the numbers on the ruler (or a lane) to move it; the arrows move it a sixteenth. Drag along the numbers to mark a stretch: play then loops that stretch until you stop it. The loop button clears it.",
    snapedges:
      "While you drag a block, it sticks to the cursor and to the start and end of every other block when it gets close, so a layer lands exactly where another one starts or ends. Off: it moves freely in sixteenths.",
    sheet:
      "Sheet music, MIDI and a text score are three ways of writing down the same notes. Sheet music is for a person. MIDI is for a music app. The text score is for pasting into an AI.",
    click:
      "A quiet tick keeps the beat for the whole take, at the tempo above. It is never recorded. With it on you always get a count-in, even for the first layer. Turn it off if it gets in your way.",
    clickVol: "How loud the tick is in your ears. It never changes what gets recorded or exported.",
    vol: "How loud the whole app is. Every instrument, the click, the count-in.",
    settings: "Everything that is a switch or a system-wide setting lives here, so there is one place to look.",
    guitars:
      "They are not effects: each is a real recording of a guitar played a different way. See the note under Guitars in the sound picker.",
    touches:
      "Tap a note in the picture to pick it, then give just that note something: vibrato, a swell, a fade, a bend, a trill. Nothing else in the layer changes. 'All notes' copies this note's touches to every note in the layer.",
    vibrato:
      "The wobble a singer or a violin puts on a held note. Speed is how fast it shakes: slow is 'vibrate', medium 'viBRate', fast 'viBRRRate'. Width is how far the pitch moves. Fast vibrato sets in sooner, and on a short note it sets in at once.",
    swell: "Crescendo: the note starts quiet and grows. Amount is how much of the note it spends growing.",
    fadeout: "The note dies away before its end instead of stopping. Amount is how early it starts going.",
    bend: "Slides into the note from below (bend up) or from above (bend down), like a guitar string being pushed. Amount is how far it slides from.",
    trill: "Flutters quickly between the note and the one just above it, the whole time it sounds.",
    song: "Numbers along the top are bars; the lines inside are beats. The Song is your layers laid out on that line. Tap an empty spot on a lane to put that layer there, or use Add at the end. Tap a block to work on it: the arrows move it one sixteenth, repeats are any number, and Put after the one before starts it exactly where the block before it ends, so layers chain with no gap and no guessing. Everything snaps to sixteenths. The same layer can appear as many times as you like, and fixing the layer fixes every copy. Write it down uses the Song whenever it has blocks.",
    block:
      "One appearance of a layer in the Song. Its length is the layer's whole-bar cycle times its repeats: a 2-bar layer at x3 is 6 bars long. A layer that lasts 3.9 bars counts as 4, so the next block waits for the bar line (switch whole-bar repeats off in Settings to use the exact length).",
    dup: "Makes an independent copy of this layer: same notes, same shape, its own life from here on. Use it when you want a variation without losing the original.",
    tempofrom:
      "Listens to how the hits were punched, finds the speed hiding in them, sets the tempo to it, then sits every note on that beat. The layer's start moves onto the beat too, so a repeat lands on the bar line. Only a run that was already dead even gets spaced out evenly.",
    tighten:
      "Slides every note onto the nearest step of the beat you already have, and the start of the layer with them. Does not change the speed. Use it once the tempo is right.",
    barsnap:
      "A repeating layer normally cycles every whole bar at the tempo: a take that runs 3.9 bars repeats every 4, so the first beat waits for the bar line instead of jumping in after the last note. Every repeating layer follows the anchor's cycle, so they stay lined up. Off: repeats use the exact recorded length, like before.",
    laySound:
      "Which instrument this layer plays. Change it any time: the notes stay, the voice changes. Start play first and the change is live, so you can try a violin under what you made and keep it or go back. Drums are a kit, not a pitch, so a drum layer keeps its kit.",
    hum: "Hum, whistle or sing a line and it lands in a new layer as notes on the nearest key, with your hum kept underneath as a memo. You will be off: that is expected. Fit to key drags every note into the key the sketch is in, then move the stragglers up or down yourself.",
    hearHum:
      "Plays the hum itself, as you recorded it, so you can check the notes against it. The hum never plays with the sketch and never goes into a file: it lives on this device only.",
    fitkey:
      "Listens to the other layers, works out the key the sketch is in, and moves every note in this layer onto the nearest note of that key. Off by a bit becomes right; off by a lot becomes the nearest wrong-but-in-key note, so check it by ear and use a step up or down where it guessed wrong. With no other layers it uses this layer's own notes.",
    takes:
      "Every time you record another take into this layer, the old one is kept. Tap a take to hear that one instead; the others wait. Drop a take you do not want. The layer plays whichever take is lit.",
    retake: "Records a fresh take into this same layer. What you had is kept as a take you can switch back to.",
    overdub:
      "The layer keeps repeating while you add more notes into it, on top of what is already there, round after round. Stop when the part is full. Only for a layer set to repeat.",
    fitkeys:
      "Marks the keys that belong to the key the sketch is in with a small dot, the root with a green one. No dots until something with pitch is recorded.",
    half: "Plays everything at half speed so you can catch a fast part. Record with it on and you play along slowly, but the notes land at the real speed. The pitch does not change.",
    savenow:
      "Writes the sketch to this device right now and keeps the last twelve saves as backups, so if the app ever comes back empty, Recover brings one back. Saving also happens on its own after every change and when you leave the page: there is no switch for that.",
    recover:
      "The last twelve saves, newest first. Open one and it replaces what is on screen; the sketch you were on gets a backup first, so nothing is lost either way.",
    stems:
      "A stem is one layer on its own, as sound. Every stem starts at the same instant and has the same length, so dropped at the start of a music app's timeline they play back together exactly as the Scribe does, but each on its own track to mix, cut and effect. The MIDI file has the same notes as notes, if you would rather play them with your own instruments.",
    midiIn:
      "Opens a .mid file (from FL Studio, a keyboard, anywhere) as a new project: one layer per part, channel 10 as drums on the nearest pads, the instrument guessed from the file, the tempo from the file. On a computer you can also drop the file anywhere on the app.",
    tell: "The report carries the version, your device and screen, what view you were in, what you wrote, and if you say yes, the track code of the sketch, so Nate can open exactly what you had. Nothing is sent by itself: you email it, copy it, share it or save it. A long sketch does not fit in a mail, so then the whole report is copied for you and you paste it in.",
    tour: "The tour walks the screen one control at a time. Afterwards it lives here as an index: tap a line and the app shows you where that thing is.",
    keysPC:
      "On a computer the keyboard plays from your keys: the bottom row Z to M is one octave (S, D, G, H, J are the black keys), Q to U is the next one up (2, 3, 5, 6, 7 are its black keys). The letters are printed on the keys. Space plays, Enter records, Ctrl+Z undoes.",
    soundsKept:
      "Downloaded sounds are kept on this device, so a reload, a new version, or the home-screen app does not fetch them again. If the phone clears its storage, they download again the first time they are needed.",
  }),
});
const mFreq = (m) => DB.A4 * Math.pow(2, (m - DB.A4_MIDI) / 12);
const mName = (m) => DB.NAMES[((m % 12) + 12) % 12] + (Math.floor(m / 12) - 1);
const padAt = (i) => DB.PADS[((i % 8) + 8) % 8];
const clampM = (m) => Math.min(108, Math.max(12, Math.round(m)));
const esc = (s) =>
  String(s == null ? "" : s).replace(
    /[&<>"']/g,
    (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c],
  );
const fixId = (v) => (DB.IDS.includes(v) ? v : DB.ALIAS[v] || "piano");
const IN = (id) => DB.INST[id] || DB.INST[DB.ALIAS[id]] || DB.INST.piano;

/* the last line, so a file cut short never says it */
window.SCRIBE_FILES.arrived("db", "1.3.1c");
