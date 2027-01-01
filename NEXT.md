# The Scribe · next (the overhaul)

His one major thing once the fixes on the other four apps are done (23 Dec 2026): a visual overhaul, a function overhaul,
and two new things of his. It gets its own orchestration. It moves in pieces, one per chat.

## The order

1. ~~**Health check** of the live app, and the function list it never had.~~ Done 23 Dec 2026. What it found is under "What
   the health check found", by the step it belongs to. What couldn't wait went out as α1.3.1b.
2. ~~**The split** of the one big file into pieces.~~ Done 1 Jan 2027, α1.3.1c: 34 code files, 11 style files, one that starts
   it all. Nothing he sees or hears changed.
3. **The effects, moved up (1 Jan 2027):** everything stacks, works on every sound, and says exactly what it does. It leans on
   neither tempo nor the beat grid, and it is what he has brought up most often (19 Nov, 23 Dec, 1 Jan).
   **Built on the branch `sounds` (1 Jan 2027), not live. Waiting for his ears and his names.** He listens on the page "The Scribe:
   hear it, name it" (artifact cb3a9ed2-a788-45b8-be9b-84f6a7f46683; his answers are its `picks`: f_ = is it right, the rest = names).
   In it: every option its own step in a row (pitch bus, tone, loudness), all of them on drums too; Digital from scratch; a real roll
   on drums, timpani, taiko; stamps add up; swell, fade and bend each with their own amount; held notes go round; every recording
   tuned and levelled note by note (`js/tuned.js`, written by `tools/measure_sounds.py`); Contrabass and Timpani from the MusyngKite
   set; an old sketch's layers are turned the other way so its balance stays. Proof: `tools/check_sound.py` 54 of 54, functions 132
   and 136, kept work 59 of 60, hands 12 of 13 (the two left are for step 5: the next key under a sliding finger, a hum killed midway).
   Still to do before it goes live: his rulings in, names into the db and every help line (Shape's and the touches' notes still
   describe the old Digital), the cold review, the records, version, fallback folder, the lesson. Left for the new look: a shape on one
   note is still a full copy of the layer's.
4. **Tempo that runs by itself** (his word of 1 January, below).
5. **One shared beat grid** that every layer snaps to. The new song building and the singing both stand on it. Then **the recorder
   for singing.**
6. **Song building.**
7. **The new look,** designed around all of it, with the fluid, living motion of the Shrouded Hours title card (the fold, the
   lights moving; 27 Dec 2026: "Feels expensive"). The bugs below go wherever their part is being worked on.

## What the health check found (α1.3.1a, 23 Dec 2026)

Saving, backups, undo, two fingers, the phone's keyboard, double presses and code hidden in a track code are fixed in α1.3.1b.
The rest waits for its step:

- **The effects**
  - Held notes go silent after three seconds: every recording is 3.1 seconds long and nothing keeps it going, while the picture
    shows a long note.
  - Drum pads ignore seven sliders and every touch. Shape shows swell and fade on a drum note and they do nothing; choke's own
    note says "Drums and stabs love it" and drums don't get it.
  - Grit at 30% makes a recorded sound about five times louder (+14 to +15 dB).
  - The sounds don't start level: next to the kick, the piano plays at about a fortieth.
  - Length does almost nothing between halfway and full on piano and timpani: the note has already died.
  - The list of options that wipe each other out holds on the real recordings (see "Nothing overwrites anything").
  - All of it changes how old sketches sound, so he hears old next to new before any of it stays.
- **The singing recorder:** it keeps what is sung while it is being sung (a hum is kept only after stop), and it knows how late
  the headphones are.
- **The new look**
  - The first or last of the four views is cut by 5 pixels on the phone. Some prompt lines in Shape end in the middle of a word.
  - On a layer card the tick answers inside 17 pixels, ▶ and ♪ inside 23. A fingertip needs about 44.
  - "done with this block" is 567 pixels tall on the PC.
  - An icon for the home screen, and opening without a network. Neither exists.
  - The home: the other four apps got an arrival and a quiet idle screen of their own on 7 Dec 2026. The Scribe was left out because
    this overhaul was coming.
- **No step yet, his call:** a finger that slides from one key onto the next doesn't play it.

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

## Nothing overwrites anything (23 Dec 2026)

His word: the options don't stack, they overwrite. It is true. `tools/probe_mix.py` plays every pair of the 16 sliders and 13
touches into a file with the app's own voices and compares them (α1.3.1a, one held note; run again in the health check on the
real recordings, and the table below holds).

**Stamps.** Stacking any two overwrites something in 110 of 110 orders. On average two thirds of the first stamp is gone:
all 11 set Length and Tail, 10 set Bite, 9 set Room. The cause is the rule from α1.2, "a later stamp wins on a shared slider".
**That rule is retired.** Two stamps together have to be heard together. How they add up is for that session to work out and
prove by the probe; taking one off still gives back what was there before.

**Sliders and touches.** Turning on the right one leaves nothing of the left one:

| This | is wiped out by |
| --- | --- |
| Fade (slider) | the swell touch, the fade touch |
| Drift | Auto-tune |
| bend | Auto-tune, hiccup |
| slide from | Auto-tune, bend, hiccup |
| fade (touch) | choke |
| choke | the Fade slider; roll leaves about a sixth of it |
| Length | the Fade slider, the fade touch, choke (the note is already over, so this may be right: decide per pair) |

Why: the pitch touches all write over one pitch, and swell and fade throw away the loudness the sliders had already set.

**Drum pads.** Seven sliders do nothing there: Bite, Fade, Auto-tune, Length, Breath, Drift, Harmonies. The touches never reach
the pads at all.

**A shape on a single note** is a full copy of the layer's. After that, changing the layer no longer changes that note.

**Passes when** the probe finds no pair where one option wipes out another, on a held voice, a piano, a timpani and a pad, except
pairs written down here with the reason. An option that can't do anything on a sound says so instead of pretending.

## The words (23 Dec 2026)

He knows what reverb is. Others are hard to understand even in their simple version, because they don't say exactly what they do.

- **A name people already know wins** where there is one (reverb, echo, vibrato). Where there is none, the name says what is heard.
- **Every option says exactly what it does, in one line:** what changes in the sound, and what the two ends of the slider do. No
  picture words standing in for it ("smacks", "a cathedral", "full T-Pain" can stay beside it, not instead of it).
- **Never a term explained with another term.** Sounds written out are clearer to him than any word: brrrr (even and soft), bRRrrr
  (swells and lets go) and BRRR (hard and stays hard) are three different things. Where a sound can be spelled, it is spelled.
- **He can hear it:** one tap plays the note without the option and then with it.
- All of it, old next to new, goes to him as one table before it goes into the app: names are his.

## What he found playing α1.3.1 (19 Nov 2026)

**Sound**
- Roll on a drum silences it and brings it back in bursts. He wants one continuous rumble for a timpani intro, with no hit heard starting over; tapping it by hand restarts audibly. The intro is written out in his own notepad, in that sketch: the roll is tuned against it.
- Darken and Grit change how swell behaves: silence, then a sudden jump in volume. No setting may change another.
- Every setting and touch has to work on every sound: drums, keys, voices.

**Words**
- Some names don't say what will be heard (vibrato's "width" is how far it wobbles). Each gets a plain line on what it does.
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
