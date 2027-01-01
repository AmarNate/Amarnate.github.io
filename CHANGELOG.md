# The Scribe · changelog

Carried from memory on 5 Dec 2026 (the builds before this file existed). Newest first. Track code versions in brackets.

## α1.5 · 2 Jan 2027 [SCR11]
Asked: "do your magic and then we do the end test after everything… adding patches doesn't make sense." Steps 4 to 7 of the overhaul in one
build: tempo by itself, the singing recorder, the Song, and the new look.

**The beat finds itself** (`js/beat.js`)
- The first thing he plays that has a beat in it sets the tempo. Nothing counts him in before there is one. Later takes are put on the round
  they were played in; a take that came in late as a whole moves back by that, and nothing inside it is moved against the rest.
- How long a layer's round is, is kept in time and not in bars, so turning the tempo back and forth changes nothing for good.
- A tempo set by hand stays, in Settings, and the app keeps its hands off it from then on. Old sketches keep the tempo they were made at.
- Measured: 95 of 96 rhythms played by hand between 72 and 150 a minute were read right; of 40 rows with no beat in them, 2 were taken for one.

**Singing** (`js/sing.js`, `js/tune.js`, `js/mic.js`)
- The lit layers play in his ears while he sings. What comes out is a layer: his voice, with the notes that were heard in it. In tune pulls it
  onto them; one note can be moved; every shape, stamp and touch works on it; it repeats, goes into parts and into every export.
- The voice is laid out again wave by wave and never stretched, so it stays his. Measured: 38 hundredths of a key off comes back to within 5,
  an octave up to within 4, and its own colour stays.
- What is sung goes onto the device every two seconds. An app that gets closed in the middle brings it back as a layer next time. A tap beside
  the sheet, or Esc, stops the take and keeps it; only Cancel drops it.
- A voice doesn't fit into a track code, so the sketch can be saved as a file with the recordings inside. Without them the choir sings the notes.

**Song** (`js/parts.js`, `js/parts-view.js`)
- Layers become a part, parts become the song. The same layer can be in many parts. Between two parts is a knot with six ways: straight in,
  melts into it, echoes over, holds its breath, drum roll in, wind up to it. "Hand the ending to" is gone as a thing of its own; old sketches
  that used it still sound the same.
- Laying layers out by hand is still there, behind its own button.

**The look** (`DESIGN.md`): strings on lacquered silk. Every layer is a string with its melody in it, and it shakes when it sounds. One room at a
time on the phone. An arrival for an empty sketch. His mark as the icon. It opens with no network.

**Frames:** measured on a machine with no graphics card: 60 a second on the phone size, about 30 on the computer with the moving cloth and 60 without it.
When a device falls behind while something plays, the cloth is drawn coarser first and then holds still.

**Also:** in the note picture every drum has a row of its own (the snare lay on the kick, the hats were above the edge, so neither could be picked);
a finger that slides across the keys plays them; the sounds are sorted in families, each with a line on what you hear; What's new is
inside the app, with what every version brought; the old songs, exports and help were carried over.

**A cold reviewer** found fifteen things, all fixed, each with its own line in `tools/check_song.py` or `tools/check_kept_work.py`. The worst: the
first play after opening put the voice in late; "Slide it in time" did nothing towards earlier; everything sung after the last clear note was cut off;
playing from the middle left the voice out.

**Old sketches sound the same:** the sketch -109.1 dB apart (the old build against itself -109.6), the song -113.2 (-112.3). The track code keeps
everything it held and adds three things (who leads the beat, the parts, their order). α1.4 opens what α1.5 writes.

**Checks:** every control on the phone (142) and on the computer (145); work kept 62 of 62; beat, voice, parts and the frame guard 53 of 53 (new); sound 54 of 54; fingers
13 of 13; files 10 lines, the offline copy among them; the look on every screen at five sizes (new: `tools/check_look.py`, which replaces
`check_screens.py`). Two lines failed in the long run and pass alone: one read the message a moment too early, one counted a sound that was still on its
way to the shelf, and that one was the app's own fault and is fixed.

