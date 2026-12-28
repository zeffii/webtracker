# webtracker changelog

Full history, newest first. The About page shows only the latest 10 builds.

## 941 · 2026-12-28

- **Code lane editor: Ctrl+/** comments out the line of the caret or the selected lines with `//`, and brings them back. Ctrl+Z undoes it. It works in the longer examples of the tutorial page too.
- A `const` inside `/* ... */` no longer stops the clip with an error.

## 940 · 2026-12-28

- **Code lane: `.dur(4)`** holds a note for 4 ticks. It was called `.ticks`, which still works. The tutorial says dur everywhere.

## 939 · 2026-12-28

- **Code lane: `.at("4 16 24")`** plays on the ticks you name, counted from 0 at the start of the bar: `chord("<C#3:m9!3 E3:maj7>").at("4 16 24")`. The first tick plays the first chord, the second the second, and round again. `.at("4 16 40", 64)` makes the loop 64 ticks long. The tutorial has a section about it, with pictures.

## 938 · 2026-12-28

- **Code lane: `.hold(0.5)`** holds a note for half its step. It was called `.gate`, which still works, as does `.legato`. The tutorial says hold everywhere. A machine's own parameter of that name (arp, gate, mosh, snarl) is `.p("hold", 80)`.

## 937 · 2026-12-28

- Strudel tutorial: an example had two loudness values that no note ever took, as its notes are uneven and the values were not. It is put right, and "Loudness and feel" shows in two pictures how a note takes the value that holds as it starts.

## 936 · 2026-12-28

- **The Strudel tutorial starts with the one rule behind the language**: a string is one bar, and what is in it shares that bar out. In pictures, then one whole line taken apart, then how to start from a pattern of your own with As code.

## 935 · 2026-12-28

- **Code typed in a code lane is never left out.** It went into the song only on Ctrl+Enter, although the timeline drew it already: Play then played nothing, and Save left it out. Now it is applied as well when the song starts, when it is saved, and when the box is left. While the song plays, Ctrl+Enter is still how a change is heard at once. With a mistake in it the last code that worked keeps playing.
- A song that opens with the cursor on a code lane shows its code at once, not only after the cursor has moved.

## 934 · 2026-12-27

- **A demo song: Für Elise.** The whole piece (WoO 59) on the Piano 2, written in the code lane: a clip for each part, used again where it returns, with the phrases named (`turn`, `rise`, `lift`, `back`, `fall`). One cycle is one bar of 3/8. The piano's own lane works the pedal and the master lane eases the tempo. In File > Songs, or `?demo=elise`. The notes were checked against the public-domain Mutopia Project edition.

## 933 · 2026-12-27

- **Sharps, as in the pattern editor.** "As code" always writes `#`, never flats, and the Strudel tutorial's examples do too. Flats can still be typed.

## 932 · 2026-12-27

- **Chords of your own in the code lane.** `const dark = notes("c3 eb3 ab3 d4")` names a chord by its notes, and `chord("<dark lift C3:m9>")` plays it by that name beside the known ones, with its own colour and label in the timeline. `chord(dark)` works too, as do `.arp`, `.transpose` and the rest. A known chord can be part of one: `notes("f2 C3:m9")` puts a bass note under it. An unknown chord name now says how to make one. In the tutorial, under Chords.

## 931 · 2026-12-27

- **The pad synth has an optional filter with its own envelope.** `filter` on `padsynth` switches a 24 dB per octave low-pass on; `cutoff`, `res` and `keytrack` set it, `fenv` is how many octaves its envelope (`fatk`, `fdec`, `fsus`, `frel`) moves the cutoff, up or down. A new `cut` input (octaves) takes an lfo. It starts off, and every existing song sounds exactly as before. Switching it while a note sounds is a short crossfade.
- While the filter is off its controls are greyed (still editable) and its envelope is not drawn. A node type says so with `needs: 'filter'` on a parameter, for others to use.

## 930 · 2026-12-27

- The Strudel tutorial's window stands out from the page: a slightly different ground, and a hatched shadow to the southeast.

## 929 · 2026-12-27

- **codelane2**: the kick another octave lower (it settles at 65 Hz). The Strudel page always fetches the song's latest version.

## 928 · 2026-12-27

- Demo **codelane2**: codelane1 with its kick an octave lower. The Strudel tutorial and its page use it.

## 927 · 2026-12-27

- New page, `strudel.html`: the Strudel tutorial with sound. Every example plays with the real engine, can be changed on the spot (the picture follows the typing, Ctrl+Enter plays the change), and there is a box for your own code. It shows the same text as the tutorial inside Wax, which links to it.
- Chords and tracks in the code lanes' pictures are no longer coloured purple or pink.

## 926 · 2026-12-27

- **The tutorial shows everything as time**: each example has its timeline drawn with it, chords in their colours and moving parameters as curves, with a few words beside it. The quick reference is pictures too. Click any of them to copy the code.
- Fixed: `.arp(8, "down")`, `"updown"` and `"random"` all went up. A clip that asks for one of these now sounds as it is written.

## 925 · 2026-12-27

- Pattern language: `.ticks("<8 24 16 32>")` holds each note or chord for that many ticks, however long its step is. `.gate` still takes a part of the step. It is in the tutorial.

## 924 · 2026-12-27

- Bigger text in the tutorial, the machine help and a pattern as code. Ctrl+wheel over any of them changes it for all three; it is remembered, and is also in Config.

## 923 · 2026-12-27

- Tutorial: new parts on watching the timeline, how long a chord is held, named phrases, and keeping a rhythm while its notes move. It starts with the three things you need first.

## 922 · 2026-12-27

- Code lane editor: **the timeline follows the code as you type**, before Ctrl+Enter applies it; what you hear only changes when you apply. While a line can't be read yet (a bracket still open) the last picture stays, and what is wrong is said when you pause.
- **The notes made by the step under the text caret are outlined** in the timeline. On a parameter's value, the notes that read it.
- **Parameters that move have a curve** under their track's notes, with the range they move in; pointing at it gives the value there.
- A slip such as `kick*99999` is a message now (it could hang the page).

## 921 · 2026-12-27

- Fixed: **Tilt** of the pad synth and the spread oscillator did about a tenth of what it says. It is now the full -12 to +12 dB per octave, so a song that uses it sounds darker or brighter than before: divide its value by 11 to have the old sound back. The djembe demos (2 to 7b) have that done and sound the same.

## 920 · 2026-12-27

- **As code**: right-click a cell in the pattern editor and pick *As code* to see that column (or the whole pattern) written in the code lanes' language, with a button to copy it. Notes, velocities, triggers and parameters are translated tick for tick; columns that play together become chords, by name where they have one. What code can't say is noted underneath. Cmd values are left out.
- **Tutorial**: a button above the code of a code lane opens the Strudel tutorial in a window you can leave open beside the code. Its examples copy with a click.
- Pattern language: `.held()` makes a parameter follow a string all the time a note sounds, not only where the note starts: `.cutoff(mini("300 900 600 2000").held())`.

## 919 · 2026-12-26

- Fixed: Bandwidth, Spread, Tilt, Even/odd, Stretch, Harmonics and Quality of the pad synth and the spread oscillator did nothing while a song played, until the machine was rewired: a voice kept the settings of its first note for good. Now every new note takes the settings as they are.
- The new sound is made in small pieces and faded in over a fraction of a second, so turning these knobs does not make the audio stumble.

## 918 · 2026-12-26

- Fixed: the last notes of a code lane's clip were never let go, so its last chord droned on under everything after it and took voices from the machine (a pad sounded breathy and muddled until its machine was rewired). They now end with the clip.
- The same for a note held when the song loop jumps back inside a clip, and for one held while changed code is applied: notes the new code no longer has are let go at once, the others carry on.

## 917 · 2026-12-26

- Code lane editor: a timeline under the code shows what the clip plays. A row for each track, a block for each note as long as it is held, higher notes higher up, louder ones stronger. Each chord has its own colour and name, and an arpeggio takes the colour of the chord it is playing; other tracks have the colour of their code. While the song plays a line moves along it. Pointing at a block says what it is. The "timeline" button above the code switches it off and on.
- The code lane editor fills the height of the Pattern screen.

## 916 · 2026-12-26

- Code lane editor: the text can be made bigger or smaller with Ctrl+plus and Ctrl+minus (Ctrl+0: back to normal) or Ctrl+wheel, apart from the pattern grid's own size. It is remembered, and is also in Config.

## 915 · 2026-12-26

- Code lane editor: Tab goes back to the pattern grid, as Esc does (it typed two spaces before), the same as in native Wax. Ctrl+Enter applies the code and stays in it.

## 914 · 2026-12-26

- Fixed: in a code lane, a note that starts at the moment the same note ends is no longer lost. Chords that share notes with the chord before them (`"<C3:m9 Ab2:maj7 Eb3:maj7 Bb2:7>"`) now sound whole, and a repeated note plays every time.

## 913 · 2026-12-26

