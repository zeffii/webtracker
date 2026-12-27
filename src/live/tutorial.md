# Strudel in Wax

Strudel is a way to write rhythm as short strings of text. Wax's code lanes speak a small version of it. Click an example to copy it, then paste it into a clip. Ctrl+wheel makes this text bigger or smaller.

You can get a long way with three things, and learn the rest when you need it:

- Words are steps that share the bar.
- `~` is a gap.
- `cat(a, b)` plays one bar after another.

## Your first code lane

The demo song `codelane1` has all the machines these examples use: `kick`, `hat`, `clap`, `bass`, `pad` and `arp`.

1. Open it: `?demo=codelane1` in the web app, File > Demos in native Wax.
2. In the sequence view, put the cursor on the first clip in the `code` lane, `intro`, and press Shift+L to loop it.
3. Open the Pattern screen with the cursor still in that clip, and press Enter to edit the code.
4. Replace everything with the line below, press Ctrl+Enter to apply it, then F5 to play.

```
const kick = s("kick*4");
```

That is a kick on every beat. `s("...")` plays machines by name, and each `const` is one track. Its name is yours to choose.

Leave the song playing while you edit. Ctrl+Enter swaps the new code in, and the steps light up as they sound. If you make a mistake, the last code that worked keeps playing.

## Watch the timeline

You don't have to work out a rhythm in your head. The timeline under the code draws it while you type, before Ctrl+Enter makes it sound. The **timeline** button above the code shows or hides it.

- Put the cursor on a step, such as `kick` or `C3:m9`, and the notes it makes are outlined.
- A parameter that moves is drawn as a curve under its track, with the range it covers. Point at it to read a value.
- While a bracket is still open the last picture stays. Pause, and the line below says what is wrong.

A good way in: loop `s("kick ~ kick ~")`, change one word at a time, and see what moved.

## One bar, split up

In a tracker a row always lasts the same time. Here the steps share the bar equally, so adding one makes all the others shorter. Four steps are four beats, eight steps are eighths and three steps are triplets.

::steps kick ~ kick ~::
::steps kick*4::
::steps [~ hat]*4::
::steps clap clap clap::
::steps kick@3 kick::
::steps kick(3,8)::

- `~` is a rest. It takes up a step like any other.
- `[ ]` squeezes several steps into the space of one.
- `@3` makes a step three times as wide as its neighbours.
- `(3,8)` spreads 3 hits as evenly as it can over 8 steps.

A comma inside the string plays things at the same time, so a whole kit fits on one line:

```
const drums = s("kick*4, ~ clap ~ clap, [~ hat]*4");
```

## Repeats

`*` and `!` both repeat a step, but `*` keeps it in its own space and `!` takes more space:

::steps hat*2 ~::
::steps hat!2 ~::

Angle brackets play one item per bar, in turn. This bass holds one note a bar and comes round every four bars:

```
const bass = note("<c2 ab1 eb2 bb1>").sound("bass");
```

They also work on a single step. Here only the third step changes from bar to bar:

```
const bass = note("c2 ~ <eb2 g2> ~").sound("bass");
```

`!` works inside them too: `"<c2!3 ab1>"` is three bars of C, then one of A flat.

## Notes and chords

`note("...")` holds the notes and `.sound("...")` says which machine plays them:

```
const bass = note("c2 ~ ~ c2 ~ ~ eb2 ~").sound("bass").gate(0.5);
```

Sharps are `#` and flats are `b`. The octaves match the tracker's, so `c2` is the pattern editor's `C-2`. `.gate(0.5)` holds each note for half its step.

Chords are written as root, octave, colon, type:

```
const pad = chord("<C3:m9 Ab2:maj7>").sound("pad").gain(0.6);
```

`.arp` plays a chord one note at a time. The number is how many notes per bar, and the direction is `"up"`, `"down"`, `"updown"` or `"random"`:

```
const arp = chord("<C3:m9 Ab2:maj7>").arp(16, "updown")
  .sound("arp").gate(0.4);
```

`.transpose(12)` moves any of these up an octave.

## How long a chord is held

A chord lasts its whole step unless you say otherwise. `.ticks` says how long it is held in the tracker's own ticks, and it can be different for each chord. A bar is 32 ticks here (4 beats of 8):

```
const pad = chord("<C3:m9 Ab2:maj7 Eb3:maj7 Bb2:7>")
  .sound("pad").ticks("<8 24 16 32>");
```

`.gate` says the same as a part of the step, so this sounds just like the one above:

```
const pad = chord("<C3:m9 Ab2:maj7 Eb3:maj7 Bb2:7>")
  .sound("pad").gate("<0.25 0.75 0.5 1>");
```

