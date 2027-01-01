# The Scribe · next (the overhaul)

His one major thing once the fixes on the other four apps are done (23 Dec 2026): a visual overhaul, a function overhaul,
and two new things of his. It gets its own orchestration. It moves in pieces, one per chat.

## The order

1. ~~**Health check** of the live app, and the function list it never had.~~ Done 23 Dec 2026. What it found is under "What
   the health check found", by the step it belongs to. What couldn't wait went out as α1.3.1b.
2. ~~**The split** of the one big file into pieces.~~ Done 1 Jan 2027, α1.3.1c: 34 code files, 11 style files, one that starts
   it all. Nothing he sees or hears changed.
3. ~~**The effects:** everything stacks, works on every sound, says what it does, and every sound and option has a name he
   understands.~~ Done 1 Jan 2027, α1.4.
4. **Tempo that runs by itself** (his word of 1 January, below).
5. **One shared beat grid** that every layer snaps to. The new song building and the singing both stand on it. Then **the recorder
   for singing.**
6. **Song building.**
7. **The new look,** designed around all of it, with the fluid, living motion of the Shrouded Hours title card (the fold, the
   lights moving; 27 Dec 2026: "Feels expensive"). The bugs below go wherever their part is being worked on.

## What the health check found (α1.3.1a, 23 Dec 2026)

Saving, backups, undo, two fingers, the phone's keyboard, double presses and code hidden in a track code are fixed in α1.3.1b.
The rest waits for its step:

- **The singing recorder:** it keeps what is sung while it is being sung (a hum is kept only after stop), and it knows how late
  the headphones are.
- **The new look**
  - The first or last of the four views is cut by 5 pixels on the phone. Some prompt lines in Shape end in the middle of a word.
  - On a layer card the tick answers inside 17 pixels, ▶ and ♪ inside 23. A fingertip needs about 44.
  - "done with this block" is 567 pixels tall on the PC.
  - An icon for the home screen, and opening without a network. Neither exists.
  - The home: the other four apps got an arrival and a quiet idle screen of their own on 7 Dec 2026. The Scribe was left out because
    this overhaul was coming.
- **With the singing recorder:** a finger that slides from one key onto the next doesn't play it.

**For his hands:** headphones on and record along (does the layer land late?); hum something real; two fingers on the phone; the
silent switch; Mail and Share; whether everything is there after the phone drops the page.

## His word, 1 Jan 2027

Everything may be reworked. What has to come out of it: the Song part lots better, a better look, and names he understands at once
("sometimes I'm really confused as to what is what").

- **The Song is built from parts, and a part is made of layers.** He records one instrument at a time, so layers stay exactly as they
  are: each its own, recorded, heard and shaped alone. A part is a few of them put together; the same layer can be in many parts.
- **Tempo is the app's job, not his.** He doesn't want to do anything about it or learn its logic now. The Scribe reads it from what
  he plays and keeps the layers together by itself; no number stands in front of him and nothing asks him about it. A way to change
  it by hand stays, out of the way. Explaining the logic of it is for another day, if he asks.
- **The singing layer plays to him while he sings.** He can't sing a song without actively listening to it, so his other layers play in
  his ears during the take. Afterwards his voice is a layer like any other: it can be tuned, shaped and given every effect.
- **Every instrument and voice is checked:** does it sound like what it says it is? And the names of instruments and voices get the same
  treatment as the effects: some confuse him. Same table, old next to new.
- **"Hand the ending to"** sounds complicated to him. It goes as a thing of its own; what was good in it becomes part of the transitions.
- **Digital is the wrong sound today.** It is a robot voice (the note multiplied by a low tone, crunch, a metallic band). What he
  means, described by him on two songs in December and confirmed on a picture of the sound:
  - the note is a **ruler-straight line**: no bend, no waver
  - it gets to the next note in a **square step**, like a stair, never a slide
  - the line **rubs against itself**: ripples so close together that they can't be seen until you zoom in, sharp, even and very short.
    Measured: about 25 to 45 a second on a voice, 39 to 52 on a bass. The height never moves
  - it is neither vibrato (the pitch waves, 5 to 7 a second) nor wobble (the tone opens and closes, slowly)
  - the rustic digital sound of the late 90s and early Y2K. It works on a voice and on a bass alike
  - on a voice it goes well with an echo and a second, lower voice under it
  - **Passes when** the pitch of a Digital note measures flat, the step between two notes takes no time that can be heard as a slide,
    the ripple measures 25 to 52 a second, and he says that's it.

