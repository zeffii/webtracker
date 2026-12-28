# Strudel in Wax

Every picture is time, from left to right: a line for each beat, a stronger one for each bar, and a block for as long as a note is held. A faint block is a soft note.

Click an example to copy it. Ctrl+wheel makes all of this bigger or smaller.

## The one rule

**A string is one bar, and what is in it shares that bar out.** Nearly everything else follows from that. Two bars of each:

::show 2 | note("c3 g3") | `a b` Both in every bar, half each.::
::show 2 | note("<c3 g3>") | `<a b>` They take turns, one per bar.::
::show 2 | note("c3*6") | `a*6` Six times in the bar.::
::show 2 | note("c3(3,8)") | `a(3,8)` Three hits spread over eight steps.::
::show 2 | note("c3 ~ [g3 g3] ~") | `~` is a gap, `[ ]` fits several into the space of one.::

They combine. Read it from the inside out:

::show 2 | note("<c3 g3>*6") | `<a b>*6` Take turns, six times a bar.::

The rule is the same for everything you can put in a string: notes, chords, how long, how loud, a knob.

::show 2 | note("c3*6").dur("<2 4>*6") | How long: 2 ticks, 4 ticks, in turn.::
::show 2 | note("c3*6").velocity("<0.9 0.4>*6") | How loud: hard, soft, in turn.::
::show 2 | note("c3*6").velocity("0.9 0.4") | Hard for half a bar, soft for the other half.::

### A whole line, taken apart

```2
const pad = chord("<C#3:m9 E3:maj7>(6,24)")
  .sound("pad").dur("<2 4>*6");
```

