# The Scribe

**Catch a song the moment it plays in your head, before it's gone.**

▶ **Live:** https://amarnate.github.io/

Music arrives in my head as whole tracks: beat, melody, background layers. I can't play an instrument or read music, and once a track leaves my head it's gone for good. So I built the Scribe: a tool for getting it out, layer by layer, well enough that a producer could take it from there.

## What's in it
- **Layers.** Record one part at a time (drums, bass, keys, voices, guitars) and hear them together or alone
- **Tempo from feel.** Tap the drums by feel; the Scribe works out the tempo from your hits, then tightens them to the beat
- **Hum it first.** Hum a melody into the mic and it becomes notes, with tools to fix what the voice got wrong
- **Per-note touches.** Make a single note shake, grow, slide in, roll, fall down the stairs and more, all at once if you like
- **Song view.** Arrange layers into a full song with repeats
- **Exports for humans and machines.** Sheet music (MusicXML), MIDI, a text score (ABC), WAV mix and stems
- **Never lose a sketch.** Autosave, backups and a shareable track code
- **Phone and PC.** Works in the browser and as a home-screen app

## How it's made
Designed by me, built by directing Claude. I decide what it does, how it looks and how it feels to use; Claude writes the code. Every build is checked function by function before it ships, and my first tester is a musician.

The look is my own design language, **Frequency Realism**.

**Status:** alpha, in active development.

## Where things are
`index.html` is the page and the list of files. `css/` is the look, `js/` the code, one thing to a file; `js/start.js` starts it all. `tools/` checks every build.