**The guides:** modern-web-guidance was searched for the offline copy, the home-screen app, the recorder, the moving background and the sheets. It has
nothing on recording, sound or opening without a network. Two fit: the moving background (the cloth sleeps when nobody looks; it already did) and the
sheets (one closes only when it was pressed and let go beside it, and it says its name to a screen reader).

**Needs his hands:** his real voice with his headphones on (does it land where he sang it?); two fingers and sliding on the phone; the silent
switch; the home-screen app and opening it with no network; how smoothly it moves on his own screen.

## α1.4 · 1 Jan 2027 [SCR11]
Asked: "the effects are overwriting each other", "can you just check if they like should sound as they are supposed to", "better names". He heard all of it on a listening page before it went in: 12 of 12 fixes "that's it", every name kept or taken.

**What the test before touching showed:** many pairs of options where one left nothing of the other, every pair of stamps among them; 7 sliders and every touch did nothing on drums; held notes went silent after three seconds; Grit made a sound up to 15 dB louder; single notes were up to half a key out of tune (the choir) and the sounds 19 dB apart in loudness.

**The effects**
- **Every option is a step of its own** (`js/shape-sound.js`). Whatever moves the pitch adds to one sum; filters and colours stand in a row; whatever moves the loudness is a gain of its own in a row. Nothing sets a value somebody else set.
- **Digital is new.** A tiny slice of the recording goes round on a whole number of waves: the pitch is a straight line, it rubs against itself 33 to 41 times a second, and moves between notes are stairs.
- **Drums go through the same row**, so all 16 sliders and all 14 touches work on them.
- **A roll on a drum, a timpani or a taiko** is many strokes that carry each other, one rumble. On anything else it is still the rolled R.
- **Stamps add up.** "A later stamp wins" (α1.2) is gone. Two that push the same way go further than either; taking one off gives back exactly what was there. A slider moved by hand is where the later stamps push from (the track code keeps that as `at`).
- Swell, fade and bend have a slider each. One Amount used to set all three.
- Length works past the middle, Punch makes slow recordings start at once, Dies out waits until a slow recording has come up.

**The sounds**
- Every note of every recording is tuned and levelled (`js/tuned.js`, written by `tools/measure_sounds.py`). Contrabass and Timpani come from the second set on the sound server: the first had no contrabass above middle C, and its timpani were not in tune with each other.
- A held note goes round instead of going silent, where the sound is one that can be held.
- **Old sketches:** their layers are turned by as much as their sound moved, the other way, so the balance stays. A layer whose sound had to come down and was already at the top can't be turned up further and comes back a little quieter. Every sketch sounds a bit different, because the effects in it now do what they say.

**The names.** Sounds: Ooh choir → Choir, ooh, Choir → Choir, aah, Lead voice → Synth singer, Synth choir → Machine choir, Choir pad → Choir mist, Halo → Glow, Warm pad → Blanket, New age → Bell and mist, Bowed pad → Singing glass, Sweep pad → Slow opening, Poly pad → 80s synth, Metal pad → Humming metal, Atmosphere → Strings in fog, Soundtrack → Opening scene, Crystal → Tiny bells, Echoes → Answering itself, Sci-fi → Spaceship, Rain → Ice rain, Clean grand → Piano, clean, Piano → Piano, wooden, Bright piano → Piano, glassy, Electric piano → 70s piano, Organ → Church organ, Pizzicato → Plucked violins, Synth → Buzzy synth, Strings → String orchestra, Bass → Bass guitar, Acoustic → Guitar, steel strings, Nylon → Guitar, soft strings, Electric → Electric guitar, Jazz gtr → Jazz guitar, Muted gtr → Muted guitar, Overdrive → Crunchy guitar, Distortion → Heavy guitar, Harmonics → Guitar chimes, Horn → French horn, Brass → All the brass. Sliders: Bite → Punch, Fade → Dies out, Length → Rings on, Tail → Small room, Room → Big room, Double → Two of you, Darken → Behind a door, Drift → Seasick, Harmonies → Choir of you, Pulse → Beating. Touches: swell → grows, fade → dies away, bend up → slides up into it, bend down → slides down into it, slide from → slide from the last one, choke → cut off, one echo → repeats. Every help line behind them is rewritten: what you hear, sounds spelled out. Names take two lines where one was too short.

