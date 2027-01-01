# The Scribe · how it looks, and why (α1.5)

**The world.** You stand inside an instrument at the moment a song arrives in it. The walls are lacquered silk, in his deep cosmic
teal, and it hangs in long folds. Two lights wander over them, slowly, like somebody carrying a lamp past. Across it run the
strings. Each layer is one of them, and its melody is the shape the string takes. When something sounds, its string shakes and the
cloth around it catches the colour: the sound is the third light in the room.

It replaces the glass panes, the cracks, the cut letters and the console lines of α1.0 to α1.4. Nothing of those comes back.

## What carries the look

| What | How | Why |
| --- | --- | --- |
| The field | `js/field.js`: a drawn cloth with folds, two slow lights, the sound as a third. Half size, thirty pictures a second at the most, still when the person asked for less motion, asleep when nobody looks | Depth comes from light on folds, never from boxes |
| The strings | `js/strings.js`: one line for every layer. It glides from note to note, a drum is a pluck in it. Lit where there is a note, dark where there is none | A layer is recognised by its melody, not by a card |
| The shaking | the part that sounds is drawn three times, a hair apart | That is what an eye makes of something that moves too fast (Photon Mass MultiDiv) |
| The weaves | `js/parts-view.js`: a part is its layers twisted around each other, one turn for every stretch of time | A part is layers together. You see who is in it |
| The knots | a tied ring in lamp gold between two parts; a plain thread when nothing special happens | The way into the next part is a thing you can touch |
| The hand | Grenze Gotisch, a scribe's blackletter, only for names and big numbers | He is the one who writes the song down |
| The reading letter | Lexend for everything else. Drawn so that every letter has a shape of its own | A word is caught at a glance |
| His mark | the runic th, the only thing that wears the prism | It is his |

Both letter families are free (OFL) and lie in `fonts/`, so the page never waits for somebody else's server.

## Rules that can be measured

1. **No white, no black.** No letter is lighter than `#dff6ee`, no ground darker than the field's own teal. (`tools/check_look.py`)
2. **Every word can be read.** At least 4.5 to 1 against the darkest and the brightest the cloth can get behind it.
3. **A finger fits.** Everything that can be pressed is at least 38 px high on the phone, and a small ? has 44 px around it.
4. **Nothing scrolls sideways,** except the lanes, where time runs that way.
5. **Nothing is cut off:** no text runs out of its own control, on both sizes and with the longest names.
6. **One room at a time on the phone,** all of them open on the computer.
7. **The green slider stays the Scribe's own:** a lit filament in a dark rail with a small cut stone for a head. Electric, never
   toxic: `#52f2a8`.
8. **A held key is lit from behind its own face** (his pick C). Nothing ever sits on a key.
9. **One colour speaks at a time.** Green: it is on, or it is yours. Gold: a knot, or something that asks for a look. Red: recording,
   or it will be gone. A sound's own colour: only on that sound.
10. **Light moves by the second, never by the frame.** Nothing cuts: a light comes quickly and leaves slowly.

## The screens

- **Layers:** the strings. Under them the three ways in: an empty one, sing, hum. With nothing there yet, those three are the whole screen.
- **An open layer:** its picture on top, then its rooms. Two sides: Layer (what was played) and Shape (how it sounds).
- **Song:** the weaves and the knots, from top to bottom on the phone, side by side on the computer. Laying layers out by hand lives behind
  its own button.
- **Notes:** paper, nothing else.
- **Red** is always in the middle of the bottom edge on the phone, and always in the same corner on the computer.