- Three sparse techno demos, four or five lanes each, with room between the notes: **drum talk** (`?demo=drumtalk`, tribal, 127 bpm), **one line** (`?demo=oneline`, acid, 133 bpm, with the squelch's diode modes) and **one chord** (`?demo=onechord`, dub, 122 bpm). Each lane is a few one-bar pieces put in a four-bar phrase that loops; every eight bars one piece in one lane changes.

## 912 · 2026-12-26

- **Squelch has four modes** (new parameter `mode`), for four simulations of its circuit. **Ladder plain** is the squelch as it was and stays the default, so songs sound as before. **Ladder hot** drives the same filter hard, every stage of it. **Diode stock** follows the circuit these bassline machines come from: a softer filter that sings but does not whistle and keeps its bass, accents that charge up over a run, held notes that slowly die away. **Diode mod** is that circuit as people modify it: it whistles, accents and envelope reach further, more dirt.

## 911 · 2026-12-26

- The **chord palette** (Alt+C in the pattern editor) is now called the **chord pool**: same tool, same key. "Chord Palette" is the name of native Wax's new list of a song's own chords. That list is saved in the song file (`song.chords`), and the web app now keeps it when it saves a song.

## 910 · 2026-12-25

- **Demo song: techno snippets 2** (`?demo=technosnips2`). The rolling sub is let go at the end of each part; in the first version its last note rang on under everything after it. New fifth part, **goa** (tick 2176, E phrygian dominant): the master lane takes the tempo to 142, a galloping bass, two interlocking resonant lines, one of them three beats long, and a slow lead over them. The first version stays as it was.

## 909 · 2026-12-25

- **Demo song: techno snippets** (`?demo=technosnips`, and File, Demos in native). Four snippets of sixteen bars at 132 bpm, a bar of tail between them: tribal (hand drums over a rolling sub, one drum three beats long against the kick's four), dub (one chord and its echoes), acid (two lines traded over straight drums) and warehouse (the kick driven hard, struck metal, a two-note riff). The kick is the drum from cloves. Which ticks each snippet runs over is in the Info tab.

## 908 · 2026-12-25

- **The . key alone** removes the pattern under the cursor in the arrangement (it stays in the list; nothing else moves) and clears the cell in the pattern editor (> still clears there too). Moving a pattern: **Alt+, / Alt+.** a tick, **Shift+&lt; / Shift+&gt;** sixteen, as before. Replaces 907's use of >. As native.

## 907 · 2026-12-25

- **> removes the pattern under the cursor** in the arrangement (it stays in the pattern list; nothing else moves), the same key that clears a cell in the pattern editor. The 16-tick pattern moves that were on &lt; and &gt; are now **Alt+,** and **Alt+.** (plain , and . still move a tick). As native.

## 906 · 2026-12-25

- **A pattern's own length**, as in native. In the arrangement, Shift + / − makes the pattern under the cursor sixteen rows longer or shorter, together with every placement of it (plain + / − still change only that placement). Or double-click a pattern's length in the pattern list and type the number. Placements that played the whole pattern follow it; one you cut shorter keeps its cut unless the pattern becomes shorter still; nothing runs past the song's end. One undo.

## 905 · 2026-12-21

- **Binaural node** (Effects, Space, beside head pan). Places a sound around, above and below the head through the ears of a measured dummy head (the MIT KEMAR measurements by Bill Gardner and Keith Martin, MIT Media Lab, 1994): the four nearest measured positions are blended into one pair of impulse responses and the sound is convolved with them, so it carries the ear's own colouring (height, front and back) as well as the time and level differences. Angle, elevation (40 below to straight above), distance and mix; a move fades over a block. Best on headphones. Native wax-core has the same node, sample-identical.

## 904 · 2026-12-21

- **Bild, step 2: the popup editor.** The bild node is in the insert menu (Sources). A new one starts with a small patch (oscillator, envelope, level, out). Double-click it, or press Edit patch in its panel, to open its patch: the palette of building blocks on the left (sources, shapes, filters, level and wave, math), the patch in the middle, the selected block's parameters and the macros on the right. Every change rebuilds the instrument at once, so the sound follows the wiring; a wire that would make a loop is refused. The blocks are drawn as circuit symbols (an AC source for an oscillator, an amplifier for a gain, a summing junction for a mix, a filter block with crossed tildes...); a block's name shows when it is hovered or selected, or always with "names" ticked. Macros: give each a short name and targets (a block parameter with the range the knob m1..m8 sweeps).

## 903 · 2026-12-21

- **A curve's gap holds.** In a gap between two anchors of a lane curve, the parameter now stays where the curve left it (a pattern can still set it), instead of gliding back to the curve's rest value. After the last anchor it still goes back to rest.

## 902 · 2026-12-21

- **A muted lane's instrument stops listening too.** Where a lane is muted (a mute flip, its M, another lane's solo), its instrument no longer plays the notes it hears from another instrument through a listen node. Before, only the lane's own notes stopped, so an instrument fed by listen kept sounding through its mute.

## 901 · 2026-12-21

- **Sequence editor: marker icons.** A mute flip shows as a red crossed speaker (muted from here) or a green play triangle (plays again), a note-off marker as two bars, right-aligned in the cell so a pattern's name stays readable. The words <mute>, <play> and <off> are gone; hovering an icon names it.

## 900 · 2026-12-20

- **Meta machine: a Cmd proxy column.** "Commands and presets (Cmd)" in a machine's list in the Selections editor adds a column (c1) that is that machine's own Cmd column: its commands, and its song presets recalled with 00 and the number. Ctrl+P in it lists and saves the other machine's presets. So a meta lane beside a lane can set its presets on their own while its patterns repeat.

## 899 · 2026-12-20

- **Builder node, step 1 (the engine).** A `bild` node holds a small patch of building blocks of its own; compiling unpacks it into the instrument's graph (blocks at `<bild>/<block>`, voice by voice like any generator), and its parameters m1..m8 are macros, each driving block parameters over a range. No loops in a patch. Not in the insert menu yet: the popup editor comes next.

## 898 · 2026-12-20

- Shift+I: the IT 3 channel is first among the samplers.

## 897 · 2026-12-19

- Fix: a sample saved by native Wax (which keeps its place in the sample list as `slot`) went into that slot of a sampler or channel instead of the one the instrument gives it, so `Smp 00` played the wrong sample, or nothing. coronation3 now plays here as it does in native Wax (the renders are identical).

## 896 · 2026-12-19

- Demo `?demo=coronation3`: "clonmel", the user's own song (142 BPM, 8 ticks a beat, 14 lanes).

## 895 · 2026-12-19

- Demo `?demo=presets1`: instrument presets against node presets on one keys lane. 1000 dry and 1001 wash set the whole instrument; 2000 to 2002 the synth alone (pluck, brass, glass), 2003 and 2004 the echo alone (slap, dotted). A new one every four bars, recalled from the Cmd column.

## 894 · 2026-12-19

- Sequence editor: N's new copy becomes the pattern list's pick, so Space places it next.

## 893 · 2026-12-19

- **Song presets per node.** A song preset can be for the whole instrument (as before) or for one node: recalling a node's preset changes that node and leaves the rest of the instrument alone. The numbers say which: 10xx are the instrument's, 20xx a node's, so `001003` recalls instrument preset 03 and `002001` a node preset. Songs saved before this build have their presets renumbered into 10xx, and the 00 cells that recall them follow.
- **A preset row in the node's panel**: its song presets as buttons (click to recall), a name box, Save new, Overwrite, Rename and ✕ (click twice). Shown by default for the big generators (sources with 20 or more parameters: cardinal, fourpole, the samplers and so on); for any other node tick **song presets** beside its type presets. The Instrument panel's list now holds the whole-instrument presets only.
- **Ctrl+P in a Cmd cell**: the lane's song presets, grouped (instrument, then each node). Enter writes 00 and the number, typing filters, and the last lines save the current sound as a new preset for the instrument or a node (what you typed is its name) and write it.
- The status line names a 00 cell's preset ("cardinal · 2001 dark"), and the machine help lists the song's presets under PRESETS; click one to write it.

## 892 · 2026-12-16

- IT channel: Cmd 0A reverse, listed in the machine help: 0001 plays backward (on a note's row from its Off place towards the start; on its own row it turns the playing sample round), 0000 forward again. The same as S9F / S9E; older songs get the command too.

## 891 · 2026-12-16

- IT channel: S9F plays the sample backward, S9E forward again. On a note's row it starts backward from the offset (Off column or O) back towards the start; on a row of its own it turns the playing sample round where it is. A backward loop runs from its start round to its end.

## 890 · 2026-12-15

- Machines get a master Tune (beside Voices and Tracks): semitones every note of the machine is moved by before it reaches the graph, so a sampler, an IT channel or a synth goes down an octave with one number. Saved with the graph as `tune`; held notes still end properly when it changes.

## 889 · 2026-12-12

- LFO wired to a parameter port: it runs between Lo and Hi in that port's own units (Hz, ms ...), the sliders spanning the port's range; Amount, Range, Min and Max are put away while it is wired. The panel shows the port's span with the swept stretch lit and a mark where the wave is now.
- Older songs: an LFO already wired to a port gets its Lo and Hi worked out from its old settings, so it sounds the same (a swing that went below zero is now a full wave).
- Range node: unset Lo and Hi play the port's ends, as the panel already showed.

## 888 · 2026-12-11

- A new MOD, XM, IT or IT 3 channel starts with no samples: you choose which go into its slots. (Imported modules still give each channel the module's samples.)

## 887 · 2026-12-11

- IT channel: a row that writes only the Off column (no note) plays the last note again from the new place, at the volume that note started with. A Vol cell on the same row still sets the volume.

## 886 · 2026-12-10

- New spectral effect **simplify** (Effects › Spectral): keeps only the strongest few Gabor atoms of each frame (short bursts of single sines) and drops the rest. Matching pursuit: the loudest atom is taken, its pitch read between bins, its whole shape taken out, then the next. `out` is the atoms, `rest` everything else (they add up to the sound, one frame late). atoms, floor, stick (holds the chosen partials steady), size.

## 885 · 2026-12-09

- The pattern editor's rows sit on the same sheet as the arrangement's: 10% lighter than the panel on light themes (grey, bright), 10% darker on dark ones; the lane names and column heads stay on the panel.

## 884 · 2026-12-09

- A sample's `slot` (its place in native Wax's sample list, which keeps gaps) is kept when a song is saved here.

## 883 · 2026-12-09

- Samples: a **Trim start** button beside the length (also in the waveform's right-click menu) takes the silence off the start (below -60 dB), keeping a 1 ms fade-in before the sound; loops, slices and ranges move with it.

## 882 · 2026-12-09

- IT and IT 3 channels get the sampler's volume slides, on top of the IT volume, with the sampler's command numbers: 18 straight to a level, 19 the same even in dB, 1A/1B down/up by YY dB, 1C/1D the fine ones (YY/256 dB), 90-93 the same with the time in 10 ms steps. Existing IT lanes get them where the command id is free.

## 881 · 2026-12-09

- Groove has a **keep** switch, off by default: switched on, the record keeps playing its noises with nothing coming in (a bed of crackle on its own) instead of resting after 15 s of silence.

## 880 · 2026-12-09

- Groove rests: after 15 s of silence at its input, its record noises (clicks, hiss, rumble) fade out over half a second and it stops working, so the instrument can sleep too. The first sound at the input wakes it, the noises fading back in over 50 ms.

## 879 · 2026-12-09

- The saturator's glyph sits in the middle of its tile (it was drawn off to the upper left).

## 878 · 2026-12-09

- The arrangement's sheet under the lane names stands apart from the panel around it: 10% lighter on light themes (grey, bright), 10% darker on dark ones.

## 877 · 2026-12-08

- New machine **tapdelay** (Delay group): up to 8 taps, spaced in ticks (straight, dotted or triplet) or in ms, bunched early or late with shape.
- Each tap is quieter (decay), darker (fade) and swings left or right (pingpong); the feedback runs through a low cut, a high cut and optional drive.
- Its picture shows the taps and the echoes the feedback brings back; drag the ring for time and decay, the orange dots for the cuts.

## 876 · 2026-12-08

- New colour theme **grey**, between dark and bright: a mid grey with dark text.
- The code lane editor's track colours lean toward the text colour, so they read on light themes too.

## 875 · 2026-12-08

- **Code lanes**: a new machine kind, *Code lane* (Tools), whose patterns are clips of code instead of rows. A clip is placed and reused in the arrangement like a pattern and plays the other machines while it is placed. One cycle is one bar. Each `const` that holds a pattern with a machine is a track: `s("kick*4")` plays the machine kick, `note("c2 ~ eb2").sound("bass")` notes on bass, `chord("<C3:m9 Ab2:maj7>")` chords. Strings in the pattern language: `~` rest, `[a b]` one step, `<a b>` one per cycle, `*2` `/2`, `(3,8)` Euclidean, `?` sometimes, `@2` wider, `!2` twice, `,` layers. Then `.gain .velocity .gate .transpose .fast .slow .rev .every .during("4-12") .swing .humanize .arp(16, "updown")`, signals `sine saw tri square rand` with `.range(lo, hi)`, and any parameter of the machine by its name (`.cutoff(800)`, `.p("filt1.cutoff", saw.range(200, 2000).slow(8))`). A name starting with `_` mutes a track. Events land between ticks on their own sample.
- In the Pattern screen, the cursor in a code lane shows the clip under it in a code panel beside the grid: each track in its own colour, and while the song plays the steps sounding now are lit. Enter edits the clip (or puts one there), Ctrl+Enter applies it, Esc goes back to the grid. A mistake marks its line and the last code that worked keeps playing.
- Demo **codelane1**: three clips (intro, groove, break) play kick, hats, clap, bass, pad and an arpeggio that have no patterns of their own.
- The offline Wax tools (render, analyse) play code lanes too.

## 874 · 2026-12-06

- Demo **genline3**: genline2 with new chords (Am9, Fmaj9, Dm9, Em7, a Bbmaj7#11 turn), voiced close so only one or two notes move; toms retuned to match.

## 873 · 2026-12-06

- Demo **genline2**: 40 bars of pulsating dub techno at 138 bpm, all genline programs. A kit whose hats grow from eighths to sixteenths, open offbeats, 32nd rolls and binary-counted figures; four small percussion sounds whose rhythms are read off a binary counter that shifts every bar; an offbeat sine sub pumping against the kick; Detroit minor-ninth stabs in one parallel shape through a dub delay whose feedback and time are pattern columns, so the throws climb, bend and take flight.

## 872 · 2026-12-06

- Demo **genline1** replaced: experimental hardcore at 190 bpm, every sound a genline program written for it (a gabber kit with drive and crush columns, a swooping folded hoover, a logistic-map lead whose R column walks it from singing into noise).

## 871 · 2026-12-06

- **genline: a code machine with tracks.** A GenExpr program (same language as the code node) played from the lane's note columns: every column is a track with its own copies of the code (voices 1 to 4 per track), each hearing its note as freq in Hz, gate, vel, note and trig, plus `track` and `voice`. Twelve group Params (p1 to p12) shared by every track. Templates: a drum kit by track, snare, clap, resonant bass, chip lead, and the code node's instruments. It keeps its own voices: wire it straight to out.
- Demo **genline1**: 256 ticks made only of genline machines (kit, clap, bass, pad, lead).

## 870 · 2026-12-06

- **Machines list in lane order.** The instrument list follows the lanes (as the mixer does); machines that no lane plays come after a divider, where Move earlier/later still orders them.
- **Mixer: goto.** Each strip has a goto button that opens its instrument in the instrument editor. The same in native Wax.

## 869 · 2026-12-06

- Djembe demos: every instrument's nodes laid out left to right along the signal flow (sound unchanged).

## 868 · 2026-12-06

- The printable manual booklet is rebuilt with the I key's new line (867's deploy stopped on the out-of-date booklet).

## 867 · 2026-12-06

- **Sequence: I fills an empty selection.** With a block selected in one lane and no pattern playing in it, I inserts a new pattern exactly as long as the block. A block over several lanes, or one with patterns in it, says so instead (G merges those). Without a block, I inserts 16 rows as before. The same in native Wax.

## 866 · 2026-12-04

- Demo djembe7b: the user's edit of djembe7 (a cross-lane fill at bar 24, octave-scattered djembe hits, a falling bell turn, a saturated piano doubling the stabs).

## 865 · 2026-12-04

- Sequence: Shift+Insert pushes the patterns from the cursor down one tick, Shift+Delete pulls them up one tick (Insert still pushes 16). On the cursor's first row it moves the whole lane.

## 864 · 2026-12-04

- Demo djembe7: built on the user's edited djembe6; fills fall instead of climbing, with fewer notes, a sound change halfway and a reset on the next downbeat (two new bell fills, a falling call for the lead djembe).

## 863 · 2026-12-04

- Djembe demos: the tempo machine's swing said 56 but the song's swing (which wins on load) is 50, so 50 is what always played; the files now agree with what you hear.

## 862 · 2026-12-04

- **Osc clean tables built in the background.** The band-limited tables of the osc node's clean quality are no longer made on the audio thread the first time a wave plays. The main thread builds them as the engine starts (the fixed waves) and when a machine with an osc node loads or a drawn wave is redrawn (a moment after the pen stops), one table per turn of the event loop, and sends them over (`bandtables.js`). Until a wave's table has arrived it plays at standard quality, so the audio thread never stalls. A restarted engine gets the built tables again. The osc's wave shapes moved to `oscshapes.js`, shared by both threads.

## 861 · 2026-12-04

- **Osc: clean quality.** The osc node gains `quality`: standard (the default, the waves computed directly as before) or clean, which reads every wave but the sine from band-limited tables. Each wave is kept in 20 copies half an octave apart in brightness (4096 points, up to 1024 harmonics), read with cubic interpolation, and the two copies either side of the pitch are crossfaded so a sweep changes brightness smoothly. The pulse is two band-limited saws, so its width still moves freely; the drawn wave gets its own table, remade when it is redrawn. Measured at 734 to 2934 Hz, aliasing falls from -11 to -53 dB (saw, square, pulse, steps worst) to below -145 dB for every wave. A wave's tables are made the first time it plays clean (a few ms) and shared by every osc node. Existing songs sound exactly as before.

## 860 · 2026-12-03

- **Demo: Djembe Kuku to Detroit 6** (`?demo=djembe6`). The bells keep their continuity: they vary only in the last bar of an eight-bar phrase (a fill closing every sixteen, a low-bell flutter or the low figure turned round between), the high bell's beat accents are never touched, and rhythm and sound vary apart: the patterns change only the rhythm, while shape and damping drift on slow lane curves that keep coming home. Versions 1 to 5 stay as they were.

## 859 · 2026-12-03

- **Demo: Djembe Kuku to Detroit 5** (`?demo=djembe5`). The bells come alive: their first pattern sets all four bell parameters (shape, damping, thump, strike) on its first row, and variations wander from there — fills running up in sixteenths, flutters of one bell repeated every tick for four ticks, the figure played backwards, parameters bent hit by hit — with the first pattern coming back often to reset everything. Versions 1 to 4 stay as they were.

## 858 · 2026-12-03

- **Demo: Djembe Kuku to Detroit 4** (`?demo=djembe4`). The stabs' filters assemble like a jigsaw: cutoff and resonance swell together, pull far apart (dark and peaky, or wide open and smooth) and snap back into place, at uneven bars; the short-string layer fits against the cardinal one, its resonance running the other way. The stab chords leave their low roots to the pads, so the dark moments stay clear. Versions 1 to 3 stay as they were.

## 857 · 2026-12-03

- **Demo: Djembe Kuku to Detroit 3** (`?demo=djembe3`). The kick is the drumsynth2 patch from the song "cloves" (its drawn pitch fall, the boost round 48 Hz), half-time under the ensemble and then four on the floor. Slow filter swells move over the strings and both stab layers as lane curves, resonance rising as cutoff falls. Versions 1 and 2 stay as they were.

## 856 · 2026-12-03

- **Demo: Djembe Kuku to Detroit 2** (`?demo=djembe2`). The same song with real stabs: a cardinal patch (two detuned saws in unison, the filter snapped open by its envelope) layered over the strings plucked short, in place of the slow-attack pads. The first version stays as `?demo=djembe`.

## 855 · 2026-12-03

- **Sampler: cubic sample reading.** The sampler gains `interp`, as the IT channel has: none, linear (the default) or cubic (a 4-point Hermite curve that follows the loops and their crossfades). Resampling a 44.1 kHz sample to 48 kHz, the error at 5 kHz falls from -27 dB with linear to -45 dB with cubic. The Hermite reading now lives in one shared file, `interp.js`, used by both. Existing songs sound exactly as before.

## 854 · 2026-12-03

- **IT channels: cubic sample reading.** `interp` gains a third setting, cubic: each voice reads its sample through a 4-point Hermite curve instead of a straight line between frames. Linear dulls the top end, most of all when a sample's rate differs from the sound card's (a 44.1 kHz sample on a 48 kHz device is resampled on every note); cubic keeps it crisp. Loops and ping-pong turns read their neighbours as they play. Linear stays the default: existing songs sound exactly as before.

## 853 · 2026-12-03

- **Demo: Djembe Kuku to Detroit** (`?demo=djembe`). A binary (4/4) djembe ensemble in the manner of Kuku: two accompaniment djembes, kenkeni, sangban and dundunba with their bells, a lead djembe calling the breaks (each hit bent down by its drawn pitch curve), a talking djembe with a wobble drawing in the break, and Detroit minor-ninth strings, pads then stabs, over a four-on-the-floor kick and open hats.

## 852 · 2026-12-03

- **Shortcut list: Curves (automation).** The arrangement's shortcut list gains a group for the lane curves: the mouse (add, drag, double-click, click a segment, its box, right-click) and the anchor and segment keys (E, Shift+E, C/L/G, B, [ ], Left/Right, Delete, Esc). Every line says "curve", so typing it in the find box shows just these.

## 851 · 2026-12-02

- **Piano 2: the strings' second swing direction.** New `swing`: the hammer's tilt. A string swings across the soundboard (pushes the bridge hard, dies fast) and along it (barely moves the bridge, rings on); a tilted blow starts both. The second direction is tuned a hair sharp, rings 2.5× longer and meets the bridge sideways, so the after sound gets longer and wavers. The slider is fine at the bottom (the tilt grows as its cube: half way ≈ 6°, top 45°). At 0 nothing is added: existing songs sound exactly as before.

## 850 · 2026-12-01

- **IT channels play sample ranges.** Command F1 picks one of the sample's ranges (drawn on the Samples screen), as on the sampler: the note plays from the range's start to its end with no loops, fading out over the last 2 ms. It wins over the Off column; the effect O wins over it; FFFF switches it off. A Q retrigger restarts at the range's start.

## 849 · 2026-12-01

- **IT channels: the sampler's pitch commands.** 1E subticks per tick, 20/21 slide down/up (XX semitones over YY subticks), 22/23 the fine slides, 24 glide (a note after one still sounding bends it to the new pitch), 40/41/42 vibrato speed, depth and wave, 50 vibrato phase now, 51 vibrato phase of each note. They ride on top of the IT effects. Older songs get the commands on loading and sound the same.

## 848 · 2026-12-01

- **Djembe: a goblet drum with drawn pitch.** A new source (Synths, and the Djembe machine). Ten skin modes, a goblet boom under them (`goblet`, `bodyhz`), the hand's crack, and `stroke` sliding bass → tone → slap. Eccentric extras: `bend` (hard hits start sharp), `chaos` (the main mode drags the others: growls and chirps), `rattle` (rim jingles that buzz while the head moves). The panel's PITCH drawing bends every hit on top of the drum's own pitch: the middle is no change, top and bottom are ±`draw` semitones, over `drawms`. Shapes: flat, drop, rise, wobble.

## 847 · 2026-11-30

- **IT channels: an Off column, as the sampler's.** A 4-hex Off column after Vol says where a note starts in its sample: 0000 the start, FFFF the end. With command FF (the block count) below FFFF it is an exact frame instead (FF 0002 with Off 0300 starts at frame 2:0300), for long samples; F0 puts it back to a fraction. The effect O still wins on its own row. Songs saved before get the blank column (and FF, F0) on loading; they sound the same.

## 846 · 2026-11-30

- **Machine help for the IT, XM and MOD channels.** Their two commands (01 the effect word, 02 the level) now say what they do in the machine help (Ctrl+Alt+H).

## 845 · 2026-11-29

- **Range table as a table.** The sample range list is a real table now: fixed columns, numbers right-aligned, the remove cross in a column of its own.

## 844 · 2026-11-29

- **Samples screen: help as question marks.** The long hints beside Playhead, the clipboard and Slices are now a small (?) whose tooltip holds the text, so the slice table has room.

## 843 · 2026-11-29

- **Sample ranges.** A strip under the waveform on the Samples screen holds a sample's ranges as numbered bars, like a gantt chart: drag on an empty part to make one, drag a bar or its ends to change it, click to pick it (it is shaded on the waveform), double-click to select its frames, Delete removes it, Ctrl+Z undoes. A table under it lists each range's number, start, end and length, with "+ range from selection". Ranges are numbered by start, then end.
- **Sampler: command F1 xxyy** plays range xxyy of the sample: from its start to its end (a 2 ms fade at the end), no looping, pitched like any note. It wins over the slice and Off while it points at a range; FFFF turns it off. Older songs get the command on loading. (FF was taken: it is the sample offset's block count.)

## 842 · 2026-11-29

- **Pogue: Dry.** A new `dry` level for the untouched sound in the output (default 100%, so songs sound as before); fully down leaves only the wet sound, with `mix` still setting the wet level.

## 841 · 2026-11-29

- **IT channel: notes without a Cmd cell play.** A row only started when its Cmd cell was written, so a pattern with just notes played its first note once and then nothing, not even after the song looped. A note, key off, cut, Ins or Vol cell now starts a row on its own (with no effect); rows with a Cmd cell are unchanged.

## 840 · 2026-11-29

- **IT channel: no default filter.** A channel at cutoff 127 with no resonance ran a lowpass at about 800 Hz, so every note was muted. That setting is now IT's "no filter"; a filter envelope pulling the cutoff down still closes it.

## 839 · 2026-11-29

- **Piano 2: strike point follows the note.** New `poskey` (0 default, so nothing changes): at 100% the strike point halves for every two octaves up and doubles going down.

## 838 · 2026-11-29

- **Piano 2: a drawn curve on the wave.** A waveshaper curve (what comes out for what goes in) can be laid on the sound in one of three places, `shapeat`: in the strings' loop (every pass; the curve can only take energy away there, so it squeezes and cannot run away), on the raw wave at the bridge (the board, the phantom partials and `sing` all hear the shaped wave), or on the finished sound (two times oversampled, a few samples late, unless quality is eco). `shape` is how much, `shapedrive` how hard the wave meets the curve (the level is kept), `shapebias` leans it to one side for even harmonics. A second drawing, the fade, says how much of the shape there is over the first `shapems` of each note: draw it rising for a note that starts clean and grows grit. Both are Bezier drawings in the panel (the curve has its own line, soft and hard shapes; the fade full, rise and fall), kept on the node. `shape` 0 is the old sound exactly, bit for bit. Not in yet: shaping the hammer's blow (it has no fixed level to shape against), and oversampling inside the loop and at the bridge.

## 837 · 2026-11-27

- **A tutorial for adding a node or an instrument** (`docs/ADDING_NODES.md`), for anyone, human or AI, who wants to contribute a sound: what a node and an instrument are, the house rules (no brand names, no factory presets, a quality setting for heavy nodes), a complete example node that was run through the engine, where to register it, how to check the sound with numbers, an instrument definition, and the steps for the native port. The native side has its own page in wax-core.

## 836 · 2026-11-27

- **Piano 2: `sing`, the strings entice themselves to resonate.** The bridge motion is fed back onto the struck strings at the strike point, through a narrow filter and a limiter that holds it to the level of the blow that started the note, so it cannot run away. A little keeps the note ringing where it was struck (about 0.3 and up the note lasts far longer; at 0.6 it holds steady for as long as the key is down), and at 1 the feed has moved up an octave: the note jumps there over a few seconds and the fundamental fades, the way a flute overblows. Between about 0.75 and 0.85 the note falters between the two, which is the break between registers. The damper ends it, and the pedal lets it go on. 0 is a plain piano and costs nothing. It is command 09 on the Piano 2 instrument, has a hint, and is tested (holds, jumps, damps, stays finite).

## 835 · 2026-11-27

- **Piano 2: the keys now follow the velocity fully.** The `vel` setting is how much the key velocity matters (0 plays every key the same, 1 follows it fully) and it started at 0.7, which squeezed the soft keys up towards the loud ones: from the softest key to the hardest the sound moved only about 12 dB. It now starts at 1, which gives about 25 dB between a soft and a hard key at the same pitch, with the high partials thinning out on the soft ones. A key struck at velocity 0.7 is about 1.5 dB quieter than before. Piano 2 now has a hint for `vel`.

## 834 · 2026-11-23

- **Piano 2: a piano built as one coupled system.** A new generator (Sources, and Physical in the instrument list) where nothing is an envelope. The hammer is a mass on a nonlinear felt spring with hysteresis that presses on the string and is pushed back by the waves returning from the string's ends, so a hard blow is shorter and brighter by physics and a hammer can touch twice. Each string is struck at a point (the comb of missing harmonics comes from the strike itself). All strings of a note end on one bridge, and the bridge is the soundboard (40 damped resonances, 16 at quality eco), solved exactly as a passive admittance: strings moving together lose energy to the board quickly (the prompt sound), strings moving against each other hardly at all (the after sound), so the two-stage decay and the beating come out of the coupling. *phantom* adds the sum-and-difference partials of a stretched string (the ping of the low notes); *sympathy* adds three unstruck strings (octave above and below, twelfth above) that the dampers hold still until the pedal is down; *una* is the soft pedal; *variance* makes every blow a little different, the same every time from the same state. New: Physical › Piano 2 in the instrument list. The old Piano is unchanged.

## 833 · 2026-11-23

- **A new piano instrument sounds less like a guitar.** Measured, the plain piano was dark (at middle C the fourth partial sat 47 dB under the first), its three body resonances at 95, 230 and 540 Hz are those of a guitar's box, and its decay had hardly a knee. A new Piano instrument now starts with the felt hammer, the soundboard and the damper's tick on, *body* at 0.25, *hard* 0.65, and a longer after sound under a stronger prompt sound (*decay* 14, *prompt* 0.6): partials two to six now stand within 10 dB of the first, and the level falls fast, then slowly. The node's own defaults are unchanged, so existing songs sound as before.

## 832 · 2026-11-23

- **The arrangement's caret goes on past the end of the song, and the song grows to follow.** Down, Page Down and a click now carry the caret into rows beyond the last one (drawn dimmed). Nothing changes while you only look: the song grows, by whole 64-tick chunks, when something is put there, a pattern placed, inserted or pasted, or a loop point set with Ctrl+B / Ctrl+E. Growing and the edit are one undo step, so undo takes the song back to its old length. The song still shortens only through *len*.

## 831 · 2026-11-22

- **Edit step, and a held key is one press.** Config › Editing has an *Edit step* (0 to 16, default 1): the rows the caret moves down after a value or note is typed into a field; 0 keeps it on the row. A key held down in the grid now writes and sounds once; the browser's key repeats no longer write a new note a row below each time.
- **Preview time per instrument.** The instrument panel has a *ms* field beside Tracks: the least time a note played from the keys sounds when the key is let go sooner, so a slow attack (a string) is heard from a quick tap. Held keys still sound as long as they are held; 0 (the default) changes nothing. It is saved with the instrument as `previewMs`.

## 830 · 2026-11-21

- **A new effect, Declick** (Filter & EQ): three guards against the click at a note's start, each with its own control. `fade` is a smooth fade-in at every note start (in a voice's own chain, before the voices node), `dc` a high pass that removes an offset, `settle` makes that high pass 16 times faster for a while after each note so an offset that arrives with the note is gone at once, and `slew` limits how far the sound can move between two samples. Every guard can be switched off.

## 829 · 2026-11-21

- **The add-node menu: type a name.** A letter typed in the tree goes straight to the search, with the letter in the box, and Enter inserts the best match. The one-letter hotkeys and their underlines are gone, since they stood in the way of typing a name. Arrows, Right, Left and Esc walk the tree as before.

## 828 · 2026-11-21

- **A new effect, Circuit** (Distortion): eight stages of an analogue signal path, each switched on or off, in one of six orders. Slew rate (a fast sine turns triangular), a transistor-style device curve with bias, a miller roll-off that darkens with level, a band limit, a loop response whose phase margin rings, a converter with bits and jitter, a hiss floor, and a wire reflection. `drift` lets the parts wander; the device runs at 1x, 2x or 4x.

## 827 · 2026-11-21

- **Filter and Ladder: a `keytrack` parameter.** The cutoff follows the note, an octave per octave from middle C at 1; 0 (the default) leaves every sound as it was. It works where the filter sits in a voice's own chain (before the voices node), where each voice knows its note.

## 826 · 2026-11-21

- **Pogue: a `span` slider for the voices picture.** It sets how much history the picture shows, from the full six seconds down to two, so quick movement can be seen in more detail. It changes only the picture, not the sound.

## 825 · 2026-11-21

- **The loop and sustain edges get thicker with the crossfade** (sample editor): the start line reaches back over the audio that is blended in, the end line over the last frames blended with it, so the width of the crossfade shows at a glance.

## 824 · 2026-11-21

- **A click in the pattern editor while the song plays and follows pauses the following**, so the pattern you want to edit stays on screen. F9 (or the Follow button) follows again. It no longer depends on the "caret may roam" setting.

## 823 · 2026-11-20

- **A pad synth, and its oscillator as a building block.** `padsynth` (Sources > Synths, and Pad in the machine tree) makes a pad the way PADsynth does: a few harmonics, each smeared into a band of frequencies with random phases, turned into a table by one inverse FFT and played at the note's speed. There is no oscillator edge and no two cycles alike, so it is a slow, wide, evolving sound. `bandwidth` (cents) is how far the first harmonic is smeared, `spread` how much more the higher ones are, `tilt`, `evenodd`, `stretch` and `harmonics` shape the spectrum, `width` mixes between mono and the left and right tables (different random phases), and `motion` is a slow wobble of each side's pitch against the other. It has its own envelope. `spreadosc` (Sources > Basic) is the same oscillator without the envelope, level or glide, so it can go through whatever filter and amp you wire after it. Tables are made per octave band when a note starts and kept by their settings; changes to bandwidth to stretch are heard from the next note. `quality`: standard (a 32768 point table), eco (8192, much cheaper to build) or high (65536, finer at low notes). No presets.

## 822 · 2026-11-20

- **red october is a little brighter**, for a screen that is dimmed right down: the text, accent and lines are lifted, and the dark backgrounds only a touch.

## 821 · 2026-11-20

- **Piano: `contact`.** How long the hammer stays on the string, as a multiple of what the pitch, `hard` and the blow give (1, which changes nothing). Longer is a softer, rounder front and a heavier thud; shorter is a sharper click. The blow keeps its push, so the level stays the same. Low notes are long and high notes short by nature, and a high note's blow was held to half a period of its string: a contact above 1 lets it run on. Works with the plain and the felt hammer. Native has it too.

## 820 · 2026-11-20

- **Piano: the hammer's transient no longer aliases on high notes.** The plain hammer pulse (and the `strike` layer's blow) is band-limited before it is sampled: it is averaged against a Hann kernel four samples wide, which has a null at the Nyquist frequency, so a short, hard blow keeps its sharpness but nothing folds back below. The blow now starts two samples later, and the highest notes sound a little less glassy. Native has it too.

## 819 · 2026-11-20

- **Piano: `strike`.** The sharp hammer blow that notes high on the keyboard get is layered under the lower notes too, through the same strike point, softened by a lowpass that follows the key (dull on a low note, brighter on a middle one) and fading out towards the treble, where it is the blow already. It carries the same push as the note's own blow, only briefer, so the tone is kept and the front gets firmer. Default 0, so no existing sound changes. Native has it too (test song `pianostrike`).

## 818 · 2026-11-20

- **IT channel screen: the chosen envelope's bar sits 2px lower**, level with its text.

## 817 · 2026-11-20

- **IT channel screen: the dropdown boxes sit 2px lower**, level with the text beside them.

## 816 · 2026-11-20

- **IT channel screen: the dropdowns are drawn by us**, so the text sits inside the 12px box in every browser, not low and cut off. The arrow is a small triangle with room of its own.

## 815 · 2026-11-20

- **IT channel screen: the loop and sustain rows line up in columns.** The start and end are zero-padded (to the width of the sample's own length), and the checkbox, range, ping and crossfade sit in the same place in both rows. The rows are longer, and the instrument and fadeout block is shorter.

## 814 · 2026-11-20

- **IT channel screen: the text in the dropdowns sits in the middle of the box**, not low in it.

## 813 · 2026-11-20

- **IT channel screen: the envelope graph and the function keys sit to the right of the sample list.** The screen is wider (143 x 19 cells) and its size now comes from the layout file. The note-action row has a little more room.

## 812 · 2026-11-20

- **IT channel screen: letters fit their rows.** The text is 11px in 12px rows, spaced out to the 8px character cell, so a letter is as tall as its row and as wide as its cell and nothing is cut off. Menus and boxes are 10px in a 12px row and no longer shrink below their text.

## 811 · 2026-11-20

- **The IT channel screen is laid out from your board.** No more pages: the waveform, the sample list, the loop and sustain rows, the instrument and its note actions, the envelope list, the edit mode, the rate, the function keys and the envelope graph are all on the one screen, each where you put it. Positions are in character cells in `src/graph/itchanlayout.js`, so moving something is a change of numbers there. I added three things the board left room for: the sustain pitch row under the sustain row, the rate row, and "plays" (the sample the instrument plays). The function keys are now vol, pan, pit, flt, loop, sust, zoom, bank.

## 810 · 2026-11-20

- **Long sample names end in `...`** in the SAMPLE page's list, instead of running into the next column.

## 809 · 2026-11-20

- **The sample list lives on the SAMPLE page.** It sits under the waveform, in columns, so it is wider than it was in the browser, and the "Samples Loaded" division is gone. It has one row per sample and nothing else: with no samples there is no list at all.

## 808 · 2026-11-20

- **IT channel screen: the colour is easy to change.** A swatch at the right of the title bar opens a colour picker; the whole screen follows it (the text goes light or dark to suit, the edge, fields and lines are mixed from it, loop and sustain pick a cyan and yellow, or darker ones, to suit). Double-click the swatch for the usual colour. The usual blue is also calmer now (a steel blue). The choice is remembered.

## 807 · 2026-11-20

- **IT channel screen: one fixed size.** The panel is always 668 x 366 px, on every page and with nothing on it, so it no longer jumps about; the contents are laid out to fit it. (The corner handle for stretching the waveform is gone, since the window is now fixed.)
- **Samples Loaded.** The list of the samples an IT channel plays moved out of the panel into the browser, under the instrument options, in a division of its own called "Samples Loaded". Click one to show it on the SAMPLE page (which also names it in its title bar).

## 806 · 2026-11-20

- **IT channel panel: a screen with pages and function keys.** The panel is now white on blue, one page at a time, with a row of function keys along the bottom (F1 to F8 on the keyboard when the panel has focus, or press them). F1 to F3 pick the page: SAMPLE (the waveform, loop and sustain rows), INSTRUMENT (new note, duplicate check, fadeout) and ENVELOPES. The other keys act on the page and are lit while what they switch is on: loop, sust, zoom and bank on SAMPLE; new, dup, then and add on INSTRUMENT; vol, pan, pit (the chosen one underlined), rate and flt on ENVELOPES. The envelope page draws all of the instrument's envelopes in one graph, the chosen one bright and the others faint behind it, on one set of tick and time rulers, as wide as the waveform. Loop and sustain are cyan and yellow on the blue.

## 805 · 2026-11-20

- **IT channel panel: a plainer, text-grid layout.** The sample side keeps the wide waveform and gets a row each for the loop and the sustain loop in their colours (a box to switch it on, its range, ping-pong, crossfade, and for the sustain the pitch setting); whatever belongs to a loop that is off is greyed. The instrument rows are shorter, with narrower pickers. The envelopes are now a list, like the sample list: a box beside each to switch it on, its point count, loop and sustain ranges and its rate slider, with the chosen row drawn below and an off envelope greyed. The pitch row carries the filter box.

## 804 · 2026-11-20

- **IT channel: a new key no longer bumps the sound.** A note that the next one cuts (the instrument's new-note action "cut") used to stop in the middle of its wave, which was heard as a bump or click. It is now let down to silence in a few milliseconds while the new note starts. Native follows (the IT channel reference renders were remade).

## 803 · 2026-11-20

- **IT 3: the width of the sustain loop can follow the pitch of the note.** In the sustain row, "pitch" picks how the loop grows and shrinks with the note: constant width (as now), scaled from its centre, or with its left or its right end held; the slider is how much (octaves of width per octave of pitch: 1 keeps the loop the same length in time, 0 the same in frames, negative the other way). C-5 plays the loop as drawn. Native follows (new test song `itchantrack`).

## 802 · 2026-11-20

- **IT channel envelopes: rulers in ticks and time, and a rate.** The envelope graph has a line at every step of ticks that is wide enough to see, labelled with the tick and, under it, the time it falls at (from the song's tempo and the envelope's rate): milliseconds while the picture is short, seconds when it is long.
- **A rate slider for each envelope** (0.125x to 8x, double-click to reset to 1x): how fast the note travels through it, so a short drawing can be slow or a long one quick, whatever the last point is. Saved with the instrument; native follows (new test song `itchanrate`).
- **Dragging a point no longer rescales the picture**: the span on show is held still during a drag and worked out again when you let go.

## 801 · 2026-11-20

- **IT channel: a playhead's height is the note's volume.** The bar rises from the bottom of the waveform to the level the volume envelope and fadeout give the note, with a faint full-height line behind it.

## 800 · 2026-11-20

- **IT channel: a loop can be slid.** Press on a loop's own band (the blue or orange strip along the top, between its two markers) and drag: both points move together and the loop keeps its length, stopping at the edges of the stretch.
- **IT channel: a note whose volume envelope has run out at nothing now ends**, instead of its sample loop running on silently for ever (it kept a voice busy and a playhead moving). Native follows.
- **IT channel: new instruments start with a fadeout of 10.** Instruments already in a song are not touched.

## 799 · 2026-11-20

- **IT channel: the crossfade markers follow the width while you change it**, redrawn on every third change and again once the number has stopped changing, instead of only when you leave the field.

## 798 · 2026-11-20

- **Sample list: the empty tap slots can be shown or hidden.** At the end of the sample list a line reads "tap slots hidden (N empty)"; pressing it lists the empty tap01 to tap16 slots (and the line then offers to hide them again). It is the same setting as in Config, so the sampler pickers follow it.
- **Bezier memory slots start folded away while nothing is stored in them**; they open with one press of "memory", and stay as you leave them.

## 797 · 2026-11-20

- **Bezier editors: each memory slot shows a small picture of its drawing**, the curve with the area under it filled, in the editor's colour, beside the slot's number. Clicking the picture is the same as pressing the slot.

## 796 · 2026-11-20

- **IT channel: the loop and sustain rows are colour coded** like the bands in the waveform: loop in blue, sustain in orange (label, tick boxes and numbers).

## 795 · 2026-11-20

- **Bezier editors: the memory slots can be hidden.** Press the "memory" label to fold the store button and the eight slots away; the label then reads "memory (hidden, N stored)" so you can see they are there, and pressing it again reveals them. The choice is remembered.
- **IT channel: the crossfade is shown while you set it.** Both ends of the seam get a shaded band as wide as the crossfade (the audio before the loop start, and the last frames before the loop end), with its width in frames written beside it.

## 794 · 2026-11-20

- **IT channel: a wider sample area, stretchable, with a playhead for every sounding note.** The waveform is now twice as wide by default (760 px), and its bottom-right corner can be dragged to stretch it in both directions; the size is remembered. While the panel is on screen the node reports where each sounding note is in its bank sample, and each gets a playhead of its own vivid colour (a new colour for every note, spread round the hue wheel), so overlapping notes and notes left ringing by the new-note action can be followed. The node only reports while a panel asks (once a second), so a closed panel costs nothing.
- **Bezier editors: eight memory slots.** Below the drawing, press "store" then a slot (1 to 8) to keep the drawing there; press a filled slot (marked with a dot) to bring it back, as one undoable step. The slots are kept on the node and saved with the song, for the envelope of Env 2, both envelopes of the twin filter, and the drawings of the drum synth 2, hi-hat 2, pulsar, Khufu and compass nodes.

## 793 · 2026-11-20

- **IT channel: a sample area and envelope editor in its panel.** Select an IT channel (or IT 3 channel) and its panel now has a small sample area beside the instrument's envelopes. Each sample slot is a *proxy* of a bank sample: it plays all of it with the loops the bank gave it, until you drag the dark edges to use only a stretch, or drag a loop marker (or drag across the waveform, Shift for the sustain loop) to give the slot loops of its own, with their own ping-pong and, in IT 3, crossfade. The bank sample is never changed; "Bank" puts the slot back. A bank loop that lies outside the chosen stretch is dropped, one inside it comes along. "Use instruments" makes an instrument for each sample (nothing sounds different until you edit one); then pick an instrument, set its new note action, duplicate check and fadeout, and draw its volume, panning and pitch envelopes: click for a point, drag, double-click to remove, and the Loop and Sustain modes mark a range of points by clicking two of them. Pitch can move the filter cutoff instead. Every edit is heard at once, without cutting playing notes. The model is in `src/graph/itchanmodel.js` (tested), the drawing in `src/graph/itchanview.js`.
- The node reads the proxy from `data.smp[slot].proxy` and takes `ins` and `smp` messages live.

## 792 · 2026-11-20

- **Piano: `scatter`.** The felt dissipates the blow unevenly, so the muffle's opening is no longer a smooth rise: a correlated random wobble (smoothed noise, its own generator) moves the cutoff up and down as it opens, and dies away with the attack. Only matters with `muffle` up; 0 keeps the smooth rise.

## 791 · 2026-11-20

- **Piano: `muffle`.** The percussive part of a piano note is dull, as if the wood were lowpassing it. A new setting runs the first moments through a lowpass that starts dark (about 500 Hz at full) and opens over some 25 ms, so the click and thud lose their edge while the ringing tone is untouched. Off (0) by default.

## 790 · 2026-11-20

- **Piano: a felt hammer, a soundboard and a damper tick.** Three new settings, all off by default so existing songs sound the same. `felt` swaps the fixed hammer pulse for physics: a mass on a nonlinear felt spring (force grows as compression to the power 2.5 to 3.3), so a hard blow is shorter and sharper and the tone brightens, not just the level (between a soft and a full blow the top end now rises by about 10 dB instead of 4). The loudest blow is still as loud as before. `board` adds the soundboard as 32 short, damped resonances from 90 Hz to 5 kHz; `quality` 1 (eco) uses 12 of them. `knock` is the damper felt's soft tick when a key comes up. Smoke test covers the touch, level, soundboard and tick.

## 789 · 2026-11-20

- **IT channel: a sustain loop is on unless the sample says otherwise**, as the loop already was (`susOn` absent now counts as on, matching the native port).

## 788 · 2026-11-20

- **Open Impulse Tracker files (`.it`).** Open loads an IT module the way it loads an XM: the order list is played out (jumps, breaks, SBx loops, SEx and S6x delays, A speed, T tempo and its slides, V / W global volume), each channel that sounds becomes a lane on an IT channel machine, and the machine carries the instruments (note actions, duplicate checks, keymaps, volume / panning / pitch / filter envelopes, fadeout, pitch-pan, default filter), the samples with their sustain and ping-pong loops, auto-vibrato, panning and global volume. IT 2.14 / 2.15 compressed samples are read. A file with stereo samples gets IT 3 channels. Not played: custom MIDI macros, random volume / pan swing, note fade, notes above G-9, old-format instruments (before IT 2.00).

## 787 · 2026-11-20

- **New machine: IT channel (`itchan`).** One Impulse Tracker channel with the IT volume column and effects (D E F G H I J K L M N O P Q R S U X Y Z), sustain and ping-pong sample loops, sample auto-vibrato, and instruments with keymaps, volume / panning / pitch envelopes and fadeout. Every voice has IT's resonant low-pass filter (Zxx, instrument cutoff and resonance, filter envelope), and New Note Actions: the old voice goes to the background and is cut, continued, released or faded, with the duplicate check (DCT / DCA) and the S7x switches. Opening `.it` files follows.
- **IT 3 channel.** The same machine with `it3` on: stereo samples and crossfaded loops (the sample's Xfade, equal power, for the loop and the sustain loop), neither of which IT has. Chosen from the Samplers list as its own machine.

## 785 · 2026-11-18

- **XM channel: real ping-pong loops.** A ping-pong sample is no longer unrolled into a forward loop twice as long: the sample keeps its own loop, marked `pingpong`, and the XM channel plays it forwards, then backwards, turning on the loop's first and last frame. It is kept in the song file with the sample. A retrigger or a new note starts forwards again.

## 784 · 2026-11-18

- **XM files: open a FastTracker 2 module.** Open loads a `.xm` the way it loads a `.mod`: the order list is played out (variable pattern lengths, breaks, jumps, pattern loops and delays, F speed and BPM), each channel becomes a lane, and every instrument comes along with its samples (8- and 16-bit; ping-pong loops are unrolled into forward ones), keymap, volume and panning envelopes, fadeout and auto-vibrato. The global volume (G, H) goes to the master lane's Vol column.
- **New machine: XM channel (`xmchan`).** One FT2 channel. Its columns are Note (`===` is the key off), Ins, Vol (the XM volume column byte) and Cmd: `01` writes the effect word (`010C40` is C40; the letters G to X are 10 to 21 hex, so `01143F` is K3F). It plays the XM effects a channel owns: arpeggio, portamentos (with FT2's separate memories), vibrato, tremolo, panning, offset, volume slides, retrigger, cut, delay, K key off, L envelope position, P panning slide, R multi retrigger, T tremor and X extra fine portamento, with linear or Amiga periods. Not playing, a note from the keyboard sounds with its envelopes and fadeout running. Under Samplers, beside the MOD channel.

## 783 · 2026-11-18

- **New colour theme: red october.** An infrared look: near-black reds with the text, accent and lines in various strengths of red. Pick it in Config or the theme box in the footer.

## 782 · 2026-11-18

- **Test: the twin filter's panel holds its two envelope editors.** A smoke test now builds the panel, finds both drawings and checks that an edit is kept on the node and sent as slot `a` or `b`. (The response picture now adds its parts one at a time, which the test's stand-in page needs; nothing changes on screen.)

## 781 · 2026-11-18

- **Twin filter: two drawn envelopes.** Under the response picture sit two Bezier envelopes (the same editor as Env 2's, with a sustain knot). They start when the input rises through `trigger`, and each filter picks one (`pick1`, `pick2`) and says how many octaves it moves the cutoff (`depth1`, `depth2`, up to 4 either way, 0 leaves the filter alone). A drawing with a knot holds while the input stays up and plays on when it falls 6 dB below the trigger. `time1` and `time2` set the lengths. Existing sounds are unchanged (the depths start at 0).

## 780 · 2026-11-17

- **Twin panel: the dots drag sideways only.** Dragging a cutoff dot now changes just the cutoff (the resonance has its slider), the same in the native app. While the lock is on, the second dot sets the ratio.

## 779 · 2026-11-17

- **New node: `twin`, a pair of multimode filters.** Two 12 dB/oct filters, each with its own cutoff, resonance and low / band / high levels (-1 to 1, so notches and peaks are one slider away). A series-to-parallel blend joins them; filter 2 can be locked to filter 1 at a ratio (a quarter to four, with detune), or both can follow the pitch of the input. Drive and tilt sit in front; noise and feedback give it something to sing with; an envelope follower and an LFO move each cutoff, and `mod1` / `mod2` take your own envelopes. The panel draws both curves and the pair on one log axis, with a dot on each cutoff to drag and the overtones above each cutoff as numbered lines (filter 1 from the top, filter 2 from the bottom, shared ones full height and bright). Under Filter & EQ.

## 778 · 2026-11-16

- **The note node is now the `msg` node.** "Note" was too easily mistaken for a musical note. Songs and instruments that already hold one under the old name load as `msg`.

## 777 · 2026-11-16

- **A note's whole left strip is its handle.** The fold marker moved to the top right, beside the tint tickbox, so the strip down the left edge only ever drags the note, however short it is.

## 776 · 2026-11-16

- **Notes are easier to move and read.** A note now has a wide handle down its left edge (drag anywhere on it; the fold marker sits at its top), its text is the size of the rest of the UI, and it sits on a tinted background. A tickbox at its right turns the tint on or off (nothing else). Notes saved without the setting show the tint.

## 775 · 2026-11-16

- **Notes on the instrument graph.** Add a `note` (Control) to leave a short message for whoever opens the instrument: small text, click to type, click the marker to fold it down to one line. It has no ports and makes no sound. Songs saved by the native Wax with notes in them now load here instead of failing with "Unknown node type".

## 774 · 2026-11-14

- **The vocoder's built-in carrier works.** With nothing wired to `carrier` the vocoder is meant to use its own buzz (a sawtooth at `tune` with some `noise`), but an unwired input arrives as a buffer of silence, which the node took for a carrier, so the buzz was never heard and the two parameters did nothing. The node now looks at whether the port is wired. A vocoder that already has a carrier wired sounds as before. Found while porting to `wax-core`.

## 773 · 2026-11-14

- **An offline render is the same every time.** The nodes that roll dice (Random, the west-coast voice, the eight-voice synth) took their seed from a count of how many had been made since the page loaded, so an export after some playing, or a second export, came out with different dice than the first. The count now lives in one place (`src/audio/nodes/instances.js`) and starts again for every export, bounce and tool render. Live playing is unchanged. Found while porting to `wax-core`, where the reference renders have to be repeatable.

## 772 · 2026-11-14

- **Reference renders for the native port.** `node tools/render-ref.mjs song.wax` (or `--demos outdir` for every demo) renders a song offline to a 32-bit float WAV that comes out the same on every run (the few dice rolls are seeded), with a `.json` beside it listing the sample rate, length, peak, a checksum and the node types the song uses. The C++ engine in `wax-core` is checked against these.
- **Node Sequencer songs are no longer silent in the offline tools.** The Wax tools (`wax_render`, `wax_analyse`) never told their engine about the Node Sequencer graph or the meta machines' targets, so mosh, vocoder, weights and interstellar-nodes rendered as silence and nodes and voicing lost their sequenced parts. The page and the tools now share one module for this (`src/nodeseq/resolve.js`).

## 771 · 2026-11-13

- **Lone carries no DC offset.** A narrow pulse or the wave folder left a constant that moved with the pulse width and pushed the mix off centre; a 10 Hz high-pass now sits before the filter.

## 770 · 2026-11-13

- **The wavetable position no longer clicks when it jumps.** A new `smooth` parameter (10 ms by default) slews the position (or the A/B mix) towards its new value instead of stepping it, on the Wavetable node and on Lone. Set it to 0 for the old instant behaviour, higher for a slower glide between waves.

## 769 · 2026-11-13

- **Lone, a lead synth in one node, mono or poly.** Saw, pulse with pulse-width modulation (by hand, LFO or envelope), a sub oscillator, noise and the Braids wavetable beside them, with its position set by hand, swept by its own envelope, moved by the LFO or written from a pattern column. Hard sync, a wave folder, the ladder low-pass with key tracking, an LFO with a fade-in delay, glide, slide and legato. The Lone machine starts with one voice (a mono lead); raise Voices for chords. The node is also in the Synths menu to build your own.

## 768 · 2026-11-13

- **The pattern view's tick column starts to the right of the scope strip.** The strip no longer covers the row numbers: the sequence view has its own gutter at the left for it.

## 767 · 2026-11-13

- **The sampler's playhead moves with the keys.** After a click on the waveform (or with the mouse over it), Left and Right move the playhead one frame, Shift moves it one pixel of the view, and Home and End put it at the very start or the very end, so it can be placed sample-accurately. The waveform scrolls to follow it when zoomed in, and Space plays from the playhead as before. The arrows go back to the sample screen's own fields once you press anywhere else.

## 766 · 2026-11-13

- **A scope overlay for the pattern view.** One big oscilloscope of the master output laid over the whole pattern view, switched on and off from a strip of icons at the view's left edge (like the graph's strip) or with Ctrl+Alt+L. The strip shows everything: the on/off switch, three looks (trace: left in orange and right in blue, locked to a rising zero crossing so a steady note stands still; phosphor: with a slow glow; XY: left against right) and two sliders, strength and window (8 to 58 ms across). Clicks and keys go straight through to the pattern editor, and it costs nothing while off: nothing is drawn and the audio thread does not fill the ring. The settings are in Config (Scope overlay), off to start with.

## 765 · 2026-11-13

- **Punch on the spectral panner.** A new `punch` slider (0 is off, and off is the default, so songs sound as before) pulls the stereo image back to the centre while an attack goes by, and `punchTime` (5 to 200 ms) sets how long it takes to open again. A kick whose pitch sweeps down through the panned bands used to split its click between left and right and sound crunchy: measured on a sweeping kick, the side level in the first 100 ms falls from about 0.2 to near 0 with punch at full. The attack is found by a fast and a slow level follower, with no added latency, and the image moves at once at the hit and then eases open.

## 764 · 2026-11-13

- **Khufu: a string machine.** A new machine (Shift+I, synths, analogue): the `khufu` voice, the voices, then one `ensemble` for the whole chord, with 8 voices. The voice has three sawtooth registers an octave apart (`low`, `mid`, `high`), cut from one phase the way a divide-down organ makes its octaves, so they never drift; a low cut, a gentle low-pass (`tone`), a built-in vibrato, and a drawn amplitude envelope with a sustain knot that starts as a slow rise and a long release. Its panel shows the registers, each one and the sum, beside the amplitude drawing.
- **Ensemble, the block, is an effect of its own** (Effects, Modulation): three short delays, each moved by a slow and a fast wobble at once and each a third of a turn behind the last, spread between the speakers. `slow`, `fast`, `depth`, `shimmer`, `width`, `tone`, `mix`. It works on anything; its panel draws the three delay lengths over four seconds.

## 763 · 2026-11-13

- **Rotary: a rotating speaker cabinet** (Effects, Modulation). The top of the sound goes to a spinning horn and the bottom to a drum spinning the other way, heard by two microphones: the pitch, the loudness and the horn's tone wobble with each turn, differently in each ear. `speed` is the switch (stop, slow, fast), and the rotors glide to a new speed as the real ones do, the horn in about a second and the drum in several, so writing `speed` in a pattern plays the swell. Also `slow` and `fast` (Hz), `inertia`, `drive`, `doppler`, `tremolo`, `spread` (how far apart the microphones stand; 0 is mono), `balance`, `cross` and `mix`.
- **Its panel** shows the two rotors from above, turning and gliding by the same rule as the sound, with the microphones, and the switch as three words to click.

## 762 · 2026-11-13

- **Compass: a vector synth with wave sequencing.** A new machine (Shift+I, synths, digital) and node. Four lanes, A B C and D, sit at the points of a diamond; a position on the diamond says how much of each is heard, and a path you draw moves it after each note starts (once, loop, or back and forth, one trip in `pathms`). Each lane is a wave sequence: a row of up to 16 steps, each a wave from a bank of 256 held for a number of song ticks, with its own crossfade, pitch and level. One step is a plain oscillator; lanes of different lengths drift against each other. `x` and `y` shift the mix and can be written from a pattern. A resonant low-pass with its own drawn envelope, a drawn amplitude envelope with a sustain knot, detune and stereo width. It starts plain: a sine, a saw, a square and a triangle, and a tour of the four points. The waves are band-limited per pitch, so high notes stay clean; a voice costs less than a Cardinal voice.
- **Its panel**, in one row: the diamond (click adds a point, drag moves it, right-click removes it, drag the marks on the time bar to share out the time, drag the + to shift the path), the four wave sequences on one tick scale (click a step, drag it up or down for another wave, drag its right edge for its length, and drag the numbers under the rows for wave, length, fade, pitch and level), then the amplitude and filter drawings. Mouse only: the piano keys keep playing.
- **The blocks, as nodes of their own:** `waveseq` (one wave sequence as an oscillator), `vecmix` (four inputs mixed by a position on the diamond, with x and y inputs) and `vecpath` (the drawn path as two control outputs, x and y).
- For the code: `bezierenv.js` plays a drawn envelope from notes (sustain knot, release, click-free retrigger) so other synths can take drawings in place of an ADSR; `wavebank.js` holds the band-limited waves; `dragnumber.js` is a number you drag.

## 761 · 2026-11-13

- **Open a song from a gist, by id.** `?gist=ID` in the address opens the first .wax file of a public gist (add `&file=NAME` to pick another); `?src=URL` opens a link to any .wax file that allows other sites to read it (raw.githubusercontent.com and the like). File, **Open from link...** takes the same things typed or pasted: a bare gist id, a gist address, or a file link. No sign-in is needed for public gists. A gist that is not a Wax project, a missing gist and a rate-limited GitHub each give a short message, and the song you had stays open.

## 760 · 2026-11-13

- **Carve: a spectral mixer stage for mastering.** A Carve block at the left of the mixer (the dB scale and the strips moved right to make room). Where lanes overlap in a band of the spectrum, the loudest keeps its level and the quieter ones dip, so they stop masking each other. Amt is how strongly, Depth the most any lane is dipped (dB), Focus how narrow the bands are (an octave to a sixth). A **lead** button on each strip means that lane is never dipped, the others give way to it. It works in a 4096-sample window, so it adds about 85 ms of delay while on (the exported audio is trimmed for it) and costs nothing when off, which is the default. The signal path is lanes, carve, sum, master effects, master volume, limiter. The switch and the three settings are Master-lane columns (Crv, CAmt, CDep, CFoc), so they can be automated. The mixer dock starts a little taller to fit the extra button.

## 759 · 2026-11-13

- **The graph's toolbar strip is centred on the graph's height**, and hides itself when there is no room: the graph is lower than the strip, or the strip would sit over the exposed-parameters dock or the parameter panel. It comes back when there is room again.

## 758 · 2026-11-13

- **A toolbar strip in the instrument graph.** A narrow column of icon switches low on the graph's left edge: grid, snap, dashed control wires, straight short wires, compact nodes, pull out, and hide command parameters (in the parameter view). Each is a setting that already exists in Config and stays in step with it. Hover a button for its name, whether it is on, and what it does. It is mouse-only and never takes the keyboard from the graph.

## 757 · 2026-11-13

- **The empty part of a parameter slider has a faint background** (7% of the text colour, the theme token `--slider-rest`), so you can see how far a slider goes when it is not at full.

## 756 · 2026-11-13

- **The parameter sliders have no hairline under them.** Only the filled part and the position mark show the range.

## 755 · 2026-11-13

- **Pogue: the Pattern picture is the last one in the panel**, after Feedback, instead of sitting next to the voices.

## 754 · 2026-11-13

- **Pogue: the onset detector is drawn over the voices.** With onset above 0 the voices picture also shows the detector (the level ratio, faint), the sensitivity line (drag it, it is the onset slider) and a line through the picture at every hit or step in pitch, so you see where the voices were moved; with onset at 0 none of that shows. Pattern steps that fired show as lines too. The old Triggers picture is now a small Pattern picture holding just the steps.

## 753 · 2026-11-13

- **Pogue: the voices can move on a hit, a pitch step or a pattern.** New settings: *onset* (0 is the random timer as before; above 0 the timer stops and a new random target is picked when the sound has a transient or an abrupt change of pitch, the value being the sensitivity), *pattern* with *patlen* and *patrate* (a row of up to 16 steps on the song's grid, in ticks; a 1 fires; it also stops the timer, and can run together with onset), *moves* (what a fire does: new targets, a jump of each voice's sine to a random phase, or both) and *lookahead* (live: no delay, the move follows the hit by a fraction of a ms and a pitch step by a few periods; aligned: the sound is held back 10 ms, reported as latency, so the move lands on the hit). The panel has a new Triggers picture: the detector over the last seconds, the sensitivity line (drag it, it is the onset slider), a mark for each hit, pitch step and pattern step, and the pattern's steps, which you click on and off.

## 752 · 2026-11-13

- **The pattern window has its own colours, from the A/B mock-up.** Slate panel, thin dividing line between A and B, dim titles and gutter, orange for the active A/B button, green for notes that differ in B and rose for the ones that are gone. A dark and a light version, chosen by the page's theme.

## 751 · 2026-11-12

- **The Master graph starts with a bus-in node (unconnected), and the tempo node `m` is hidden.** Wire bus-in through effects into out to use it. BPM, swing, TPB, volume and the limiter are still the Master lane's columns and the exposed panel. A project that has no bus-in in its master gets one when it opens (leave it unwired and nothing changes; delete it and it returns next time).

## 750 · 2026-11-12

- **The master's Mix node is called bus-in.** It is the name you see in the menu and on the node (it was `busin`); projects saved with build 748 are converted when they open.

## 749 · 2026-11-12

- **Groove starts at zero.** Every part (warp, wear, tracing, dust, scratch, pops, surface, rumble) defaults to 0, so a new Groove node passes the sound through untouched until you turn something up.

## 748 · 2026-11-12

- **Effects on the master, before the limiter.** The Master machine's graph can be edited now: the new row *master effects* at the end of the Machines list opens it. A **Mix** node (Routing) is the sound of the whole song so far; wire it through any effects into the Out node and the result replaces the mix, and then the master volume and the limiter act on it. Nothing wired into Out: the mix passes through as before, so old songs sound the same. The Master runs after every machine, never sleeps, and its effects take no part in delay compensation. Exposed parameters of its nodes become columns in the Master lane like the others.

## 747 · 2026-11-12

- **New effect: Groove (what playing a record does to a sound).** One node (Distortion group) with a level for every part, and a part at zero is not worked out at all: *warp* (the pitch drifts once a turn, at 33, 45 or 78 rpm, with a smaller swing twice a turn), *wear* (the highs go and the bass of the stereo difference is taken out), *tracing* (a soft, lopsided stylus distortion), *dust* (tiny random clicks), *scratch* (bigger ringing clicks) with *stuck* (the chance each comes round again on the next turn, at the same place in the turn), *pops* (loud pops with a thump), *surface* (the hiss of the vinyl) and *rumble* (motor and floor), then *mix*. *Quality* has a simulation mode: the stylus runs at four times the sample rate and the clicks are band-limited, which costs a delay of 30 samples (the clean sound is delayed to match, and delay compensation knows).

## 746 · 2026-11-12

- **Randomize has a "Diverge the parameters" mode** (Ctrl+R menu). Parameter cells in the selection that hold a value jump to anywhere in their column's range; notes, commands and empty cells stay as they are. Alt+R rolls it again, from the original values each time, until something clicks, and the rolls are one undo step.

## 745 · 2026-11-12

- **Testing A or B in the pattern window stops the song.** The song's own copy of the pattern kept playing underneath, so A could be heard while trying B. Starting A or B now stops the song (the status line says so), and starting the song ends the A/B loop.

## 744 · 2026-11-12

- **The pattern window has a B side to try chords on.** Compare (key C) makes B, a scratch copy of the pattern that is not part of the song. A and B play on their own in a loop through the pattern's instrument (A and B keys, Tab flips between them in the same place, Space stops). B can be changed while it plays: arrows move, + and - a semitone, ] and [ an octave, and with Alt the whole row moves together (a chord). Cells that differ are marked, green in B and red in A. Reset B (R) makes it A again so you can diverge afresh; Enter keeps B over A, Shift+Enter keeps it as a new pattern in the list, Delete drops it. The A pane is still read-only.

## 743 · 2026-11-12

- **The live picture can be parked at the bottom left.** A new button on the picture (the two arrows, beside the pop-out button) swaps it between bottom right and bottom left, and the choice is remembered (Config, Visual: "Picture: parked bottom left").

## 742 · 2026-11-12

- **The live picture is drawn above the arrangement's overview strip.** The strip (z-index 5) covered the picture (3) at the right edge, so its corner buttons could not be clicked.

## 741 · 2026-11-12

- **The build is shown again.** The label script stopped at a splash element that build 725 removed, so the window title lost its build number and nothing else was updated. The splash now shows "build NNN · sha" small at the bottom right, the build number sits under the logo in the rail (hover for the commit and date), and the footer label and window title work as before.

## 740 · 2026-11-12

- **The floating parameter panel is drawn above the arrangement's pattern minimaps.** The minimap's picture (z-index 1) covered the panel, which had none, so the buttons at its top right could not be clicked.

## 739 · 2026-11-12

- **The picture window's parameter rows use the regular parameter view's small monospace text** (11px), instead of the window's unset default font.

## 738 · 2026-11-12

- **The picture window's parameter rows fill the window's width** and follow it when the window is resized (the parameter view's own remembered width no longer applies there).

## 737 · 2026-11-12

- **The picture window's Parameters tab shows the whole graph.** The map of the machine is scaled to fit the strip with a margin all round (it was a 1:1 crop around the current node), and the strip is a little taller. Clicking a node on the map now goes to it (it never did: a local helper shadowed the hit test).
- **Expose, port and width switches are always shown in that window**, on every row, and work for any machine in the window, not only the one open in the graph.

## 736 · 2026-11-12

- **The pattern window opens on the pattern you are looking at, and picks others itself.** Ctrl+Alt+W (or the "Pattern window" button, or "Show in a pattern window" in the arrangement's right-click menu) shows the pattern under the cursor, in whichever editor you are in. Inside the window, the title button (or the I key) opens the Instruments → Patterns menu to move to another instrument or pattern.

## 735 · 2026-11-12

- **A pattern can be shown in a window of its own.** Pattern options has a "Pattern window…" button that opens an Instruments → Patterns menu (every instrument with its patterns); picking one opens a read-only window with that pattern's rows, drawn like the main grid, with empty columns hidden and the playing row marked. One pattern at a time: picking another moves the same window.

## 734 · 2026-11-12

- **The node panel's strip has its scroll bar on top.** The sideways scroll bar of the views strip (build 733) sat at the bottom, often off the screen. It is now a thin bar above the strip, drawn only while something is cut off: drag the thumb, click the track to bring that spot to the middle, or use the wheel or a trackpad on the strip as before. The native bar at the bottom is hidden.

## 733 · 2026-11-12

- **One layout rule for node panels: the views sit side by side in a strip that scrolls sideways.** The pictures and editors of a node (the drum's pitch and volume curves, the pulsar's pulse train and drawings, the filter and chorus panels, and so on) used to stack down the page. Now they go in one row, in a fixed order, and when they are wider than the panel the row gets its own scroll bar, as a chain of devices does in a DAW. The rows of controls (listens to, presets, notes) stay one to a line above it. A panel made of several parts lays its parts along the strip the same way; the DX bank keeps the whole width and wraps itself as before. Any new picture follows the rule by being one more view (`sub(...)` in the node panel code, `.subui` in the page styles).
- **Pogue's panel is four pictures in a row** (the voices, the filters, saturation and bits, the feedback) instead of one tall one, so it follows the rule too.

## 732 · 2026-11-12

- **Pogue has a panel.** The top half shows the voices themselves: where each one reads the delay line, over the last six seconds, between the shortest and the longest delay (the node reports its real voice positions while the panel is open, so the wobble you see is the wobble you hear). In wide mode the right side's voices are drawn thinner and dashed. The two edges of the delay band can be dragged. Below are three pictures of the wet path: the high-pass and low-pass it goes through (drag either cut-off), the curve saturation and the bit reduction make from what goes in to what comes out (a staircase when degrade is up), and the feedback to its own side and across (arrow thickness is the amount, dashed red is inverted). A line under it sums up the settings.

## 731 · 2026-11-12

- **Keyjazz works whichever node is selected.** The piano keys used to play only while a generator node (oscillator, sampler, synth) was selected, so tweaking a filter or an effect meant clicking back to the synth to hear the change. Now they play the instrument with any node selected, or none, as long as the instrument has a generator. Typing into the box for a value still keeps the keys, and so do the other text fields. The same holds if the focus is on a control in one of the parameter panels (the node's, the exposed one, the floating ones). Smoke test updated.

## 730 · 2026-11-12

- **FilterPro has a panel.** It shows the sound going into the filter (grey), the sound coming out (orange) and the filter's own curve (green) on one frequency axis from 20 Hz to 20 kHz, with the curve's scale (+24 to -36 dB, 0 dB dashed). The curve is drawn from the real filter maths and moves with every setting; a line under the picture names the voicing, where it has fallen 3 dB and its highest point. The cutoff has a dot to drag (along for the cutoff, up and down for the resonance). The vowel voicing marks its three formants in Hz, and the combs mark their teeth at the whole multiples of the cutoff. The spectra are live while the panel is open and cost nothing when it is not. Drive, bias and the cutoff input are not part of the curve.
- **The vowel voicing no longer drifts.** Its three band filters left out a term in one of their states, so that state only integrated, and the output carried a slow wobble several times louder than the filtered sound. Now it is a plain band filter. The vowel sound itself is cleaner and quieter between the formants. Smoke test added: the drawn curve is checked against the real filter in eleven voicings.

## 729 · 2026-11-12

- **Low Pulsar notes keep their release tail.** A pulse train is silent between its pulses, and at a low pitch those gaps are long. The runtime counts three silent blocks as a finished released voice, so a low note was stopped part-way through its release. A node can now report that it is still busy (the pulsar does while its envelope runs), and the voice ends only after that. Smoke test added.

## 728 · 2026-11-12

- **The Pulsar synth can be added from the Shift+I menu.** Build 706 added the Pulsar node but not the ready-made instrument, so the menu (and the "new instrument" lists) had nothing to offer. It is now under synths, digital: a pulsar synth with a voices node and an Out, six voices and two note columns, with Formant, Track, Mask and Scatter exposed, and commands for formant, track, wave, mask, jitter, scatter, glide and sweep. A smoke test now checks that every synth kind has a place in the machine tree, so one cannot be left out again.

## 727 · 2026-11-12

- **Mixer meters go grey when the lane is not in the mix.** A channel whose Mix button is off does not reach the output (only sidechain nodes hear it), so its level meter is drawn grey, and its clip dot stays off, instead of the green-to-red meter. The level still moves, so you can see what the lane is doing; turning Mix back on brings the colours back.

## 726 · 2026-11-12

- **Click a note in the pattern roll to put the pattern editor's cursor on it.** The cursor goes to the note's row and note column, in the editor and the arrangement, whether or not Edit mode is on. Clicking a row number in the roll's left margin moves the cursor to that row in the column it is already in. In Edit mode a note you drag takes the cursor with it.

## 725 · 2026-11-12

- **A plain first screen that starts the app by itself.** The first screen is now the Wax logo on the theme's own background with a thin loader bar along the bottom. There is nothing to click: the engine starts as soon as the screen has been painted, the bar fills as the steps finish, and after about a second the screen fades and the app is there. The effects (reaction diffusion, plasma, the blob and the turning wireframe logo) and the "First screen look" setting are gone; the "First screen" switch in Config still turns the whole screen off. A browser keeps audio suspended until the page has had a click or a key press, so when the app opens without one, the status line says "Click anywhere or press a key to switch the sound on", and the first click or key does it. If the start-up fails, the reason is shown under the logo and a click tries again.

## 724 · 2026-11-12

- **The blob's background is the complement of the blob.** The gradient behind the blob is now worked out from the blob's own colour: the hue opposite it on the colour wheel, as a bright foot, a deep top and a pale wash. A yellow blob sits on blue, a cyan blob on red. (The smoke test checks that the two are always opposite and that the background never lands in the purples.)

## 723 · 2026-11-12

- **No purples or pinks on the first screen.** The random colours for the reaction-diffusion and plasma looks now come from the colour wheel with the purple and pink band taken out (reds, oranges, yellows, greens, cyans and blues remain), whichever scheme is drawn. The blob's colours can no longer turn pink or purple either: it now comes in a few yellow-and-blue, or blue-and-orange, colourways (its turns were measured on its own colours, and the smoke test checks that none of them lands in the purples).

## 722 · 2026-11-12

- **A new first screen: two new looks, and new colours on every start.** Besides the translucent blob and the turning logo, the first screen can now grow a reaction-diffusion pattern (coral, labyrinth or worms, already grown when it opens; drag on the card to seed new growth) or flow as domain-warped plasma. Every start draws a fresh random set of colours from a few colour schemes, always a dark or a light ground with a matching pattern, highlight and accent, and the wordmark, prompt and start-up lines take colours that read on it. The blob's colours turn round the wheel by a random angle, so the old teal is gone. Config "First screen look" has a new default, "one of the three at random", and each look can also be chosen on its own. A look the browser cannot draw (these need WebGL, the reaction one also float textures) gives way to a simpler one, and in the end to the logo.

## 721 · 2026-11-12

- **The mixer's button column sits 5 px clear of the dB tick marks.** Each channel strip is 5 px wider (73 px) so the readout and the M, S, test and mix buttons keep their full width.

## 720 · 2026-11-12

- **The pattern roll has an edit mode.** An "Edit" switch in the roll's top bar, off by default and remembered. While it is off, nothing you do in the roll changes the pattern: clicks, drags, right-clicks and the Delete and undo keys do nothing, and the "New note" box is greyed out. Scrolling, the minimap and Space (play and stop) still work. Turn it on to add, move, stretch and delete notes.

## 719 · 2026-11-12

- **The pattern roll can edit notes.** Click on empty space to add a note (a "New note … rows" box in the roll's top bar sets its length, 4 by default; keep the button down and drag to stretch it as you place it). Drag a note to move it in time and pitch, or drag its bottom edge to change its length. Drag a velocity dot to change the velocity. Right-click a note, or select it and press Delete, to remove it. Ctrl+Z and Ctrl+Y undo and redo, and Space plays and stops. Every change is written into the pattern's own cells, as the pattern editor would write them, so it is one undo step per drag, in the same undo list. A note's length is real pattern data: it lasts until the next cell in its column that is not blank, so a later note interrupts it, and a `===` is only written where the cell is blank. A new note goes in the first note column free on that row. Notes sound while you place and move them (when Note preview is on).

## 718 · 2026-11-12

- **The pattern roll shows the playhead.** While the song plays, the playing row is a green line in the roll (and in its minimap), apart from the red cursor line. With Follow mode on the roll scrolls to keep it in view.

## 717 · 2026-11-12

- **A pattern roll window.** Pattern view options has a new "Pattern roll…" button that opens the notes of the pattern under the cursor as a piano roll in a window of its own, turned on its side so its rows run down like the tracker's and line up with them. Pitch runs across (black keys shaded, an octave line at each C), each note column has its own colour, and a note's brightness follows its velocity. A chord's name stands beside the row where it begins, worked out from the notes sounding together. A "Volume" switch shows each note's velocity as a stalk in a lane on the right. A minimap down the edge shows the whole pattern with the part on screen boxed: click or drag in it to scroll, or use the wheel. The red line is the cursor row and the roll follows it. It only reads for now.

## 716 · 2026-11-12

- **The arrangement's last row no longer flickers while the mixer is dragged.** The number of rows that fit was worked out by counting the arrangement's elements, which gave a different answer depending on the last draw, so while the dock moved up the row count flipped between two values at every step and the last row came and went. It is measured now: draw, look at where the last row ends, add or take away what is over or missing. The count changes only once per row of travel and a row never sits under the dock.

## 715 · 2026-11-12

- **No more scrollbars flashing in the arrangement while the mixer is dragged.** Between one row count and the next the arrangement was a few pixels too tall for its box, so a vertical scrollbar appeared; it took 15 px of width, which made the lanes overflow sideways and brought a horizontal one, until the next row fell into place. The arrangement has no vertical scrollbar any more (its rows are fitted to the height), and after fitting it checks that everything drawn is really shown.

## 714 · 2026-11-12

- **The arrangement shows rows all the way down.** The number of rows that fit was taken off by every extra element in the arrangement, including the ones laid over it (the loop lines and the automation curves), which take no room; with three of those, three rows were missing at the bottom, a strip with the curve drawn across it and no pattern data. Only the lines that really take room are counted now.

## 713 · 2026-11-12

- **The mixer buttons are fully opaque.** Their outline was a see-through mix, so the scale's dotted lines showed through; it is now a solid colour.

## 712 · 2026-11-12

- **Narrower mixer channels, buttons stacked.** A strip is about half as wide (68 px instead of 120): the dB figure and the M, S, test and mix buttons sit in one column beside the fader, so more lanes fit on screen. The readout shows the figure alone; hover it for the full text, and the test button shows when it is a test gain.

## 711 · 2026-11-12

- **A new look for the mixer.** Each lane has a well that its level fills with a gradient fixed to the scale (green, then amber, then red as the level nears the top), a red dot above it at 0 dB or over, and the fader as a short bar across it. A dB scale runs down the left of the mixer (+6, 0, -6, -12, -24), with short ticks beside every well and a faint dotted line across each strip at the numbered values. The fader and the level now share one dB scale, -30 to +6 (before, the fader was linear in gain up to 1.5); saved gains are unchanged, only where they sit on the track.

## 710 · 2026-11-12

- **The mixer dock sits beside the browser panel, not under it.** Dragging the mixer up no longer shortens the browser (Patterns / Machines / Samples): it keeps its full height down to the status bar (or the meter band) and the mixer runs along the bottom of the main area only.

## 709 · 2026-11-12

- **The pattern editor and the arrangement follow the mixer dock and the meter band.** The rows shown were fitted only when the window or the status bar changed, so opening, closing or resizing the mixer left the grid either hidden under it or stopping short with a gap; they are now fitted again whenever the bottom bands change, and the meter band is counted too. The slack under the pattern grid is down from 8 px to 2 px, so what is left is under one row.

## 708 · 2026-11-12

- **One monospace font stack.** The chord view asked for `var(--mono)`, which was never defined, so its text fell back to the browser's plain `monospace` (a different face, and a different default size) while everything else used `ui-monospace, Consolas, monospace`. `--mono` is now defined as that stack.

## 707 · 2026-11-11

- **The sympathy panel shows the panning as a sum.** Under the strings, two bars (left above right) are built from one segment per string, as long as that string rings times how much of it goes to that side and coloured by pitch like the glow. A bar longer than the other is where the sound leans. The node reports each string's left and right gain with its energy.

## 706 · 2026-11-11

- **Pulsar synthesis.** A new **Pulsar** synth (Sources > Synths) fires a short burst of waveform, the pulsaret, at the note's pitch while a separate *formant* sets how fast each burst plays, so pitch and colour are independent. Waves: sine, half sine, triangle, saw, square, noise. The shape of every burst is a **drawn Bezier window**, and a second drawing sweeps the formant after each note starts. *mask* drops pulsarets at random, *jitter* moves their times, *scatter* throws each one to a random place in the stereo field. The panel shows the pulse train as it will sound (with the masked bursts faint), the drawings under it.
- **Pulse train**, the same oscillator as a building block (Sources > Basic): `fm` and `form` inputs in octaves, stereo out, with the same window drawing.
- **Drawn envelopes and the oscillator's wave** darken their accent colour on light themes, so the yellow no longer washes out on bright.

## 705 · 2026-11-11

- **The scope eye sits right beside the node name.** It was placed by a 10 px letter width and baseline while the name is 11 px, so it floated too far away and too low; it is now measured from the name's own font, with its cornea level with the middle of the lowercase letters.

## 704 · 2026-11-11

- **The machine list in the browser uses the same small monospace font** as the rest of the browser (it had fallen back to the page's large body font when the list moved out of its old side panel).

## 703 · 2026-11-11

- **The picture's window has two tabs: Picture and Parameters.** The floating window of the live picture (the button on the picture) now opens with a tab bar. *Parameters* is for tweaking a sound while watching the picture: the sliders of one node with every feature of the main parameter view, ◂ ▸ steppers for the node (Alt+Left/Right) and the machine (Alt+Up/Down), and above them a cropped map of the machine's graph with the current node lit (click a node on it to go there). It opens on the node selected in the graph. (`src/ui/picturewindow.js`; `nodePanel`, `drawMap` in the patcher)
- **The scope eye** is drawn with its cornea as the origin, level with the middle of the lowercase letters of the node name beside it.

## 702 · 2026-11-11

- **The eye sits after the node's name** instead of under the tile, so the area below a node stays free (for the parameter-port strip, and for wires).
- **Swapping a node's type drops what no longer exists.** Exposed parameters and commands that point at a parameter the new type does not have are removed at once, as they already are when a node is deleted.

## 701 · 2026-11-11

- **The ladder filter has a `phase` parameter.** It shifts the built-in LFO within its cycle (shown as a percentage of a turn): start a sweep at the top or the bottom, or offset one ladder's sweep against another's. At 0 nothing changes. It is the last parameter, so saved projects and pattern columns keep their meaning.

## 700 · 2026-11-11

- **Space plays from the playhead.** On the Sample screen Space (over the waveform, or with the screen focused) starts the sample at the pink playhead instead of at the beginning; with the playhead at 0 nothing changes. Alt+Space or Ctrl+Space still play from the slice marker.

## 699 · 2026-11-11

- **Copy, cut and paste inside the sample screen, with a playhead you can place.** Click the waveform and a pink playhead line goes there (a drag still selects). Ctrl+C copies the selection, Ctrl+X cuts it, Ctrl+V pastes it at the playhead and makes room for it (loops, the sustain loop and slice markers after it move along; a loop around it gets longer), Ctrl+Shift+V pastes over what is there. The pasted part is selected and the playhead sits at its end, so another Ctrl+V continues from there. The clipboard stays when you pick another sample, so you can paste between samples; a mono clip fills both sides of a stereo sample and a stereo clip is mixed down for a mono one. All of it is on the waveform's right-click menu too (with "Put the playhead here") and is undoable. (`TOOLS.paste`, `copyRange` in `sampleedit.js`)

## 698 · 2026-11-11

- **Sympathetic strings sit by distance from the played note, not by pitch.** The string on the note itself is in the middle; the octave, the twelfth and the neighbours move out, taking turns left and right, and ringing strings glide to their new place when a new note is played. `width` is how far the furthest ones go, and now starts at 0.25 (a subtle, piano-like spread; it was 0.7): turn it up to 1 for a wide, fat synth sound.
- **Parameter ports under the tile.** In the compact node look the parameter inputs (the `@` ports a node was given) hang as a strip of small dots below the tile, in the parameter colour, and move with it; they are no longer part of the tile's face.
- **Port tips.** Rest the mouse on any port for half a second and a small tip names it: the port, whether it is an input or output, and what it carries.

## 697 · 2026-11-11

- **Log time for the envelope editors.** Every Bezier envelope editor (Env2, the drum and hat envelopes) has a *time: linear / log* button. Log gives the start of the drawing most of the room, so a transient is easy to shape, and the ruler's round times (1, 2, 5, 10, 20 … ms) bunch up towards the tail; dragging, snapping, inserting and the arrow keys all follow what is drawn. Only the view changes, never the envelope. The choice is remembered.

## 696 · 2026-11-11

- **`?` lists the commands in effect.** With the cursor in a Cmd column, `?` (Shift+/) opens a small list of the commands that are on at that row and not at their default, with their current values: what the column has written from the top of the song down to the cursor, less what a reset (A0–AF) has put back. Any key closes it. (Save/load commands and preset recalls are not followed.)

## 695 · 2026-11-11

- **DX7 randomise keeps a history.** The voice before the first roll and the last five random voices are kept; the ◂ ▸ buttons beside *randomise* step back and forward through them (the tag shows where you are). Switching to another voice slot starts a fresh history.

## 694 · 2026-11-11

- **Speed field on the Sample screen.** The sample's rate (Hz) now has its own field under the name, as in Impulse Tracker: Tab to it, type an exact rate, or step it with Left/Right (or + and -): 1 Hz, Shift 100, Ctrl 1000. The engine is told, so the pitch and length follow at once.

## 693 · 2026-11-11

- **The follow panel can pop out too.** The floating parameter window (Ctrl+Alt+P) gets the same pop-out button as a pinned panel: its rows are drawn in a window of its own and keep following the machine under the cursor (the window's title shows which); closing the window brings the panel back, and switching the floating window off closes it.
- **Pop-out windows are no longer indented:** the window copied the page's padding for the rail and browser.

## 692 · 2026-11-11

- **Pattern view options in the browser.** On the Pattern screen the area under the browser list now holds the switches that needed a shortcut or a trip to Config: follow the playing row, note preview, tint patterns by colour, hide the empty columns of the cursor's lane, and the text size (smaller, bigger, reset). They are the same settings as before and stay in step with the keys and the Config panel; a click gives the keyboard back to the grid. (`src/ui/patternoptions.js`)
- **Manual:** Ctrl+K is the pattern colour and Ctrl+R the randomize menu (the first draft had them mixed up); Left and Right move one character at a time by default.

## 691 · 2026-11-11

- **Compact node look: ports at half the radius,** drawn as plain dots in their signal colour (no dark ring). Grabbing one still has the same reach as before.

## 690 · 2026-11-11

- **Thinner wires in the compact node look:** a wire is about two thirds of its old weight (stereo, chosen and hovered wires keep their order of weight).

## 689 · 2026-11-11

- **Compact node tiles are now the default** (Config, Graph: Node look; classic is still there). Existing saved settings keep whatever they had chosen.

## 688 · 2026-11-11

- **Compact node tiles (Config, Graph: Node look).** An opt-in look for the instrument graph, off by default while you compare: tiles keep their shapes (rounded sources, boxes, the voices circle, the output cone) but are smaller and flat, with no outline until a node is chosen. A lone input or output has no label, left and right read L and R, a tile with no labels is only as wide as its picture, and the picture moves against the output socket when only the inputs are named. The arithmetic lives in `src/graph/tilelayout.js`.

## 687 · 2026-11-11

- **The manual, first draft.** Ten chapters as numbered Markdown files in `docs/manual/` (Tweak by ear, Your first sound, The four screens, Patterns, The song, Instruments, Samples, Files, Keys, Rules of thumb), plus a front page.
  - **In Wax:** a book button at the foot of the left rail, or Ctrl+Alt+B, opens a reader with the chapter list on the left; it remembers the chapter you were on. The chapters are published with the app.
  - **On paper:** `node scripts/manual.mjs` writes `docs/manual/index.json` and `docs/manual/booklet.html`, the whole manual set as an A5 booklet with a cover, contents and page numbers (print it from the browser, or save it as a PDF). `npm test` fails when either is out of date.
  - The Markdown renderer now handles tables.

## 686 · 2026-11-11

- **One look for every slider.** A hairline track, a faint fill up to the value, and one thin accent bar at the value: the parameter bars, the mixer faders and every plain range slider (shader knobs, curve popup, sample and roll controls, quick config) now share it, instead of five different styles (bevelled black bar, outlined fill, hairline with a dot, native accent, framed fader). The tokens are `--slider-line`, `--slider-fill`, `--slider-mark-w`; the mixer's meter and test colours use `--ok` and `--warn`.

## 685 · 2026-11-11

- **Parameter panels open at most half the window wide.** The docked panel (Instrument view) and the floating ones cut a remembered or default width back to half the window on opening; dragging can still make them wider. Floating panels are at most half the window tall and scroll when their parameters are longer.

## 684 · 2026-11-11

- **The look pass.** One look for controls, without changing how anything works:
  - **Plain buttons are flat text:** no border or fill, a faint fill on hover, and "on" is the accent colour with a thin accent underline. Fields and selects get a faint fill and an underline. One stylesheet (`src/ui/kit/controls.css`) is the base; the option panels in the Instrument and Sample views no longer carry their own grey button styles.
  - **State colours are tokens:** `--rec` (red), `--warn` (amber), `--info` (blue) and `--on-state` (text on those fills) replace 79 hardcoded colours, so themes can restyle them.
  - **One slider drag:** parameter bars and mixer faders share `src/ui/kit/slider.js` (jump on press, drag, double-click reset).

## 683 · 2026-11-11

- **The new frame (the `ui-frame` branch is now master).** One frame for every view:
  - **Views and keys:** F1 Song (the arrangement; the app opens on it), F2 Pattern, F3 Instrument, F4 Sample, and the left-rail buttons follow the same order. Node help in the Instrument view moves to Shift+F1 (plain F1 is Song everywhere).
  - **Browser:** a collapsible panel down the left of every view (Alt+B, or the button on the status bar; drag its right edge, in past 90 px closes it). Tabs: Patterns, Machines, Samples. Under the list, split off by a drag bar (half and half to start), sit the options of the view: the instrument options in Instrument, the lane controls in Song, Record/Browse in Sample. The pattern list, the machine list and the sample list are the real ones, moved in, so keys and mouse work as before. Song's right column and the Instrument view's left column are gone, so the arrangement and the graph have the whole width.
  - **Mixer:** a dock along the bottom of every view, above the meters, with thin fixed-width strips. Drag its top edge to resize (under 20 px it hides and keeps its old height; double-click for the usual one); the Mixer button moved to the status bar. Mouse only, it never takes the keyboard focus. The strips no longer line up with the lane columns.
  - **Floating parameter panels:** the Ctrl+Alt+P panel now has a pin button that keeps a panel for that machine open until it is closed. Several can be open at once; each remembers its place, and pinned panels come back with the project. A pinned panel can be popped out into a window of its own (the ⇱ button); closing that window brings it back.
  - **Under the hood:** a small shared kit in `src/ui/kit/` (key chords and one table of the global shortcuts, one popup stack with one Escape rule for fourteen popups, splitter, floating panel, pop-out). See `docs/ui-frame.md`.

## 682 · 2026-11-11

- **Fix: `npm test` failed on Windows** ("the demo validates ... C:\\C:\\Users\\..."). The Wax tools test built a file path from a URL's `.pathname`, which is "/C:/..." on Windows; it now uses `fileURLToPath`. (Test only, no change to the app.)

## 681 · 2026-11-07

- **Fix: the graph view's text was soft after the page was zoomed or moved to another screen.** The graph canvas read the screen's pixel density once, when it was made; after a browser zoom (Ctrl +/-) or a move to a screen with another scale, it went on drawing at the old density and the browser stretched the picture, so the node names and port labels were blurred next to the crisp page text. It now checks the density at every draw and redraws at the new one. Also: the backing store is always a whole number of device pixels, and node names and port labels are placed on whole device pixels (a node saved at a fractional position, like 108.07, put its text between two rows of pixels).

## 680 · 2026-11-07

- **The opening song is the newest Plethora** (17): a new Four-pole lane and longer arrangement. (Song data only, no code change.)

## 679 · 2026-11-07

- **Manual: how the voices node splits the signal.** The Voices node's help page and the README now say it: everything before a poly is done per voice, anything after a poly is done on the summed signal (with the tip to put shared effects after it, and per-note effects before it).

## 678 · 2026-11-07

- **Song overview: the shown part has no outline.** The pink outline round the part of the song the editor shows was too loud; the light fill says it well enough, and it is a touch fainter (an eighth). Clicking and dragging work as before.

## 677 · 2026-11-07

- **Fix: the playhead line stops at the song overview.** With the playhead set to a line, it ran on across the overview strip at the right of the sequence editor, on top of the strip's own playhead. It (and the loop lines) now end at the strip's left border. With the strip hidden they run the full width as before.

## 676 · 2026-11-06

- **Fix: a Cardinal machine now sleeps when it is quiet.** The sleep rules listed the Cardinal synth among the machines that can sound on their own, so its lane kept running (about 23 % CPU in the demo song) after the song was paused. It only sounds while a note does (silent with no note and after release), so it is now a note-gated machine like the other synths: it sleeps once its tail has died, and wakes on a note, a parameter change or a message as before.

## 675 · 2026-11-06

- **The opening song is the newest Plethora** (14): the Sympathetic strings now follow the notes in the Oberheim lane, with a longer arrangement and new curves. (Song data only, no code change.)

## 674 · 2026-11-06

- **Fix: Sympathetic strings has a DC blocker.** A string with a low-pass in its loop passes DC with a gain of 1 / (1 - loop gain), which is large for a long ring time, so an offset in the input (or a step) piled up in the strings and sat on the output as a large offset. Each string now has a 2 Hz high pass in its loop, so it has no DC gain; the line is made a touch longer to cancel the pitch shift the blocker would cause, so the strings stay in tune. The dry sound is untouched.

## 673 · 2026-11-06

- **Fix: the piano roll's key strip no longer covers the start of the sample.** While the piano roll is on, the waveform (or spectrogram) now starts just to the right of the key strip instead of underneath it, so the first frames can be seen, clicked and dragged. Selecting, loops, slice markers, panning, zoom and the playhead all use the shifted start. With the roll off nothing changes.

## 672 · 2026-11-06

- **Song overview in the sequence editor.** A strip at the right edge shows the whole song at once, scaled to fit the height of the editor, so it always shows all of the structure and its scale never follows the row zoom. Each lane is a thin column of its patterns in their own colours (a silenced lane faint), the loop is a band, the part of the song the editor shows is a box, and the cursor row and the playhead are lines across. Click to jump there (the box centres on the click), or drag the box to scroll; the cursor stays where it was, as with the wheel. It does not scroll while the editor is following a playing song. It appears when the song is longer than the rows on show; Config, Arrangement, Song overview switches it off.

## 671 · 2026-11-06

- **Shift+L in the sequence editor loops the pattern under the cursor.** The loop is set from the pattern's start to its end; Shift+L again on the same pattern takes the loop away. (L and Ctrl+L still switch the loop on and off.)

## 670 · 2026-11-06

- **The opening song is the newest Plethora**: the arrangement grew, with the woodblock and the hat and meta machine parts, a kaleidoscope on the comb percussion and the woodblock, and the picture drawn as a canvas.

## 669 · 2026-11-06

- **Note pan: a new node** (Effects, Space). Every note gets its own place in the stereo field, chosen from the notes being played, and can swing or circle round the listener. Six styles: keyboard (pitch, low left), fan (the held notes spread in the order played), alternate, random, cluster (by distance from the average of what is held) and mirror. Rotation is in real time: `rate` in Hz (negative reverses), `amp`, a shape (swing, triangle or orbit all the way round), and `spread`, which starts each note's turn a little later so a held chord opens and closes like a fan. The place is an angle round the head, so a note that passes behind gets quieter and duller (`behind`). The panel is the orbit: the listener seen from above with the sounding notes as dots, the field (orange) and the reach of the rotation (pink); drag across it to move the centre. It goes inside the voices.
- Machine voices: a node that runs once per voice now gets a `shared` object, the same for all its voice copies, so it can know what the other voices are doing (Note pan uses it for what is held and what came before).
- **Help pages** (F1) for Note pan and for the five effects of 666 and 668: Reflections, Head pan, Haas widener, Ring mod and Sympathetic strings.

## 668 · 2026-11-06

- **Sympathetic strings: follow notes.** A new `follow` switch (and a button on the panel) tunes the strings to the notes the instrument is playing instead of a chord: for each recent note the nearest piano strings to its first `partials` harmonics (the note, its octave, its twelfth, two octaves ...), newest notes and lowest harmonics first, up to `strings`. A string that is already ringing and still wanted is left alone; released notes stay strung until newer ones crowd them out, like the undamped strings of a piano. The node sits after the voices (outside them) and hears every note once, so a big node like the piano needs no change. The panel shows the strings that are tuned right now, glowing as they ring.

## 667 · 2026-11-06

- **Muted rows are hatched.** A row (or whole lane, Alt+M) that is muted is shown with a faint diagonal hatch across the cell instead of a row of dots: one CSS background instead of a text of glyphs to draw, and it reads as a continuous band.

## 666 · 2026-11-06

Five new effects (a "Space" group in the Effects menu), all cheap and each with its own panel. What the panel draws is the same calculation the node plays.

- **Reflections.** The first echoes of a room you set: width, depth, height and how much the walls absorb. A plan of the room shows the sound (orange) and you (blue) to drag about, and its corner to drag to change the size; under it the echoes in time, leaning left or right by the side they come from. Up to 32 taps of one delay line (image-source method); no tail, so put a reverb after it.
- **Head pan.** Places a sound around the head, not only left to right: the far ear hears it later (from the width of the head), quieter and duller, and a sound from behind loses its top. Drag the dot round the head on the panel; the panel shows time, level and brightness for each ear. Best on headphones.
- **Haas widener.** One side a few milliseconds late: width without an echo (up to about 35 ms). Drag the late pulse for time and level; the panel also shows the comb of notches the two sides make in mono.
- **Ring mod.** A ring modulator whose carrier can follow the pitch of what it hears (times a ratio, plus an offset), so a melody keeps its tune while the sound turns bell-like; fixed it is the classic one. The panel shows the partials, the carrier and the sum (blue) and difference (pink) sidebands, live; drag on it to move the carrier.
- **Sympathetic strings.** Up to 12 tuned strings (a chord from a root note) that ring when the input has a partial of their pitch, like the undamped strings of a piano. Ring time, damping, detune and width; the panel shows each string glowing as it rings.
- **Code boxes:** the status line under the shader and canvas boxes ("The canvas picture is running.") is now the same width as the box.

## 665 · 2026-11-06

- **Kaleidoscope, overtone mode: set how many overtones.** Two settings of their own, `overtones` (0 to 32, how many copies above the source: x2, x3, x4 ...) and `under` (0 to 16, how many below: x1/2, x1/3 ...), and the panel has a minus and a plus beside the overtone button for the number above. `copies` stays for mirror and repeat. (A project that already had the overtone mode on starts with 8 overtones and 2 undertones.)
- **The picture has a close button.** A cross appears in the corner of the live picture (shader or canvas) when the mouse is over it, in its floating window too, and closes the picture; the pop-out button moved one place left to make room.

## 664 · 2026-11-06

- **Kaleidoscope: an Overtone mode.** Besides mirror and repeat (copies a band width apart), a third mode copies every tone in the band to its overtones: x2, x3, x4 ... of its own frequency, and the undertones x1/2, x1/3 ... below, so the copies bunch together going up the way the partials of a note do. `copies` sets how many overtones (and undertones) are made, 0 all that fit. Two new settings belong to it: `stretch` pulls the multiples off the whole numbers, upward (a stiff string, then a bell), and `decay` sets how fast the higher copies get quieter (0.5 is 1/n, the plain overtone series). The panel has an overtone button, marks where each copy puts the band (stronger tint for the louder ones) and names x1/2, source, x2, x3 ... Old projects are unchanged.

## 663 · 2026-11-06

- **Adding an instrument beside a lane (Shift+I in the arrangement) no longer stops the song or sends the cursor back.** Putting the new lane next to the cursor's lane reloaded the whole project, which stopped the sound and put the cursor on row 0 (and a playing song then pulled it to the playing row). Now a playing song carries on, and the cursor stays on its row, on the new lane; if follow was paused because you had moved the cursor, it stays paused. The same goes for "Insert lane" beside a lane.

## 662 · 2026-11-06

- **Code boxes can be widened.** The shader / canvas editor and the script editor have a handle on their right edge: drag it sideways to make the box wider or narrower (it stops at the room there is, and keeps the Knobs panel in view), double-click it to go back to the usual width. The width is remembered for each box.
- **A theme of its own for code boxes.** Config, Look, "Code box theme": the editors (script, shader / canvas, node source, the genexpr editor) and the code in the guides can use any of the colour themes apart from the one the rest of the program uses, for example a dark editor on the bright theme. "Same as the colour theme" is the default and changes nothing.

## 661 · 2026-11-05

- **Canvas pictures.** The live picture can now be drawn with JavaScript on a 2D canvas, Processing style: a `setup()` that runs once and a `draw()` every frame, with variables that stay between frames. In the Shader screen the new **Kind** box switches a picture between Shader and Canvas (each keeps its own text); canvas pictures sit in the same list, are picked by the same Shd column and are saved in the .wax (`js` and `canvas` next to `glsl`).
- What a picture is given: `song` (position in ticks with the fraction), `tick`, `frac`, `beat`, `bar`, `T`, `dt`; `ticked()` (the ticks since the last frame, each with the notes that started on it, none lost on a slow frame); `onNote(lane, fn)`; `hit`, `since`, `pitch`, `vel`, `held`, `hits`, `cell(lane, ahead)` (look into the pattern before a hit comes), `lanes()`; `background`, `fade`, `alpha`, `hsl`, `lerp`, `map`, `ease`, `noise`, `hash` and the Math functions without `Math.`.
- The editor colours JavaScript, keeps its number sliders, and a mistake shows with its line under the picture and stops only that picture. A starting picture (dots that glide between notes) and three templates (Bounce, Type, Ahead) come with it, and a **Canvas guide** under the editor lists every name.

## 660 · 2026-11-05

- **Plethora, the longer version, is the opening song.** Replaces the earlier Plethora as the demo: it adds the oberheim chord patterns with the filter-cutoff curve, the drum synth 2 kick, the comb percussion and the hat808 with its meta-machine phaser column, laid out to loop.

## 659 · 2026-11-05

- **A new opening song: Plethora.** The song the page opens with is now your "Plethora" (it uses Hi-hat 2, the Kaleidoscope on the comb percussion, a drawn-envelope drum synth 2 and a meta machine on the hat's phaser). The About list names it as the first song.

## 658 · 2026-11-05

- **The mixer never takes the keyboard.** Its buttons (M, S, test, mix) and faders can no longer be tabbed to, and clicking them leaves the focus where it was, so the arrangement keeps its keys and its cursor after you touch the mixer. A question box over the arrangement that has gone from the page can no longer hold the keys either.
- **Meta machine Selections:** the list on the right is now redrawn after every change even if something that follows the change fails, and says so on its message line instead of staying out of date until you fold and unfold a machine. (I could not make it fail in the demo song, so if it still shows an error line, the text of it tells me where.)

## 657 · 2026-11-05

- **Kaleidoscope: a spectral effect that arrays a band of the sound across the whole range.** New in Effects > Spectral. Choose a band (`low` to `high` Hz); it is repeated up and down the range in steps of its own width, so a copy of a two-octave band sits two octaves higher or lower than the source.
  - **Panel:** the spectrum it hears, live, with the band lit in pink and its two ends to drag (drag inside the strip to move the whole band), and below it the spectrum it makes, with the seams of the copies marked and the mirrored copies tinted. Frequency runs along the bottom in octaves. `mirror` and `repeat` are buttons under it.
  - **Mirror** reads every second copy backwards, so the seams join without a step and intervals turn upside down inside the copy. **Repeat** plays every copy the same way.
  - **`rotate`** slides the pattern along the range in band widths, so a slow sweep turns the kaleidoscope. **`copies`**: 0 fills the range, a number keeps the source and that many copies either side. **`edge`** fades the copies at seams that do not match. **`level`**, **`mix`** and **`size`** (frame length) as in the other spectral effects.
  - **How it works:** it finds the tones in the band, measures each one's true frequency from how its phase moves from frame to frame, and writes each into every copy as a clean sinusoid with its phase carried on, so moved tones do not smear. It costs about 7% of one core on dense noise, much less on tonal sound. Latency is one frame.

## 656 · 2026-11-05

- **Songs to explore, in the About box.** A permanent list of thirteen songs, none of which uses a sample, so each one opens complete. Click one to open it; if the project you have open has unsaved changes you are asked first. The list lives in `src/ui/songs.js`: to add a song, put its `.wax` in `src/project/demos/` and add a line there. A test checks that each listed file exists, opens and uses no samples.

## 655 · 2026-11-05

- **A new opening song.** The song the page opens with is now your "raens" (seven instruments, including the new Hi-hat 2 and Pogue in the chain), replacing the earlier version of it.

## 654 · 2026-11-05

- **Bongo: a hand-drum synth.** New in Synths and in the instrument list as "Bongo" (four voices, so rolls ring over each other). A short bank of drum-skin modes with a rim ring, the shell's knock and the noise of the hand.
  - **`strike`** slides from a muted hit (0, fingers left on the skin) through an open tone (0.5) to a slap (1: bright, short, with a crack), so the stroke itself can be a pattern command.
  - **`ring`**, **`skin`** (duller, wetter head), **`snap`** (the pitch jump of a hard hit), **`crack`**, **`shell`**, **`rim`**, **`human`** (every hit a little different) and **`vel`**.
  - The note is the pitch of the main tone: about D5 for a high bongo and A4 for a low one. Commands 01 to 0B (hex) reach every parameter.

## 653 · 2026-11-05

- **Hi-hat 2: a hat that sounds played, with a flanger and a bit crusher.** New in Synths and in the instrument list as "Hi-hat 2". Like the 808 hi-hat it has closed (note 0, the Cl column) and open (note 1, the Op column) hits in one voice, with a closed hit cutting the open one.
  - **Sound:** six metal tones that `spread` pulls off their exact ratios, mixed with white noise by `noise`, through a band-pass at `body` and a high-pass at `tone`.
  - **`human`:** every hit is a little different (level, brightness, pitch of the metal, where its waves start), so repeated hats do not machine-gun.
  - **Drawn volume:** the panel has a Bezier drawing for the closed hat and one for the open hat, edited like the other envelopes. `crate` and `orate` set how fast each plays (closed 140 ms, open 700 ms at 1).
  - **Flanger, then crusher:** `flange` (with `frate`, `fdepth`, `ffeed`) and `crush` (with `bits` and `down`). Both are off at 0, so the plain hat is clean.
  - All parameters are available as pattern commands 01 to 13 (hex). The sustain knot and note length of build 651 are not in this node yet.

## 652 · 2026-11-05

- **Random: a new value on every trigger, and a range with a lean.**
  - **`trig` input and mode 2 (on trigger):** a new value is picked each time the input rises through 0.5, or changes between two values above 0, so a gate, an envelope, an lfo or notetrig's `trig` can drive it. The value is held until the next trigger.
  - **`low`, `high`, `lean`, `focus`:** the picks fall between `low` and `high` and favour the value `lean`; `focus` is how strongly (0 even, 1 mostly near `lean`, with the ends still reached now and then). "Between 0.2 and 0.9, mostly near 0.7" is low 0.2, high 0.9, lean 0.7, focus about 0.6, with bipolar at 0.
  - The defaults (0 to 1, lean 0.5, focus 0) give the same values as before.

## 651 · 2026-11-05

- **Env 2: a sustain knot and an optional note length.**
  - **Sustain knot:** choose an anchor and press K (or the sustain button) to make it the knot, shown with a pink ring, a dashed line and the part after it tinted as the release. The envelope plays up to the knot and waits there while the note is held; when the note ends it plays on from the knot to the last anchor. With no knot it is one shot, as before. `time` is the length of the whole drawing, and the wait at the knot takes no extra time.
  - **A note that ends before the knot** fades out in a straight line from the level it has got to, to the last anchor's level, over the length of the release but no less than 10 ms and no more than 60 ms, so a short note ends quickly and never jumps.
  - **`length`** (ticks): optional, 0 leaves it out and the note off ends the note. Write a number in its pattern lane (expose it as a command) and each note ends that many ticks after it begins, as if the note off had come then.
  - **Retrigger:** a note on while the envelope is still sounding slides from where it was to the first level in 2 ms; from silence it starts at once.
  - The knot is stored as a flag on the anchor, so inserting and deleting points never moves it. This is the first node to get it; drum synth 2 and the other synths follow.

## 650 · 2026-11-05

- **The envelope drawing now edits like the glyph editor.** Square anchors, round handles on thin arms, the chosen anchor in pink, a ring on the first anchor, the area under the curve lightly filled, and a grid. Drum synth 2 and Env 2 both use it.
  - **Point types:** sharp (a corner, key X), smooth (handles stay in line, S), equal (in line and the same length, mirrored as you drag, E; marked with a dot) and free (each handle on its own, F, or Alt-drag a handle). Double-click an anchor to toggle sharp and smooth. Buttons for each.
  - **On the curve:** double-click a curve (or press I over it) to put an anchor on it without changing its shape. B, or right-click a segment, turns it into a straight line or back into a curve. Right-click an anchor, or Delete, removes it.
  - **Moving:** arrow keys nudge (Shift for 10); Ctrl+Shift-drag keeps to time or to level; a snap button (off, 1/8, 1/16, 1/32) puts anchors and handle ends on a grid.
  - **Undo and redo:** Ctrl+Z and Ctrl+Shift+Z (and buttons), up to 100 steps.
  - Drawings saved earlier open as they were; a point type is stored only when it is not the default.

## 649 · 2026-11-05

- **New node: Env 2** (Modulators): a control envelope you draw as a Bezier spline, the same drawing as drum synth 2's, for anywhere the ADSR env goes (an oscillator's fm, a gain's cv, a cutoff). `time` is the length in ms from the first anchor to the last, `amount` scales the output, `vel` how much the note's velocity does, and `loop` starts it again at its end, so it can be a wave of your own. A note on plays it once; after its end it holds its last level. The first anchor always shows its own handle, so the start of the curve can be bent without choosing it first (the editor's new `firstHandle` option; the drum synth 2 panel does not use it yet). This is the first version, to be iterated on and then ported to the drum synth 2's envelopes.

## 648 · 2026-11-05

- **A new Drum synth 2 instrument now starts as your NatKick.** Its three envelopes are already drawn, the settings are yours (pitch 1115 Hz down to 34 Hz, bass boost on at 7.5 dB below 51 Hz, velvet noise, a short low click) and the voices go through the filter after them. The data lives in `src/drumkick2.js`, copied for each new instrument. It was made before `harm` existed, so `harm` is 0 in it and the sound is unchanged. The bare `drumsynth2` node still starts with the plain defaults.

## 647 · 2026-11-05

- **Drum synth 2: more thump.** Measured, the first version was already almost all sub (92% of the first 200 ms under 90 Hz), but a clean sine has nothing above that to hear on a small speaker, and it was not loud in the first 100 ms. New `harm` control: the body bends its own phase, which adds harmonics, strongest at the start of the volume drawing and fading to a clean sine in the tail (100 to 400 Hz is up about 1.7x at the default 0.35). Better starting settings: pitch from 160 Hz to 48 Hz with a faster drop (`prate` 1.5), the volume held at full for a moment then a long fall (`arate` 1.6, about 440 ms), `drive` 0.3, and the bass boost on at 6 dB below 55 Hz. The peak is near full scale and the first 100 ms about 25% louder. The default drawings are plain curves, not presets; draw your own as before.

## 646 · 2026-11-05

- **New node: drum synth 2** (Sources, Synths), and a new instrument kind of the same name under Drums. The drum synth is untouched. In this one nothing is an ADSR: the pitch, the volume and the noise each follow a one-shot envelope that you **draw as a Bezier spline** in three big panels under the parameters, with the hit as it sounds drawn underneath.
  - **Drawing:** click on empty space to add an anchor, drag to move it, click an anchor to show its two handles and drag those to bend the curve, double-click an anchor for a corner (or smooth again), right-click to delete. Buttons start from a shape (fall, line, punch, hump, hold, flat), put every handle back to smooth, flip it upside down or play it back to front. Handles are held inside their segment, so a drawing is always a function of time. The drawings are saved with the instrument and in node presets, and a new drawing takes effect while a hit plays.
  - **Rate for each drawing** (`prate`, `arate`, `nrate`): how fast it plays. 1 is the reference time (pitch 250 ms, volume 700 ms, noise 400 ms), 0.5 takes twice as long, 2 half. After its end a drawing holds its last level.
  - **Pitch:** the top of the pitch drawing is `startPitch` and the bottom `endPitch`, and it moves between them evenly in octaves.
  - **Noise:** eight colours (white, pink, brown, blue, violet, and new velvet, crackle and stepped), a low-pass `noiseTone` and a new high-pass `noiseHigh`.
  - **Click:** the same mechanism as the drum synth, sample click included; the test checks the first samples are identical.
  - **Bass boost end stage:** `boost` (dB) and `boostFreq` (Hz): a low shelf after everything, then a soft limiter so it cannot clip.
  - A note off fades the hit out in 40 ms, which only matters for a volume drawing that does not end at 0.

## 645 · 2026-11-05

- **West coast: softer, and it moves.** The first version was harsh and static.
  - **Softer:** the voice's saw and square are band-limited now (polyBLEP), `quality` has a third setting, ultra (4x oversampling), the default `bright` is 0.6 and `res` 0.05, and the pluck gate's vactrol has a slow part as well as a fast one, so the tail is long and uneven and the top end falls away first.
  - **Moves:** `westcoast` has a `drift` parameter (default 0.5): the fold, fm and pitch wander slowly, and each note differs a little from the last. New **random** node (Sources): free running (a new value `rate` times a second, slid to by `smooth`) or a new value on each note, bipolar or from 0.
  - The west coast demo uses both: a slow random wander on the folder and a random index per note in the hand-patched lane, drift and ultra quality in the voice lane, and softer settings in both.

## 644 · 2026-11-05

- **New demo: west coast (`?demo=westcoast`).** Two lanes playing the same jazzy ii V I VI (Dm9, G13, Cmaj9, A7b13, twice round), comping against each other, each with a subtle plate. `modular` is the parts patched by hand: a modulation osc into the principal osc's `pm` input (its size from an envelope), a wavefolder opened by a second envelope, a pluck gate, voices, plate. `emulator` is the same idea in one `westcoast` node, with its own two envelopes. The song's info text says what to try.

## 643 · 2026-11-05

- **West-coast synthesis, as parts and as one voice.** Three new nodes, and a new input on the oscillator, so you can build a complex-oscillator voice yourself or use the finished one.
  - **osc `pm` input:** bends the oscillator's phase, in radians. A second oscillator times an index into `pm` is phase modulation: the pitch stays put and the tone goes from soft to metallic.
  - **wavefolder** (Effects, Distortion): the louder the wave is pushed in, the more times it turns round at the edge, so a sine grows harmonics. `fold`, `symmetry` (uneven folds add the even harmonics), `drive`, `mix`, `oversample` (1x, 2x, 4x, with the latency declared), and a `fold` control input for envelopes and LFOs.
  - **pluckgate** (Effects, Distortion): loudness and brightness under one control. A vactrol (quick to open, slow to let go) opens the gain and a low-pass filter together, so a sound dies top end first. `mode` picks both, gain only or filter only. It strikes on each note with its own envelope, or follows a `cv` input (0 to 1) from any envelope or LFO.
  - **westcoast** (Synths): the whole voice in one node, built from the same code: a principal oscillator (sine, triangle, saw, square, or the wave you draw), a modulation oscillator with ratio, fine tuning, `fm` and `sync`, the folder, the pluck gate, a strike envelope and a timbre envelope that moves `fold` and `fm` over the note, glide, `pitch` and `fold` inputs, and a `quality` switch (high runs the oscillator and folder at twice the rate). Monophonic; put a voices node after it for chords.

## 642 · 2026-11-05

- **Oscillator: five more waves and one you draw.** `wave` now goes to 8: 4 pulse (with a new `width` parameter, 0.02 to 0.98, for pulse width modulation), 5 half sine, 6 rectified sine, 7 steps (a saw in eight steps) and 8 drawn. The drawn wave is a single cycle you draw by dragging across the panel under the oscillator's parameters: a thin line with dots, straight on the page, a little pull to the centre line and the peaks, and buttons to start from a sine, triangle, saw, square or organ, or to smooth, flip, reverse, mirror or randomise it. It is dimmed until `wave` is 8, and a new drawing takes effect while a note plays. It is stored with the instrument and in node presets. The saw, square, pulse, steps and the other shapes with corners are not band-limited and alias at high pitch, as the saw and square always did. How the drawing is made may change later; it is all in `src/graph/oscwave.js`.

## 641 · 2026-11-04

- **The page now opens with raens.** It replaces the old demo song as the one you get without `?demo=`. The old song is kept as a demo, `?demo=original`, and the tests that check what it holds (the depth charge, the arp, the Shepard tone) run on it from there.

## 640 · 2026-11-04

- **New demo: raens.** Your song "raens" (142 bpm, 7 lanes, 7 instruments) is now one of the demos: open the page with `?demo=raens`.

## 639 · 2026-11-04

- **First screen: the blob shimmers under the pointer.** Moving the pointer over the splash brings up a patch of wireframe on the blob's surface, deep purple edges with flickering orange vertices, with a ripple running through it; it follows the pointer and fades about a second after the pointer stops. The blob is a distance field with no real mesh, so the wire comes from a lattice of 3D cells the blob swims through: where the surface cuts a wall between two cells there is an edge, where it cuts a corner shared by three there is a vertex. The patch covers about a seventh of the visible blob (measured by rendering). Off with reduced motion. The code is in `src/ui/blobshimmer.js`.

## 638 · 2026-11-04

- **Samples: "Islands → new sample".** A button beside Detect chords runs the island pass on the sample under the cursor (its selection if there is one, else the whole of it) and puts the result in a new sample, `NAME_islands`, leaving the original alone. The peak of every note is kept; the smear and hiss between are turned down. It uses the piano roll bar's contrast and islands sliders, so what you see there is what you get (0.5 and 0.7 when both are at 0). It runs offline, so there is no latency: the result lines up with the original, the frames are 8192 long, and the reference loudness is the whole recording's, as in the spectrogram. A few seconds of stereo take about a second. The code is in `src/project/islandrender.js`.

## 637 · 2026-11-04

- **New node: islands (Effects → Spectral).** The piano roll's "add islands" as an effect. In every frame of the sound the peak inside each loud blob of the spectrum is found, a thin ridge of sound around it is kept, and the rest (the shoulders of the blobs, the smear between notes, the hiss) is turned down. `contrast` sharpens first, `islands` and `depth` set how far everything off a peak goes down, `smooth` keeps it from warbling, `mix` blends the dry sound back (delayed to match). `size` is the frame length, 2048 to 16384 samples, and sets the latency: the frames have to be long to tell notes apart, so it adds from about 43 ms to a third of a second, which the latency readout and delay compensation already account for. Stereo, each side on its own. The pass itself is in `src/audio/islandcore.js`, shared with the sample-editor resampler to come.

## 636 · 2026-11-04

- **Piano roll: contrast and islands for the spectrogram.** Two sliders in the roll bar make a chord easier to read. *Contrast* fades the quiet smear and gives the blobs edges. *Islands* finds the peak inside every blob at every moment, lifts a thin bright ridge there, and pushes the rest of the blob and the background quieter, so each note stands out from its overtones and its neighbours. Both start at 0 (the picture as it was); the same two values are in Settings as "Piano roll: spectrum contrast" and "add islands". They work on the finished picture, so moving them is instant and does not redo the analysis. The code is in `src/project/spectralfx.js`.

## 635 · 2026-11-04

- **Trance gate: faster steps and longer patterns.** `div` now goes down to half and quarter ticks (it snaps to 1/4, 1/2, 1, 2, 3, 4, 6 or 8), so at 8 ticks to the beat the gate can run in 32nds, 64ths and 128ths for rolls and stutters; it was stuck at one tick per step at its fastest. `steps` goes up to 64 (it was 16), and the panel shows as many bars as `steps` says. A pattern drawn when there were 16 steps repeats to fill any longer length, so raising `steps` plays the same rhythm again and you edit from there; old projects sound the same.

## 634 · 2026-11-04

- **Flanger, chorus and phaser: writing `phase` now slides the sweep instead of jumping it.** A jump moves the delay (or the notches) in one sample and clicks on anything that is sounding. A new `glide` parameter (0 to 500 ms, default 20) sets how long the slide takes; the sweep takes the short way round the cycle and keeps running while it settles. Set `glide` to 0 for the old instant jump, which is fine when the phase is written as a note starts and the effect is quiet. A glide is a brief pitch wobble from the moving delay, so longer values are slower and gentler.

## 633 · 2026-11-04

- **Piano roll: the overtone lines are thicker and stand out on any background.** Each is now a 3 px dashed line with a dark rim round it (it was a 1 px pastel line), brighter and fading less with the harmonic, and the harmonic number beside it has a dark outline. They read on a pale spectrogram and on a bright pink one alike.

## 632 · 2026-11-04

- **Fix: the Hear list of the piano roll bar stayed out of date.** It listed the song's instruments (and the lane picker its lanes) only when the roll's own settings or the sample on show changed, so an instrument added, removed or renamed afterwards was missing until you switched the roll off and on. Both lists now refill whenever the song's instruments or lanes change.

## 631 · 2026-11-04

- **Samples: an × at the end of each slice marker row takes that marker away.** Click it and the marker goes; the markers after it move up one number, and the one you were on stays selected. Like every change to the markers, it cannot be undone (Shift+M or Alt+click on the display puts one back).

## 630 · 2026-11-04

- **Node Sequencer: `section` can follow the number of the events instead of the song's tick.** A new `from` setting: `song tick` (the default, as before) or `event value`. With event value the section reads the number each event carries, such as a counter's 0, 1, 2 ... or the `rem` of a modulo, so a counter that wraps at 128 can drive two parts (0 to 64 and 64 to 128) that come round on every lap. By the song's tick a section only ever plays once, because the song's tick never goes back to 0. `start`, `end`, `on` and `pos` follow the same number.

## 629 · 2026-11-04

- **The Chord machine takes plain notes.** A slot that starts with `>` holds the notes themselves, for example `>G-4 A-5 C-5`, `>A2 C#3 E3` or `>57 60 64`. They play at exactly those pitches (the Oct column does not move them); `follow` shifts them with the note played, the inversion lifts the lowest, and `notes` drops the highest when there are too many. A word that is not a note is reported in the slot's row, like a bad chord name. The Node Sequencer's chord node reads the same `>` form. The list of what can be typed has a line for it.

## 628 · 2026-11-04

- **Flanger, chorus and phaser: a `phase` parameter that sets the sweep and lets it run on.** Write to it from a pattern (expose `phase` as a column on the machine) and the effect's LFO jumps to that point of its cycle, 0 to 1, then carries on at its own rate. Every write counts, even of the same value, so a row of `00` restarts the sweep at the start of each bar. Without a write nothing changes: the sweeps still free-run exactly as before.

## 627 · 2026-11-04

- **Ctrl+Alt+Up / Down in the pattern editor add and remove note columns.** With nothing selected, Up gives the machine of the lane under the cursor one more Note + Vol pair (up to 8) and Down takes the last pair away, but only when it is empty everywhere in the lane, so a key never throws notes away. The machine keeps at least one pair. With rows selected the keys still rotate them, as before.

## 626 · 2026-11-03

- **Fix: the selection box and the playhead line could sit up to half a row off.** They were placed from whole-pixel row positions, so with a line height that is not a whole number of pixels (a fractional font size or display scaling) the error grew with every row down the grid. The row step is now measured across all the rows.

## 625 · 2026-11-03

- **The pattern editor's selection is a box over the grid.** A thin border with a faint fill, instead of a highlight written into every character of every row it covers. Dragging or extending a selection now rewrites no row at all, so the rows keep their cached markup and only the box moves.

## 624 · 2026-11-03

- **A frame-timing panel, and a much faster pattern editor on big songs.** Ctrl+Alt+F shows fps, the worst frame gaps and long tasks of the last two seconds, and what each part of the screen (pattern editor, arrangement, patcher, ...) costs per frame; "copy" puts the numbers on the clipboard.
- Found with it: the pattern editor, while playing a song with many lanes, spent most of every frame making the browser lay out the whole grid again. Three causes fixed: the playhead and loop lines asked the page for positions right after the rows were rewritten (now measured before), following the song re-inserted every row each tick (now only the row that scrolls moves), and rows are marked so one rewritten row cannot reflow the others. A 36-lane test song went from about 11 to about 38 fps in a software-rendered headless browser; the drawing code itself from 45 ms to 5 ms per frame.

## 623 · 2026-11-02

- **Node Sequencer: a `modulo` node that works on the song's tick.** `every` counts the events that reach it, so it drifts off the grid when they do not come on every tick. `modulo` reads the tick itself: an event passes (`out`) when its tick is on every n-th tick, beat or bar, counting from an offset, and the others leave by `else`. It also makes events of its own, with no wire in: `hit` fires on those ticks (its number counts the periods), `rem` sends the tick modulo n every tick (to drive a switch or a pick), and `phase` is a control that climbs 0 to 1 across each period. The tile shows `%4`, `%2b` for beats, `%1B` for bars, with `+offset` when there is one.

## 622 · 2026-11-02

- **Quiet machines sleep.** A machine with no note sounding whose output has stayed below about −90 dB for 2 seconds (longer when it has a delay with a longer time, so no echo is cut off) stops running and costs no CPU. Nothing is reset: filters, delay lines, envelopes and phases stay exactly where they were, so it wakes for free, in the same block, on a note, a parameter change (or a pattern writing one), a message to one of its nodes, a kill, or the machine its sidechain listens to sounding. LFO and ctrl nodes keep running while it sleeps, so sweeps and synced LFOs stay in time.
- On the default demo this takes the audio load from about 48% to 1% while stopped, and from about 55% to 22% while it plays (measured in a headless browser; your numbers will differ). Rendering all the demos with sleep on and off gives the same notes and the same levels, within the small differences a free-running chorus or a random pan already gives when a note comes a little earlier or later.
- Some machines never sleep: a modular (Cardinal) or code (genexpr) that may sound on its own, and an LFO or ctrl in a machine that has nothing note-gated (a drone that swells in and out). Any machine can be kept awake with the new **Sleep** switch beside Voices on the Instruments screen, and Config, Playing, *Sleep quiet machines* turns it off everywhere.
- The Stream Manager shows a sleeping machine as **zz**.
- New code: `src/audio/sleep.js` (the rules), used by `src/audio/runtime.js`.

## 621 · 2026-11-02

- **Piano roll over the sample display** (Shift+P on the Samples screen, or the *Piano roll* button). An annotation layer for transcribing a recording by ear and eye: the S and E markers in its top ruler span a virtual pattern, cut into the number of rows you set, and a grid is drawn in the time domain. Drag on empty space to draw a note, drag a note to move it in time and pitch, drag its right end to lengthen it, right click to remove it. Notes snap to the row lines (or roam free with snap off; Shift does the opposite while held).
- **Hear what you drew.** Press a row number in the ruler to hear the chord sounding at that virtual tick, a key on the left strip to hear one pitch, or a note to hear it, on the instrument you pick in *hear*.
- **Overtones mode** draws the 2nd to 8th partials of every note as dashed lines in the note's colour, and the label under the mouse warns when the pitch there may only be an overtone of a lower note (`≈ 3× C-3 (+2¢)`), so you add notes and not stacked partials.
- **Master tuning**: A4 in Hz and a fine offset in cents shift the whole pitch axis, for recordings not tuned to 440. With the Spectrum display on, the spectrogram uses the roll's pitch axis (equal room for every semitone, under the same tuning), so partials sit on the note rows. The wheel over the key strip scrolls the range, Ctrl+wheel zooms it.
- **Write pattern** turns the notes into a new pattern of the lane you pick, at the tick you give, named `<index> transcribe <n>` (e.g. `0A transcribe 3`). Each chord's notes go into the note columns in ascending order of pitch; a held note keeps its column, offs are written where notes end. The roll is kept with the sample in the .wax; Ctrl+Z / Ctrl+Y undo its edits while it is on.
- New code: `src/project/pianoroll.js` (the data and maths) and `src/project/pianorollview.js` (drawing and mouse); the pitch-axis spectrogram is in `spectrogram.js`.

## 620 · 2026-11-02

- **A Sidechain node can listen to a meta machine.** A meta machine makes no sound of its own, so listening to one used to give silence. Now the node hears the machines the meta machine plays (the ones in its note, relative-note and trigger columns), added together, after their own effects and levels. When the picked source is a meta machine, the node's panel lists those machines with a tick each, so you can leave some out; with none unticked it hears them all. The meta machine's machines run before the listener, a choice that would make a loop (one of them listens to the listener) is refused, and renaming or removing a machine keeps the lists right. Export and Bounce hear the same.
- This is the base for a Group machine: a machine whose Sidechain hears a meta machine, followed by any effects, with the members' *mix* switched off.

## 619 · 2026-11-02

- **A meta machine now has a parameter window.** The floating parameters window (Ctrl+Alt+P, over the pattern editor and the Sequence Editor) and the exposed dock of the Instruments screen used to say "Nothing exposed" for a meta machine, because it exposes nothing of its own. They now show the parameters it plays, the ones picked in its Selections, as sliders that move the real parameter of the machine they belong to, named `machine · parameter`. Its notes, velocities and triggers have no slider and are left out. The list follows the Selections as you change them. The window can be dragged wider from its left edge to read longer names.

## 618 · 2026-11-02

- **Bounce to sample.** Ctrl+Shift+B in the Sequence Editor (or right-click a pattern: *Bounce this pattern to a sample…* / *Bounce the lane to a sample…*) renders ticks offline into a new sample. The dialog starts on the pattern under the cursor, or on the selected block, and the range can also be the loop, the whole lane or any two ticks you type. You choose whether the lane is heard on its own (with whatever it plays through) or the whole mix, and the sample is named from the lane and ticks (`Lead 064–128`) or the pattern.
- **The sample is as long as the range plus the tails.** At the end of the range the notes are let go and the render carries on until every voice is below −72 dB (at most 10 s, which you can change), so reverbs, delays and long releases are in the sample. A slice marker sits where the range ended, so the Samples screen shows how much is tail (a checkbox turns it off). A lane's parameter cells before the range are still read, so a filter set earlier is where it should be; its notes are not played. Stereo only when the two sides differ.
- Offline rendering now shares its setup with Export (`buildOffline` in `src/audio/export.js`); the new code is `src/audio/bounce.js` and `src/ui/bouncedialog.js`. Freeze comes next, on top of this.

## 617 · 2026-11-02

- **Fix: the Selections editor of a meta machine jumped back to the top of its list on every click.** The list of machines and their parameters scrolls inside its box, and each click drew it again from the top, so a parameter low in a long list was added but scrolled out of sight, and looked as if nothing had happened until you folded or opened something. The list (and the column table beside it) now stay where they are.

## 616 · 2026-11-02

- **Sequence Editor: Ctrl+Shift+Left / Right move the machine** under the cursor (its lane, with all its patterns) one place earlier or later. The cursor stays on the lane and on the same tick, and playback carries on. The master lane stays first and cannot be moved.

## 615 · 2026-11-02

- **Pictures for the Membrane and Granular machines,** in the node panel, drawn thin and sharp from the sliders. Membrane: the drum head from above with the vibration pattern of the mode you pick (filled dots move up, hollow ones down, the empty lines between are the nodal lines), a cross where it is struck, and every mode as a stem along its pitch, as tall as the strike sets it going; click a stem to see its pattern. Granular: the sample with the position, the spray band and a scan arrow; a stretch of time with the grains as they start (their size, fade shape and density, and how many sound at once); and lines for pitch, the chance of backwards grains and the stereo spread. The pictures use the machines' own code (the mode table and the grain window), so they match what you hear.
- **Machine tree: Right on a closed group opens it and moves to its first machine,** and a mouse resting over the menu no longer pulls the highlight to another row when a group opens.

## 614 · 2026-11-01

- **The machine tree: a new way to pick an instrument.** A tree of thin lines in orange on dark, in the style of your ztrk menu: samplers, synths (analogue, digital, physical), drums (machines, struck) and tools. Up/Down move, Right opens a group (or steps into it), Left closes it (or steps out), Enter picks, a letter jumps to the next row that starts with it, and the groups you opened stay open. It opens on the machine you picked last. In the Sequence Editor, press Shift+I, or right-click, Insert lane, New instrument. A machine that is not named in the layout (MACHINE_TREE in instruments.js) still shows up, in a group called "other".

## 613 · 2026-11-01

- **New machine: Membrane (drum skin).** A circular head rings in the patterns (modes) a real skin has, and the pitch of each is a zero of a Bessel function, found in the code itself: the overtones sit at 1, 1.59, 2.14, 2.30, 2.65, 2.92 times the lowest, as on a tom. Where the head is hit (`position`, middle to rim) decides how loud each mode is, also through Bessel functions: the middle only shakes the round patterns (a deep boom), near the rim everything rings. The note you play is the main tone (the second mode), the lowest sits a ratio of 0.63 below it. Other controls: `strike` (soft mallet to hard stick), `damping`, `highdamp`, `stiffness` (a thick head pushes the high modes sharp), `glide` (the pitch of a hard hit falls back, the tom zap), `shell` (a deep boom under the head), `width` (two pick-ups at different angles), `quality` (eco uses 16 modes instead of 40). Machine "Membrane (drum skin)" in the new-instrument list, and the node under Sources, Synths.

## 612 · 2026-11-01

- **File, Save folder...: pick the folder every save dialog opens in.** Alt+click the menu item to forget it again. Without one, each kind of file (project, audio, instrument, other) now remembers its own folder, so saving a bounce somewhere else no longer moves your project saves. Used by Save, Export, Save sample, Save instrument and Save presets. A rendered export can finish after the browser has stopped allowing a save dialog; then the file goes to the download folder as before. Chromium browsers (Brave included) only.

## 611 · 2026-11-01

- **Config: long drop-downs no longer squeeze their text.** The text of a setting takes the room that is left, and a drop-down is at most 45% of the card wide, cutting a long choice with an ellipsis. Fixes "Left and Right move by".

## 610 · 2026-11-01

- **Pattern editor: nugget navigation is now the default.** Left and Right always move one character, crossing into the next cell, column and lane at the ends. Ctrl+Left/Right jump to the first character of the next or previous column. Ctrl+Shift+Left/Right jump to the next or previous lane. Up and Down keep the character. The older styles (whole cells, or one character with a held key jumping by column) are still in Config, "Left and Right move by"; if you ever set that option yourself, set it to the first choice to get the new behaviour.

## 609 · 2026-11-01

- **File, Reload app.** Keeps a snapshot of the song, drops the browser's stored copies of the code (the service worker and the caches), reloads, and opens the snapshot again instead of the demo song. There is no "Leave site?" question for this one. For when a new build seems not to have arrived.
- **Fix: the DX panel's columns did not sit side by side.** The panel was held to the width of the form panels, and the width rule meant to free it was not valid CSS, so the four columns stacked. The panel now takes the whole width of the instrument screen, the columns are a little narrower, and they wrap only when there is really no room.

## 608 · 2026-11-01

- **DX panel: the Voice tab in four columns,** laid out like your sketch. The tabs and the voice name sit over the algorithm bank and the algorithm picture (with the feedback slider and its name under it); then the operators; then the envelope, the output and spectrum, and the notes. The columns wrap if the window is too narrow for all four.

## 607 · 2026-11-01

- **DX panel: the last frames go.** The feedback slider is a hairline with a small dot (it was a black bar), the name and other inputs are underlined text, and the lines of the algorithm picture stop short of the operator names instead of running through them.

## 606 · 2026-11-01

- **DX panel: the two columns sit side by side,** and the drawings no longer have frames. The panel had been held to the width of the other panels, so the right-hand column dropped underneath, and the page's default frame and fill around every canvas were still showing. Both are gone.

## 605 · 2026-11-01

- **DX panel redrawn in a quieter style.** No more boxes: the algorithm bank is a field of small dots and thin lines (the selected one underlined), the algorithm picture is plain circles with the operator's number, ratio above and name below (M and S beside each), the operators are one line each (name, envelope, wave, a round level knob), the envelope is a bare curve with dots, and the tabs and buttons are plain text with an underline for the active one. The box around the panel is gone: a thin line at its left edge lights up while the mouse is over it (the keyjazz zone).
- **Sharper waves.** The sketch of the sound now runs 1024 samples (128 to a cycle, it was 32) and draws two cycles with 256 points, with 128 spectrum bins.
- The colours button no longer prints a message in the status line (it was shown on every machine's panel).

## 604 · 2026-11-01

- **DX panel: "ice" is now the default colour set,** with a darker blue for the modulators where it had violet. The colours button still cycles the other sets.

## 603 · 2026-11-01

- **DX panel: cleaner, wider, half as tall.** The Voice tab is now two columns (they stack when the panel is narrow): the algorithm bank and a wider algorithm picture on the left, the operator strips, the draggable envelope and the output on the right. The picture uses the bank's layout, so no two operators overlap in any algorithm. The panel's drawings are now sharp: they are drawn at the screen's pixel density and shown at their true size, where they used to be stretched and looked blurry. A new colours button cycles four colour sets (amber, slate, phosphor, ice) and remembers the choice.

## 602 · 2026-11-01

- **F3 opens the graph of the lane you are in.** From the pattern editor or the arrangement, F3 (or the Instruments tab) now shows the instrument of the cursor's lane, whether or not "follow lane" is on in Config.

## 601 · 2026-11-01

- **DX panel: a new Voice tab.** A bank of all 32 algorithms is drawn as thumbnails (carriers amber, modulators grey): click one to hear the voice through it. The selected algorithm is drawn larger with named operators (Body, Octave, Warmth, Edge, Click, Metal…, from role and ratio). Under it, one strip per operator shows its envelope, its wave and its level, and an output scope and spectrum show the sum. A draggable envelope for the selected operator sits on the same tab, so attack, decay, sustain and release can all be shaped without changing tab; grabbing a point also sets which moment of the note the waves and spectrum show. The waves and spectrum are a quick sketch of the voice, not the engine. New files: `src/graph/dxbank.js` (thumbnail drawing) and `src/graph/dxpreview.js` (the sketch and the names).

## 600 · 2026-11-01

- **Fix: the listen node did not sound.** It had no `process` step, so the audio engine failed on every block as soon as one was in an instrument's graph, and the listener stayed silent. It now runs, and a test plays audio through a listener on a source whose Out `master` is off (the source's master switch never mattered for the notes; the listener hears them either way). A note that arrives without a velocity now counts as full.

## 599 · 2026-11-01

- **DX panel: keyjazz in a box.** The DX-style synth's panel is now drawn in a box, and while the mouse is over it the piano keys play the instrument (`[` and `]` change the octave), even when a slider or button in the panel has the focus. Typing in a text field of the panel still types.
- **Sample editor: Select all / Deselect button.** The "(whole sample)" note on the Select line is now a button: it selects the whole sample, and when all of it is selected it lets go (edits still act on the whole sample when nothing is selected).
- **Sample editor: Delete over the waveform.** With the mouse over the waveform, Delete takes out the selected part (the same as Shift+X). With nothing selected it says so, and never removes the sample from the list.
- **Sample editor: save to disk.** Right click on the waveform: "Save sample to disk…" writes the sample as a 24 bit .wav at its own rate (mono or stereo as it is), with its slice markers as cue points; "Save selection to disk…" does the same for the selection.
- **Auto-slice: "Operate on the whole sample".** A tick box in the dialog (and in Config): the selection is ignored and the whole sample is sliced.

## 598 · 2026-11-01

- **A `listen` node: play another instrument's notes.** Put it in an instrument's graph (it has no wires, like the chord and the arp), choose in its panel which instrument it listens to, and every note that instrument is given (patterns, the Node Sequencer, the keyboard, MIDI) is played here too, with its velocity, its note off and its cut. It is for trying how another machine sounds on the same notes without using replace or touching the lane. `transpose` shifts what it hears, `level` scales the velocity, `on` switches it (it can be a pattern column); a note already sounding still ends if `on` goes to 0 or the transpose changes, so nothing sticks. A `^^^` kill on the source kills the listener as well. Two instruments that listen to each other pass a note round once and stop. It passes notes only, not the other lane's other columns or automation. Found under Routing in the add menu. Renaming or removing the source follows, as for the sidechain.

## 597 · 2026-11-01

- **Six more voices in the DX-style synth's built-in bank** (slots 5 to 10; the rest are still empty init voices, and a bank you load replaces them all): four pianos, `GRAND`, `BRIGHT PNO` (more modulation, a metallic edge, a hard velocity response), `SOFT PNO` (close and mellow, a sub-octave under it) and `HONKY TONK` (the three carriers pulled apart in pitch); and two plucked-and-ringing keys, `GLASSREED` (two slightly detuned reeds that hold and beat, with a plucked, bar-like partial on top: held like an accordion, struck like a harpsichord or a vibraphone) and `HARPSIVIBE` (a harpsichord's snap, a vibraphone's ring, a slow tremolo). All are hand-written from operator ratios and envelopes and checked for level and decay, not by ear.

## 596 · 2026-10-31

- **Mosh, a new spectral effect: a lost keyframe, as sound.** A video codec stores one whole picture now and then (a keyframe) and between them only how the picture moves; lose the keyframe and the movement of the new scene is laid over the old picture, which smears, slides and blooms. The `mosh` node does that to the spectrum of a sound. The sound at `in` is held as a picture (a loudness, a phase and a frequency for every bin, so a held partial keeps sounding as the tone it was), and the sound at `mod` moves it: what gets louder or quieter in the modulator's spectrum from one frame to the next is added to the picture (`motion`), and the modulator's sideways motion, found by block matching around every frequency the way a codec searches for motion, drags the picture along (`slide`): a voice or a stab that glides up pulls the held chord up with it. `keyframe` (ms) puts the live sound back, clean, and the smear grows again; `hold` is how much of the input's own movement is thrown away in between (1 freezes the picture, so only the modulator moves it), `heal` lets the loudness drift back toward the live sound, `bloom` how far ghost partials can grow where the keyframe had nothing, `smooth` blurs the modulator before it is measured. With nothing on `mod` the picture simply holds (a freeze that stutters at each keyframe). Stereo, one frame of latency (1024, 2048 or 4096 samples).
- **A mosh demo** (`?demo=mosh`): the vocoder demo's chords and stabs, with the vocoder swapped for a mosh node (the chords are the picture, the stabs the motion). Keyframe, hold, slide and bloom are exposed as columns on the instrument.

## 595 · 2026-10-31

- **Hear the detected chords.** In the Detect chords dialog, click a chord in the list and it plays for half a second on the instrument of the lane chosen in the dialog, so a guess can be checked by ear. By default only the notes of the named chord sound; tick "test with the extra notes too" to hear every note found, including the extra ones that may only be overtones. The list is now made of clickable rows.

## 594 · 2026-10-31

- **Patterns that start or end between two rows are drawn where they really are.** A pattern placed at tick 4 in a 16-tick row now begins a quarter of the way down that row (and one that ends at tick 12 stops three quarters down), instead of being rounded to the row's edge. The pattern itself, its playback and its editing were always exact; only the drawing was snapped.

## 593 · 2026-10-31

- **The chord finder names chords it cannot match exactly.** It used to list bare note letters (C E G B D). It now gives the best fit and writes the notes that do not belong to it as added or altered ones (Cmaj7(add9), C7(b9), Am7(add11), and (no5) for a left-out fifth), marked with a `?`, and lists up to two other names that fit nearly as well ("or Cadd9(maj7)"). Two notes a fifth apart are a power chord (C5).
- **Sharps or flats to suit the key.** The whole recording decides: in a flat key (F, Bb, Eb, Ab, Db, Gb and their minors) the chord names and the notes beside them use flats (Bbmaj7, Eb) instead of sharps.

## 592 · 2026-10-31

- **`^^^` is now a kill.** It fades the instrument's output out over 120 ms, then resets the machine (voices, delay lines and reverb tails are cleared; the parameters stay as they are), and the machine then sleeps, running nothing, until a note-on in a pattern wakes it. It was a plain note cut before, which left effect tails ringing. A note off does not wake a killed machine.
- **Clone with machine** (the arrangement's side panel, under Duplicate). It copies the lane together with a deep copy of its instrument, placed to the right, so the sound as it is now is kept while the original goes on changing. The "patterns" and "automation" boxes decide whether the patterns (with their placements, mutes and offs) and the automation curves come along; with both off the new lane starts empty.

## 591 · 2026-10-31

- **The flask button now also hides the Script view and the Dock toggle.** With it off (the default) the left rail shows only Patterns, Samples, Instruments, Arrangement, Node Sequencer and Info; with it on, Script, Shader and DSP come back together with the Dock toggle. Their shortcuts (Ctrl+Alt+S, G, I and D) work either way. Config's "Show the Script, Shader and DSP views" does the same.
- `npm test` now also checks that `main.js` parses, since a stray comment had broken it once.

## 590 · 2026-10-31

- **Moving a slider empties the preset name box.** As soon as any parameter of the instrument changes, the Preset name field goes blank and reads "> Enter new preset name <", so the named preset is not renamed or saved over by accident. A name you are typing is left alone; recalling or selecting a preset puts its name back. Overwrite is still there for doing it on purpose.

## 589 · 2026-10-31

- **The faint line in the arrangement is now every 256 ticks** (it was 512).
- **Fix: no error in the graph editor of an empty song.** Moving the pointer over the graph with no instrument used to throw "Cannot read properties of undefined (reading 'graph')".

## 588 · 2026-10-31

- **Fix: the 512-tick line was hidden** behind the cells' own backgrounds. It is now drawn over them, a thin accent-coloured rule above every 512th tick.

## 587 · 2026-10-31

- **The mixer is restyled in the retroslate look**: small monospace type, lane names as small capitals (the cursor's lane in the accent colour), hairline slate borders, flat square buttons and a slimmer fader cap.

## 586 · 2026-10-31

- **Fix: the page would not start with the mixer switched on**, and a project could fail to load ("Cannot access 'fitArrangement' before initialization"). The mixer was asked for the lane widths before any project existed. Opening the arrangement tab early is safe now as well.

## 585 · 2026-10-31

- **The File menu and its submenus now open over everything**, including the exposed parameters panel in the graph editor, which used to draw on top of them.
- **A faint line over every 512th tick** in the arrangement, in the accent colour at low strength, so long songs can be read in blocks.

## 584 · 2026-10-31

- **The mixer strips are as wide as their lanes**, so each sits under its own pattern column and scrolls with them (the master lane's column is left blank).
- **The meter is inside the fader.** The track fills with the instrument's level (orange above 1.0); it is read from the audio thread only while the mixer is shown.
- **A test button per strip.** On, the fader becomes a test gain: it changes only what is heard, not the Out node's gain (a dashed tick on the track marks the real gain, and the cap turns orange). Off, the real gain comes back and the fader is the gain again. Test gains are never saved and are forgotten when a project is loaded.

## 583 · 2026-10-31

- **A mixer under the arrangement** (the Mixer button on the arrangement's side panel; it is remembered). Every lane that makes sound gets a short strip: a vertical fader, its level in dB, M (silence), S (solo) and "mix". Each strip stands in for the Out node of the lane's instrument: the fader is that node's gain (double-click sets 0.8), "mix" is its master switch, so moving one moves the other, and lanes that share an instrument share a gain. The lane under the cursor has a blue rule over its strip. No meters yet.

## 582 · 2026-10-31

- **Hold Shift over a wire to see what it sends.** A small box beside the pointer lists the wire's last eight messages, newest first: when (tick), the value (with the note name when the wire goes to a note or pitch input), and the volume and length where there are any. Control, chord and weights wires are read by the target rather than sent, and the box says so. Messages are collected only while the Node Sequencer tab is open and playing.
- The vocoder demo is now the tuned version from the project file (same instruments, a different chord set and stab pattern).

## 581 · 2026-10-31

- **The Chord keyboard is in the bar under the graph.** Select a Chord tile and the bar shows its keyboard (click a key to hear it and add or take away that note, drag across keys to paint, drag the bars for volumes, arrows or wheel for octaves) beside its text, a Play chord button, and the parameters. The keyboard that grew over the tile when the pointer rested on it is gone, and with it the "Chord keyboard opens after resting" setting.
- **Parameters stack four to a column** in the bar, and the Duplicate and Delete buttons sit under the node's tag.
- **A selected node is obvious**: a tinted body, a heavy outline with a soft glow, brackets on two corners, and a rule across the top of the bar tied to a tag with the node's name.

## 580 · 2026-10-31

- **Probabilities in the steps node.** Give a steps node a list ("1.0, 0.3, 0.6", up to 8, % works too) and each click on a step moves it on: off, then each probability in turn, then off. A step is drawn filled to its probability and fires that often, rolled again every pass. With no list the steps are on or off with a level, as before (new steps nodes start with "1.0, 0.5, 0.25").
- **The node's properties are a bar under the graph** instead of a panel on the right. Click a step and the bar shows which step it is, its state and its probability, with the list beside it.

## 579 · 2026-10-31

- **A "master" switch on the Out node.** Off, the instrument is left out of the mix but a sidechain node in another instrument still hears it, so a carrier and a voice can feed a vocoder without being heard dry. (A sidechain used to hear what also went to the speakers.)
- The vocoder demo uses it: the pad and the stabs are only heard through the vocoder. It also takes the demo's own tuning (123 bpm, a wider Q, more noise, a different fourth chord), with the pad and stab levels back up.

## 578 · 2026-10-31

- **Hear a chord in the Node Sequencer.** Click a key on a Chord tile's keyboard and that note sounds while the mouse is down (drag across keys to play along them, as you paint them). Double-click a Chord tile, or press "Play chord" in its panel, to hear the whole chord with its note volumes. It plays on the instrument the chord is wired to (the first note node downstream of it), else the first instrument.

## 577 · 2026-10-31

- **A vocoder demo** (`?demo=vocoder`). Long chords are the carrier and short percussive stabs are the voice: a `pad` instrument plays Am9, Fmaj9, Cmaj9 and G9 (two bars each), a `talk` instrument plays comb-resonator stabs (a different resonance on every hit), and a `vox` instrument hears both through two sidechain nodes into a vocoder, so the chord only speaks when a stab opens it, in the colour of that stab. The notes come from the Node Sequencer: eight sparse bars, sixteen busy ones, eight sparse again. The master limiter is on in this project.
- The sidechain node hears an instrument after its output gain, so the dry pad and stabs stay faintly in the mix; the demo keeps them low and lifts the vocoder.

## 576 · 2026-10-31

- **A section node.** The clock drives everything as before; a section node passes the events it is given only while the song is between its start and end (in ticks, or in bars). With "end inclusive" off the end tick itself is left out, so the next section can start on it. `start` and `end` fire on the first and last tick, `on` is a control that is 1 inside, and `pos` runs 0 to 1 across the section.
- The node demo now brings its voices in with section nodes (the stab from tick 320, the arp from 448, sparse stars to 448 and denser after, wood, ping and dust) instead of a pattern of section numbers and pick nodes.

## 575 · 2026-10-31

- The Shader and DSP buttons are hidden from the left rail by default. A flask button at the right of the status bar (next to Lim) shows and hides them (also in Config: "Show the Shader and DSP views"); their shortcuts, Ctrl+Alt+G and Ctrl+Alt+I, work either way.

## 574 · 2026-10-31

- **New Node Sequencer nodes.** **Pattern** is a row of cells like a small pattern editor: each event steps one cell, a number is sent on, a dot is a rest (the rest port fires instead). Click a cell to change it (a dot, then 0 up to "max", then a dot again; Shift goes backwards), or write the list in the panel. **switch** sends an event out of one of four outputs (by a number at pick, or by the event's own value); **pick** lets one of four inputs through; **gate** is and / or / a-unless-b of two event streams; **counter** counts and wraps (and fires wrap); **compare** sends yes or no by a test against x; **flip** alternates between two outputs; **once** passes only the nth event; **ratchet** repeats an event; **latch** remembers a number and sends it again when asked; **drunk** is a random walk. (A merge node is not needed: any number of event wires can go into one input.)
- **A new demo made of nodes:** open it with ?demo=interstellar-nodes. A pattern of chord numbers moves a Phrase for the pad, sub and wind; a pattern of section numbers brings in the stab, arp, stars, wood, ping and dust through pick nodes; the Shepard glide is a bar counter into a ramp; swells and drops are patterns; the arp and stab ask a latch for the chord that is sounding.
- A wire between two ports that are less than 30 pixels apart across is a straight line.
- A project opened while the Node Sequencer is hidden is fitted to the window when it first shows (it came up tiny before).

## 573 · 2026-10-31

- **The Node Sequencer is drawn as a line drawing, and runs from the top down.** Inputs are along the top of a node and outputs along the bottom; wires run vertically. A node is a thin box with its word in it and its value after it ("EVERY ÷4", "NOTE pad"), as wide as its words; the nodes that draw something (steps, euclid, lfo, Voicing, Chord) keep a title band with a dashed line under it. Outlines, corner squares and wires are drawn dim until something happens on them. Ports are smaller outlines whose shape says the kind: square event, circle control, diamond chord, triangle weights.
- Projects from before are turned a quarter once when they open (what ran left to right now runs down); wires you had bent find their own way again.
- An empty Node Sequencer says what to do in a readable page over the canvas, which goes as soon as there is a node.
- The Node Sequencer's rail icon is a tree of boxes now, so it no longer looks like the Instruments icon.

## 572 · 2026-10-31

- **Chord tiles have a keyboard.** Rest the pointer on a Chord tile (nearly still, for half a second: Config, Editing, "Chord keyboard opens after...", 0 for at once) and a three-octave keyboard grows over it. Click a key to add or take away that note, drag across keys to paint, drag the bar under a lit key for its volume, the arrows or the wheel move the octaves, Esc or moving away closes it. The tile's text becomes the plain note list; if the notes make a chord the tile names it ("A min7"), and notes that are not part of it follow in the accent colour (also on the keys). Notes added past the node's notes setting raise that setting (up to 8). New in `nodeseq/chordkeys.js`; the naming and editing are in `chordtext.js`.
- The Chord tile's label now shows the chord the notes make (and the stray notes) instead of the typed text cut short.

## 571 · 2026-10-31

- The CPU readout (average, peak, late) is cleared each time Play starts, so it only describes the run you are listening to.

## 570 · 2026-10-31

- A **latency?** button on the status bar switches latency compensation on and off (the same setting as Config, Playing, Delay compensation). Its tooltip explains what it does.

## 569 · 2026-10-31

- The CPU meter ignores the first second after Play. Starting a song builds voices and fills buffers, which showed up as a false peak and late blocks.

## 568 · 2026-10-31

- Arrangement: pattern boxes no longer get thicker outlines in places. The lane columns were 14 characters wide, which is a fractional number of pixels, so box edges landed between pixels and snapped unevenly. Column, header and tick-number widths are now whole device pixels (measured again when the font or the screen's pixel ratio changes), and the lane names in the header sit in boxes of the same width so they stay above their cells.

## 567 · 2026-10-31

- The top bar is simpler: the Open button is now a **File** menu with Open, New, and New From Existing (Clear Arrangement, Clear Patterns and Arrangement), then Save, Export and Backups. The Save, Export, Backups and New buttons are gone from the bar; the project name stays. Arrow keys, Enter and Esc work in the menu, and the submenu opens when the pointer rests on it. The menu is in `ui/filemenu.js`.

## 566 · 2026-10-31

- New shader template, **Holey torus**: a ray-marched thin-walled ring with staggered rows of round holes, tumbling on two axes; the tube has a half turn round the ring and a wave of twist travels round it, so the rows of holes writhe. It glows on lane hits and keeps to C1/C2. Three numbers to expose: `twist`, `holes` (size) and `speed`. A ray-marcher, so one of the heavier templates.

## 565 · 2026-10-31

- New effect, **Pogue** (Effects, Modulation): a grubby multi-voice chorus. Up to eight voices read the sound back at delays that wander between `mindelay` and `maxdelay`, each at its own speed up to `rate`; `change` blends their smooth sines towards random targets, `resolution` is how many times a second they move (low values step) and `inertia` how slowly they glide. The wet sound goes through a high-pass and a low-pass (each with Q), `saturation` and `degrade` (bit depth, with `dither` as error feedback and `errormix` blending towards the rounding error), and is fed back to its own side (`feedback`) and the other (`xfeedback`). Stereo is mono, wide (each side its own voices) or spread (voices panned across); interpolation is none, linear or cubic; `pregain` and `postgain` in dB. About the cost of the plain chorus at its defaults.

## 564 · 2026-10-31

- New machine **Clang**: struck metal. The body rings through 28 resonances; `shape` morphs from a thin round plate (cymbal, ride: bright, uneven, long) to a large hollow barrel (low, dull, boomy). `damping` is the damping ratio of the ring, `highdamp` how much faster the highs die, `thump` a falling-pitch body push with a little saturation, `strike` the beater (soft mallet to hard stick), `position` where it is hit, `stretch` bell-like or pipe-like spacing, `wash` the cymbal sizzle, `width` stereo spread. Note off damps it like a hand on a cymbal. Instruments menu: Clang; node menu: Synths.

## 563 · 2026-10-31

- **SunVox import.** Open a `.sunvox` file (Open, like a MOD) and its notes and arrangement replace the project: each module that plays notes gets a lane on a plain synth named after it, each SunVox pattern becomes a pattern on the lanes it plays, and every placement, clones included, sits where it was on the SunVox timeline. Tracks a module plays on become its note columns (up to eight); velocity comes across, a note off with no module stops whatever its track last played, and effects and controllers are left out. One SunVox line is one tick; at speed 6 that is four to the beat at the same BPM, and a speed that does not divide 24 keeps the tempo through the BPM instead. The parser is `src/project/sunvox.js`.

## 562 · 2026-10-30

- Shift + mouse wheel in the pattern editor moves one row per notch.

## 561 · 2026-10-30

- The pattern editor now runs down to the top of the status bar: it measures again until no more rows fit, refits when the font size changes (rows were left over after a smaller font), and the spare margin and page padding under it are gone.
- Scrolling the pattern editor is lighter: rows that did not change are remembered by tick, rows that only moved are moved in the page instead of rewritten, and a wheel notch now moves about an eighth of the rows shown (at least four) instead of always four.

## 560 · 2026-10-30

- Stream Manager columns no longer jump: the table has fixed column widths, and the voice count and load percent sit in right-aligned fixed-width numerals, so a longer string or an extra digit stays inside its own column.

## 559 · 2026-10-30

- **Delay compensation moves the playhead.** With the setting on, the position every view shows (the pattern and arrangement playheads, the visuals, recording) is where the sound is, not where the song is: it is the `chain` time behind the sequencer. Recording needs no extra offset as a result.
- Fix: Snarl could keep sounding when a note on and its note off arrived in the same audio block, and a late note off for an older note could stop a newer note. Both are fixed, and every envelope now lets go whenever the key is up.

## 558 · 2026-10-30

- **Delay compensation, stage 3: between instruments.** With the setting on, each machine's total delay is known and the quicker machines are delayed to match the slowest before they are mixed, so a drum machine with no delay stays on the beat with a pad that has a spectral effect. The whole mix then comes out as late as the `chain` figure in the status bar (live playing and the sound of the first beat come that much later too); recorded notes take it into account, and an export trims it off the start, so the file lines up with the beat. The one **Delay compensation** setting (Settings, Playing) switches all of it, inside machines and between them, off entirely.
- (The playhead followed in 559.)

## 557 · 2026-10-30

- **Delay compensation, stage 2: inside an instrument.** Where audio paths of different delay meet at a node (a dry sound and a spectral or oversampled branch going into a mixer, say), the quicker ones are delayed by whole samples to match the slowest, so everything arrives together. The delay is a hidden node the compiler inserts (`compdelay`), recomputed whenever the machine is loaded, so changing a node's `size` or `quality` is followed. New setting **Delay compensation** (Settings, Playing; on by default) switches it; with it off a machine is compiled as before. Next stage: lining the instruments up with each other.

## 556 · 2026-10-30

- **Delay compensation, stage 1: nodes say how late they are.** Spectral nodes (blur, harmonic/percussive split, spectral dynamics, cross synthesis, Body blur) declare one frame (1023 to 4095 samples, by `size`); the oversampled ones (saturator, multiband saturator, distortion, waveshaper, amp) declare the delay of their oversampling filters by quality. A graph's delay is the longest audio path to its output (`src/audio/latency.js`). The status bar now shows `chain N ms`: how late the slowest instrument's sound comes out, when it is 1 ms or more. Nothing is delayed yet: the next stages line up the branches inside an instrument and the instruments with each other, behind one general toggle.

## 555 · 2026-10-30

- New synth, **Snarl** (Synths, and in the new instrument list): a monophonic, semi-modular style voice built round **two resonant filters in a row**, a high-pass then a low-pass, each with its own cutoff and peak. With both peaks up and the cutoffs close together the peaks meet and it screams; `edge` drives the second filter harder so it bites. Oscillator 1 is saw, triangle, pulse or noise; oscillator 2 is saw, square, pulse or **ring** (multiplied with oscillator 1, for bells and clangs); plus a noise generator. Envelope 1 (delay, attack, release) moves the pitch and both cutoffs; envelope 2 (attack, hold, decay, sustain, release) is the amplifier; a modulation generator (triangle, saw, ramp, square, random) moves pitch, both cutoffs and level. Portamento, key tracking and velocity. Polyphonic through the voices node (it starts with one voice).

## 554 · 2026-10-30

- New synth, **Jaw harp** (Synths, and in the new instrument list as "Jaw harp"): a plucked steel reed drones at the note's pitch and the mouth, three resonances at the formants of a vowel, picks out its harmonics. `vowel` sweeps u, o, a, e, i (the wah, and the tune); `mouth` makes the cavity bigger or smaller; `track` makes the vowel follow the note; `focus` is how sharply it picks harmonics. `drive` narrows the puff of air for each swing of the reed (more harmonics), `twang` is the pluck (a sharp start and a slap), `breath` adds noise, `body` lets some of the plain reed through, `decay`/`release` are the reed's ring and damping. Polyphonic through the voices node; vowel, mouth, focus and drive are exposed as the instrument's first four knobs, and the vowel and the rest answer pattern commands.

## 553 · 2026-10-30

- New effect, **Body blur** (Effects, Spectral): smooths the body of a sound and leaves its hits alone. Each frame is split into held tones and attacks (as the harmonic/percussive split does); the tones are blurred across frequency (`smooth`), followed by a running average (`time`) and given a gentle high cut (`round`), while the attacks pass straight through in time. A crushed pad turns silky and the snare keeps its snap. `split` sets how firmly body and hits are told apart, `quality` (standard or eco) works the split out every other frame for about half the CPU, `size` is the frame length, `mix` is dry against smoothed.
- The harmonic/percussive split and Body blur now share their body/hit detection (`src/audio/hpmask.js`); the split sounds the same as before.

## 552 · 2026-10-30

- New demo, `?demo=weights` ("weights of a chord", your version): four Chord nodes into a Phrase node whose index is stepped by a sequence of bar numbers from a euclid pulse, a tilt sweep from an lfo, and the pad's cutoff and resonance moved by two more lfos.

## 551 · 2026-10-30

- Node Sequencer: the **scroll wheel zooms** about the pointer (it scrolled before, and zoomed only with Ctrl); holding the middle button pans.
- Fix: switching theme repaints the Node Sequencer at once, instead of only after the pointer moved into it.

## 550 · 2026-10-30

- Node Sequencer: tile borders are the theme's accent colour, almost see-through (a node that is selected, playing or just got an event is drawn solid).
- Fix: tiles now hide wires that run behind them (the fill used the canvas's own see-through background; it now uses the page colour).

## 549 · 2026-10-30

- Node Sequencer: colour returns, quietly. Wires are a deep tint of their kind (amber events, teal controls, violet chords, olive weights), close to the ink, and ports are rings in the same colour. Dashes and port shapes stay, so kinds can still be told apart without colour. Note volume bars, weight bars and step cells take the same tints.
- Fix: the editor could pick the dark palette on a light page.

## 548 · 2026-10-30

- Node Sequencer: **drag a wire's straight stretches away from tiles**. Rest the pointer on a wire and a pair of arrows appears in the middle of the stretch nearest to it; press near the arrows and drag to slide that stretch sideways (snaps to the grid). A wire that runs backwards has three stretches to move. Double-click the arrows to let the wire find its own way again. Positions are saved with the project and kept when nodes are duplicated.

## 547 · 2026-10-30

- Node Sequencer: a new **schematic look**. Nodes are outlined boxes, everything is drawn in one ink colour, and wires run in right angles with rounded corners. Wire kinds are told apart by their dashes (solid events, dotted controls, long dashes chords, dots weights). The playing chord gets a heavy outline.
- The Chord tile is wider and holds its keyboard inside the body, with the chord name on top.
- Fix: in build 546 wires were not drawn at all (a stray comment swallowed the stroke call). They are drawn again.

## 546 · 2026-10-30

- Node Sequencer: **route points**, a dot that passes on what comes in (one for events, controls, chords and weights), for bending a wire around other nodes. Double-click a wire to put one on it, or drop a wire on empty space and pick "route". Drag from the middle of a dot to wire out of it; drag its rim to move it.
- Wires can be **switched off** without deleting them: Alt+click a wire, or select it and press M, or right-click it. A wire that is off is grey and dashed and carries nothing (a chord wire that is off drops that chord from its Phrase node).
- The keyboard under a Chord node now follows the volumes as they are while playing: tilt, level and a Voicing node moving show in the bars as they happen.
- **Phrase** has a `length` input and a length knob: how many ticks its chords last. A number arriving at `length` stays in force until the next one (a Pseq of lengths gives every chord its own). The Chord node has the same knob. Events can now carry a length for the note they play, which the note node uses unless its own length is wired.
- The lights that run along wires after an event were drawn on the wrong wire when control wires came before event wires in the graph; fixed.

## 545 · 2026-10-30

- Node Sequencer: nodes are now small tiles. A glyph and one short value (the chord, the instrument, the parameter, the division) replace the header, the port names and the parameter lines; the group colour is the stripe on the left edge, and the parameters are in the panel as before. Ports are dots spread along the edges (events square, controls round, chords diamond, weights triangle), and resting the pointer on one shows its name and kind; on a node, its type and id. Steps, euclid, lfo and Voicing draw their own picture in the tile; a Chord node keeps its keyboard under it. A patch takes about a tenth of the room it did.
- Existing graphs are moved closer together once, the first time they are loaded (the graph records this as `ui: 2`).

## 544 · 2026-10-30

- Node Sequencer: three new nodes in a Chords group. A **Chord** node holds one chord, written as a name (`A min7`) or as notes (`A2 C3 E3 G3`, each with an optional volume: `A2@100 C3@60`), and has a volume for every note (drag the bars in its panel), plus level, variation (a random nudge to every note each time) and tilt (bass-heavy to top-heavy) as knobs or as control inputs. It draws two octaves of keyboard under it with the notes lit and a bar under each for its volume. A **Phrase** node plays the chord whose number arrives at its index port (it wraps round); a new chord port appears as you wire chords in, and the chord being played lights up, with the wire into it. A **Voicing** node is a row of note volumes (lowest note first) that can feed the weights port of any number of Chord nodes.
- Two new wire kinds: chords (violet diamonds) and weights (green triangles). They are pulled by the node they go into, so a chord can feed a Phrase node without an event.
- New demo, `?demo=voicing` ("weights of a chord"): four Chord nodes into a Phrase node, a tilt sweep from an lfo, bass from the chord root, and the group B arpeggio.

## 543 · 2026-10-30

- New demo, `?demo=nodes` ("chords in the nodes"): a sixteen-bar song for the Node Sequencer. Pchord lists drive a rolled pad (poly note), a bass that echoes its root through delay and chance nodes, and an arpeggio in group B that a run node starts at bar four; an lfo sweeps the pad filter and an ad envelope plucks the arpeggio filter. Kick and hats are ordinary pattern lanes.

## 542 · 2026-10-30

- Node Sequencer: a **Pchord** node (Values) steps through a list of chords, one name a line, written as in the Chord machine ("C maj7", "F# 13sus", "E min9(11)"; a dot is a rest). Each event sends every note of the chord out of `note` (and the root out of `root`). Parameters: octave, inversion, notes (most notes kept), strum (subticks between notes) and direction (up, down, alternate). Names it cannot read are listed in red.
- The `note` node has a new **poly** setting (default mono, as before): the notes of a chord then sound together and each ends on its own.

## 541 · 2026-10-30

- Two saturators (Effects, Distortion in the node menu), sharing one curve stage (`audio/nodes/saturation.js`). The curve is chosen by `type`: soft (tanh), tape (a gentler arctangent), tube (lopsided, so it adds even harmonics) or clip (a cubic soft clip). `drive` is in dB and the level is kept about the same, so you hear what the curve does and not only that it is louder; `bias` leans on the curve for even harmonics; `mix` and `out` as usual.
- **Saturator** (`saturator`): one curve for the whole sound, with `bass` (everything below it stays out of the curve, so a kick or bass stays clean; 20 Hz is off) and `tone` (a lowpass after the curve).
- **Multiband saturator** (`mbsat`): the sound is split in four bands at three crossovers (the same phase-aligned split as `split` and `mbcomp`), and each band has its own drive and gain, so the lows can be warmed gently while the highs get a bite. `solo` hears one band.
- Both have a `quality` switch: standard runs the curve at 2x oversampling, eco at 1x, hq at 4x. In a quick offline timing the saturator costs about 0.4%, 4% and 9% of real time and the multiband one about 3%, 16% and 39% (eco, standard, hq), so eco is the way to save CPU in a busy song.
- Tests check the harmonics each curve makes, that the loudness stays about level as drive goes up, that bass keeps a low tone out of the curve, that mix 0 is the dry sound, and that the multiband bands solo and take their own drive.

## 540 · 2026-10-30

- Cardinal: a new `quality` choice, standard or eco. Standard is the sound exactly as it was (it is the default, so no song changes). Eco works out the slow pitch, fm and pulse-width moves every 8 samples instead of every sample, which saves two powers a sample for every voice: in a nine-voice lead from a real song its cost fell by about a fifth, and the output differs from standard by about -56 dB. No HQ mode yet. A test checks that standard is bit for bit the default and that eco stays close to it.

## 539 · 2026-10-30

- Drum synth: the click is a short burst of noise, and its first sample started at full level, so every hit began with a small step that was different each time (a tick that seemed to come and go at random, and that the picture of the sound hides). The click now fades in over about 0.15 ms. In an offline render of a hollow kick, hit onsets with a step that stood out of the waveform went from about half of them to almost none.
- Looked at, not changed: a song with a nine-voice Cardinal lead spends about three quarters of its audio time in that one node, which leaves little room when the screen is busy (the Stream Manager shows each instrument's cost). Cardinal itself is untouched.

## 538 · 2026-10-30

- Pattern editor: the playhead (line or band) and the loop lines were placed from a calculated row height and top edge; they are now placed from the rows themselves (each row is an element, and the line goes to its offsetTop). Reported as a playline stuck at the top of the grid while playing with the loop on, which could not be reproduced here; a row height measured at the wrong moment (or off by the font, the browser zoom or the screen's pixel ratio) is the likely cause, and this no longer depends on one. The playhead does not depend on Follow: with Follow off the grid stays still and the line travels down it. The arrangement already worked this way.

## 537 · 2026-10-30

- Three new spectral effects (Effects, Spectral in the node menu), all working in overlapping FFT frames of 1024, 2048 or 4096 samples, so each adds one frame of delay (the dry sound of `mix` is delayed to match). They share a small frame helper, `audio/nodes/stft.js`.
- **Harmonic / percussive split** (`hpss`): one input, two outputs. `harm` gets the held tones, `perc` gets the hits. A median along time keeps the horizontal lines of the spectrum, a median along frequency keeps the vertical stripes, and the two decide, bin by bin, where each part of the sound goes; the masks add up to one, so both outputs wired together give the sound back. `length` (ms) is how long a tone must last, `width` (Hz) how broad a hit must be, `sharp` how hard the two are told apart.
- **Spectral compressor / tilt** (`specdyn`): a compressor for every frequency bin. Threshold, ratio, attack and release per bin, smoothed across neighbouring bins so it does not whistle, make-up gain, and `tilt` in dB per octave about 1 kHz to lean the whole spectrum brighter or darker.
- **Cross synthesis** (`xsynth`): the broad spectral shape of the `mod` input is laid over the sound at `in`, which keeps its own phases. `amount`, `smooth` (how broad a shape) and `detail` (also lend the modulator's harmonics).
- Tests: the split's outputs add up to the input, a tone goes to `harm` and clicks to `perc`; spectral dynamics at ratio 1 is the sound, a loud bin is pressed, a 6 dB tilt makes two octaves four times louder; noise takes a sine's colour, a silent modulator gives silence, amount 0 is the carrier.

## 536 · 2026-10-30

- Equaliser: the response picture beside the node is now something to grab. Drag a band's dot sideways for its frequency and up or down for its gain (the gain allows for the other bands, so the dot stays under the mouse); turn the wheel over a dot to widen or narrow it (Q); drag the small triangles at the top edge for the low and high cut. The parameter panel follows as you drag.
- Renaming an instrument (Ctrl+F2) or a lane no longer stops the song: it reloads and carries straight on from the row it was on. (Copy, move, remove and import still stop it.)

## 535 · 2026-10-30

- First screen: the lava metaballs are centred. The shader kept the camera and screen-centre offsets tuned for the square live picture (a nudge right and up); the splash copy now looks straight down the middle, so the blob mass sits under the WAX logo. The live picture is unchanged.

## 534 · 2026-10-30

- Pattern editor: the undo trail (the last five things done, newest a bright chevron, a "waypoint set" note) now shows in the row above the status bar in the pattern editor too, in the empty space under the grid, as the arrangement already did. Both views share one undo stack, so it is the same row; it was only the arrangement that drew it. The drawing moved into its own small file (seq/undotrail.js).

## 533 · 2026-10-30

- Script: progressions circle back. `progression(...)` now ends, by default, on a chord that leads back into the first one (`end: 'loop'`), so when it plays again the home chord does not sound twice; `end: 'home'` keeps the old full stop on the home chord. New `nextChord(list, length, key, mode, opts)` gives the next chord of a progression of your own, steered so that the length you choose comes round, and `leadsHome(name, key, mode)` says whether a chord leads back to the home chord. It is the same walk as `progression`, tried again until its end is right, so it still sounds like the style rather than being forced.
- Chord lab: Suggest next uses it, chord by chord, from the chords you have already clicked, and starts again once the length is reached. When the last chord leads back to the first, the wheel draws a dashed return arrow and the strip ends with ↺ and the first chord. Major and Minor now switch between a key and its relative minor (the same notes), so C and Am, rather than moving round the wheel.
- The ?demo=progression song's second half is regenerated with it: it ends on Dm7, which leads back into Am7 where the song starts.

## 532 · 2026-10-29

- First screen: the metaball backdrop now uses the same shader as the live picture (531): the orange to red background, five balls with the wider blend and the tuned lighting. There is no song on the first screen, so a click swells the balls a little, nothing is held, and the pointer still pulls the first ball. This replaces the pink and green version of 530.

## 531 · 2026-10-29

- Live picture: the built-in shader is now the lava lamp version: an orange to red background, five metaballs (one for each of the first five lanes) in a hot orange-red, bigger swells on a hit (a hit grows its ball a lot more), pitch lifting a ball further, a wider blend between them, and a slightly shifted camera. Pictures that use their own shader are untouched.

## 530 · 2026-10-29

- First screen: the metaball backdrop sits in a lava lamp's room. The background fades from light pink at the top, through a pale warm white, to light green at the bottom, with a soft glow where each lamp bulb would be. The blobs are lit by them: near the top they turn pink, near the bottom green (more the closer to the edge), and in the middle they keep their teal. Their shading and glowing thin necks are unchanged.

## 529 · 2026-10-29

- Drum synth: no more clicks when a hit lands on a voice that is still ringing (a long decay, or a sustain above 0, with a hit before the last one has died away). The sine restarts at phase 0 on every hit, so the output jumped from wherever the old tone was to zero, by an amount that depended on where in its cycle the old tone happened to be; that is the click that came and went. The old output now carries on into the new hit and fades in about 1.5 ms, so the step is no bigger than a fresh hit's own start.

## 528 · 2026-10-29

- Script: chords and progressions. `chord('Am7')` and `chords('Am7 Fmaj7 C G')` give chords for `tbin`, one per hit (names as the Chord node reads them; options `octave`, `inversion`, `spread` close/open/drop2, `max`, and `lead: true` to turn each chord to the inversion that moves the fewest notes from the one before; a smaller chord switches the spare note columns off). `prog('I vi IV V', 'C', 'major')` turns roman numerals into chord names (any mode, sevenths, `bVII`, `vii°`, `V7/ii`). The circle of fifths: `fifths`, `cycle`, `relative`, `parallel`, `triads`, `neighbours`, `dom`, `tritone`, `pivot`. `progression(8, 'A', 'minor', { style, sevenths, spice, seed })` suggests chords by likely moves (styles pop, jazz, techno) and bends to end back on the home chord.
- Script tab: chords(...) calls written with plain text get a preview under the editor (the chord names and the notes they play, or the reason a name is wrong). The tutorial has a Chords section with a chord lab: the circle of fifths as a clickable wheel, a strip for the progression, Suggest next (a progression that comes home), smooth voicing, sevenths, and a button that puts the tbin line in the try-a-line box.
- New demo: ?demo=progression, "round the circle": a pad, bass and arpeggio written with these helpers (the script is in the Script tab), eight bars down the circle of fifths in A minor and eight bars of a suggested progression.

## 527 · 2026-10-29

- Arrangement: the pattern name label shows only while Shift is held. Hover a pattern, hold Shift, and its name appears on the dark label; let go and it disappears. With the mouse outside the view, Shift shows the caret pattern's name. Shift on its own does nothing else in the view (modifier-only presses are ignored and keep the selection), so Shift+arrows, Shift+click and the other shortcuts work as before; the label just shows while Shift is down.

## 526 · 2026-10-29

- Arrangement: the pattern name label belongs to whichever of the mouse and the caret moved last. Moving the mouse over the edge of a pattern, or between patterns, no longer makes the label of the highlighted (caret) pattern pop up; the mouse leaving the view hides the label, and moving the caret (keys, click) shows its pattern's name.

## 525 · 2026-10-29

- Arrangement: the pattern name chip (523, 524) is gone again, and pattern names are off by default: a pattern's cell shows its two-digit number, in the left four characters that the minimap leaves clear. The name of the pattern under the mouse, or under the caret when the mouse is elsewhere, shows on a dark label at regular size at the top of that pattern. H (or "Sequence editor: show pattern names" in Config) puts every name in the cells; the statusbar always gives the name.

## 524 · 2026-10-29

- Arrangement: the pattern name chip is easier to read: 11 px regular instead of 9 px bold (small bold text blurred on Windows), white on near-black, a little taller. It covers a bit more of the minimap behind it.

## 523 · 2026-10-29

- Arrangement: a pattern's number and name sit on a small dark chip in a small bold font (as wide as the name), so the minimap behind it no longer clutters them.

## 522 · 2026-10-29

- Arrangement minimaps: the first four characters of every pattern cell are left alone (the pattern's number and name are written there), and the picture uses the space from there to the right edge: notes, note lengths, caps and the parameter strip are all scaled into it, so even a lane with dozens of parameter columns stays inside its pattern. A cell with less than one character left shows no picture.

## 521 · 2026-10-29

- New demo, open it with `?demo=acid`: "acid rain", eight bars (128 ticks) of acid techno at 138 bpm. One meta machine plays five machines (kick, hat, clap, a 303-style squelch and a comb-resonator metal), with a spacer carrying the machine's name between the groups of columns. The drums start alone, the squelch line comes in at bar 3 with accents and slides and its filter opens up through the song, claps and metal join at bar 5, and a hat and clap roll closes the loop.

## 520 · 2026-10-29

- Arrangement minimaps of a meta machine's lane: the parameter strip no longer runs out of the pattern's cell (with 29 parameter columns it drew past the right edge, over the next lane); it squeezes all columns inside. Relative notes are drawn as notes (80 is the root, 00 a note off) and spacers are left out.

## 519 · 2026-10-29

- Meta machine, third build: spacer columns. "+ Spacer" at the top of the Selections editor adds a gap between groups of columns; it is drawn as a thin rule in the pattern editor and the cursor skips it. Give it a header and the name is written over it, naming the group that follows. It is a column like the others in the list (move, duplicate, remove; "ticking adds after the selected column" puts it where you want).
- A machine that a meta machine plays for the first time loses its lane if that lane is empty, so the bound machines do not take up room in the arrangement. A lane that holds patterns stays (remove it by hand if you want it gone).

## 518 · 2026-10-29

- Meta machine, second build: the Selections editor. Select a meta machine on the Instruments screen and it stands where the graph would. On the left the other instruments of the song, unfold one to see what it offers (note, note relative to a root, velocity, triggers, exposed parameters) and tick a thing to add a column for it; untick to remove it. On the right the columns in order, with a header of your own, the kind of a note (as it is, or relative; switching clears that column's cells), the width of a parameter, and the root of a relative note (80 is the root), and ◀ ▶ Remove Duplicate (two columns may drive one parameter). Removing a column that holds data asks first. A new column is empty in every existing pattern and nothing moves.
- In the pattern editor 00 in a relative note column is drawn in the accent colour (a note off), the status line says which column of a meta lane the cursor is in ("grid · col 3 t1") with its full name, and a relative note reads as the note it plays ("81 = C#4"). Renaming an instrument keeps the meta machine playing it; removing one takes its columns away.

## 517 · 2026-10-29

- The `?demo=concrete` techno is now played by one meta machine: a single "grid" lane whose 29 columns proxy the kick, hat, clap, metal and tom (their notes, velocities, hits and parameters), and the five machines have no lanes of their own. The metal and the tom are 2hex notes relative to a root (E-5 and C-3, 80 is the root). The patterns are four rows long and placed where the music goes. (The first version's hat tone sweep at tick 51 was lost to two overlapping patterns; it now plays.)

## 516 · 2026-10-29

- New demo, open it with `?demo=concrete`: four bars (64 ticks) of techno at 134 bpm from five percussion machines, a kick, a hi-hat, a clap, a comb-resonator metal percussion and a tuned tom. Each pattern holds only one hit or a few rows and is placed again and again, some early, some late; the sound moves through parameter cells on every machine.

## 515 · 2026-10-29

- Meta machine, first build (the engine; its editor comes next): a new instrument kind, "Meta machine (plays other instruments)", whose pattern columns are proxies of other instruments. A column can play an instrument's notes as they are, or as a 2hex cell relative to a root note (80 is the root, 81 a semitone above, 7F one below, 00 a note off), or carry its velocity, a trigger (the hat's Cl and Op) or any exposed parameter. Two columns may drive the same parameter. Headers are short and numbered per kind in column order: n1 n2 (notes), v1 (velocity), t1 (trigger), p1 p2 (parameters); a column can have a header of its own. Columns of a machine that has been removed are left out. There is no screen for choosing the columns yet.

## 514 · 2026-10-29

- Shader screen, Knobs list: the row you last used (dragged, ticked, reset, exposed) is shaded, with an accent bar on its left, and stays shaded until you use another row, also when the list is rebuilt after you edit the code.

## 513 · 2026-10-29

- Shader screen: two piano-roll shaders that show every lane at once, each lane in its own colour. "Roll, all lanes" is one roll, time left to right and pitch up, where notes of different lanes overlap and glow. "Roll, stacked" draws each lane as a see-through sheet, the sheets stacked in space one behind the other, so overlapping notes of several machines stay visible. Notes last until the next note or note off of their lane (at most the "note length" knob). Knobs: note length, octaves, centre, and for the stack the view angle (30 is isometric, 90 stacks them straight up) and spread. Turn off Pattern skeleton to hide the lane names drawn beside the picture.

## 512 · 2026-10-29

- Samples screen: "(whole sample)" now stands to the left of the Select row's hide button, so the slice list no longer runs into it.

## 511 · 2026-10-29

- Samples screen: the Record button is red again (with a dot, and a pulsing Stop while it records). The slot list is wider, so the × button has room.

## 510 · 2026-10-29

- Samples screen: the sample list is now a row of numbered slots, like Impulse Tracker's. A filled slot has ▶ (hold to hear it), Replace and × buttons; an empty slot is dimmed and has a Load… button (the files fill that slot and the next empty ones). The separate Load samples button is gone (L still works, and you can drop files on the screen).
- Replace puts a new audio file into the slot and keeps its name, level and pan, so every instrument that plays the sample follows (and is rebuilt when it goes between mono and stereo). The sample's loop points and slice markers are cleared, as they belonged to the old audio. The sample browser does the same with Shift+Enter.
- Record has its own tab, next to Browse, under the slots; the last tab used is remembered. The mouse wheel scrolls the slot list.

## 509 · 2026-10-29

- Samples screen: Load, Record and Browse now share one slate panel in the style of the sample editor above it: dim labels, flat tinted buttons, a `>` selection bar in the list, and a Name / Speed / Length / Size readout (exact frame count for WAV files) beside the waveform. Load and Record sit on one line. Same keys, playhead and resizable waveform as before; the waveform is drawn in the text colour.

## 508 · 2026-10-29

- Sample browser: a thin red playhead runs across the waveform while a sample plays. The waveform can be dragged bigger or smaller with the grip in its bottom-left corner (drag left and down to grow it; double-click the grip to reset); the size is remembered.

## 507 · 2026-10-29

- Sample browser: in browsers without the folder picker (Brave switches it off by default) Choose folder now opens the ordinary folder chooser and lists everything below it, subfolders included. It cannot remember the folder between visits; a small Choose files button is still there. To get the remembered folder in Brave, turn on brave://flags/#file-system-access-api.

## 506 · 2026-10-29

- Picture colours: the picture on the splash and the shader screen now has eleven palettes (Teal as before, Ember, Sunset, Rose, Gold, Lime, Forest, Aurora, Ice, Violet, Mono) and a Custom choice with two colour boxes, all in Config.
- Samples (F2): a Browse section. Choose a folder once (Chromium keeps it, with one Reopen click after a restart; other browsers get a multi-file chooser). Up and Down move and play each sample; Enter, or a double click, loads it as a new sample; Right opens a folder, Left or Backspace goes up, Space replays, Esc stops, letters jump to a name. A small waveform shows beside the file with its size, native sample rate, channels, bits and length.
- Browser: a file bigger than 10 MB (Config: Sample browser ask limit) is not read at all until you say so; Space or the Preview button plays it, Enter twice or the Load button loads it.

## 505 · 2026-10-29

- Shader screen: seven new light shaders in the template list (Ripples, Marble, Truchet, Sunburst, Moire, Lissajous, Waves). Most cost a tenth or less of the built-in metaballs.
- Shader screen: a guide under the editor (open it from the line below the status bar). What the shader is given, the look-ups, writing one in small steps, the rules of GLSL ES 1.00, the built-in functions, what things cost, what each template teaches, and where to read more. The whole examples have a "Try it in the editor" button (Ctrl+Z gets your own text back).

## 504 · 2026-10-29

- Shader screen: dragging a number slider (or typing) no longer makes the picture stutter. A changed shader is now compiled in the background (KHR_parallel_shader_compile, where the browser has it) and the old picture keeps running until the new one is ready; only one build is in flight at a time, so a slider cannot pile them up. A mistake in the text still falls back to the built-in picture, as before. Browsers without the extension build as they did.

## 503 · 2026-10-28

- Code node: tuple assignment, `a, b, c = x, y, z;`. All values on the right are worked out first, so `a, b = b, a;` swaps. A wrong count gives an error.

## 502 · 2026-10-28

- Code node (GenExpr): plays from notes. New read-only names freq (Hz), gate (1 while a key is held), vel, note and trig (1 for the first sample of a new note). In front of a Voices node every voice is its own copy of the code.
- Templates list above the code box: sine voice, detuned saw pad, FM bell, plucked string, kick drum, hi-hat, echo, bitcrusher, ring modulator, soft clipper. "The code I had before" undoes a template.
- New instrument kind Code: the code node (sine voice) into Voices, with four knobs exposed as columns.
- Fixed a compiler bug: sin, cos, tan, abs, min, max, round, floor, tanh and other math functions failed with an internal compiler error.
- Help page for the code node with the language, the note inputs, recipes and the limits.

## 501 · 2026-10-28

- Top row: the thin line under the value fields (len, bpm, swing, tpb, bar) is gone. A field that you are editing still shows a faint highlight.

## 500 · 2026-10-28

- New time readout at the right of the top row (after tpb and bar): the estimated length of the song at the current tempo, as minutes and seconds, from the song length in ticks, or from the loop when the loop is on (then it says loop). A tempo set in the master lane is not counted.

## 499 · 2026-10-28

- Sequence editor: the outlines of the patterns are 50 percent more transparent (their opacity went from 45 to 22 percent). Nothing else changes.

## 498 · 2026-10-28

- A sampler node added to any instrument (Basic, sampler) now has the cc button in its parameter panel, and Parameter view: hide command parameters hides its 70 or so repeat, retrigger, vibrato, jump and jitter parameters, as it does for a sampler instrument. They come back with the same button.

## 497 · 2026-10-28

- New Amp node (Effects, Distortion group): a valve guitar amplifier in one node. A preamp of 1 to 4 valve stages (gain, bias for the even harmonics, a bright lift), a tone stack with bass, mid and treble in three voicings (scooped, cutting, chiming), a power stage with master and sag (the supply gives under load), depth and presence, and a speaker cabinet (open 1x12, closed 2x12, stack 4x12, or none for use with a Convolver), then level and mix. The two distortion stages run at 1x, 2x or 4x oversampling. It has a help page (F1) and a glyph.

## 496 · 2026-10-28

- The bpm box in the top row is wide enough for five digits and the decimals (such as 128.25) while you edit it, and the tempo now follows every nudge, spinner step and typed digit at once instead of when you leave the box.

## 495 · 2026-10-28

- Pattern editor: Up on the first row and Down on the last row now stop there instead of jumping to the other end of the song. A new Config option, Up and Down wrap round the ends, brings the wrapping back.

## 494 · 2026-10-28

- Help (F1) page for the Chord node: how to use it, the full list of what can be typed in a chord name, how the notes are placed, the Chd, Oct and Str columns, how to put a Chord node into any instrument (for example one built on Cardinal), and its limits.

## 493 · 2026-10-28

- New demo song for the Chord node, chords (open it with ?demo=chords): 84 bpm, 24 bars. One Chord node holds your seventeen chords in slots 00 to 10; every chord row is a single trigger note plus the Chd, Oct and Str columns. A bass comes in at bar 4 and the drums at bar 8, and the last eight bars move down an octave.

## 492 · 2026-10-28

- New Chord node and instrument kind (Chords). Type chord names into 256 hex slots (00 to FF), such as F# 13sus, Eb 9sus4, E min9(11), G Major 7th, Db 7#9(no5), Db 7(#9#5), Cm7/Bb, plus the classical symbols for major, diminished and half-diminished, bass notes after a slash, sus, add, altered and left-out notes. The Chd column picks the slot a note plays (an empty slot plays the note as it is) and the one-digit Oct column sets the octave of the root. Also inversion, a limit on the number of notes, a strum in ms from the lowest or highest note, and a follow switch that moves the chord with the note. The editor lists every slot in pages of 16 with the notes it makes (bad names are marked) and a reference of what can be typed.

## 491 · 2026-10-28

- The New menu item that cleared everything is now called New file.

## 490 · 2026-10-28

- Pattern editor: the Insert key no longer switches note preview on and off (the backslash key still does).

## 489 · 2026-10-28

- New synth node and instrument kind, Cardinal: a monophonic virtual-analogue lead (behind the voices node for chords). Two oscillators (triangle, saw, pulse, sine, noise) with semitone and fine tune, key tracking, hard sync, fm from osc 1 into osc 2, ring modulation, a mix, noise and 1 to 5 unison voices; a filter that is lowpass 24 or 12, bandpass, highpass or notch with cutoff, resonance, key tracking and distortion; an amp envelope and a mod envelope (sweeping cutoff, osc 2 pitch, fm and pulse width); two LFOs with five waves and six destinations; glide and slide. Beside it are pictures of the oscillators (the real output), the filter response, both envelopes and both LFOs.

## 488 · 2026-10-28

- Shader view: choosing Built-in (the button or the dropdown) now stores a real copy of the built-in metaballs in the project shader, so it can no longer turn into whatever the Config default shader holds, and editing it changes only that copy.

## 487 · 2026-10-28

- Live picture: if the browser drops the graphics context (after a long idle, a sleep or a driver reset) the picture now comes back by itself instead of staying blank until the page is reloaded.

## 486 · 2026-10-28

- Audio: after a long idle the browser can suspend the audio context, and Play then seemed to do nothing. Play now wakes the context first (and coming back to the tab does too); if the audio device still does not answer, the status line says so.

## 485 · 2026-10-28

- Graph editor: Alt+V on a selected node (or group) keeps the picture beside it (a filter response, an envelope shape) showing when it is not selected; a small dot marks such nodes. Alt+V again stops.

## 484 · 2026-10-28

- Graph editor: dragging from a free input port now draws a wire from it (drop it on an output) instead of moving the node; Shift+drag on a port that already has wires also starts a new wire. Grab the node by its body to move it.

## 483 · 2026-10-28

- Graph editor: dragging from an output port that has wires now picks a wire up too (Tab chooses which); Shift+drag from it starts a new wire. Wires being dragged are drawn as curves like the others.

## 482 · 2026-10-28

- Graph editor: Tab over a port with several wires now always chooses the wire (it was swallowed when the canvas did not have the keyboard focus or a node panel took the key).

## 481 · 2026-10-28

- Graph editor: the pulse of a hovered port is gentler (about a pixel instead of up to three and a half).

## 480 · 2026-10-28

- Arrangement: the top edge of the grid now lines up with the top edge of the pattern list panel (it was 8 pixels lower).

## 479 · 2026-10-28

- Arrangement: the grid and the pattern list beside it now start at the same height.

## 478 · 2026-10-28

- The line under the toolbar at the top, running across the whole window, is much fainter.

## 477 · 2026-10-28

- Arrangement and pattern grids: the frame shown while the grid has the keyboard focus (the lines along its top and left edge) is much fainter.

## 476 · 2026-10-28

- Graph editor wires: the port under the mouse pulses slowly. Drag from an input port to pick its wire up and drop it on another input, or anywhere else to unplug it (Esc puts it back); Shift+drag does the same from an output port (a plain drag from an output still makes a new wire). With several wires on a port, Tab (Shift+Tab back) chooses which one is lit and picked up.

## 475 · 2026-10-28

- Insert menu: searching for scale (or map) finds the Range node.

## 474 · 2026-10-28

- Range node: a picture under the sliders shows which port it feeds, the whole span of that port (in Hz, ms ...) and the stretch lo..hi lit up on it; unwired it says so.

## 473 · 2026-10-28

- Graph editor: control operators in the Control menu. Range scales a 0..1 signal onto real values (type Hz, ms, dB ...) and hands the port it feeds the 0..1 it expects: lo and hi take the port's own limits and units, a frequency port sweeps evenly across octaves, and each wire out of a Range is scaled to its own port. With nothing on its input, Range is a knob in real units. Add and Times work at control rate (lower an LFO, scale it, multiply two controls). Int is a number box with slider, typing and + / - buttons; Float is the same without the buttons.

## 472 · 2026-10-28

- Arrangement screen: the page no longer shows a scroll bar down the right edge when nothing is off screen (the arrangement already runs down to the status bar, and 6 pixels of extra padding below it made the page just taller than the window).

## 471 · 2026-10-28

- Add instrument list: a new group, Samplers, comes first and holds the Sampler and the MOD channel (ProTracker); Synths follow.

## 470 · 2026-10-28

- Drum synth, a new node for the Graph editor (and an instrument kind in Add instrument): a drum hit built from a body, noise and a click. The body is a sine whose pitch falls from a start pitch to an end pitch along its own ADSR pitch envelope, with a pitch multiplier and key tracking from a root note. The noise has an amount, a colour (white, pink, brown, blue, violet), a low-pass and its own volume envelope. The click is either synthesized or the start of a sample from the node's sample list; for a sample click, Click tail smoothing fades its end so it does not tick. The node panel draws the three envelopes, the click on its own (with the smoothed stretch shaded) and the whole root note as composed from the current settings, with its first 25 ms enlarged. The pictures are the node's own code run offline, so they show what is heard.

## 469 · 2026-10-25

- Sample editor: right-click with a selection offers "Copy selection to a new sample", which makes a sample of its own in the list from just that stretch (slice markers inside it come along) and leaves the original alone.

## 468 · 2026-10-25

- Stream Manager: an eye button in the bottom bar (or Ctrl+Alt+E) slides a drawer up from the bar's top border. Every lane shows its machine, live voices, level and its share of the audio block, with Reset and Cut buttons (and Reset all, Cut all, Resume all). Cut stops a machine and skips it, so it costs no CPU, until Play is pressed again; Reset rebuilds it (voices, delay tails, filter state). Hidden by default; nothing is timed while it is closed. Wax runs one AudioWorklet for everything, so the lanes are shown as parts of it.

## 467 · 2026-10-25

- Left rail: the Dock button sits at the bottom of the screen buttons, below a thin divider line.

## 466 · 2026-10-25

- Node Sequencer, a new screen (Ctrl+Alt+N): a graph of nodes that plays beside the pattern lanes, which can stay empty. Amber square ports carry events on ticks and subticks, cyan round ports carry controls at signal rate; wires are drawn behind the nodes and a light runs along one each time an event passes.
- Nodes: clock, steps, euclid, Pseq and Prand lists, random, math, probability, delay, gate, counter, lfo, envelope, scale and more, a script node (a few lines of JavaScript per event), and the outputs: note (plays any instrument) and set (moves any exposed parameter). Press A or right-click for the palette; drag a wire onto empty space to add a node for it.
- Subticks are set per project (1 to 16). Nodes belong to one of eight groups (A to H); "Pattern lane" adds a lane whose G1 to G8 columns start and stop the groups from a pattern. With Rec armed, the notes the graph plays are written into the lanes of their instrument. The graph is saved in the .wax file and is part of WAV export.

## 465 · 2026-10-25

- Test: Note preview must default to on. The smoke test fails if the setting's default is anything but true, if a fresh start (nothing saved) has it off, or if its definition in config.js says `def: false`.

## 464 · 2026-10-25

- GenExpr code box: a full syntax suite. Declarations, control words, built-in operators, constants, inputs and outputs, numbers, operators, punctuation and comments each have a colour, and the names you declare are coloured by what they are (a Param, a History, a Data or Delay) wherever they are used. The colours are mixed toward the theme's text colour, so they read on the dark and the light themes alike.
- The bracket beside the caret and its partner are outlined, a bracket with no partner is underlined, and the other uses of the word under the caret are shaded.
- Rest the pointer on a word for its help: an operator's signature and what it does, or what a name in the code is (a knob shows its number, range and default).
- Fixed: on every named theme the theme's textarea colour put the plain text over the colours, so the highlighting was hidden; the code box now keeps its text transparent.
- Config, Picture: default shader: the explanation runs the full width with the code box under it, instead of the box being squeezed beside the text.

## 463 · 2026-10-25

- Sample screen: a playhead, a thin translucent red line over the waveform, runs while a sample plays (keys, Space, the slice buttons). It follows the sample's loops and is an estimate from the clock, so it is not exact if the sound is tuned or has effects that change its speed.
- The slice button "play to the next marker" now stops at the next marker (a one-shot ignored the stop and played to the end). Clicking a playing button cuts it at once.
- Fixed: letting go of a key in the sample screen never released a looping sample (the note-off was lost in a comment); it is released now.

## 462 · 2026-10-25

- Sample screen: every slice marker in the list has two icon buttons. The first plays from that marker to the next one (to the end of the sample for the last marker); the second plays from the marker to the end of the sample. Clicking a button that is playing stops it, and the clicked marker becomes the active one.

## 461 · 2026-10-25

- Instruments tab: hovering an instrument in the list tints the row quietly and keeps its text colour, instead of the bright highlight that was hard to read on the light themes.

## 460 · 2026-10-25

- New `tpb` field (ticks per beat) beside bpm. Changing it rescales the bpm readout so a tick keeps its length and the music its tempo: a kick every 8 ticks at tpb 8 sounds like one every 4 ticks at tpb 4, and reads half the bpm. The bpm field now takes decimals (rescaling 125 bpm to tpb 8 gives 62.5) and a wider range, 1 to 800.

## 459 · 2026-10-25

- Sample editor: the cursor says what a drag would do. Over a slice marker (within a few pixels) it turns to the move cursor when Alt is held, or whenever the loop, sustain loop and selection are all hidden, and then a plain drag moves the marker without Alt. Away from the markers it is a regular pointer.

## 458 · 2026-10-25

- Instruments tab: the Name box and Rename button are gone. Ctrl+F2, or a right-click on an instrument in the list (a menu with one item, Rename), opens a small box over its row; Enter renames, Escape leaves it.

## 457 · 2026-10-25

- Graph: wires always run behind the nodes; a node is filled with the graph's background first, so a wire under it no longer shows through.
- Instruments tab: the node preset drop-down reads "(preset list)", with the delete cross beside it and the name box and Save button on the row below.

## 456 · 2026-10-25

- Envelope drawing beside a selected node: no box, only four corner ticks close around the drawing, so nodes under it show through; a faint fill under the curve; the A D S R letters are gone and the readout sits right under the graph. About a third shorter.

## 455 · 2026-10-24

- New `genexpr` node (Effects > Code): a node whose sound is code. A GenExpr-style language (History, Param, Data and Delay declarations, assignments, if / else, `?:`, around fifty operators including phasor, cycle, noise, delta, slide, mix, scale, wrap, fold, peek, poke and delay `.read` / `.write`) is compiled to JavaScript once per edit, never per block. `in1` `in2` come in, `out1` `out2` go out; each `Param` becomes a knob (p1 to p8) scaled to its own min and max.
- The code panel has line numbers, highlighting, and every mistake underlined where it is, listed with line, column and a hint ("did you mean sin?"). A bad edit keeps the last working code playing.

## 454 · 2026-10-24

- Dropdown lists (the New instrument picker and every other select): the open list has a darker background and full-contrast text in every theme.

## 453 · 2026-10-24

- New `sweep` node (Filter & EQ): a one-knob filter that starts out of the way. 0 leaves the sound untouched, below 0 closes a lowpass from the top, above 0 opens a highpass from the bottom; resonance grows in with the distance from the middle and the first few percent fade the filter in, so there is no dry/wet seam. 12 or 24 dB, and a `mod` input (a full swing is 1.0) for auto-filtering.

## 452 · 2026-10-24

- New `ladder` node (Filter & EQ): a 24 dB resonant ladder lowpass that sings at full resonance, with a built-in LFO (log-scale rate 0.01–20 Hz, depth in octaves, four shapes), a `mod` input in octaves, drive, and a smoothed dry/wet `mix` to morph the filter in and out of a chain.

## 451 · 2026-10-24

- Instruments tab: Voices lines up with the "selected node preset" heading and Tracks with its list.

## 450 · 2026-10-24

- Instruments tab: NoteCols is now called **Tracks**, the numbers sit next to their words, the preset box is headed "selected node preset", and its two boxes (the list and the name field) start at the same edge.

## 449 · 2026-10-24

- Instruments tab: Voices and NoteCols are stacked with narrow number boxes, and the node preset box (shown when a node is selected) sits to their right, right-aligned.

## 448 · 2026-10-24

- Graph: **undo and redo** (Ctrl+Z, Ctrl+Y or Ctrl+Shift+Z) for nodes, wires, parameter values and exposed columns, with a history of up to 100 steps for each instrument. A finished edit (mouse up, key up, a field changed) is one step.
- Graph: wires are easier to hit with the mouse (the whole length of a long wire now counts, not just a few points along it).

## 447 · 2026-10-24

- Graph: right-click on a wire opens the node menu to put a node into that wire. The node is placed in the middle of the wire, connected to both ends, and the nodes to its right move over to make room.

## 446 · 2026-10-24

- Dark and Black themes (and System when the system is dark): the pattern colours in the arrangement are solid instead of a tint over the editor's background, so they no longer mix with it. The other themes are unchanged.

## 445 · 2026-10-24

- Arrangement: the grid and the side panel now run all the way down to the top of the status bar instead of stopping short (the window-fit rows use the whole height).

## 444 · 2026-10-24

- Sequencer: the undo line under the grid is a trail of chevrons. The most recent undoable operation is bright, the older ones fade to the right, "undo" has even space on both sides, and a set waypoint shows after the trail.

## 443 · 2026-10-24

- Instruments tab: the Add node button is gone from the left panel (double-click the graph for the node menu).

## 442 · 2026-10-24

- Instruments tab: the instrument list and the selected instrument's controls (name, Rename, voices, note columns, Add node, node presets) are one retroslate panel on the left, with New instrument, Presets, Preset library and Instrument file in a second panel below. The graph now starts at the top of the page.

## 441 · 2026-10-24

- The flat-panel look of the Sample screen and the Instruments tab's left panel now has a name: **retroslate** (a note in the stylesheet, for applying it to other panels).

## 440 · 2026-10-24

- Instruments tab: the left panel is styled like the Sample screen: one flat panel, flat text-like buttons, a brighter instrument list with a faint border, brighter text fields, and the four preset buttons (Save new, Overwrite, Rename, Remove) on one line.

## 439 · 2026-10-24

- New node **route** (Effects, Routing): a small dot that passes a signal through unchanged, to branch a wire to any number of places or gather a tidy path. It is its own port: wires enter at its left edge and leave from its right, and its name shows only when selected. Stereo stays stereo.

## 438 · 2026-10-24

- New demo **phase** (`?demo=phase`), written by Claude from a brief of Aphex Twin, Curtis Roads, Stockhausen and Philip Glass: a Glass-style cell that grows one note at a time and is then eaten from the front; serial "points" (durations 1 2 3 5 8 13 21) through a frequency shifter and spatial rotation; microsound clouds that thicken into texture; a broken beat in sevens with an acid line, a warm pad and a tempo rush; and the cell again, thinned to one note.

## 437 · 2026-10-24

- New demo **suite** (`?demo=suite`), written by Claude with the Wax tools and no direction: five short atonal studies, each with its own set of nodes and silences between. Plucked strings through tape; FM bells through a frequency shifter and plate; woodblock, comb percussion, clap and hat with echoes, crusher and gating; a wavetable drone through phaser, shimmer and spectral pan with a broken acid line; and a coda of ghosts.

## 436 · 2026-10-24

- DSP view: the DSP circle sits halfway down the code with a thin arrow pointing left, to show the circuit unfolds that way.

## 435 · 2026-10-24

- DSP view: the circuit starts hidden; a small **DSP** circle at the right of the code opens it (× or the Circuit button closes it). The divider between code and circuit drags to any width, and the width is remembered.

## 434 · 2026-10-24

- DSP view: a **Circuit** beside the code. A node's per-sample loop is read as plain arithmetic and drawn as a signal flow: the streams in on the left, a symbol for each operation (+ − × ÷, a function such as tanh, a ?: switch), a one-sample delay (z⁻¹, dashed wire back) for every variable read before it is written, orange blocks for what was set before the loop, and the output on the right. Hover a symbol to light its line in the code. Where a node has several loops each gets a tab, and what cannot be read (an if, a nested loop) is left out and counted. Switch it off with the Circuit button.

## 433 · 2026-10-24

- Live picture: a new shader template, **Cells** (a Voronoi mosaic). Every cell belongs to one lane; a hit lights its cells, the pitch picks the colour, a held note keeps them warm, and the walls between the cells flash with the beat. Choose it from Config > Visual > Start from a template.

## 432 · 2026-10-24

- **Alt+M** now works in the pattern editor too, as the pair of Alt+S: Alt+S solos the lane under the cursor, Alt+M mutes it (both in the sequence editor and the pattern editor).

## 431 · 2026-10-24

- Sequence editor: **Alt+M** silences the whole lane (it was Shift+M), so the Alt shortcuts sit together; M still starts a mute from the row.

## 430 · 2026-10-24

- A player: `<wax-player src="song.wax" art="cover.png" title="Name">`, a web component that plays a `.wax` song with the real engine and no tracker around it (square artwork, play/pause, a progress line you can click to seek, the length and tempo; one plays at a time). `player.html` is a page of them built from a small `tracks.yaml` in the root (title, `.wax` file, picture), and plays the list in order. It is published with the app.

## 429 · 2026-10-24

- Graph view: taking a node out and joining the wires round it is now **Alt+R**; plain R is the keyjazz key it always was on a generator, so the two no longer collide.

## 428 · 2026-10-24

- Wax tools for Claude: an MCP server (`tools/wax-mcp`, named in `.mcp.json`) that validates a `.wax` file, outlines it (what plays when), renders it offline with the engine the page uses (no browser, no sound card) and measures the result: peak, LUFS, clipping, level, band balance, onsets and stereo correlation per section, with `solo` / `mute` per lane. A skill (`.claude/skills/wax`) teaches the file format, the pattern row syntax and the working loop.

## 427 · 2026-10-24

- The demo song, from your edited version: the Shepard tone now comes in after 8 s and fades in over 30 s (a ramp written in a new Lvl column of its lane); the arp lane holds each chord in four note columns and the Arp node plays it (up and down over three octaves, its step quickening from quarters to sixteenths in a new Rate column); a new woodblock lane (E minor pentatonic hits at uneven distances, through a Prisma Canyon echo and a hall); and a new Duette lane of Detroit-style stabs (minor 9th, major 9th and minor 11th voicings of the chord that is playing, a 3-3-2 syncopation, five voices).

## 426 · 2026-10-24

- The first-screen line sits in an off-white, filled cartouche.

## 425 · 2026-10-24

- The first screen now reads "musical spreadsheet - click to enter".

## 424 · 2026-10-24

- New delay node, **Prisma Canyon**: a tape echo with four playback heads at 1, 2, 3 and 4 times the repeat time. Each head has its own level, its own pan and its own damp: a negative multiplier on the cutoff, so every line is darker than the one before (cutoff × 2^(−4·damp)). The loop has intensity (feedback, up to self-oscillation), tape saturation, wow and flutter, bass and treble shelves, an echo/dry/reverb mix, and the repeat time glides like a tape's.
- Its panel shows a canyon view: a row per delay line in its own colour, each echo fainter than the last, laid out on a ruler in tracker ticks (or milliseconds when there is no tempo), with each line's pan and cutoff beside it.

## 423 · 2026-10-24

- Duette (and any machine that keeps a note column on one voice): a column now finds its voice by its column number instead of by the pitch of its last note, so two columns playing the same pitch (a unison, an octave doubling written as the same note) can never fall onto one voice and leave the other column silent. Notes that carry no column (the keyboard, a trigger) are allocated as before.

## 422 · 2026-10-23

- **Limiter switch** on the status bar (the "Lim" button beside the meters button): switches the master limiter on and off. It is the master lane's `Lim` parameter, so it is saved with the project, follows the pattern column and the parameter panel, and lights up when the limiter is on.
- **Multiband compressor** (Effects > Dynamics > "Multiband compressor", or the `mbcomp` node): four bands (low, low mid, high mid, high) split at three crossovers with the same phase-aligned 24 dB per octave filters as the band splitter, each compressed on its own with its own threshold, ratio, attack, release and gain; the knee is shared and each band is stereo-linked, so the image does not shift. With nothing to compress the bands add back to the original level. `solo` plays one band alone to set it up, `mix` blends with the dry sound for parallel compression, and `out` is the gain at the end. The low band starts with a slow attack to let the front of a kick through, the high band with a quick one for hats.

## 421 · 2026-10-23

- The master limiter starts **off** (`Lim` 0): it changes the sound of the mix more than a safety net should, so it is there when you ask for it. Switch it on with the `Lim` column of the master lane, or the Limiter parameter of the master lane. A project that was saved with it on keeps it on. The limiter meter shows the level either way, with nothing held back while it is off.

## 420 · 2026-10-23

- **Master limiter**, after the master volume, on by default: a lookahead peak limiter (1.5 ms) that keeps the whole mix under a ceiling so nothing clips, with one gain for both channels so the stereo image stays put. New master lane parameters and columns: `Lim` (on or off), `Ceil` (the ceiling in dB, default -0.3), `Gain` (dB into the limiter, up to +18: louder and denser, with the peaks held at the ceiling) and `Rel` (the release in ms). A project saved earlier gets the columns when it is opened. It also applies to the exported file. Peaks are sample peaks, not true peaks, so keep the ceiling a little under 0.
- **Limiter meter** in the meter band (Config > Meters > limiter, on by default): the level going in (grey), the level going out (green), the ceiling (dashed), and how much the limiter held back, hanging from the top, with the current and the highest value.

## 419 · 2026-10-23

- Duette: fixed clicks. A note started while the last one was still sounding or dying (a column's next note, a note after a `===` that was still fading, a stolen voice) sent the envelope back to zero in one step, which clicks. The envelope now starts again from where it is. A note cut (all notes off) fades over a few ms instead of stopping dead.

## 418 · 2026-10-23

- **Tape** effect (Effects > Distortion > "Tape", or the `tape` node): what a recording on tape does to a sound, in six qualities (`type`): studio reel, chrome cassette, ferric cassette, worn cassette, dictaphone and dubbed copy, each with its own brightness, low cut, head bump, hiss, wobble and dropout habits. `age` wears any of them: darker, more wobble, more hiss, more dropouts. `drive` is the tape saturation (squashes loud parts, adds warm harmonics), `wow` is the slow pitch drift (shared by both channels) and `flutter` the fast shiver (a little different in each), `hiss` and `dropouts` (short dips in level and brightness, each channel on its own) scale those, `tone` moves the loss of highs, and `mix` blends with the clean sound, which is delayed by 4.5 ms to match.

## 417 · 2026-10-23

- **Duette is polyphonic**: a new Duette instrument starts with 3 voices and 3 note columns (set both in the Instruments screen; at 1 voice it is the mono lead as before). Every note column keeps to one voice, so portamento and the Sld slide work along each column, from that column's own last note, and the columns together play chords. A new `columnVoice` flag on a node type asks the voice allocator for this; other polyphonic machines still let a note ring out through its release while the next one takes another voice.

## 416 · 2026-10-23

- **Duette**, a monophonic two-oscillator lead voice (Sources > Synths > "Duette", or New instrument > "Duette (two-oscillator mono lead)"). Oscillator 1 is saw, triangle or square, oscillator 2 saw, triangle or noise (16' to 2', detune up to an octave, and a Mod switch for sync or ring modulation); each has a Shape that folds a saw or triangle into more harmonics, or narrows a square. A resonant two-pole low-pass filter that rings by itself, then Drive. One envelope is also the amplifier: A/D (a note is a blip), A/G/D (held while the note is held) or gate, and it moves the pitch of both oscillators, of oscillator 2 alone, or the cutoff, in either direction. One LFO (saw, triangle, square; fast up into the audio range, slow, or one shot per note) moves the pitch, the shapes or the cutoff. Portamento (always, or only when notes overlap), a per-note slide in the Sld column, key tracking, and velocity to level and cutoff. It is the sound only; the pattern is the sequencer. The instrument has Sld, Cut, Res, Int, Dec, Sh1, Sh2 and Drv columns and commands 01 to 12.
- Fixed: Normalise, the fades, Reverse, Silence and the other edits that change a sample without changing its length did not redraw the waveform until something else did. It redraws at once now, and on undo and redo.

## 415 · 2026-10-23

- **Detect chords** (Samples screen: the "Detect chords…" button in the bottom line, or Shift+H): listens to the sample, or the selection, and finds the notes of each chord, made for a piano playing chords. The recording is cut at every onset (or into steps of 1, 2 or 4 beats at the recording's tempo), and in each part the notes are found from the spectrum by their harmonics (the hammer's first 40 ms are skipped, and a note's partials are not counted again as notes of their own). The dialog lists the chords with their names and notes (C, Am, G7 ... named as the chord palette names them) before anything is written; the settings are the most notes in a chord, the weakest note kept, and the recording's tempo (0 is the song's), which decides where the chords land. **Write to pattern** makes a new pattern in the lane you pick, at a tick you pick: the notes of each chord go across the lane's note columns, with note-offs where each chord ends. It is one undo step; if a pattern is in the way it says so and writes nothing. Octave doublings are found when the octave's own partial is clearly there. A mix with drums, or a single-note line, will not come out well.

## 414 · 2026-10-23

- **OSC out**, a machine that sends the notes of its lane as Open Sound Control (Sources > Synths > "OSC out (Renoise, Max, ...)", or the `oscout` node). It makes no sound: it sends `/renoise/trigger/note_on` (instrument, track, note, velocity) and `note_off` with Renoise's own numbering, so Wax can play a Renoise song's instruments (switch on Renoise's OSC server in Preferences > OSC, UDP). Parameters: `instrument`, `track` (-1 is the current track) and `transpose`; `mode` 1 sends Wax's own `/wax/NAME/note_on` and `note_off` (MIDI note, velocity) for Max, SuperCollider and the like. The computer keys play it in the graph view like any other machine.
- A browser cannot send UDP, so the messages go to a small relay: `node tools/osc-relay.mjs [--port 8765] [--to 127.0.0.1:8000] [--log]` (no packages needed; Settings > OSC relay port must match). Wax connects when the first note is sent and says in the status line if no relay is listening. Messages go out as soon as the page hears of them, with no time tags yet.

## 413 · 2026-10-23

- "Insert lane…" in the arrangement view now places the new lane **to the left or to the right of the lane you right-clicked**: two rows at the top of the menu (● marks the side, and it is remembered for the session; nothing goes before the master lane). **New instrument…** no longer sends you to the instrument screen: it lists the kinds (synths, sampler, blank) right there and makes the instrument with a default name, a number added when the name is taken (clap, clap2, clap3), and its lane. **Instruments without a lane…** puts a lane for an existing instrument on the chosen side. Lane names count up the same way (clap2, clap3, not clap22).

## 412 · 2026-10-23

- "Insert lane…" in the arrangement view is down to two entries: **New instrument…** (takes you to the instrument screen's new-instrument box, with the name field ready; Add makes the instrument and its lane) and **Instruments without a lane…** (greyed out when every instrument has one). The kind list and the list of all instruments are gone from the menu.

## 411 · 2026-10-23

- The arrangement view's right-click "Insert lane…" now opens with two entries before the instrument list: **New instrument…** (every synth kind, the sampler and the blank graph; it makes the instrument and puts its lane at the end) and **Unassigned instruments…** (the instruments that have no lane yet, greyed out when there are none). Below them the list of all instruments stays as it was. Menus taller than the window now scroll.

## 410 · 2026-10-23

- Dragging a selection in the arrangement view no longer stops when the pointer strays out of the grid (into the side menu, say). The drag now ends only when the button is let go, so coming back into the grid carries on growing the same block. The same fix applies if the button is released outside the window.

## 409 · 2026-10-23

- Dragging the graph view's size no longer leaves it blank until you let go. Changing the size clears the canvas, and the repaint waited for the next animation frame; the resize observer fires after a frame's callbacks, so a cleared canvas was sometimes shown first. The graph is now drawn in the same call that resizes it.

## 408 · 2026-10-23

- A clap synth (Sources > Synths, and in the new-instrument list as "Clap (burst noise)"): noise through a band-pass, shaped by a run of quick bursts (the hands: `bursts`, `spacing`, `burstDecay`) and a longer tail (`tailDecay`, `tailLevel`) that starts with the last one, in the 808 and 909 manner. `tone` and `q` set the band-pass, `spread` gives the two channels different noise for width, `drive` rounds the peaks. Like the hat it has no notes: the Cl column triggers it and the digit is the velocity. The instrument has Ton, Tai, Bur and Spc columns and ten commands.

## 407 · 2026-10-23

- **urugraVerb** (Effects > Reverb): your ArguruInspiredReverb3Opto gendsp, ported as it is. Four damped feedback combs per channel (the right channel read a little further back), six all-pass diffusers in series, a gentle low-pass and a mid/side width stage, with the very slow 0.11 Hz modulation of the delay times and the pre-delay inside the comb loops. Parameters keep the names and defaults of the gendsp: predelay, size, decay, damp, mod, dry, wet, width. Two small differences: the delay times glide for 10 ms when a parameter moves, so turning size or predelay does not click, and the buffers grow with the sample rate so the longest delay plus pre-delay always fits.

## 406 · 2026-10-23

- An impulse-response reverb, **convolver** (Effects > Reverb). Any sample in the project is the response (mono or stereo, up to 8 seconds): add one under the graph with Add sample, and it is saved inside the project. Controls: `size` stretches the room, `decay` fades the response out sooner, `predelay`, `lowcut`, `highcut`, `width`, `level` and `mix`; a pattern's Smp column can switch between several responses. It is partitioned FFT convolution in three stages (128, 1024 and 4096 samples) with the slow stage spread over the blocks between, so a long response stays cheap (about 8 percent of a block's time in my test with an 8 second stereo response); the sound is about 3 ms late. A new response, size or decay is rebuilt in the background while the old one plays on. The node's F1 help page lists where to find free impulse responses (OpenAIR, EchoThief, Voxengo, Airwindows, Samplicity and more).

## 405 · 2026-10-23

- Arrangement view: right-click anywhere on the grid, on a pattern or an empty cell, and **Insert lane…** lists the instruments. Picking one adds a lane for it at the end of the arrangement (the same as "Add lane for" under the list).

## 404 · 2026-10-23

- A comb filter (Effects > Filter & EQ): the signal is mixed with a copy delayed by one period of `freq`, which puts peaks at that frequency and its multiples. `feedback` rings them (a tuned resonator; feed it noise or clicks and it plays a string-like pitch; negative values drop it an octave), `ff` mixes in the delayed input once for notches, `damp` darkens the loop so the highs die first, `spread` detunes the two channels for width. The loop level is evened out, so more feedback does not mean louder.

## 403 · 2026-10-23

- Arrangement view: Left and Right no longer wrap round the ends. At the last lane Right stays put (and Left at the first). A small **Wrap** button beside "Add lane for" turns the wrapping back on, and the same switch is in Config (Editing). The master lane, which has no notes, is half as wide as the others; a Config switch (Editing) makes it full width again. Tab still cycles through the lanes.

## 402 · 2026-10-23

- Graph view: **R** with a node (or a lasso group) selected takes it out and joins the wires round it, so what fed the node now feeds what it fed. A mixer's inputs all go on to what it fed; control inputs and parameter ports go with the node. The out node stays, and a join that would make a loop is refused and changes nothing. On a generator R still plays a note, so use Delete there. Delete and Ctrl+X still remove without joining.

## 401 · 2026-10-23

- Granular: every note now starts the cloud at Position. Before, a note that arrived while the instrument's last note was still sounding or fading (a voice reused during its release) carried on from wherever Scan had moved the cloud, so where it started was hard to predict. The Position hint now says what it is: where the cloud starts when a note starts. Scan moves it on from there and Spray scatters the grains around it.

## 400 · 2026-10-23

- In the graph view, when a selected node shows both its envelope box and a scope, the two now sit side by side, level at their middles, a few pixels apart (the scope used to start at the node and could hide behind the envelope box).

## 399 · 2026-10-23

- Two new scopes for the granular node (click its eye, then pick them in the scope header, which now reads wave, cloud, grain, spec): **cloud** draws the sample it reads, the position line, the spray band and a bracket for each grain that is sounding, with a dot where it is reading now; **grain** lays the last 14 grains over each other, aligned at their start, inside the window they share (so size, shape, pitch scatter and reverse show directly). The grains are reported by the node only while a scope is open on it, so a granular node nobody watches costs nothing extra. The wave scope is the same triggered trace as before.

## 398 · 2026-10-23

- A woodblock synth (Sources > Synths, and in the new-instrument list). A noise strike rings four inharmonic modes whose energy leaks away as they sound: `damping` is how long the lowest mode lasts, `loss` makes the higher modes die faster so a click turns into a knock, `hardness` is the stick (velocity adds to it) and `inharm` spreads the modes. Two ADSRs are drawn beside the node, volume and pitch; the pitch one moves every mode by `bend` semitones and falls back. Pitch follows the note when `keytrack` is on. The instrument has three voices, one note column and Ton, Har, Dmp, Los and Bnd columns.

## 397 · 2026-10-23

- The DSP tab has a diode icon instead of the word. The Parameters, Ports and Kernel panel now runs down the right edge of the whole window, and the source area fills the space that is left, in width and height.

## 396 · 2026-10-23

- The DSP view folds code: a small arrow in the gutter closes or opens a block (the params list, the create function with its per-sample loop, and anything nested), leaving a grey "… 35 lines, per-sample loop …" marker you can click to open again. "Fold all" closes the top-level blocks so a big node reads as an outline; "Unfold all" opens everything. Folds are remembered per node while the page is open.

## 395 · 2026-10-23

- A DSP view (Ctrl+Alt+I, the pixel "DSP" icon in the rail): the code behind the sound, read only. A strip across the top lists an instrument's nodes in the order they run; picking one shows its own source file (fetched from the site, so it is exactly what runs), highlighted for keywords, calls, strings, numbers, operators and punctuation, with each per-sample loop shaded and numbered in the gutter. At the right: its parameters with their live values, its ports, and whether it has a WASM kernel. It opens on the instrument the Instruments screen is on.

## 394 · 2026-10-23

- The Select line of the sample screen has a hide / show switch too, in the same column as the Loop and SusLoop ones: it keeps the grey selection off the waveform (the edit tools still act on it, and dragging a new selection shows it again). Saved in Config (Sample).

## 393 · 2026-10-23

- Sample waveform mouse, reassigned: a plain drag (or Shift+drag) is the selection (grey); Alt+drag sets the loop region (A to B); Ctrl+drag sets the sustain loop region (a to b). Each loop's edges can be grabbed with its own modifier to move them. Alt+click without a drag still adds a slice marker, and Alt+drag on a marker moves it. Double-click clears the selection, Alt+double-click (away from a marker) the loop, Ctrl+double-click the sustain loop.
- The Loop and SusLoop lines of the sample screen end in a hide / show switch: it keeps that region off the waveform (starting to drag it shows it again). The switches are saved in Config (Sample).

## 392 · 2026-10-23

- Sample screen: with the mouse over the waveform, Space plays the sample from the start (for as long as it is held), and Alt+Space plays from the slice marker nearest to the left of the mouse (Ctrl+Space does the same, for systems that keep Alt+Space for the window menu). The status line says which slice it started from.

## 391 · 2026-10-23

- Auto-slice shows what it would do before it does it: the hits are drawn on the waveform as dashed teal lines (a preview only, nothing is stored) and follow the sensitivity and gap while you change them. Slice turns them into real markers. With no selection it works on the whole sample; with one, only on that part. A new tick box, Replace the markers in range (on by default), decides whether the markers already inside that range are replaced (they are drawn faint in the preview) or kept with the new ones added; markers outside the range always stay.

## 390 · 2026-10-23

- Auto-slice is a dialog now (Shift+E, or the Auto-slice button above the status bar on the Sample screen). It holds the sensitivity (slider) and shortest gap, shows how many hits those find as you change them, and Slice puts the markers in. Before, a result such as "No onsets found" only appeared as a short line at the foot of the screen, which made it look as if nothing had happened. The other sample settings stay in Config.

## 389 · 2026-10-23

- The Sample screen's auto-slice settings are one line above the status bar (shown only on that screen) instead of a column beside the sample list, where it overlapped the Slices text. The live picture and meters move up with the taller footer.

## 388 · 2026-10-23

- Settings where you use them. The Shader view has a Picture row under its toolbar (resolution, hit fade, pattern skeleton), and the Sample screen has an Auto-slice column beside the sample list (sensitivity, shortest gap, marker hex value, resynthesis branches). They are the Config settings themselves, so changing one in either place changes it in both.

## 387 · 2026-10-23

- Clicking the tick column to set the playhead works with the sticky tick column too, however far the lanes are scrolled sideways.

## 386 · 2026-10-23

- The tick column of the sequence editor stays at the left edge when you scroll the lanes sideways (as the pattern editor's already did).

## 385 · 2026-10-23

- A song can have several shaders (up to 16, 0 to F). The Shader view has a picker with + (new, a copy of the current one), Copy, Name and Delete. The shader lane gets a permanent Shd column: the digit you write there switches the picture to that shader from that row on, until the next Shd cell. Starting or jumping into the middle of a song looks back up the lane for the last Shd value, so the right shader shows. Exposed inputs are matched by name across shaders (each shader uses its own low and high; unused names are ignored), and an input only counts as unused when no shader uses it. Each shader is built once and kept, so switching is instant. While the Shader screen is open the picture shows the shader being edited. Older projects with a shader lane get the Shd column.

## 384 · 2026-10-23

- The picture's shader is saved with the project (song.shaders, a list: only the first is shown for now), so a project keeps the shader its exposed numbers belong to. A project without one uses the text in Config, now called the default shader. Editing in the Shader view marks the project as changed.

## 383 · 2026-10-23

- Patterns can animate the shader. In the Knobs panel of the Shader view each ordinary number has an "expose" button: the number in the code becomes kn("name", start, low, high), named from the variable it belongs to, and the project gets a "shader" machine and lane (made the first time) with a pattern column of that name, 00 giving low and FF high, up to 16 of them. They can be written, ramped and given curves like any other column; the picture reads them every frame. An exposed number shows in blue in the code, its knob follows the song, "unexpose" turns it back into a plain number, and an input no code uses any more can be removed. The shader lane is drawn faintly hatched, in the pattern editor and the arrangement, and is left out of the picture's own lane list.
- Whole-number (int) literals can't be exposed, since the picture's inputs are floats.

## 382 · 2026-10-23

- A Pause button next to Play (also the Pause key). It stops where the song is and keeps the place; Pause again, or Play, carries on from that row. Stop (F8) still stops for good, and Play from the cursor (F6) starts from the cursor as before. Notes held across a pause start again from the row.

## 381 · 2026-10-23

- Shader view: numbers are drawn on a faint chip (orange for floats, green for ints). Hover one, or put the caret in it, and a small slider appears just above it that writes straight into the text; drag a number sideways to slide it without opening anything (Shift: a tenth as fast). Floats keep their point and ints stay whole; "±" lets the range go negative (written as (-.3) so it can follow a minus), and unticking "live" puts the number back as it was. One Ctrl+Z undoes a whole slide. The "Number sliders" tick box switches all of this off.
- Shader view: a Knobs panel (tick box "Knobs") lists every number in the shader with its own slider, tick box and reset; hovering a row marks the number in the code.

## 380 · 2026-10-23

- Live picture: Config > Visual > "Picture: resolution" (300, 480, 720 or 1080 pixels each way). The shader sees it as R, and the lane names scale with it. The picture keeps its 300 px box on the page; the pop-out window shows the extra pixels, so it stays sharp when enlarged.

## 379 · 2026-10-23

- Shader template "Flock": birds that follow a leader's path, each a little later than the one before, facing the way the path goes and swaying apart; three birds per lane, flung out and lit by that lane's hits. It is a closed-form flock, since a picture shader keeps nothing from one frame to the next.

## 378 · 2026-10-23

- A Shader view of its own (the cube tab, or Ctrl+Alt+G) for the live picture's GLSL: colours for keywords, types, built-in functions, Wax's own look-ups and uniforms, numbers, strings and comments; line numbers with the failing line marked in red; the picture follows a moment after you stop typing. Tab indents (Shift+Tab outdents a selection), Enter keeps the indent, and undo works. The template list and the pop-out button are there too, and the built-in picture's source is shown to start from. The Config box for the shader stays, pointing to the new view.

## 377 · 2026-10-23

- Live picture: a pop-out button (the arrow at the picture's top right, shown on hover) moves it into its own always-on-top window (Document Picture-in-Picture: Chrome, Edge, Brave) that can go to any screen. It keeps animating while Wax is covered by other programs. The button again, or closing the window, brings it back.
- Four more shader templates: LEDs (a lamp matrix of the pattern), Kaleidoscope, Stars and Lava.

## 376 · 2026-10-23

- Live picture: five shader templates (rings, bars, tunnel, piano roll, plasma). Config > Visual > "Picture: start from a template" copies one into the shader box for editing; "Built-in metaballs" empties the box again. Choosing one replaces the box's text.

## 375 · 2026-10-22

- MP4 export always has AAC-LC sound now, which is what X and most sites require. Browsers without an AAC encoder (Brave has none, so the export used Opus) use a built-in one: the Fraunhofer FDK AAC encoder as WebAssembly (src/vendor/fdk-aac.mjs, about 480 KB, loaded only when needed). The status line says "AAC (built-in encoder)" when it was used.

## 374 · 2026-10-22

- Export shows a progress bar at the right end of the status bar (the render is the first half of an MP4 export, the encoding the second). Pressing Export again still cancels. The button keeps its icon afterwards, and its tooltip now mentions MP4.

## 373 · 2026-10-22

- Demo: bugsong replaced with the version that has no accidental loop.

## 372 · 2026-10-22

- Demo: "bugsong" (273 bpm, 15 lanes, 7 samples) is now one of the demos. Open the page with ?demo=bugsong. Any saved project placed in src/project/demos/NAME.wax can be opened the same way, with ?demo=NAME.

## 371 · 2026-10-22

- Live picture: a pattern skeleton over it. Every lane is a thin row of its notes around the playhead (8 ticks behind, 23 ahead), scrolling past a fixed line; pitch is the height of a tick and velocity its strength, and a note off is a small dash. The lane names stand down the left edge. Everything the skeleton draws, text included, is one muted blue, the colour of the first screen's text; nothing cycles through colours. Config, Visual: "pattern skeleton" switches it off. For your own shader: `cell("kick", dx)` gives the row dx ticks from the playhead (note starts, pitch, velocity, note off), `NL` is the lane count and `SKEL` is 1 when the skeleton is on.

## 370 · 2026-10-22

- Fix: a lane added in the session ("Add lane for", for example for a cloned instrument) said "this lane lists no parameters" when you right-clicked it for an automation curve, until the project was saved and reloaded. New lanes now list their curve targets (Volume and the exposed parameters) at once.
- New: a live picture driven by what the lanes play. Ctrl+Alt+V or the button in the status bar opens a 300 x 300 picture in the corner (the size of a video frame). It is a WebGL shader that is told, for every lane, when a note hits (a value that jumps to 1 and fades), the pitch and velocity of the last note, and whether a note is held. These come from the pattern cells themselves, so they are exact. The built-in picture is the metaballs of the first screen, one for each of the first four lanes. Config, Visual: the fade time, and a box for your own GLSL (a whole `main`, with R, T, BEAT, HITS, C1, C2 and LANE[16] ready, and look-ups by lane name or number: hit("kick"), pitch("acid"), vel(2), held("pad"), hits()). A mistake in it shows with its line number under the picture and the built-in one keeps running.

## 369 · 2026-10-22

- Export to MP4: Config, Export, "file type" MP4. The file has your album art (Config, "album art": pick any picture; it is cropped square and scaled to 300 x 300; with none, a card with the project name) as its picture and the song as stereo AAC (H.264 for the picture). A browser without an AAC or H.264 encoder gets Opus and VP9 instead, which most players read. The picture costs almost nothing, so the file is about the size of the audio. Uses the browser's own encoders and the vendored mp4-muxer (MIT).

## 368 · 2026-10-22

- Arp: the node now shows its 16-step mask, mode, rate, octaves, hold and transpose on its own face, so you can read it without selecting it (it follows the settings live). The demo's arps are placed clear of the other nodes.

## 367 · 2026-10-22

- New node: Arp (Control). An arpeggiator for an instrument: held notes, from patterns, keyboard or MIDI, become a stepped pattern locked to the song's tempo. 21 modes (up, down, up/down and down/up with and without repeated ends, converge, diverge, converge/diverge, as played, random, random other, random once, chord, repeat x2 and x4, pinky and thumb up and up/down, and the tracker-style interval cycle), rate from 1/4 tick to 16 ticks, gate, swing, octaves, transpose, hold, retrigger (never, every note, every 4/8/16 steps), offset, repeats, a seed for the random modes, played or fixed velocity with humanize, and a "thru" switch. The 16-bar step mask under the node sets the velocity of each step; no bar is a rest. Every setting can be written from a pattern column or driven by a wire. A full help page (F1) covers the modes, timing, mask and recipes.
- Demo: open the page with ?demo=arp for a 32-bar techno sketch with three arps (trance, offbeat chord stab, acid).

## 366 · 2026-10-22

- Patcher: control and parameter wires are drawn dashed, audio and stereo wires stay solid (Config, Graph: "Control wires are dashed", on by default).

## 365 · 2026-10-22

- Header: a project name field beside Save (it is the file name), and a * after it as soon as the project differs from what was last saved or opened. Ctrl+S works from any field, and when the browser's save dialog is used, the file name you pick becomes the project name.

## 364 · 2026-10-22

- Ctrl+S saves (Save as): the browser's save dialog opens for a name and a folder where it has one, otherwise the file downloads as before. The Save button does the same.

## 363 · 2026-10-22

- Script tab: the script and the scratch grid sit side by side (stacked when the script is docked), with a draggable splitter between them (default about 84 characters wide), and the tutorial column can be dragged wider or narrower too. Both widths are remembered.

## 362 · 2026-10-22

- Scratch pattern: a template menu with rhythm starting points (techno, minimal, house, breakbeat, 2-step, trap, son and rumba clave, bossa, dembow, one-drop reggae). Each fills the grid and stays fully editable.

## 361 · 2026-10-22

- Script tab: a scratch pattern. A small grid (time down, a column per voice) to explore triggers in before anything goes near a real pattern: click or drag cells, invert, rotate, reverse, clear, 8 to 64 rows, up to 8 columns. "script → grid" runs the script into it (each tbin fills the next column; hatched cells are the script's), "to script" writes the grid back as tbin lines, "play" loops it on the instrument under the pattern cursor, and "send to pattern" is the only thing that writes to a pattern.

## 360 · 2026-10-22

- First screen: the click-anywhere line moved down to 40 px above its original spot (halfway between the two).

## 359 · 2026-10-22

- First screen: the click-anywhere line unrolls a fifth faster and sits 80 px higher.

## 358 · 2026-10-22

- First screen: the click-anywhere line unrolls from its first letter and is a little lighter.

## 357 · 2026-10-22

- Config tab tidied: every group is now one card (the same description was repeated beside most settings), settings sit in the card they belong to (First screen look under Look, the graph ones under Graph, the vectorscope ones under Meters, the recording latency under MIDI, resynthesis in its own card), the group name is dropped from labels that began with it, every group has a short description, and the settings-file buttons at the bottom are headed Settings file instead of a second Backup.

## 356 · 2026-10-22

- Script help, when the script panel is docked beside the pattern editor, now opens the tutorial as a column to the right of the script editor (the dock widens to make room) instead of squeezing it in below.

## 355 · 2026-10-22

- The shortcut window no longer lets a long key list squeeze the descriptions out of view: the key column wraps and the descriptions keep their width, with no sideways scrolling.

## 354 · 2026-10-22

- Sampler: a new note now cuts the one-shot its own column was still playing (over the 06 nnaFade time; 0000 cuts at once), with no extra command needed. 1F nnaAll is on by default; write 1F 0000 to let one-shots ring on over the next note as before. Chords and other columns are left alone. The sampler help says so.

## 353 · 2026-10-22

- Sampler help: a new section, Making a new note cut the old one, says what to write (1F nnaAll 0001 and the 06 nnaFade time), and the command list explains 06 and 1F in full.

## 352 · 2026-10-22

- Sample screen: every slice marker can be reached. The slice column is now a small scroll box as tall as the sample's fields; it keeps its place when the screen redraws and scrolls to the active slice.

## 351 · 2026-10-22

- Sample screen: the slice markers now stand in their own column at the right of the sample's fields, so they no longer push the page down, and up to 24 are listed at once (the list follows the active slice) instead of 8 and '... 5 more'.

## 350 · 2026-10-22

- Script tab: the Euclidean preview under the editor now has a grid view (next to cards): time runs down in square cells, one column per pattern, with a column marking the rows where two or more patterns hit together; 16, 32 or 64 virtual rows. It also draws inv(), rot(), rev(), both(), either() and xor() calls with plain arguments, such as inv(euclid(3, 8)), so an anti-pattern can be seen before it runs.

## 349 · 2026-10-22

- Config: new card De-normal diagnostics with two switches, both off by default: Output dither (a whisper of noise on the output) and Volume curve floor (a Volume curve never goes below 0.003). Note preview is on by default (an older stored off is lifted once).

## 348 · 2026-10-22

- First screen: the start-up report text is lighter still and a tenth smaller.

## 347 · 2026-10-22

- First screen: the build and revision show small in off-white at the top right of the card, and the start-up report text is a little lighter.

## 346 · 2026-10-22

- A Volume curve now never goes below 0.003 (about -50 dB), so a fade-in from 0 no longer holds the output at digital silence, where some sound devices click as they wake.

## 345 · 2026-10-22

- Config: Output dither (on by default) adds a whisper of noise (about -96 dB) to the sound going out, so very quiet sound, like the start of a slow fade-in, is not rounded into crackle by the sound card. Exports are unchanged.

## 344 · 2026-10-22

- Volume curves now drive a hidden channel stage after each machine's output node: a 0 to 1 level (1 is the machine as it is set) applied smoothly to every sample, instead of moving the output node's gain. The output node's own gain setting is left alone, and stopping returns the stage to 1. The parameter block is four times larger (your FINALLY8 song was within a few slots of the old limit).

## 343 · 2026-10-22

- With the first screen on, the tracker is hidden from the very first paint, so it is no longer seen for a moment before the splash.

## 342 · 2026-10-22

- A small infinity symbol in the header shows whether the song loop is on (lit) or off (dim), and clicking it switches the loop, like Ctrl+L.

## 341 · 2026-10-22

- Opening a project (a file, the demo, or a new one) now lands on the arrangement (sequencer) screen instead of the pattern editor.

## 340 · 2026-10-22

- Volume curves are now a final amplifier: the curve (0 to 1) multiplies the level the machine is set to, so 1 is exactly as set and a curve can never make it louder (before, 1 meant the gain's maximum, three times a 0.5 setting, which could overload the sound). Stopping puts the machine back at its own level, and changing that level while playing still works. Existing Volume curves will sound quieter.

## 339 · 2026-10-22

- First screen: the start-up report now sits inside the card, growing up from its bottom-left corner, and the status words (ok, ready) all line up in one column.

## 338 · 2026-10-22

- Sampler: new command 1F nnaAll. At 1, a new note also fades out a one-shot sample that is still playing (over the 06 nnaFade time, 0 cuts it), so hits cut each other; at 0, one-shots ring on over the next note as before (nnaFade has only ever acted on looping samples). The command help now says so.

## 337 · 2026-10-22

- The arrangement cursor no longer carries the small pattern colour swatch: the pattern list shows the colour.

## 336 · 2026-10-22

- The shortcut window has a find box: type words or parts of words and only the shortcuts that contain all of them stay (the window title says which screen). The lane menu in the arrangement now says Add automation curve: Volume (or another parameter), and the arrangement shortcut list describes the curve keys.

## 335 · 2026-10-22

- Lane curves: click a line to switch that segment on, then C, L or G make it a curve, a straight line or a gap (with an anchor selected the keys act on the segment after it). Double-click the line to add an anchor; Esc lets go. The icon box still cycles the three.

## 334 · 2026-10-22

- Lane curves: the hover box on a segment is now one small icon box showing what the segment is (a curve, a straight line, or dots for a gap); a click goes round curve, line, gap. No words.

## 333 · 2026-10-22

- Lane curves can now be intermittent. A curve acts only from its first to its last anchor and can have gaps, drawn dotted, where it leaves the parameter alone; when a section ends the parameter glides back to the curve's rest value (the parameter's normal value when the curve was made; right-click an anchor, Rest value, to change it). Click an anchor to select it, then: E extends the curve over the next pattern (an anchor at its end, pinned), Shift+E skips the next pattern and starts a new section over the one after, B breaks or joins the segment after the anchor, [ and ] move between anchors, Left and Right change its value (Shift for bigger steps), Delete removes it, Esc lets go. Right-click a pattern: Curve over this pattern, or Remove the curve over this pattern. The hover box on a gap says gap; tick it to join. Curves also ease into a section so steep parts do not click.

## 332 · 2026-10-22

- Lane curves: anchors keep the normal mouse pointer and fill with the highlight colour under it instead of showing a hand.

## 331 · 2026-10-22

- Lane curves: the hover tick box now goes away when you click elsewhere or leave the grid.

## 330 · 2026-10-22

- Lane curves: a hairline curve per lane that moves one of the machine's parameters over time, across patterns, without being pattern data: the lane's volume or any parameter in its Params list (a filter cutoff over many repeating patterns, say). Right-click in the arrangement: Curve: Volume (or another parameter) draws one over the pattern under the cursor, both ends pinned to its edges. Press on the line to add an anchor, drag anchors (they snap to pattern edges and rows; Alt moves them freely; landing on an edge pins them so they follow the pattern when it moves or is replaced, and let go when it is deleted). Hover a segment for a small tick box: ticked is a bezier, unticked a straight line. Right-click an anchor to pin, unpin or delete it; right-click a lane to switch the curve off or delete it. Curves are saved in the .wax file, undoable, and played smoothly by the engine.

## 329 · 2026-10-22

- Pattern editor: right-click offers cut, copy, paste, clear, transpose, interpolate, randomize and the chord palette, plus what does this command do? on a Cmd cell. New machine help window (Ctrl+Alt+H, or from that menu): small and floating, it follows the cursor lane and lists its columns and its commands with ranges and plain descriptions (every sampler command, cc14 included), with a find box. Click a command in it to type it into the Cmd cell under the cursor.

## 328 · 2026-10-22

- Arrangement: typing a pattern number (or pressing Space on the selected pattern) where a pattern already starts now replaces it with the other pattern, instead of refusing. The old pattern stays in the list; typing the same pattern again does nothing.

## 327 · 2026-10-22

- The vectorscope is now a panel of the meter band, a square the height of the band at its right end (Ctrl+Alt+O, or Config, Meters), instead of a floating overlay; the Scope button and the overlay's size and corner settings are gone. The spectrum colour option's description is short enough to fit its panel.

## 326 · 2026-10-21

- Arrangement: Ctrl+Up / Down steps through the pattern list (the selected one is outlined), and Space places the selected pattern at the cursor and moves on to where it ends.

## 325 · 2026-10-21

- The WAX logo: your glyphs are now the logo on the start screen and at the top of the rail (still the Start button until the audio runs). They take the theme's text colour.

## 324 · 2026-10-21

- The start screen's report no longer jumps around as lines are typed: it is left-aligned from a fixed edge instead of centred.

## 323 · 2026-10-21

- Chord palette (Alt+C): put the cursor on a row of notes, or select rows, and a palette shows the chord on a small piano roll with its name. Voicings (inversions, drops, spread), One note (change a single voice by a semitone or a scale step, with the interval and the chord it makes), Quality (major, minor, 7ths, sus, dim, aug, 9ths) and Smooth rows (each chord revoiced to move as little as possible from the one above). Every variation has an ear button that plays it for one second. Pick the key and scale so changes stay in key; Enter writes it as one undo step.

## 322 · 2026-10-21

- The empty tap slots (tap01 to tap16) no longer clutter the sample pickers: a slot shows once it holds a take or an instrument plays it. Config has a switch to show them all again.

## 321 · 2026-10-21

- Right-click a pattern in the arrangement for a small menu: open it in the pattern editor (or on its own), give it its own copy, slice, remove, and Params, which opens the floating parameters of that lane (Rename is a greyed placeholder). The Open button now sits beside Play, and the params button in the status bar is an icon.

## 320 · 2026-10-21

- Rail: the divider between the rail and the page is a faint line, and the icon outlines are gone (a soft outline appears on hover, the open screen stays filled).

## 319 · 2026-10-21

- Header tidy: the file icons (save, open, export, backups, new) sit next to the song display, and the meters, scope, cut and panic buttons, the build number and the theme moved to the right end of the bottom status bar. The Arrangement icon now shows vertical lanes.

## 318 · 2026-10-21

- New top layout: a slim icon rail down the left edge holds the logo (still the Start button), one icon per screen (Patterns, Samples, Instruments, Arrangement, Script, Dock, Info; hover for the name and key) and Shortcuts, About and Config at the foot. The top bar is one row: transport, the song numbers (len, bpm, swing, bar) as a dark green display you edit in place, then file and tool icons, then the theme.

## 317 · 2026-10-21

- Note preview is on by default: typed notes in the pattern editor sound while the key is held (Insert or \ still switches it off; a choice you already made is kept).

## 316 · 2026-10-21

- The Start button is gone from the top bar: the Wax logo on the left is the Start button until the audio is running (click it, or Enter when focused), then it is just the name.

## 315 · 2026-10-21

- Pattern shortcut list: the zoom keys are written with spaces around the plus (Ctrl + Plus, Ctrl + Minus) so the key and the joining plus can be told apart.

## 314 · 2026-10-21

- Pattern shortcut list: Ctrl+plus / Ctrl+minus is spelled out as zoom (with Ctrl+0 to reset and Ctrl+wheel), so it is not mistaken for the transpose keys, which are Ctrl+Up / Down and Ctrl+, / Ctrl+.

## 313 · 2026-10-21

- Pattern shortcut list corrected: the doubled Left/Right entry is merged, Tab now mentions what it does in solo-edit, Backspace is listed with Delete, and the missing keys are added (Home/End, Shift+arrows selection, copy/cut/paste/select-all, undo/redo, the loop keys).

## 312 · 2026-10-21

- Pattern view: on an empty velocity cell the status bar now shows the value that is in effect there, held from the last velocity written above it in that column (or default FF = 100% before any), the same way parameter columns already do.

## 311 · 2026-10-21

- The loop is now two thin light-red lines running the full width of the pattern and arrangement views, one where it starts and one where it ends, instead of the yellow marks in the tick column. A loop that is switched off keeps its lines, faded.

## 310 · 2026-10-21

- Sequence editor: Insert pushes the patterns from the caret down by 16 ticks, and Delete on an empty spot pulls the patterns below up towards the caret (16 ticks, or as far as the gap allows). Delete on a pattern still removes it.

## 309 · 2026-10-21

- Pattern colours follow the theme: in the arrangement, the pattern list and the tinted pattern editor, the hue still tells patterns apart but the brightness, saturation and strength are set per theme, so dark themes get deep muted tints instead of washed-out pastels, and the amber, phosphor and synthwave themes keep the colours in their own family. Bright is unchanged.

## 308 · 2026-10-21

- Blob first screen: back in the original card size, and the banding that moved with the view is fixed (the translucency was measured with a short stepped march, which left diagonal contours; each pixel now starts its measurement at a slightly different depth, so they turn into fine grain).

## 307 · 2026-10-21

- Blob first screen: the diagonal banding is gone (a hash that used sin() made diagonal patterns on some graphics cards; the shader now dithers the slow gradients instead).

## 306 · 2026-10-21

- Blob first screen: a few quiet lights instead of one even glow: a soft warm key from the upper left, a cooler fill from the right, and a faint light from behind and below that shows through the thin parts.

## 305 · 2026-10-21

- First screen: a slow translucent blob (WebGL metaballs with a subsurface-style shader) drifts behind the Wax wordmark, follows the pointer a little and brightens when you click in. Config > First screen look switches back to the turning logo, which is also used when WebGL is not available; reduced-motion keeps it still.

## 304 · 2026-10-21

- Graph editor: Insert opens the machine menu, and Ctrl+D (duplicate), Ctrl+X and Delete (remove) work on the selected node wherever the focus is on the instrument screen, not only on the canvas. The Duplicate node and Delete node buttons are gone.

## 303 · 2026-10-21

- Graph editor: a node's preset row and its Duplicate and Delete buttons now sit in the bar above the graph, beside Add node, instead of under it.

## 302 · 2026-10-21

- Script: in tbin, a . now empties its cell (note and velocity), so a pattern written over an older one replaces it instead of mixing with it; tbin(..., { keep: true }) leaves the old cells alone as before.

## 301 · 2026-10-21

- Script help: Euclidean rhythms explained in plain words with pictures: a ring and step row for an example, a builder with hits / steps / shift sliders and a button that puts the tbin line in the try-a-line box, and a gallery of twelve traditional rhythms to click. The help text can now carry such pictures (a line like ::euclid 5 8:: draws one).

## 300 · 2026-10-21

- The app is now called Wax (the page title, header, About and README); the repository, web address and your saved settings keep the webtracker name.

## 299 · 2026-10-21

- Nugget mode now stays in nugget mode when you type: after the last character of a cell (an octave, say) the cursor goes down a row on that same character and keeps the mode, instead of jumping to the first character of the next cell.

## 298 · 2026-10-21

- Config defaults: Follow mode (the red line) is on, and dragging a graph node far from its chain no longer takes it out (both still switchable on the Config page; a setting you already saved is kept).

## 297 · 2026-10-21

- New synth node: Fourpole (Synths in the add menu, and an instrument kind). After the design of Fuzzpilz's Buzz machine Orange Kid: two table oscillators with ten waves (sine, triangle, square, saws, three sawoids, two seeded noises), phase, transpose, detune, six mixes (1+2, 1-2, 2-1, 1*2, 1/2, 2/1) and a start/end window on the table; two linear ADSRs, the second a modulation envelope; four resonant lowpass/highpass filters that can slave to filter 1, eight routings, a cutoff limit (fixed Hz or relative to the note) and inertia; vibrato, glide, tuning; envelope amounts for vibrato rate and depth, cutoff, resonance, pitch and amplitude.

## 296 · 2026-10-21

- Script tab: a live Euclidean preview under the editor. Every euclid(hits, steps, rotate) written with plain numbers, and every 'x..x' string, is drawn as a ring and a row of steps while you type, before anything runs; the card of the caret's line is outlined.

## 295 · 2026-10-21

- The arrangement's shortcut window no longer repeats the lane controls and the pattern list's splitter; it lists only the keys.

## 294 · 2026-10-21

- Changing the song length no longer stops the song: the new length is sent to the running engine and the cursor stays where it was.

## 293 · 2026-10-21

- Recording sliders: with Rec armed (Ctrl+Shift+R) and the song playing, moving a slider in the floating window, the graph's exposed dock or the node panel writes its value into the lane on the nearest tick: into the parameter's own column, else into the Cmd column as CCXXYY. The last value of a tick stays, a take is one undo step, and Config (Recording sliders) can write only every 2nd, 4th... row.

## 292 · 2026-10-21

- Floating parameter window: Ctrl+Alt+P (or the params button in the status bar) shows the exposed sliders of the cursor lane's machine over the pattern editor and the arrangement. Drag its title to move it; the sliders work with the mouse or a MIDI knob while the song plays. Position and on/off are remembered.

## 291 · 2026-10-21

- Script: scatter({ samples, density or hits, note, vel, offset, retrig, cmd, cmdChance, step, clear }) writes a random pattern from a collection of samples: each option is a value, a list to pick from, { min, max } or a function. Documented in the Script tab's quick start.

## 290 · 2026-10-21

- Samples: Shift+E auto-slices: a marker on every hit of the sample (or of the selection), found by spectral-flux onset detection. Sensitivity and the shortest gap are in Config (Sample).

## 289 · 2026-10-21

- Pattern editor: fills the window height (Config: pattern editor fills the window height), and its cursor rows (position, column name, value meter, range) moved into the main status bar. The page's bottom space follows the status bar's height. On Pages the service worker now revalidates files, so a new build is never held back by the browser's cache.

## 288 · 2026-10-21

- Arrangement: V switches the pattern minimaps on and off; H and V are in the shortcut list.

## 287 · 2026-10-21

- Arrangement side panel: a one-row draggable line between the pattern list and the lane controls sets the list's height (Up/Down on the line when it has focus, double-click for automatic). It is remembered.

## 286 · 2026-10-21

- Arrangement: the lane, insert-silence and add-lane controls moved under the pattern list, the lane's status line is now a row of its own above the status bar, and the arrangement fills the window height (Config: arrangement fills the window height; off brings the drag bar back).

## 285 · 2026-10-21

- Hosted on GitHub Pages: every push to master runs the tests and publishes the app. A service worker supplies the cross-origin isolation headers there, and the header shows "build NNN · commit" (version.json, made from git by serve.mjs, with a + for uncommitted changes).

## 284

- Fixed: m283 did not start (a stray quote in the About text). The smoke test now loads that file.

## 283

- Parameter view: a parameter that a CC command writes has a blue stripe and tint on its name and the command's id in the bar (2C, 31...). A small cc button in the panel title (and Config, Graph) hides all of them.

## 282

- Sampler commands from UnwieldyTracker: stretch (2B to 2D, the whole sample spread over a length by granular repeats), jumps in the wave (60 to 67), a filter on each sound (30 to 35: type, cutoff, resonance, slides, step per repeat), vibrato and cutoff LFO (40 to 45) with phase sync (50 to 53), humanizing the cutoff and timing (38, 39), resets (A0 to AF) and settings slots (70 save, 71 load). See the Sampler help. Shuffle (80 to 83) is not in yet.

## 281

- Graph: a very faint dot grid (a brighter dot every 12) and nodes snap to it while you drag; hold Ctrl to move freely. Config (Graph) has the on/off switches, the spacing and the bright-dot interval. The tick lines on time sliders are light blue now.

## 280

- Sampler commands 20 to 2A: pitch slides (20 to 23, XX semitones over YY subticks), glide to the next note (24), shortest and longest repeat time (25, 26) and a repeat time curve (27), cut after and release after n ticks (28, 29) with a per-repeat scale (2A). See the Sampler help.
- Sequence editor: H hides the pattern names in the cells (Config: show pattern names); the statusbar gives the name of the pattern under the cursor and how many times it is placed in the lane, so you can clone it (N) before editing.

## 279

- The absolute offset parameter is called blockCount (the number of full 65536-frame blocks before the frame in Off). The sampler's About page has a section on FF and F0 with examples.

## 278

- Sampler: command FF makes the Off column absolute. Off holds the low four hex digits of a frame number and the value of FF the number of full 65536-frame blocks before it (the hh of hh:hhhh): Off 0300 with FF0002 starts at frame 2:0300. It stays until F0 (any value, F00000 will do) puts Off back to a fraction of the sample. Each sampler instrument has its own state. Saved sampler instruments get both commands on loading.

## 277

- Sample display: drag with the middle mouse button to move along a zoomed view. Slice markers show their place two ways (Config, Sample: Slice markers hex value): relative, from 0000 to FFFF across the whole sample as before, and absolute, the frame number in hex, as hh:hhhh for samples longer than 65536 frames (hh is how many full blocks of 0000 to FFFF were passed). Graph: right-click a node to replace it with another type; wires and shared parameters carry over, and sources and effects are not offered for each other.

## 276

- Fixed a stuck note: changing a machine's graph while the song plays (adding a node, even an unconnected one) rebuilds the machine, and the lane that plays it forgot which notes it had started, so a note that began in between never got its note off. A replaced lane now keeps what it was playing.
- Nugget mode: Up and Down move by a step (Config, Editing: Nugget mode rows to move, 1 by default) and stay on the same character.

## 275

- Arrangement: click a tick number to put the playhead on that tick (the row covers its ticks): while playing it jumps there, stopped it plays from there. Double-click a pattern to open it in the pattern editor (Ctrl+double-click: solo-edit). L switches the loop off and on (Ctrl+L is taken by the browser). The pattern list beside the arrangement has a drag bar: narrower, or all the way right to hide it (double-click toggles).
- Graph: hovering a wire or a port says what it carries in the status line under the graph, and the colours of the four kinds of wire are in Config (Graph).
- The demo song is your tweaked version.

## 274

- The demo song is two minutes now (it was three). The arp comes in just before the middle and its filter opens in about 25 seconds instead of a minute, with the choruses following close behind.

## 273

- Demo song: depth charges (a sine that falls from high to deep, through a long hall) at the tops of seven of the swells, and an arp from two thirds of the way in. The arp starts muted (its filter nearly shut), quickens from quarter notes to sixteenths while the filter opens, then drowns in two choruses in series. All of it is written in the pattern columns of the instrument (Cut, Res, Mix, Dep, Mx2), so it shows how to automate node parameters from a pattern.

## 272

- Sampler: command 1E sets the subdivide (subticks per tick, default 6), the unit of the volume slides' time, as in UnwieldyTracker. A slide to nothing stops at -120 dB. (Checked against the UnwieldyTracker 2 DLL: the level scale, the fine-slide unit and the timing match.)

## 271

- Sampler volume slides now follow the later UnwieldyTracker: in XXYY, XX is the time (in subticks, six to a tick) and YY the amount (levels in 40 hex = the sound's own level, dB in whole dB, fine slides in 256ths of a dB). New commands 90 to 93: the same slides as 1A to 1D with the time in tens of milliseconds, whatever the tempo.

## 270

- Sampler volume slides (commands 18 to 1D, after UnwieldyTracker): 18 linear slide to a level, 19 the same even in dB, 1A and 1B log slide down and up by XX dB, 1C and 1D fine slides by XX/16 dB. In XXYY, XX is the amount and YY the time in sixteenths of a tick. Written while a note plays they slide it; written before a note, they slide every sound of the note. The sampler's help page lists them.

## 269

- The keyboard shortcuts are now a small floating window instead of fixed panels: the Shortcuts button opens it for the screen you are on, Esc or the × closes it, and you can drag it by its title bar. The Hide-the-panels setting is gone (the panels always stay out of the way). The script tutorial and the arrangement's pattern list are where they were.

## 268

- Pattern editor: Left and Right no longer wrap round from the first column to the last (or back) by default. The old wrapping is an option in Config: Editing, Left and Right wrap round the ends. Tab still goes to the next lane and round.

## 267

- Sampler grains: twelve new commands for the sampler (0B to 0F, 11 to 17): grain length and edge, repeat speed-up, pitch step per repeat, pitch slide, flip direction, repeat chance, and jitter of offset, pitch, pan, timing and level. With a grain length the repeats overlap, so a short Rtg makes a cloud. All default to off, and older projects get the commands added when they load.
- The sampler's help page (F1 on the node in the instrument screen) now explains how notes, repeats and grains work, with recipes and the full command list.

## 266

- Docked Script panel: the script editor now starts at the same height as the pattern grid.

## 265

- Docked Script panel: a Script help button under the editor shows or hides the scripting help and tutorial inside the panel.

## 264

- Script panel can be docked to the right of the pattern editor: Ctrl+Alt+D or the Dock button next to the Script tab. Drag its left edge to resize; it is remembered. Scripts still act on the pattern under the pattern editor's cursor.

## 263

- Opening a pattern from the arrangement (Enter or double-click) scrolls the pattern editor sideways so all of that lane's columns are in view, when they fit.

## 262

- Sample screen: the display zooms. Shift+Z zooms to the selection, Shift+A zooms out, Shift+W shows the whole sample, Ctrl+wheel zooms about the mouse and the wheel scrolls a zoomed view (also in the right-click menu).
- A new sample loop starts switched off (drawn faint on the display); the Loop / SusLoop switch turns it on.
- A selection dragged out past the edge of the display (the start, the end, or the last sample) is no longer thrown away: the pointer past an edge holds it at the first or last frame.

## 261

- Sample screen: drag audio files onto it to load them (a dashed outline shows where they will land); several at once work. Dropping a file anywhere else on the page is refused, so a slip no longer makes the browser open the file and leave the page.

## 260

- Script tab: a quick-start tutorial under the editor, rendered from markdown (it folds away, and remembers that). Click an example in it to put it in the try-a-line box. There is a small markdown renderer in the app for help texts like this one.

## 259

- Arrangement: Ctrl+wheel changes the size of a row: a bar (16 ticks in 4/4), half a bar, a beat, and back; the choice is remembered. New "bar" field in the top bar: the beats in a bar (the top of the time signature, 4 unless you change it, saved with the project). The arrangement's rows are one bar tall, its shading marks every four and sixteen bars, and the row sizes on offer are the divisors of the bar that are at least a beat (3 beats: 12, 6, 4 ticks).

## 258

- Arrangement: Ctrl+E puts the loop end at the start of the cursor row, as Ctrl+B puts the start there, so the cursor row is the first row after the loop (before, the loop included it). The About window has a close button at its top right. Ctrl+L switches the loop off and on, in the arrangement and in the pattern editor: its marks stay, greyed, and playing runs through the song; the state is saved with the project.

## 257

- Node presets: every node's panel has a preset menu: the factory presets of the node type (the additive synth has organ, glass bell, hollow pad, formant choir and soft sine) and your own, which you save by typing a name and pressing Save (kept in this browser, for every project and every node of that type; the ✕ deletes the chosen one of yours). A preset sets every parameter and the drawn spectrum; whatever it leaves out goes back to the default. The pattern list in the arrangement panel has its lengths in a column of their own, right-aligned, with long names cut short.

## 256

- Top bar regrouped, with a thin rule between the groups: Save | Start, play, record, Follow | length, bpm, swing | Open, Export, Backups, New | meters, scope | Cut, panic. Load is now called Open and Export WAV is just Export.

## 255

- Arrangement: the list of the patterns of the lane under the cursor is now in the panel on the right, above the shortcuts, instead of under the grid. Hiding the shortcuts keeps the list.

## 254

- Graph: a wire between two close nodes loses its S-curve: its bend eases away as the ends come within 60 px of each other and it is a straight line at that distance (Config > Editing > Graph: wires between close nodes go straight; 0 keeps every wire curved). The "click anywhere to enter" text on the splash stays grey.

## 253

- First screen redone: a white card (1 : 1.6) with your logo, bigger than the card and cut off at its left, built from the fourteen identical slabs of your 3D model, all in one plane, and drawn as a slowly turning wireframe (plain canvas, no libraries); a very faint "webtracker" and a quiet "click anywhere to enter" (a click on the card, or Enter or Space, starts the engine), the logo swings a little further while a few grey lines report the real start-up steps, and the card fades away to show the tracker (about a second); the card takes about a fifth of the screen. Config > Look > First screen still turns it off.

## 252

- First screen: at start-up there is only a "click to initialize" button (big, green on black); a click starts the audio engine, a few lines of real start-up report type out (audio context, DSP, worklet, node types, project) and the screen folds away to show the tracker, about a second in all. Config > Look > First screen turns it off (then the tracker shows with its Start button as before).

## 251

- The list of console rules in Config has line numbers to its left, so "line 8 clashes with line 9" can be found at once; the numbers of rules that are switched off are red.

## 250

- Command console: press | in the pattern editor or the arrangement for a one-line box (Enter runs, Esc closes, Up recalls, ? lists the rules). It acts on the selection. What you can type is a list of rules in Config > Console, one per line, like `tp{n} -> transpose {n}`; the first set is cop (clone in place), tp12 / tp12- (transpose up / down), r4 / r4- (rotate rows down / up). Rules can have several steps (`up -> transpose 12; clone`). A rule that is wrong, or that could match the same typing as another, is switched off and flagged in Config until you fix it; typing that matches nothing is listed there as well, to show what to add next.
- Spectral panner: a built-in motion (rate in Hz, sweep, wave) moves the image by itself; it adds to rotate, so a wire or a pattern can still drive it.

## 249

- Fixed: after the demo song ended a faint, slow flutter (about 17 Hz) hung on and never died: the shimmer in the swells was set to a decay of 28 s while the node stops at 20 s, and beyond that the loop never lost energy. The hall now holds its decay at 20 s whatever it is given, and the demo uses 18 s.
- Fixed: after Cut the meters and the spectrum froze on their last picture; they now fall to silence.
- The layers of the spectrum by instrument show on and off plainly (a solid lane colour against a dim struck-through number) and have an all button. Config is a gear at the far right of the tab bar.
- The demo song has more variety in its chords: some are short, some long, and the second and third passes use inversions and wider voicings (Em7, Dmaj7, Cmaj7, Am11, Bm7 and a Cmaj9).

## 248

- Spectrum by instrument (Config > Meters > spectrum by instrument, off by default): the meter band's spectrum splits into one translucent layer per instrument, added together where they overlap, with the whole mix as a faint outline. Small numbered buttons at the panel's top right (the lane numbers) hide or show a layer; Shift+click hears only that one. Hidden layers cost nothing, and nothing is computed while the option is off.

## 247

- The Info page has a close button (×) at the top right; it returns to the tab you came from.

## 246

- The spectrum in the meter band is coloured by frequency like a light spectrum (dark violet at the bass, through blue, cyan, green, yellow and orange to red at the top); Config > Meters > spectrum colour switches back to plain green. The Meters and Scope buttons are icons now.

## 245

- The demo song is rebuilt as an arrangement: short patterns cut where the notes start and placed again where the music repeats (one pattern per chord for the pad, sub and wind, a melodic pattern per chord for the stars, sixteen-tick patterns for the clock, one per swell strength), entrances at different times (the Shepard tone alone first, the wind and the first stars before you expect them, a quiet teaser swell, a clock that drops out and returns off the beat), and two incidental lanes drowned in taps, echoes and verbs: glassy blips from a third of the way in, and crackle clusters only in the last third.

## 244

- Pattern minimaps in the arrangement (Config > Arrangement, off by default): every cell shows a small picture of the 16 ticks it stands for. Notes are ticks across the cell by pitch, as bright as their velocity, with a thin line for how long they sound down to the next note, a note off (cyan cap) or a note cut (magenta cap); parameter columns are grey cells at the right edge, darker the higher the value, empty ones left out. Note lengths, the off and cut caps and the parameters can each be switched off. Drawn on one canvas over the arrangement, redrawn only when something it shows changes.

## 243

- Meter band (Ctrl+Alt+M, or the Meters button): a strip along the bottom of the window, above the status bar, with a spectrum (peak hold), level meters with short-term and momentary loudness (LUFS) and peak, a stereo correlation bar, stereo width for the ten bands of the spectral panner, and a spectrogram of the last 30 seconds. Choose the panels and the height in Config under Meters. Nothing runs while it is hidden. The vectorscope and the meters can be on together.

## 242

- The vectorscope overlay can be dragged anywhere (it is remembered), resized by dragging its corner, and sent back to its corner by double-clicking it. It starts further from the window edge.

## 241

- Vectorscope overlay (Ctrl+Alt+O, or the Scope button): left against right of the master output, turned 45 degrees, in a corner of the window over any screen. A mono sound is a vertical line, a wide one spreads sideways, out-of-phase material lies flat. It draws a glowing line that fades; size, corner, linger and glow are in Config under Scope. Click-through, and it costs nothing while hidden.

## 240

- Export WAV (button in the top bar): renders the whole song once, offline and faster than real time, with progress, then a tail of silence-to-be (reverbs and delays dying out) and downloads a stereo .wav. Tail length (default 15 s) and format (16-bit, 24-bit, 32-bit float) are in Config under Export. Press the button again to cancel.

## 239

- Demo song retouched: the swells are much quieter (no clipping at their peak), and the tick runs through a Shiva multitap whose length drifts slowly.

## 238

- New demo song: an interstellar soundscape, three minutes of a Shepard-style glide under slow chords, delayed stars and seven swells that cut into long, wide Shiva-delay and shimmer tails. Load it with Demo.

## 237

- The noise node comes in every colour: tilt sets the slope of the spectrum from -6 dB/oct (brown) through pink and white (0) to +6 (violet), matched in loudness. New free switch: the noise runs by itself, without notes. White at tilt 0 is exactly as before. Help page for noise.

## 236

- Backups by download, for browsers that cannot write to a folder (Brave keeps that off): turn on Download a backup file in Config and the page downloads a time-stamped .wax every 15 minutes (adjustable) while the project has changed. Point the browser's download folder at a git folder to keep them.

## 235

- The Backups panel tells Brave users how to switch on folder backups (brave://flags/#file-system-access-api).

## 234

- Automatic backups. A snapshot of the project is kept in the browser every 3 minutes while it has changed, when you Save, when the tab is hidden, and before a load, a clear or a restore; the newest 30 are kept. The Backups button lists them with Restore and Save as file. Optionally choose a backup folder (a git folder works) and the page writes the project there too, as one overwritten file or a new file each time. Settings are in Config under Backup.

## 233

- Spectral panner shows its settings: a graph under the node with frequency along the bottom and each band's pan as a bar (up is left, down is right, as far as spread carries it), the mono region shaded, following every slider live. New demo song.

## 232

- Node help pages: F1 with a node selected on the instrument screen (or the ? on its parameter window) opens a page for it: what it is for, how to get the most out of it, its limits, its ports and every parameter. Pages are written for the spectral panner, compressor, hall, delay, filter, freqshift and blur; every other node shows its ports and parameters until it gets a page.

## 231

- New node: spectral panner (Effects, Spectral). The sound is split into ten bands and each band gets its own place in the stereo field: alternate, sweep, wave or custom (b1 to b10). Spread sets how far, rotate slides the pattern along the bands, and everything below low mono is made mono so kick and bass stay in the middle. It costs about as much as a chorus.

## 230

- Sample screen: click a sample to pick it, a field to move there (click again to type a value, or just type digits), a loop switch to flip it, a slider bar to set the level, Waveform or Spectrum to change the display.
- Ctrl+W no longer closes the tab silently: the page swallows it where it can and otherwise asks first.

## 229

- Time and rate sliders (delay times, attacks, decays, LFO speeds...) show faint red lines where song ticks fall at the current tempo, the beat stronger, and the value in ticks (3.02t) beside the hex. A mouse drag snaps to a line when it is close; hold Alt to drag freely. Config: Time sliders (lines, snap).
- Fixed: dragging a slider in the exposed-parameters dock stopped after the first step.

## 228

- Pattern editor status bar: two lines. The cursor's place is small on top; under it the column's name is large, with a meter showing where the value sits in its range, the value in real units, and the range and hex.
- Ctrl+K steps the colour of the pattern under the cursor (Ctrl+Shift+K backwards). The randomize menu moves to Ctrl+R, and rolling again to Alt+R. Arming MIDI recording moves to Ctrl+Shift+R.
- The built-in demo song is updated.

## 227

- Script tab (Ctrl+Alt+S): a small code editor with colouring. A script writes pattern data into the pattern under the cursor in the pattern editor (or its selection): tbin turns a bit pattern such as 'x... x.x.' into notes (one character a row, or every step rows), with chords, voices(...) for a sequence per column, euclid, ramp, sine, scale, a seeded random, and more. It runs in a Worker with a time limit and changes nothing if it fails; one undo step. Ctrl+Enter runs the selected code (or all), Ctrl+Alt+R in the pattern editor runs the script on the pattern there. MIDI keys fill a note list in the code. The script is saved with the project.

## 226

- The Panic button is now a small skull and crossbones (it turns red when you hover it).

## 225

- Instrument editor: switching to an instrument selects the node you left selected there, or else its first generator (oscillator, sampler, synth), so the piano keys play it at once.

## 224

- Ctrl+G (a placement gets its own copy of its pattern): the copy now always has a different colour from the original, so you can see it happened. Before, a pattern coloured with K in the sequencer was copied with the same colour, and an automatic colour could also come out the same.

## 223

- Tap node (Effects > Routing): records the signal passing through it into a sample while the song plays, started and stopped from pattern columns (trig, len in ticks, smp, ch, fade, fadein, copy). Takes go to a pool of 16 slots, tap01 to tap16 (never saved), which samplers can play; the node shows which slot it writes to. K on the Samples screen copies a sample out as a normal one.

## 222

- Recording on the Samples screen: record a new sample from another browser tab or screen audio (Chrome or Edge, through the share picker) or from any input device, with a level meter and an optional wait for sound. Esc or Stop keeps the take as a new sample.

## 221

- The tracker has an icon: the author's pink burst mark, round, as icon.ico (16 to 256 px) and icon.png, used as the browser tab icon.

## 220

- About text corrected: most features come from a longstanding wish-list; some emerged in conversation and after implementation.

## 219

- Pattern editor: Ctrl+Shift+Delete removes the pattern under the cursor from the arrangement, like Delete in the sequencer.

## 218

- Interpolation popup (Ctrl+I): a bezier shape. Drag anchors and handles; points cannot cross in time and values stay in range. Double-click adds or removes an anchor, Alt-click breaks or joins an anchor's handles.

## 217

- Vocoder node (Effects, Filter & EQ): up to 32 bands, a voice input and a carrier input (or a built-in buzz when nothing is wired to carrier), attack and release, formant shift, sibilance pass-through.

## 216

- Pattern editor: Space writes the live value of the parameter under the cursor and steps down; Ctrl+Space writes the live values of every parameter column of the row. Row audition is F7 only. Ctrl+Enter and Ctrl+Shift+Enter are free.

## 215

- The caret can roam while Follow is on: moving it to another row pauses the following (a message says so), and F9 or the Follow button picks it up again. Config: Allow the caret to roam while following can turn this off.
- The highlighted words in the shortcut lists now have a background fill so they jump out.

## 214

- The shortcut lists now pick out the important words of each description in a quiet accent colour.
- Demo song updated.

## 213

- Fixed: dragging with the mouse in the pattern grid also made a native text selection that smeared across whole lines (the faster redraw no longer destroyed it). The grids now refuse native text selection; the grid's own selection is unchanged.

## 212

- Interpolation along a curve (Ctrl+I): the first and last filled cells of the selection are the ends, filled cells in between get values by row position. A popup offers shapes, a bend, a wave on top, drawing your own curve with the mouse and including empty cells; the grid updates live, Enter applies and Esc cancels.
- Nugget mode: after Ctrl+Left/Right, plain Left/Right stay inside the cell until you step past its edge, Up/Down keep the character position.
- A new demo song.

## 211

- Snappier pattern editing: every row of the grid is its own element and only the rows that changed are rewritten, so a cursor move or an edit touches two rows instead of the whole grid (key-to-screen time in a test went from about 60 ms to the 33 ms floor of two frames).
- The playhead is an overlay by default now: a faint band across the playing row that never touches the grid text, so playing costs the grid nothing. Config: Playhead can still be the marker or the red line.

## 210

- Pattern editor: Ctrl+Delete deletes and pulls the rows below up, Ctrl+Insert pushes them down; neither crosses into the next pattern.
- Ctrl+Alt+Up/Down rotates the contents of the selected rows.
- Ctrl+K randomizes the selection (shuffle values or cells, redraw from the column's own spread, nudge, or redraw with empties); Ctrl+Shift+K rolls again from the original, and all the rolls undo in one step.

## 209

- Graph: Shift+drag a node takes it out of its chain, Alt+drag moves a copy, Ctrl+X removes the node.
- Pattern editor: > clears the cell under the cursor, like Delete.

## 208

- filterPro: a filter with twelve voicings (lowpass, bandpass, highpass, notch, peak, allpass, morph, 24 dB lowpass, Moog-style ladder, vowel formants, two tuned combs), per-sample cutoff modulation, drive with bias, self-oscillation at full resonance and a dry/wet mix.

## 207

- Squelch: a monophonic 303-style bassline instrument. One note column, plus Acc and Sld columns (1 on a row = accent / slide into that note), and every knob can be written from the pattern.
- Config: the graph can be told not to take a node out of its chain when you drag it away.

## 206

- Faster pattern editing: the grid is only redrawn when it changes, and only the screen you are looking at is drawn. Idle frames dropped from about 36 ms to 16 ms in a test, and holding an arrow key no longer queues behind needless work.

## 205

- MIDI step entry writes a chord from the lowest note to the highest, whatever order the keys were struck in (Config: or in the order played).
- Shift+1 writes a note off in every note column of the row, then moves down.

## 204

- Left and Right in the pattern editor move by whole cells, to the first character of the next or previous column; Ctrl+Left/Right move one character inside the cell. Config: Left and Right move by cells or characters.
- Raising and lowering values moved to Ctrl+, and Ctrl+. (Ctrl+< and Ctrl+> for bigger steps), since Ctrl+Left/Right are now the character keys.

## 203

- This About box.

## 202

- Play, stop and record are icons: a triangle, a square and a red dot.
- Alt+Up / Alt+Down change the tempo (Shift for 10).

## 201

- Post-transient resynthesis: right click a sample and keep its attack as real sample data while the rest is rebuilt as a few synth branches (as few as the sound needs).
- New noise node.

## 200

- Save sits at the far left and Load at the right.
- A new demo song.

## 199

- Adding a node that is not wired to anything no longer cuts the playing song.

## 198

- Save and Load moved apart.

## 197

- MIDI keyboard input: step entry with chords, optional velocity, and quantised recording into patterns while the song plays.

## 196

- Right-click menu on the sample display (trim, cut, silence, reverse, normalise, fades and more).

## 195

- Previewed notes now sound at the same octave they play back at.

## 193

- Pin a parameter view with the thumb-tack so it stays in the graph view while you click other nodes.

## 192

- LFO: steps, how many updates it makes per tick.

## 191

- LFO: range, min and max.

## 190

- Tint patterns by colour (Alt+T), a faint patchwork under the pattern editor.

## 189

- Comb-resonator percussion synth: toms, bells, pipes and industrial hits.

## earlier

- Everything up to m188: patterns, arrangement, the node graph with its synths and effects, the sample editor, importers and the file format. See the README.
