# The Scribe · next

α1.5 finished the overhaul (the health check, the split, the effects, the tempo, the singing, the Song, the look). What he says in his end
test comes first. After that, this is what is open.

## His end test (after α1.5)

- **Singing:** his headphones on, over his own layers. Does the voice land where he sang it? If not, "Slide it in time" in that layer shows by how
  much, and that number should become the app's own correction for his headphones.
- **Without headphones:** how much of the other layers ends up in the recording.
- Two fingers, and sliding across the keys. The silent switch. Mail and Share.
- The home-screen app: the icon, and opening it with no network.
- How smoothly it moves on his PC: the cloth is drawn 30 times a second at the most, and Claude's machine has no graphics card to judge it by.
- Anything whose name he doesn't understand.

## Ideas, offered and not agreed

- A sketch that is on the phone and the PC by itself. Today it travels as a track code or a file; the statute wants sync for every app on both.
- One tap that plays a note without an option and then with it (the listening page had it; the app has it for a whole layer).
- Beatbox the drums, tap-the-rhythm-then-hum, a spoken memo per sketch, a brief for a producer.

## Rules

- He names every new thing: nothing is renamed without him. Plain words that only describe are fine.
- Old sketches always open (track code SCR11 and before) and sound as they did.
- **Nothing overwrites anything:** a new option is a step of its own in `js/shape-sound.js`, and `tools/probe_mix.py` has to find no pair it wipes
  out (except where the sound is already over). It works on every sound, drums and a voice too. Its help says what is heard, in plain words, the
  sound spelled out, and never explains a term with a term.
- The look has its own rules, in `DESIGN.md`.
- A take is only ever dropped by Cancel.

## Known, and left

- A shape on a single note is a full copy of the layer's, so changing the layer no longer changes that note.
- A very long voice with "Choir of you" on it needs more memory than the app keeps ready, so parts of it are made again while it plays; it joins in
  where it should be, with a short gap.
- The sheets are the app's own, not the browser's `<dialog>`: the keys behind one can still be reached with Tab. To change before other people get it.
- On the iPhone the black strip under the home-screen app has always been there and is not a fault.