**Checks:** `tools/check_sound.py` is new (54 lines: in tune, held, Digital, Grit, rolls, stamps). `tools/probe_mix.py` finds no pair wiped out except where the sound is already over (nothing is left to cut when Dies out has ended the note).

**A cold reviewer** found fourteen things, all fixed, each that a test here can show with its own line in `tools/check_review.py`. The worst: repeats on a held sound went on in silence for a minute; Stop let notes through that were booked but not heard yet; a sketch going back and forth between this Scribe and an older one was turned down each time (the track code now carries the volume for both); one slider on two picked notes turned the other note's bend around; stacks of stamps from old sketches jumped when one was added (they now stay as they sounded, and only new stamps add up).

**No guide was looked up for sound:** modern-web-guidance has nothing on it that fits.

## α1.3.1c · 1 Jan 2027 [SCR11]
Asked: "do we do Scribe finally, like full on?" Step 2 of NEXT.md, the split, first and alone.

**What the test before touching showed:** phone 131 of 131, PC 135 of 135, work kept 59 of 60, fingers and sound 10 of 13 (the four fails were known and wait for their steps).

**What was done**
- The one file of 15,142 lines is now a page, 34 code files and 11 style files, each holding one thing and saying what in its first lines. The files are in `js/` and `css/`; `index.html` lists them in their order.
- **The code files do nothing while they load.** What used to run on the way down the single file (buttons, listeners, the first look at the shelf) is now in 32 starters, and `js/start.js` calls them in one go, in the same order. Why: between two files the browser can let a tap, a closing page or another tab through, and that would have met half a Scribe.
- **A file that is missing, broken or from another version stops everything** before it starts. Every file says its own version and all 45 have to match the page. The page says so, and its button fetches every file fresh. Nothing that was made can be touched in that state.
- Taken out: the reader for typed notes that nothing used (`parseLine` and its three helpers) and `slideLayer`, unused too. The shorthand's signs stay in the db. The long note of versions moved from the code to `tools/history.md`, word for word.

**How it was proven the same**
- The code, as the browser reads it: 481 pieces identical, the 98 statements that run on opening identical and in the same order, every style rule identical and in the same order. The first cut had lost three pieces; this check caught it.
- Pictures: every screen at five sizes. An exact match on all but two, and those two differ by no more than the old build differs from itself on two openings.
- Sound: the sketch -109.3 dB apart (the old build against itself -110.1), the song -115.6 (-114.2), the track code the same letter for letter.
- Every check of the build before, with the same result on every line.