## New, his ideas (23 Dec 2026)

- **A recorder for actual singing:** his voice, recorded and kept as a layer of its own. (Today's hum only turns into notes, and the hum itself stays a memo.)
- **Song building made much faster:** layers sync to the beat, transitions can be added between parts, and more along that line.

## The rule for every option from now on

Nothing overwrites anything: a new option is a step of its own in `js/shape-sound.js` and `tools/probe_mix.py` has to find no pair
it wipes out (except where the sound is already over). It works on every sound, drums too. Its name is one he gave or kept; its help
says what is heard, in plain words, the sound spelled out (brrrr, bRRrrr and BRRR are three different things), and never explains a
term with a term.

**Left for the new look:** in the app, one tap plays a note without the option and then with it (the listening page had it, the app
doesn't). A shape on a single note is a full copy of the layer's, so changing the layer no longer changes that note.

## What he found playing α1.3.1 (19 Nov 2026)

**Words**
- Tempo is unclear even with its help.

**Screen**
- He feels lost: everything is open all the time. Whatever isn't being used can be hidden.
- Layer and Shape edits are crammed. The folds themselves work; the window they sit in is too small.
- Notes takes about 40% of the screen and he won't use it. That space goes to Layers, Shape and Song.
- Washed out, not enough depth. The green reads toxic; it should be electric.

## Rules

- He names every new thing: a new label is left as [NAME?]. Nothing is renamed without him.
- Old sketches always open (track code SCR11 and before).
- A full out-of-the-box redesign, from what the Scribe is.
- The function overhaul (23 Dec) replaces the older rule that functions stay untouched. What works today still has to work after.

## Missing against the statute, to build along the way

- The version with its patch notes inside the app (today it only shows its number).
- DESIGN.md, and the db in one place.
- On the iPhone: the black strip under the home-screen app has always been there and is not a fault. Chrome's bottom row now hides on scroll, so whatever stands at the bottom has to stay in reach both ways.

## Open for his feel check, carried from earlier builds
- Clean grand's top end at G#5; PC bay depth; whether the reloads stopped.
- Frame rate on his PC and iPhone; lamp C under a finger; the card lamps on the phone.
- The roll's tongue speed, wub depth, band glyph size, faders under a thumb, the glass.
- Ideas offered, never agreed: beatbox the drums, tap-the-rhythm-then-hum, hum contour behind notes, per-note "which one is it?", a spoken memo per sketch, a brief-for-an-AI export.

## REAL LUX: part of the overhaul from its first day

**What it is.** REAL LUX is the finish of the whole app: the atmosphere, not minimalism and not one spark on a still
page. Every app has its own version, never another app's skin. Five things make it:

1. **Depth in the field.** The background runs in a gradient with a direction. Never one flat fill, never neutral.
2. **Lines that flow.** A line changes colour along its length. Never one flat stroke.
3. **Shiny but matte.** A matte body with fine grain and one satin catch on the edge that faces the light.
4. **Type that sits right.** Few sizes, used the same way everywhere, even spacing, numbers that line up.
5. **Alive as a whole, even when still.** The surface does it. Nothing new moves at rest.

It is earned: the app does what it says first, and here the look is new anyway, so the overhaul is designed with it instead of
getting it afterwards.

**The Scribe's version is found in the overhaul,** from what the app is: the place that catches a song out of a head.
A start, not a ruling: **piano lacquer.** A piano's own finish is both shiny and matte, deep black with one long
reflection. The note being held is the light in the room, and the lacquer around it carries that note's reflection.

- **Depth** answers the washed look: the field falls from the keys into the dark instead of one even haze over panels.
- **Lines** are strings: they run from the layer's own colour where the note is struck into the dark where it rings out.
- **Shiny but matte:** a lacquer body, one satin reflection that lies along an edge, no lit cracks.
- **The green:** electric, never toxic. It is a small, focused light with a core, never a wash.
- **Type and space:** nothing crammed. What isn't being used can be folded away.

**Holds:** functions first; the lamp stays in the key itself (no object on a held key); the green slider stays the
Scribe's own; no renames.

**What proves it.** A still of every screen next to the version before, at real size on PC and phone. Turned to greyscale,
every plate and the field still show depth. No structural line of one flat colour is left (counted in the stylesheet and
the drawing code). Nothing new runs at rest. The app's own contrast, light and layout checks still pass. Put beside the
other apps, nobody would call it the same skin. The rules that come out of it go into DESIGN.md, each with its check.
