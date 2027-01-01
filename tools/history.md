# The Scribe · the long note of versions

It stood at the top of the code until α1.3.1b, where every visitor downloaded it. Word for word; the newer, shorter record is CHANGELOG.md.

```
/* ===========================================================================
   THE SCRIBE v0.9
   Single HTML file. Musical core (DB) frozen since v0.1.
   0.7: desktop 16:9 layout.
   0.8: Hz meter + spectrogram, trim in/out, auto-skip silence, play one layer.
   0.9: UI Frequency Realism HUD. The meter is now real (AnalyserNode on the
        master bus), the scope has a live playhead, and there is one tempo
        (count-in, MIDI, sheet all agree). Write it down: MusicXML sheet music,
        multi-track MIDI, ABC text score. Track code SCR7 (adds bpm). Reads SCR1–SCR6.
   0.9.1: six electric guitars (a Guitars group). A quiet click keeps the beat
        through the whole take (on by default, switchable, never recorded).
   0.10: depth (bevelled plates, two-tone edges, real fissure cracks), emitters are
        lamp green-yellow with an electric baby-blue shine. Click loudness + master
        loudness. Menu reorganised: sketch / send / app, with Settings and Write it
        down as sub-sheets. Help (?) works everywhere. Bright + electric pianos,
        acoustic + nylon guitars. Sound picker explains each family.
   0.10.1: Hear it on a layer plays the layer as laid out, in its shape, not a demo arpeggio.
   0.11: repeats follow the beat: a loop's cycle is whole bars at the tempo (nearest
        bar, min 1), so the first beat waits for the bar line instead of the last
        note's tail. All loops share the anchor's cycle, so they stay in phase.
        Phone landscape layout. Cracks embedded in the plate edge, not on top.
   0.12: touches: one note at a time can get vibrato, swell, fade, bend up/down,
        trill (tap a note in the scope). Song view: blocks of layers on a bar
        timeline, same layer as many times as you like, repeats x1/2/4/8.
        Duplicate layer. Track code SCR8 (adds per-note fx + song). Reads SCR1-7.
   0.12.1: vibrato has its own speed and width (vibrate / viBRate / viBRRRate).
   0.13: touches live in Shape (note picker + strip), not Layers. Song timeline
        counts bars, moves in beats, zooms, blocks drag. "Tempo from this layer"
        reads the tempo out of how the hits were punched; "tighten" snaps them.
        Cracks calmed down to the edge. Track code unchanged (SCR8).
   0.14: per-layer volume. Mute and play sit on the layer card. + makes an
        empty layer; red records into the selected empty one, or starts a new
        take. Mix-play lights every layer that is actually sounding. Phone
        landscape puts layers + song/panel first and compresses the rest.
        visualViewport padding so browser chrome does not eat the dock.
        Track code still SCR8 (optional layer gain `g`).
   0.15: find-the-beat also sits the hits on that beat. Drag a note in the
        picture to slide it. Even the holds. Shape regrouped in plain words;
        Room is named as a hall; Warp + Metal. Bright piano uses the harder
        grand from the same FluidR3 set so it is not a twin of Piano.
   0.14-0.19: built with another tool while Claude was out. Kept: per-layer
        volume, mute/play on the card, empty layers, drag a note, pick several,
        even the holds, per-note shape, hand the ending, drift / digital / tune
        lock, folds, undo. Named back into plain words in 0.20.
   0.20: tiles have shape (domed face, blue-lit top, green-yellow underside, an
        inner rim, a lip the press sinks into) and a spark that runs the edge of
        anything selected. Names put back: Room, the six presets, "tempo from
        this layer" / "tighten to the beat", undo; every help note rewritten.
        Touches live in Shape again (0.13 ruling); Layers keeps move and hold.
        Folds, the panel and the strip keep their scroll across repaints. The
        keyboard plays the selected layer's shape and recording into a shaped
        empty layer keeps that shape. Moving or stretching a note never pushes it
        outside the trim; tempo-from and tighten sit the trim on the beat too.
        Vibrato lands on short notes; "Make them this long" evens on its own;
        prev/next note moves the pick. Song hides the keyboard on the phone.
        Track code still SCR8 (adds the raw hold `rd` per note, ignored by 0.19).
        Keyboard measures its own card (keys fell off the edge beside the island);
        the home-screen web app no longer leaves a dead band under the dock.
   0.21: the shape rebuilt as audio. Digital was a bit-crusher wired backwards
        (cleaner the higher it went): now a ring modulator + crush + metallic
        band, the sci-fi voice. Darken was too gentle and skipped stand-ins and
        drums: now dull from the first moment and sinking, everywhere. Tune lock
        was a 40ms chirp: now Auto-tune, stepping semitone by semitone from the
        note before (the yodel) and flicking past half. New: Harmonies (the same
        recording stacked at fifth / octave / third / sub-octave, the Hide and
        Seek stack), Breath, Grit, Swirl (phaser), Double (chorus), Pulse
        (tremolo). Five more voices from the same server: Synth choir, Lead
        voice, Choir pad, Halo, Whistle (34 sounds). Presets: Mythic, Hide and
        seek, Robot, Auto-tuned. Track code still SCR8 (new shape keys default 0).
   0.21.1: Bite and Fade given a real range on every sound (slow swell in, a
        smack at the top, a squared fade so the middle already shortens). Pitch:
        picked notes or the whole layer move up or down by a step or an octave.
   0.22: picking, found while recording a real bass line. "pick all" / "pick
        none" join "pick many" on the rail (pick none is the old clear, renamed:
        it never deleted anything). The trim handles no longer swallow the note
        under them: a tap on a note wins, a tap on the line away from a note
        still trims. Sideways, the picture is taller (64 / 60px instead of
        42 / 36) so a bass note is not sitting on the beat ticks with three
        labels stacked on top of it; the last time label no longer runs off the
        right edge. Nothing else touched: DB, SCR8, recording, exports, Shape,
        Song, portrait.
   0.23: a layer owns its sound. Every layer loads its own recording when the
        sketch opens and before play, and the recordings are kept on the device
        (IndexedDB) so a reload or a new version never downloads them again.
        "Sound" on the layer card re-voices a recorded layer; with play running
        the swap is live (Try it as). Hum it first: the mic records a hum into a
        layer as notes (nearest key, YIN pitch tracking) and keeps the hum itself
        as a memo you can hear back. Fit to key moves every note in a layer onto
        the key the sketch is in; whole-layer up/down already existed. Takes: a
        layer keeps every take, chips switch between them. Keep adding: record
        more into a repeating layer while it loops. Keys that fit: the keyboard
        marks the notes in the sketch's key. Half speed: play and record at half
        tempo, notes land in real time. Save now + a backup ring + recovery;
        autosave also on leaving the page. Paste from clipboard and select all on
        the track code. The lamp (Photon Mass MultiDiv, Halo Dispersion Feather)
        on held keys and the playhead, from the 21 Sept calibration. Track code
        SCR9 (takes, hum flag, and a layer's own sound per take). Reads SCR1-8.
   0.23.1: stop lets go of every note it started (a held note used to ring out
        its whole recording, and the stand-in forever). An empty layer is never
        the anchor, so re-recording the anchor leaves the other loops alone.
        Another take / keep adding put the keyboard on that layer's sound. While
        red or hum is live, undo, half speed and play wait. A new take always goes
        at the end, so take 1 stays take 1; a take with nothing played is dropped.
        The half-speed tile has its own class. Track code unchanged (SCR9).
   0.24: projects. The layer strip belongs to one project at a time (its own
        layers, song, tempo); switch, add, rename, copy, delete from the project
        name above the strip, and a layer can move to another project. Each layer
        card has a tick: play plays the ticked layers, "play all" plays the whole
        project, the red button's guide is the ticked layers. The Song is its own
        page: lanes scroll both ways, blocks show their colour, every move is a
        sixteenth (arrows, drag, placing), repeats are any number, "put after the
        one before" and "add at the end" chain blocks without guessing, and the
        page has its own play. Range: every note of a sound is measured when it
        loads; a silent recording is dropped, the nearest real note (up to an
        octave) is stretched to cover it, and the keys show where the real
        recordings stop. Phone landscape: the keys fit their card. Track code
        SCR10 (projects, ticks, sixteenth song positions, free repeats). Reads SCR1-9.
   0.25: the tools get the screen: in Layers, Shape and Notes the keyboard folds
        to a strip (tap it to open; it opens on its own for the red button).
        Tempo sits in the header with its own sheet, and a repeating layer that
        was played at another tempo says so, with the tempos that fit it. Play
        from a point: tap the time under the note picture and play starts there.
        The Song is a tool: a cursor on the ruler, drag the ruler for a loop
        stretch, the song's play starts at the cursor (or loops the stretch),
        tapping a lane picks it instead of placing, "place here" puts the picked
        layer at the cursor, blocks snap to the cursor and to each other's edges,
        "to cursor". Air and space: twelve pads, atmospheres and rain from the
        same FluidR3 set (46 sounds). Move a layer to another project from the
        Projects sheet or the layer fold, always shown, new project included.
        Track code unchanged (SCR10): the new sounds are new ids, nothing old moves.
   0.26: first tester. Notes are booked on the audio clock (a busy screen could push
        a note up to 26ms late; now it lands on its time), and the take's click with
        them. Audio out: the mix as a .wav, and stems (one .wav per layer, zipped) for
        FL Studio and friends, rendered offline through the same voices and room.
        MIDI in: a .mid becomes a new project (menu, or drop it on the window).
        Tell Nate: a report with the version, the device and the sketch. A first-visit
        tour that folds into the guide's index. Backups moved to the device shelf so a
        big sketch cannot crowd out its own autosave. Hum (the instrument) is now
        Ooh choir. PC gets its own layout: the keyboard across the bottom, always
        open, with the computer keys printed on it; layers down the left; the work
        panel wide; Space plays, Enter records, Ctrl+Z undoes. Phone untouched.
        Track code unchanged (SCR10).
   α1.0: 0.26 renamed. The Scribe is out of the 0.x sketches and into alpha:
        first outside tester, first real release line. Nothing else changed.
   α1.1 (locked 26 Sept 2026, synced with Ay-Vee Utopia α1.1): the lamp on held
        keys, pads and play buttons is the light itself - no fanned copies, no
        feather (Frequency Realism, the eye in frames; his pick B). Renamed to
        match Ay-Vee. Nothing else changed. Track code unchanged (SCR10).
   α1.2 (28 Sept 2026, phone only): the sub-menus read tech. Every fold and every
        sheet is a bay: a chamfered, pinned frame, a band of Matherin glyphs down
        its edge (an homage, not the universe), a black console well with a prompt
        line saying where you are, faders in rails instead of round knobs, cut
        angular titles. Presets became stamps: they stack in order, later wins on
        a shared slider, each value says which stamp set it, x pulls a stamp off.
        "As it is" clears the stack. The preset pool lives behind "+ stamp".
        Touches are switches with LEDs. Nine new touches: roll (the rolled R),
        wub, wah, stairs, slide from, hiccup, choke, one echo, and "wooow" as a
        fourth vibrato word. Track code SCR11 (18-number fx, stamps ride inside
        the shape). Reads SCR1-10. PC layout untouched.
   α1.2.1 (28 Sept 2026, same night): the place is kept. When the phone drops the
        page and reloads it, the app comes back on the same view, with the same
        keyboard sound and octave, the same layer and notes picked, the same folds
        open. The sketch itself was always saved after every change. Track code
        unchanged (SCR11).
   α1.3.1b (23 Dec 2026): saving, backups and undo rebuilt (sections 4 and 22), one finger ends one note, the
        phone keyboard shows whole keys, red and hum can't start twice, codes from outside are cleaned. Nothing
        that sounds was changed.
   α1.3.1a (23 Dec 2026): Tell Nate has an address, so its report can go out as a mail. A sketch too long
        for a mail is never cut: the whole report is copied and the mail says to paste it. Nothing else
        changed. Track code still SCR11.
   α1.3.1 (4 Oct 2026, synced with Ay-Vee Utopia α1.3.1): the code restructured (same picture, same
        sound, proven capture by capture), then the α1.3.1 look: glass panes, console type, lamps on
        the layer cards, drawn icons, his mark. No new features. Track code still SCR11.
   α1.3 (29 Sept 2026, synced with Ay-Vee Utopia α1.3): Clean grand - a second
        grand piano from the MusyngKite recordings (clean and crisp, between a
        concert grand and a soft one; the old Piano and Bright piano are the
        FluidR3 recordings, whose top end goes glassy). A sound no layer and not the
        keyboard uses lets go of its decoded audio (the raw bytes stay on the
        shelf, so it comes back without a download): that decoded audio was what
        climbed while auditioning sounds and had the phone dropping the page. The
        PC layout gets the bays too, deeper: bigger chamfers, a second machined
        rim, a larger band. Track code unchanged (SCR11): the new sound is a new id.
   =========================================================================== */
```