| Part | What it says |
| --- | --- |
| `const pad =` | A track, called pad. |
| `chord("...")` | The string holds chords. (`note` for notes, `s` for just a machine's name.) |
| `<C#3:m9 E3:maj7>` | These two take turns, one per bar. |
| `(6,24)` | Six hits spread over 24 steps. |
| `.sound("pad")` | The machine called pad plays it. |
| `.dur("<2 4>*6")` | Held for 2 ticks, then 4, in turn, six times a bar. |

## Start from your own pattern

The quickest way in is a rhythm you already know:

1. Play or type it in the pattern editor, as you always do.
2. Right-click it and pick **As code**.
3. Copy the code and paste it into a clip of a code lane.
4. Change one number and watch the picture under the code. Then change another.

You know what it should sound like, so you can see at once what each part does.

## Your first code lane

```1
const kick = s("kick*4");
```

1. Open the demo song `codelane2`: `?demo=codelane2` in the web app, File > Demos in native Wax.
2. In the sequence view, put the cursor on `intro` in the `code` lane and press Shift+L to loop it.
3. Open the Pattern screen and press Enter to edit the code.
4. Paste the line above over everything and press F5 to play. While it plays, Ctrl+Enter makes a change heard.

Ctrl+/ comments out the line of the cursor, or every selected line, and brings it back. Use it to try a line without one of its settings.

The same picture is drawn under your own code while you type. Put the cursor on a step to see its notes outlined. A mistake never stops the music: the last code that worked keeps playing.

## One bar, split up

::show 1 | s("kick kick") | Two steps are halves.::
::show 1 | s("kick kick kick") | Three are triplets.::
::show 1 | s("kick kick kick kick") | Four are beats.::
::show 1 | s("kick kick kick kick kick kick kick kick") | Eight are eighths.::

In a tracker a row always lasts the same time. Here every step you add makes the others shorter.

::show 1 | s("kick [kick kick]") | `[ ]` squeezes steps into the space of one.::
::show 1 | s("kick@3 kick") | `@3` makes a step three wide.::
::show 1 | s("kick(3,8)") | `(3,8)` spreads 3 hits over 8 steps.::
::show 1 | s("kick*4, ~ clap ~ clap, [~ hat]*4") | A comma plays things together.::

## Repeats

::show 1 | s("hat*2 ~") | `*` repeats a step in its own space.::
::show 1 | s("hat!2 ~") | `!` repeats it and takes more space.::
::show 4 | note("<c2 g#1 d#2 a#1>") | `< >` plays one item per bar, in turn.::
::show 4 | note("c2 ~ <d#2 g2> ~") | On one step, only that step changes from bar to bar.::
::show 4 | note("<c2!3 g#1>") | Three bars of one, then a bar of the other.::

## Notes

```1
const bass = note("c2 ~ ~ c2 ~ ~ d#2 ~").sound("bass");
```

`.sound("...")` says which machine plays. Higher notes sit higher in the picture. `c2` is the pattern editor's `C-2`; sharps are `#` and flats are `b`.

::show 1 | note("c2 d#2 g2 d#2") | As written.::
::show 1 | note("c2 d#2 g2 d#2").transpose("0 0 0 12") | The last step an octave up.::

## Chords

Each chord has its own colour, and keeps it everywhere in the clip.

```4
const pad = chord("<C3:m9 G#2:maj7 C3:m9 A#2:7>").sound("pad");
```

Root, octave, colon, type. The first and third bars are the same chord, so they are the same colour. The lines inside a block are its notes.

```2
const arp = chord("<C3:m9 G#2:maj7>").arp(16, "updown")
  .sound("arp").hold(0.6);
```

`.arp` plays the notes one at a time, here 16 to the bar. The colours still tell which chord they come from.

::show 1 | chord("C3:m9").arp(8, "up") | Up.::
::show 1 | chord("C3:m9").arp(8, "down") | Down.::
::show 1 | chord("C3:m9").arp(8, "updown") | Up and down.::
::show 1 | chord("C3:m9").arp(8, "random") | In any order.::

### Chords of your own

```4
const dark = notes("c3 d#3 g#3 d4");
const lift = notes("a#2 f3 g3 c4");

const pad = chord("<dark lift dark C3:m9>").sound("pad");
```

Name the notes with `notes`, then use the name like any other chord. It gets a colour and a label too.

```2
const dark = notes("c3 d#3 g#3 d4");
const lift = notes("a#2 f3 g3 c4");

const arp = chord("<dark lift>").arp(16, "updown")
  .sound("arp").hold(0.6);
```

::show 1 | chord(notes("c3 g3 d4")).arp(8, "up") | Without a name.::
::show 1 | chord(notes("f2 C3:m9")) | A known chord with a bass note under it.::

## On the ticks you name

When you know the ticks, name them. They count from 0 at the start of the bar, as the rows of a pattern do.

::show 1 | note("c2").at("4 16 24") | On ticks 4, 16 and 24.::
::show 1 | note("c2").at("4 16 24").dur(2) | The same, each held for 2 ticks.::

The first tick plays the first note or chord, the second tick the second. When there are more ticks than notes, it goes round again.

::show 1 | chord("C3:m9 G#2:maj7 A#2:7").at("4 16 24") | Three chords, three ticks.::
::show 4 | chord("<C3:m9!3 G#2:maj7>").at("4 16 24").dur(3) | One chord a bar: every tick of the bar plays it.::

The ticks take turns with `< >`, like everything else:

::show 2 | s("kick").at("<[0 12 20] [0 6 12 26]>").dur(2) | Another rhythm in the second bar.::

A loop is one bar long, unless you give its length in ticks:

::show 2 | s("kick").at("0 12 28 40 58", 64).dur(2) | Two bars, written as one.::
::show 3 | note("c2 d#2 g2").at("0 8 16", 24) | A loop of 24 ticks moves against the bar.::

A length written before `.at` stays with its own note:

::show 1 | note("c2 c2 c2").dur("1 3 8").at("4 16 24") | 1, 3 and 8 ticks, in that order.::

A setting that should change from hit to hit goes after `.at`. Before it, one note has one value, and every hit repeats that:

::show 1 | note("c2").cutoff("300 900 2000").at("4 16 24") | Before: all three at 300.::
::show 1 | note("c2").at("4 16 24").cutoff("300 900 2000") | After: each reads the value of its own moment.::

## How long a note is held

```4
const pad = chord("<C3:m9 G#2:maj7 D#3:maj7 A#2:7>")
  .sound("pad").dur("<8 24 16 32>");
```

`.dur` is how long a note is held, in the tracker's ticks. A beat is 8 of them here, and a bar is 32.

::show 1 | note("c2 c2") | Held for the whole step.::
::show 1 | note("c2 c2").hold(0.5) | `.hold(0.5)` is half the step.::
::show 1 | note("c2 c2 c2 c2").hold(0.5) | Shorter steps, shorter notes.::
::show 1 | note("c2 c2").dur(4) | `.dur(4)` is always 4 ticks.::
::show 1 | note("c2 c2 c2 c2").dur(4) | Shorter steps, the same notes.::

`.ticks` is the old name of `.dur`, and still works.

A machine's own release still rings after the block ends. Turn its `rel` down for a clean gap.

## Loudness and feel

::show 1 | s("hat*8") | All alike.::
::show 1 | s("hat*8").velocity("[0.2 1]*4") | A soft one on the beat, a loud one between.::

A value has its own place in the bar, and each note takes the one that holds as it starts. With uneven notes, some values are never used:

::show 1 | note("d2@3 a2@5 d2@3 a2@5").velocity("0.9 0.3 0.9 0.3") | Quarters: no note starts while 0.3 holds, so all four are loud.::
::show 1 | note("d2@3 a2@5 d2@3 a2@5").velocity("0.9@3 0.3@5 0.9@3 0.3@5") | The same widths as the notes: now each has its own.::

::show 1 | s("hat*8").swing(0.3) | `.swing` makes every second one late.::
::show 1 | s("hat*8").humanize(0.6) | `.humanize` moves each a little, early or late.::

A setting is read when a note starts, so it can have fewer or more steps than the notes.

## Moving a parameter

Any parameter of the machine goes by its own name. If it moves, it is drawn as a curve under the notes, with the range it covers.

```4
const bass = note("c2*8").sound("bass").hold(0.5)
  .cutoff("<400 900 2000 900>");
```

One value per bar.

```4
const bass = note("c2*8").sound("bass")
  .cutoff(saw.range(200, 3000).slow(4));
```

A wave between two values, slowed down to four bars.

::show 1 | note("c2").cutoff(sine.range(200, 3000)) | sine::
::show 1 | note("c2").cutoff(saw.range(200, 3000)) | saw::
::show 1 | note("c2").cutoff(isaw.range(200, 3000)) | isaw, a falling saw::
::show 1 | note("c2").cutoff(tri.range(200, 3000)) | tri::
::show 1 | note("c2").cutoff(square.range(200, 3000)) | square::
::show 1 | note("c2*8").cutoff(rand.range(200, 3000)) | rand, never still::

```1
const bass = note("c2").sound("bass")
  .cutoff(mini("300 900 600 2000").held());
```

`.held()` moves the parameter in steps while one long note sounds.

If two nodes in a machine share a name, say which: `.p("filt1.cutoff", 800)`.

## Change over time

::show 8 | s("kick*4").every(4, fast(2)) | The first bar of every four, at double speed.::
::show 8 | s("[~ hat]*4").during("2-4 6-8") | From bar 2 up to bar 4, and from 6 up to 8.::
::show 4 | s("hat*8?") | Each hit is dropped half of the time.::
::show 4 | s("hat*8?0.2") | Each is dropped 20% of the time.::
::show 4 | note("c2*8").sometimesBy(0.2, transpose(12)) | About one in five goes up an octave.::

Bars are counted from 0. Chance is fixed: a clip drops the same hits every time it plays, so a take you like stays.

## Named phrases

```4
const gallop = "c2 ~ c2 c2";
const push   = "c2 ~ ~ d#2";
const rest   = "~";

const bass = note(cat(gallop, gallop, push, rest)).sound("bass");
```

Name a rhythm once, then say what order the names go in. The names are only text, so they make no sound by themselves.

```2
const gallop = "c2 ~ c2 c2";
const push   = "c2 ~ ~ d#2";

const bass = note(cat(seq(gallop, push), gallop)).sound("bass");
```

`seq` squeezes both into one bar.

```4
const _fill = s("kick hat hat kick").velocity("1 0.4");
const beat = cat(s("kick*4"), s("kick*4"), s("kick*4"), _fill);
```

A phrase that has its own settings starts with `_`, so that it doesn't play by itself as well. The same `_` mutes any track.

## Same rhythm, moving notes

```8
const riff = "c2 ~ ~ c2 ~ ~ d#2 ~";
const bass = note(riff).sound("bass").hold(0.5);
```

The riff alone, for eight bars. Now the same rhythm, with the notes and the filter moving over it:

```8
const riff = "c2 ~ ~ c2 ~ ~ d#2 ~";
const bass = note(riff).sound("bass").hold(0.5)
  .transpose("<0 0 3 0 0 -2 0 5>")
  .cutoff(rand.range(300, 1200));
```

## From a pattern you already have

```1
const dun = note("d2@3 a2@5 d2@3 a2@5").sound("bass")
  .velocity("0.9@3 0.5@5 0.8@3 0.4@5");
```

Right-click a cell in the pattern editor and pick **As code** to get your own pattern written like this. Copy it and paste it into a clip. The part between the quotes makes a good phrase.

## A driving track, piece by piece

**1. Three phrases: walk, rest, and a walk that leans.**

```4
const walk = "c2 ~ ~ c2 ~ ~ d#2 ~";
const lean = "c2 ~ ~ c2 ~ ~ ~ a#1";
const rest = "~";

const kick = s("kick*4").gain(0.9);
const clap = s("~ ~ ~ clap").gain(0.5);
const bass = note(cat(walk, rest, walk, lean))
  .sound("bass").hold(0.5);
```

**2. Swap one piece.** Only the third bar changes, and only its last note:

```4
const walk = "c2 ~ ~ c2 ~ ~ d#2 ~";
const lean = "c2 ~ ~ c2 ~ ~ ~ a#1";
const rest = "~";

const bass = note(cat(walk, rest, lean, lean))
  .sound("bass").hold(0.5);
```

**3. Add hats, a chord every four bars, and one slow filter move:**

```8
const walk = "c2 ~ ~ c2 ~ ~ d#2 ~";
const lean = "c2 ~ ~ c2 ~ ~ ~ a#1";
const rest = "~";
const off  = "~ hat ~ hat";
const pick = "~ hat ~ [hat hat]";

const kick = s("kick*4").gain(0.9);
const clap = s("~ ~ ~ clap").gain(0.5);
const hats = s(cat(off, off, off, pick)).gain(0.6);
const bass = note(cat(walk, rest, walk, lean))
  .sound("bass").hold(0.5)
  .cutoff(sine.range(250, 1400).slow(8));
const pad  = chord("<C3:m9 ~ ~ ~>")
  .sound("pad").gain(0.6);
```

This one fits the `groove` clip, which is eight bars long.

**4. Arrange with clips.** Place a clip again like any pattern. Ctrl+G in the Pattern screen gives that place its own copy, so you can change one phrase in it.

## Quick reference

::show 1 | s("kick hat clap") | Three equal steps::
::show 1 | s("kick ~ kick") | A gap::
::show 1 | s("kick [kick kick]") | Two steps in the space of one::
::show 2 | note("<c2 g2>") | One per bar, in turn::
::show 1 | s("kick*4") | Four in the space of one::
::show 1 | s("kick!3 ~") | Three, each a full step::
::show 1 | s("kick@3 kick") | A step three wide::
::show 1 | s("kick(3,8)") | 3 hits over 8 steps::
::show 1 | s("kick(3,8,5)") | The same, turned by 5 steps::
::show 1 | s("kick").at("4 16 24").dur(2) | On ticks 4, 16 and 24::
::show 1 | s("kick*8?") | Dropped half of the time::
::show 1 | s("kick*4, [~ hat]*4") | Both at once::
::show 2 | s(cat("kick*4", "kick ~")) | One phrase per bar::
::show 1 | s(seq("kick*4", "kick ~")) | Both in one bar::
::show 2 | note("c2 d#2 g2 ~") | As written::
::show 2 | note("c2 d#2 g2 ~").fast(2) | Twice as fast::
::show 2 | note("c2 d#2 g2 ~").slow(2) | Half as fast::
::show 2 | note("c2 d#2 g2 ~").rev() | Backwards::
::show 1 | note("c2 c2").hold(0.5) | Held for part of the step::
::show 1 | note("c2 c2").dur(8) | Held for 8 ticks::
::show 1 | s("hat*8").velocity("[0.2 1]*4") | Note loudness (`.gain` is the whole track's)::
::show 1 | s("hat*8").swing(0.3) | Late off-beats::
::show 4 | note("c2*4").cutoff(sine.range(200, 2000).slow(4)) | A smooth sweep over four bars::

## When it goes wrong

These make no sound, so there is nothing to draw.

| Message | Cause |
| --- | --- |
| `"snare" is not a machine in this song` | The name must match a machine in the song. |
| `plays no machine` | A `note` or `chord` line has no `.sound("...")`. |
| `a ] is missing` | A bracket was opened and not closed. |
| `no node of "kick" has a parameter "cutoff"` | That machine has no such control. |
| `.fast is not a function` | A bare string has no functions. Wrap it: `mini("c2 d#2").fast(2)`. |
| `.at: tick 40 is past the end` | A bar has 32 ticks here. Give a longer loop: `.at("0 40", 64)`. |
| `far too many steps` | A `*` or `.fast()` is much too high. |
| No error and no sound | The line needs a `const name =` in front, or its name starts with `_`. |

## Strudel on its own site

One rhythm is spelled differently on strudel.cc. There, `(3,8)` gives this, which is `(3,8,5)` in Wax:

::show 1 | s("kick(3,8,5)") | The usual 3 over 8::
::show 1 | s("kick(3,8)") | What `(3,8)` gives in Wax::

| | In Wax | On the site |
| --- | --- | --- |
| A track | `const kick = s("kick*4");` | `$: s("bd*4")` |
| Sounds | The machines in your song | Samples such as `bd`, `sd`, `hh` |
| Tempo | The song's BPM | `setcpm(127/4)` for 127 BPM |
| Stop | F8 | Ctrl+. |
| On named ticks | `.at("4 16 24")` | No such thing: `"~@4 c2@12 c2@8 c2@8"` |
| Note length | `.dur(8)` or `.hold(0.25)` | `.clip(0.25)` |
| A chord by its notes | `const dark = notes("c3 d#3 g#3")` | `const dark = "[c3,d#3,g#3]"`, played with `note(dark)` |