They differ when the steps get shorter: `.gate(0.5)` stays half of each step, and `.ticks(8)` stays 8 ticks. When a note has both, `.ticks` counts.

The machine's own release still rings after that. Turn its `rel` down for a clean gap.

## From a pattern you already have

Right-click a cell in the pattern editor and pick **As code**. The window shows that column written in this language, or the whole pattern if you prefer. Copy it, go to a code lane and paste. It is also a quick way to learn how a rhythm you know is spelled, and the part between the quotes makes a good phrase (see Named phrases).

## Loudness, feel and filters

A setting can be a pattern as well. It is read at the moment each note starts, so the two strings don't need the same number of steps:

```
const hats = s("hat*8").velocity("[0.4 0.9]*4")
  .swing(0.12).humanize(0.2);
```

That is a soft hat on each beat and a loud one between. `.swing` delays every second eighth, and `.humanize` nudges each hit slightly early or late.

Any parameter of the machine works by its own name. This one steps the filter once a bar:

```
const bass = note("c2*8").sound("bass").gate(0.5)
  .cutoff("<400 900 2000 900>");
```

For a smooth move, use a wave, give it a range and slow it down. This opens the filter over four bars, then starts again:

```
const bass = note("c2*8").sound("bass").gate(0.5)
  .cutoff(saw.range(200, 3000).slow(4));
```

The waves are `sine`, `cosine`, `saw`, `isaw` (a falling saw), `tri`, `square` and `rand`.

To step a parameter while one long note sounds, add `.held()` to the string:

```
const bass = note("c2").sound("bass")
  .cutoff(mini("300 900 600 2000").held());
```

If two nodes in a machine share a parameter name, say which one: `.p("filt1.cutoff", 800)`.

## Change over time

Bars are counted from 0 at the start of the clip.

**On a schedule.** `.every(4, ...)` changes the first bar of every four, here to double speed:

```
const kick = s("kick*4").every(4, fast(2));
```

**For part of the clip.** `.during("2-4")` plays from bar 2 up to bar 4, so bars 2 and 3 only. List several ranges with spaces:

```
const hats = s("[~ hat]*4").during("2-4 6-8");
```

**By chance.** A `?` after a step plays it half the time, and `?0.3` drops it 30% of the time:

```
const hats = s("hat*8?0.3");
```

The chance is fixed. The same clip drops the same hits every time it plays, so a take you like stays that way.

To mute a track, put an underscore in front of its name: `const _hats = ...`.

## Named phrases

Keep a rhythm you like under a name, then say what order the names go in. `cat` plays one phrase per bar and starts over at the end:

```
const gallop = "c2 ~ c2 c2";
const push   = "c2 ~ ~ eb2";
const rest   = "~";

const bass = note(cat(gallop, gallop, push, rest)).sound("bass");
```

The phrases are only text, so they make no sound until something plays them. `seq` squeezes several into one bar, also inside `cat`:

```
const gallop = "c2 ~ c2 c2";
const push   = "c2 ~ ~ eb2";
const bass = note(cat(seq(gallop, push), gallop)).sound("bass");
```

A phrase with its own loudness or settings needs a machine, so it would play by itself as well. Start its name with `_` to stop that:

```
const _fill = s("kick hat hat kick").velocity("0.9 0.4");
const beat = cat(s("kick*4"), s("kick*4"), s("kick*4"), _fill);
```

A phrase belongs to its clip. Copy it across to use it in another one.

## Same rhythm, moving notes

Leave the phrase alone and move what is on top of it. Here the rhythm never changes, the riff shifts up or down on some bars, and the filter jumps about at random:

```
const riff = "c2 ~ ~ c2 ~ ~ eb2 ~";
const bass = note(riff).sound("bass").gate(0.5)
  .transpose("<0 0 3 0 0 -2 0 5>")
  .cutoff(rand.range(300, 1200));
```

The random values are the same every time the clip plays. `.velocity(rand.range(0.5, 1))` does the same for loudness.

`.sometimes` changes about half of the notes, and `.sometimesBy(0.2, ...)` about one in five. This lifts a few of them an octave:

```
const bass = note("c2*8").sound("bass").gate(0.5)
  .sometimesBy(0.2, transpose(12));
```

## Puzzle pieces: a driving track

This puts named phrases to work in a whole groove.

**1. Start with two pieces and a silence.** The rest is a phrase like the others, and it gives the bass room:

```
const walk = "c2 ~ ~ c2 ~ ~ eb2 ~";
const lean = "c2 ~ ~ c2 ~ ~ ~ bb1";
const rest = "~";

const kick = s("kick*4").gain(0.9);
const clap = s("~ ~ ~ clap").gain(0.5);
const bass = note(cat(walk, rest, walk, lean))
  .sound("bass").gate(0.5);
```

