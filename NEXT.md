# The Scribe · next (the overhaul)

His one major thing once the fixes on the other four apps are done (23 Dec 2026): a visual overhaul, a function overhaul,
and two new things of his. It gets its own orchestration. It moves in pieces, one per chat.

## The order

1. **Health check** of the live app, and the function list it never had. Nothing is changed. How the options act on each
   other is part of it, with the real recordings (see "Nothing overwrites anything").
2. **The split** of the one big file into pieces. Its own pass; nothing he sees or hears changes.
3. **Tempo, agreed with him first.** What it means, in words, before any code.
4. **One shared beat grid** that every layer snaps to. The new song building and the singing both stand on it.
5. **The effects:** everything stacks, works on every sound, and says exactly what it does. Then **the recorder for singing.**
6. **Song building.**
7. **The new look,** designed around all of it. The bugs below go wherever their part is being worked on.

## New, his ideas (23 Dec 2026)

- **A recorder for actual singing:** his voice, recorded and kept as a layer of its own. (Today's hum only turns into notes, and the hum itself stays a memo.)
- **Song building made much faster:** layers sync to the beat, transitions can be added between parts, and more along that line.

## Nothing overwrites anything (23 Dec 2026)

His word: the options don't stack, they overwrite. It is true. `tools/probe_mix.py` plays every pair of the 16 sliders and 13
touches into a file with the app's own voices and compares them (α1.3.1a, one held note, the stand-in tone, because the
recordings couldn't be downloaded there: the health check runs it again with real ones, a struck drum and a piano included).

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
- **He can hear it:** one tap plays the note without the option and then with it.
- All of it, old next to new, goes to him as one table before it goes into the app: names are his.

## What he found playing α1.3.1 (19 Nov 2026)

**Sound**
- Roll on a drum silences it and brings it back in bursts. He wants one continuous rumble for a timpani intro, with no hit heard starting over; tapping it by hand restarts audibly.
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
- DESIGN.md, the db in one place, and checks that run from a fresh clone.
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