**New checks:** `tools/check_files.py` (each of the 45 files missing and from another version; cut, dropped, hanging, late; starting that breaks halfway; an add-on's stylesheet; opened from the disk). `tools/set_version.py` moves the version in all files at once. The linters read all files, the watcher in the page included.

**A cold reviewer** found ten things, none in the order or the code: most in the watcher (a mix of versions went unnoticed, starting could break halfway without a word, an add-on could have stopped the app) and in the new check. All fixed, each with its own line where a test here can show it.

**Needs his hands:** the iPhone, in Chrome and from the home screen: that it opens and his sketches are there.

## α1.3.1b · 23 Dec 2026 [SCR11]
Asked: "we can't allow it like dis", after the health check of α1.3.1a. Everything marked "First" there, and no sketch may sound different.

**What the test before touching showed:** every control works (129 of 129 on the phone, 133 of 133 on the PC). Of 41 ways to lose work, 5 were stopped. Of 13 lines on fingers and sound, 2 passed.

**Saving**
- Both places a sketch is kept (the browser's quick save and the device shelf) carry the same stamp, and the newer one opens. Nothing is written before both were looked at. A shelf that answers late never loses its sketch, and never swaps one in during a take.
- A tab writes only what it changed. Two tabs follow each other; a tab that is being played, typed in or touched waits. What a tab never saw goes to Recover before anything is written over it. A tab that slept looks again when he comes back to it.
- "Saved" is said after the device said so. When it kept nothing, the app says NOT saved, the menu button turns red, and the way out (Copy track code) is named.
- New sketch, Open, Paste (both buttons), Delete project and Recover put the open sketch in Recover first, and wait until it is there. No room for that: it asks. Recover keeps twelve instead of six.
- Saving under a taken name asks, and so does deleting a saved sketch. New sketch no longer keeps the old name and notepad.
- A save or a list of saved sketches that can't be read is set aside untouched, and the app says so.
- A deleted layer's hum stays on the shelf, so undo brings all of it back. Hums nothing knows any more go after ninety days.
- The limits on a sketch opened again went from 32 layers, 24 projects, 17 takes, 4,000 notes and 8,000 letters to 500, 500, 500, 100,000 and 500,000. A MIDI file brings in 10,000 notes a track (4,000 before) and says when it cut something.

**Undo**
- It remembers every change by itself. One press, drag, slider pull, take or tapped tempo is one step. There is a way forward on the phone now: ↪ beside ↩, and "redo" on the Song page.

**Under the fingers**
- A finger that lifts ends its own note and nobody else's.
- The phone's keyboard shows whole keys with their names; while recording they stand at full height.
- Red pressed again in the four ticks calls the take off. Play pressed again while the sounds load calls it off. "Start humming" twice opens one microphone. A drag the phone interrupts is let go of.
- Stop ends the echoes too. A sound that failed to download gets another go when the network is back, when he comes back to the app, or when it is picked again.

**Before strangers get it:** a track code can no longer carry code that runs. Everything that comes from outside is cleaned on the way in.

**Beyond the ask:** the redo buttons; "pick many" no longer folds onto two lines when a layer has a long name (it did before); the linters live in the repo (`tools/lint/`).

**Not touched:** every sound, slider, stamp and touch. The same sketch written to a file by both builds differs by -108.7 dB, the old build against itself by -109.8; the song -115.6 against -113.9; the track code is the same letter for letter.

**Checks:** phone 131 of 131, PC 135 of 135, work kept 59 of 60, fingers and sound 10 of 13, the mail sheet all lines, linter clean, longest function 80 lines. A cold reviewer found 11 faults in the first pass of this build; all fixed, and what a test here can show has its own line. Reading the change line by line found one more.
- **Not a pass, on purpose:** a hum is only kept once stop is pressed (it belongs to the singing recorder). Swell and fade do nothing on drums, and drums don't get choke (the effects step, because it changes how sketches sound).
- **Not a pass, new to the list:** a finger that slides from one key to the next doesn't play the next one. It never did.
- **Not changed:** the last of the four views is cut by 5 pixels on the phone, and some prompt lines in Shape are cut (the new look).

**Needs his hands, on the iPhone:** two fingers; a key held while the view is changed; a real hum; the headphones' delay; the silent switch; Mail and Share; whether everything is there after the phone dropped the page.

Web guidance looked up for saving on close, tabs in step, full storage and several fingers: nothing that fits.

## α1.3.1a · 23 Dec 2026 [SCR11]
- **Tell Nate can send a mail.** The report goes to innate.app.builds@gmail.com, the address made for his apps, and the sheet says so. The maker's name, InNate Corporus, stands under it.
- **A sketch is never cut.** The button that was waiting for an address would have cut every report at 1,800 characters, in the middle of the track code. Now a report that fits goes whole; a longer one is copied whole, and the mail says to paste it. Where copying is blocked it is saved as a file, and the mail says to attach it.
- **Not touched:** everything else. The numbering stays on the app's own α1.3.1 (the α1.4 below was a name on paper, the live app never carried it).
- **Checks:** `tools/check_tell.py`, every line passes on phone and PC sizes; the start screen, menu, guide and settings carry the same words and the same controls in the same places as before. Needs his hands: that Mail opens on the iPhone, in Chrome and from the home screen.
- **Still owed:** the app has no function list in this repo. It is the first job of the next session.
- Web guidance looked up: nothing on mail links.

## α1.4 mark · 23 Nov 2026
Renamed only, to stay in sync with Ay-Vee α1.4. The Scribe's redesign is next, right after Ay-Vee α1.4.

## α1.3.1 · 4 Oct 2026 [SCR11]
Built from α1.3; his rulings: "problems no, restructure and iterate on lamp"; yes on Q1–Q4; ships with the sideways card strip; "Leave Scribes green slider"; lamp = C. The full change note is CHANGE_NOTE.md.
- **Code restructured first, alone:** one statement to a line, the 20 long functions cut into 44 named steps, a line above every one of the 314 functions, the script opens with its 29 sections. Proven 196 of 196 captures identical to α1.3 before any look went on.
- **The look:** glass panes (header, layers, work panel, keyboard, dock) with a lit rim that bends the field in Chrome on a computer; console type for labels and read numbers; a layer's tick is a lamp; drawn icons; his mark (runic th in its chip seat, "α1.3.1 · alpha") in the PC header and at the top of the Menu; phone cracks moved clear of anything read or pressed; the lamp C; sliders, bays, switches and sheets unchanged.
- **Beyond the ask:** a one-notch frame guard (two counts under 50 fps PC / 28 phone and the glass goes flat for the visit, with one line of copy); dark scroll bars (his Chrome drew them white).
- **Not touched:** every sound, colour, slider, stamp, touch and help note; what it plays, records and writes; every pane's place and size; saved sketches open as before.
- **Checks:** function check 54 of 54; behaviour 196 of 196; code check passes (statements per line 10 → 1, longest line 232 → 140, longest function 106 → 80); HUD check — phone cracks over ink 3 → 0.
- **Frames on his GTX 1080** (probe, his Chrome, 1920 × 815, four layers playing): at rest 144 fps; playing with glass 143 (worst frame 28 ms); glass flat 140. The glass costs his card nothing. Not measured: an iPhone.

## α1.3 · 29 Sept 2026 [SCR11]
The complete run ("Gogog"), alongside Ay-Vee α1.3. Clean grand added first in Keys (the MusyngKite grand, its own shelf key; falls back to the stand-in if that server folder refuses it). A sound no layer and not the keyboard uses lets go of its decoded audio (the reload's real fix; never while the picker is auditioning). The PC layout got the bays, deeper: bigger chamfers, a second machined rim, a larger band.

## α1.2.1 · 28 Sept 2026 [SCR11]
While catching a melody the page kept reloading mid-play and came back on Layers with the keyboard on Ooh choir (the sketch was always autosaved, only the place was lost). Now the place is kept across a reload: view, keyboard sound and octave, picked layer and notes, open folds.

## α1.2 · 28 Sept 2026 [SCR11, reads SCR1–10]
The sub-menu design pass, phone only: every fold and sheet is a chamfered pinned bay with a th/dz band (from his Matherin script), a console well with a prompt line, faders, cut angular titles, glass over the sliders; touches are switches with LEDs. Presets stack as stamps in order (later wins, each value shows which stamp set it, × takes one off, "As it is" clears). Nine new touches: roll (the rolled R: "trrRRRrr-trRRr-trRR", every r a hard R, chopped, bursts shrinking), wub, wah, stairs, slide from, hiccup, choke, one echo, and "wooow" as the fourth vibrato word ("why not everything?"). Ay-Vee renamed α1.2 to match.

## α1.1 · 26 Sept 2026
Locked with Ay-Vee at α1.1. Only change: the lamp became his pick B, the light itself with no fanned copies or feather.

## α1.0 (was 0.26) · 25 Sept 2026 [SCR10]
Left 0.x for Alpha 1.0: title, on-screen mark "α1.0 · alpha", exports, a version line at the top of the file. 0.26 content: the instrument "Hum" renamed "Ooh choir" (id stays ooh; the mic "hum" button keeps its name); a PC layout with its own, deeper design; WAV mix + stems export; MIDI import; a "Tell Nate" report button (no email address set yet); a first-visit tour.

## 0.24 · 23 Sept 2026 [SCR10]
Projects (groups of layers, each with its own song and tempo); ▶ plays the ticked/picked layers by default, plus "play the whole project"; Song as its own full page; nudging moves exactly one sixteenth; repeats take his own number, and blocks chain one after another; a clearer anchor / "delayed beat" explanation; the landscape keyboard's clipped white keys fixed; instruments past their real range no longer play silence.

## 0.23.1 · 23 Sept 2026 [SCR9]
After a headless review: the stuck note after stop fixed (held notes rang out their whole recording); an empty anchor layer no longer throws off other loops during a retake; another take / keep adding switch the keyboard to the layer's sound (drum layers only take pads); undo/½/play refused while a take or hum is live; take order kept by birth; the ½ tile class clash; an empty retake is dropped.

## 0.23 · 23 Sept 2026 [SCR9, reads SCR1–8]
Sounds kept in IndexedDB (they re-downloaded after every push); every layer loads its own sound on open and before play (layer cards played the stand-in); raw bytes kept and decoded on demand (the landing-layout bug after "download all"). Save now in the menu, a six-deep backup ring + Recover, autosave always on (also on page hide/close and every five minutes) with an IndexedDB mirror; Select all / Copy on the code sheet and one-tap Paste. A layer owns its sound; Try it as (live swaps under the picker, "back to X", Keep); Hum it first (mic → new layer with YIN-detected notes on the nearest key, the hum kept as a memo, "hear my hum"; "play the others while I hum" off by default); Fit to key (his tap, never automatic; ties down); Keep your takes; Keep adding (overdub into a looping layer); Keys that fit (dots on in-key keys, green root); Slow it down (½ tile: play and record at half speed); the lamp on held keys and the playhead.

## 0.22 · 18 Sept 2026
Rail reads pick many · pick all · pick none · ↩; trim handles no longer swallow the note under them; sideways scope 64 px (60 on the shortest phones); the last time label kept inside the picture.

## 0.21.1 · 17 Sept 2026
Bite/Fade range widened (slow swell in, a smack past 60%, squared fade); picked notes or the whole layer move ▼/▲ a step or an octave (drums excluded).

## 0.21 · 17 Sept 2026
The Shape rebuilt as audio: Auto-tune steps semitone by semitone from the previous note; Digital = ring modulator + crush; Darken works on every sound; Harmonies / Breath / Grit / Swirl / Double / Pulse in five folds ("The machine" holds Digital, Harmonies, Pulse); presets Mythic / Hide and seek / Robot / Auto-tuned (12 total); five voices (Lead voice, Synth choir, Choir pad, Halo, Whistle; 34 sounds).

## 0.20 · 17 Sept 2026
After 0.14–0.19 were built with Grok: his names put back (Room, the six presets, tempo from this layer / tighten to the beat), touches back in Shape, every tile with shape (domed face, lit edges, a lip) plus an electricity spark on anything selected (his idea); effects-not-applying causes fixed; folds keep their scroll. Grok's additions kept and named plainly (per-layer volume, empty layers, drag/pick notes, even the holds, per-note shape, undo, drift/digital/tune-lock); "hand the ending to" flagged as never agreed.

## 0.13 · 17 Sept 2026 [SCR8]
Touches moved into Shape ("Just one note"); the Song ruler labelled as bars, zoom, blocks drag and snap to beats, 8 empty bars to the right; "tempo from this layer" and "tighten to the beat"; cracks calmed. Delivered pre-named index.html for Pages. His first beat in it the same day.

## 0.12 / 0.12.1 [SCR8]
Per-note touches (vibrato with Speed + Width and the word presets vibrate / viBRate / viBRRRate, swell, fade, bend up/down, trill), real audio, into MusicXML and ABC; the Song tab with lanes, blocks and repeats; Duplicate layer.

## 0.11
A repeating layer cycles on whole bars at the tempo; "repeats on whole bars"; bar counts; phone landscape grid; "Hear it" plays a selected layer as shaped.

## 0.10 and before
0.10 base: one tempo (default 128, 40–240, tap-tempo) for count-in, click, MIDI and sheet; the Menu in three sections; Write it down (MusicXML, MIDI, ABC, note list); Settings; a real meter on the master bus. 0.9: Claude picked up from 0.8, which was built on someone else's app-builder tool (Hz meter, scope, trim, play-one-layer).