**2. Swap one piece and keep the rest.** Change `cat(walk, rest, walk, lean)` to `cat(walk, rest, lean, lean)`. The two pieces differ only in their last note, so it still sounds like the same riff.

**3. Add the other parts, and one slow movement.** The hats play the same bar three times before their small change, the chord sounds once every four bars, and the filter takes eight bars to open and close:

```
// bass pieces, one bar each
const walk = "c2 ~ ~ c2 ~ ~ eb2 ~";
const lean = "c2 ~ ~ c2 ~ ~ ~ bb1";
const rest = "~";

// hat pieces
const off  = "~ hat ~ hat";
const pick = "~ hat ~ [hat hat]";

const kick = s("kick*4").gain(0.9);
const clap = s("~ ~ ~ clap").gain(0.5);
const hats = s(cat(off, off, off, pick)).gain(0.6);
const bass = note(cat(walk, rest, walk, lean))
  .sound("bass").gate(0.5)
  .cutoff(sine.range(250, 1400).slow(8));
const pad  = chord("<C3:m9 ~ ~ ~>")
  .sound("pad").gain(0.6);
```

Put this one in the `groove` clip, which is eight bars long, so the filter gets its full sweep.

**4. Make the arrangement out of clips.** A clip is placed and reused like any pattern. Place it a second time, press Ctrl+G in the Pattern screen to give that placement its own copy, then change one piece in the copy.

## When it goes wrong

| Message or symptom | Cause |
| --- | --- |
| `"snare" is not a machine in this song` | The name must match a machine in the song. |
| `plays no machine` | A `note` or `chord` line has no `.sound("...")`. |
| `a ] is missing` | A bracket was opened and not closed. |
| `no node of "kick" has a parameter "cutoff"` | That machine has no such control. |
| `.fast is not a function` | A bare string has no functions. Wrap it: `mini("c2 eb2").fast(2)`. |
| `far too many steps` | A `*` or `.fast()` is much too high, such as `kick*999999`. |
| No error and no sound | The line needs a `const name =` in front, or the name starts with `_`. |

## Strudel on its own site

The site, strudel.cc, has built-in sounds and many more functions. Most short strings carry over both ways, with these differences:

| | In Wax | On the site |
| --- | --- | --- |
| A track | `const kick = s("kick*4");` | `$: s("bd*4")` |
| Sounds | The machines in your song | Samples such as `bd`, `sd`, `hh` |
| Tempo | The song's BPM | `setcpm(127/4)` for 127 BPM |
| Stop | F8 | Ctrl+. |
| Hold a note for 8 ticks | `.ticks(8)` | No ticks; `.clip(0.25)` holds a quarter of the step |
| Hold a note over the next step | `c2@2` | `c2@2` or `c2 _` |
| The usual 3-over-8 rhythm | `(3,8,5)` | `(3,8)` |

The last row is a quirk: Wax spreads the hits just as evenly but starts from a different one. The third number turns the pattern round until it matches.

## Quick reference

| Write | Get |
| --- | --- |
| `a b c` | Three equal steps in the bar |
| `~` | Rest |
| `[a b]` | Two steps in the space of one |
| `<a b>` | One per bar, in turn |
| `a*2`, `a/2` | Twice as fast, half as fast |
| `a!2` | The step twice, taking two spaces |
| `a@3` | A step three wide |
| `a(3,8)` | 3 hits spread over 8 steps |
| `a?`, `a?0.3` | Dropped half the time, 30% of the time |
| `a, b` | Both at once |
| `cat(x, y)` | One phrase per bar |
| `seq(x, y)` | Both in one bar |
| `stack(x, y)` | Pieces together |
| `.fast(2)`, `.slow(2)`, `.rev()` | Faster, slower, backwards |
| `.every(4, fast(2))` | Change the first bar of every four |
| `.during("4-12")` | Only from bar 4 up to bar 12 |
| `.gain`, `.velocity`, `.gate` | Track level, note loudness, note length (1 is the whole step) |
| `.ticks(8)` | Held for 8 ticks, whatever the step |
| `.sometimesBy(0.2, f)` | Change about one note in five |
| `const _name` | A track that doesn't play by itself |
| `.transpose(12)` | Up 12 semitones |
| `.swing(0.12)`, `.humanize(0.2)` | Late off-beats, loose timing |
| `.cutoff(800)` | Any parameter of the machine |
| `mini("300 900").held()` | A parameter that also moves while a note is held |
| `sine.range(200, 2000).slow(4)` | A smooth sweep over four bars |
