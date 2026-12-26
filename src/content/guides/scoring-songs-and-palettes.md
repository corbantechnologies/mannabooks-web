# Scoring songs and palettes

A **palette** says which instruments play, how high or low they sit, and what each one does. You build it in layers, so whoever you hand the work to knows how to build the music. This guide covers your instrument library, palettes for cues, and songs built in bars. For the overview see [Scoring](/guide/scoring).

## 1. Build your instrument library

**Scoring > Actions > Instrument library** (Scoring: manage). Palettes choose from this list and nothing else, so nobody writes for something you don't have.

1. Choose **Add a group**, such as *Strings*.
2. Add its instruments one by one, or several at once separated by commas: *Violins, Violas, Cellos*.
3. Save, and add the next group.

**Details** on an instrument holds more:

- **Articulations:** how it can be played, separated by commas: *Long, Spiccato, Pizzicato, Tremolo*.
- **Lowest layer** and **Highest layer:** where it may go in a palette. With 5 and 8 on *Piccolo*, it is offered only in layers 5 to 8. Blank means anywhere.
- **A solo instrument:** it can do more than one thing in a palette. Ticked for you when the name has *solo* in it.
- **Adds to a client's price** and **Clients can ask for it**, for your [application page](/guide/scoring-client-applications).

Already have instruments? **Actions > Add the usual articulations** fills them in for the ones that have none.

**The stem a group is exported in** is its own name unless you write another, such as *STEM_01_STRINGS*.

**Recordings.** Open a saved group and add short sound files (MP3, M4A, WAV or OGG, up to 10 MB) of the whole section, or of one instrument and articulation. Your team can listen here, and clients on the application page.

With an empty library you can choose **Start with a standard orchestra** and take off what you don't have.

- **Place in the list** puts the groups in the order you like.
- An instrument that a palette uses can't be removed. Untick **In use**: palettes that have it keep it, and it can't be chosen again.
- Renaming an instrument changes its name in every palette.

## 2. Build a palette

A cue's palette is on its form: **Add a cue**, or **Change details** on the cue's page.

1. Click a **layer**. Layer 0 is the bottom and layer 8 the top.
2. Choose **Add an instrument to layer 6**, open *Strings* and choose *Violins*. The groups start closed, so a library of 166 instruments is still a short list. Or type part of a name to find it.
3. Choose its **articulation**, such as *Spiccato*. The list is the instrument's own.
4. Say what it does: **Melody**, **Texture**, **Chords**, **Rhythm** or **Movement**.
5. Add a **note** if it helps: *con sordino*, *only the last two bars*.

Click another layer and carry on. The same instrument can be in several layers. To move one, change its layer.

**One instrument, one role.** If the cellos have the melody, they can't also have the movement: the players would be doing two things at once. MannaBooks says so and won't save it. Use another instrument, or a **solo** one: a solo cello can have the melody and something else. To work without this rule, untick **One instrument, one role** in Scoring settings. Palettes made before the rule stay as they are.

The palette is drawn as you build it: a row a layer, each instrument in the colour of what it does. The same picture is on the cue's page and in the scene briefs, so the person you hand off to sees *Violins, spiccato, layer 6, Melody*.

**More about the palette** is for anything the layers don't say. Palettes typed before layers existed are kept there.

## 3. Songs

A song has stages of its own, and is built in **bars**: first a piano sketch, then the full song in acts.

| Stage | What must be true to move on |
|---|---|
| **1. Harmonic concept, key and session** | Key, modal colour and tempo set; a clean session. Waits for the first payment. |
| **2. Piano sketch** | Planned bar by bar with no gaps, exported, and **confirmed to work on piano alone**. |
| **3. Orchestration in acts** | Every bar planned; pitches checked against the sketch; approved by the lead composer. |
| **4. Balance, effects and reference mix** | The reference mix attached, verified and approved. |
| **5. Pre-flight QC and stems** | Every instrument ticked as unmuted, with a screenshot, which is verified. |
| **6. Mastering** | Masters signed off, the loudness report verified. Waits for the second payment. |
| **7. ISRC and royalty registration** | Writers and shares, ISRC, registrations. |
| **8. Distribution and pitching** | Cover art, upload, pitches, archive. Waits for the last payment. |

They're a start. Change any of them under **Stages and gates > Songs**. The project's row of stages follows its songs: a stage is done when every song is past it.

**Start the project.** **Scoring > Actions > New project**, and choose **Songs**. The contract, milestones and lead work as they do for a film. One project can have one song or a whole album. A project can't change between a film and songs once it's started.

**Add a song.** On the project page, **Actions > Add a song**: its number (such as `S01`), title, tempo, key and time signature. Then two plans:

- **Piano sketch**: the parts of the sketch, with their bars and notes. No instruments yet.
- **Acts**: the full song. Call them *Act 1*, *Act 2*, or *Intro*, *Verse*, *Chorus*: the title is yours.

They have bars of their own, so a 72-bar sketch can grow into 96 bars of acts. For each part of either:

1. Write its **title**.
2. Set its **first bar** and **last bar**. Both are in it, so 1 to 8 is 8 bars.
3. For an act, build its **palette**, layer by layer.
4. Type its **notes, bar by bar**: a line each for the melody, counter-melody, harmony and bass, under the bars. Write *D*, *D–F–A* or *Dm/F*. Change the lines in Scoring settings.
5. **Add a section** starts the next one where this one ends.

If you skip bars, MannaBooks says which (*Bars 5 to 6 have nothing in them*) and **Add a section there** fills the hole.

**Copy to the end** repeats a section with its palette, for a second chorus. Two sections can't share a bar.

The song's length comes from its bars and tempo, so write one steady tempo such as *92 BPM*.

**Hand it off.** When every section is there, hand the song off from its page like any stage: see [Scoring gates and handoffs](/guide/scoring-gates-and-handoffs). The song's page shows the whole song at once: the sections across the top, the layers down the side, and what every instrument does.

**Song sheets**, on the project's tabs, has every song's sheet together. **Actions > Print or save as PDF** gives a copy.

## Templates: the same plan every time

If most of your songs go the same way from bar to bar, plan it once.

- **Start from one.** At the top of a new song, **Start from a template** fills in the sketch, acts, palettes and notes. Change whatever this song needs. *Six acts, 96 bars* is ready-made.
- **Keep one.** On a song you like, choose **Actions > Save as a template** and name it. It keeps the sketch, acts, palettes, notes, stems, tempo and key. Use the same name and tick **Replace it** to update it.
- **See them all** under **Scoring > Actions > Templates**. Removing one leaves the songs started from it alone.

It works for cues too: a cue's template keeps its palette and stems, not its timecodes.

## Songs started before songs had their own stages

They stay on the film's stages, without spotting, and are counted 1, 2, 3 like any other. To move one, open the project and choose **Actions > Use the song stages** (Scoring: manage). What's been accepted stays in its history. Each song goes on at the matching stage with a new checklist to tick. Accept or send back anything that's waiting first.

## Changing the layers and functions

**Scoring > Actions > Scoring settings** (Scoring: manage):

- **Top layer**: 8 to start with, up to 12.
- **What an instrument can do**: the list of functions, separated by commas.
- **One instrument, one role**: on to start with.
- **Lines for notes under a song's bars**: *Melody, Counter-melody, Harmony, Bass* to start with. Add or rename them; clear the list for none.

## Common questions

**Does it stop me putting a cello too high?** Only if you ask it to. Give the cello a **Highest layer** in the instrument library. Palettes that already have it higher stay as they are.

**Can the palette change partway through a cue?** Yes: divide the cue into parts. See *Scene briefs* in [Scoring spotting session](/guide/scoring-spotting-session).

**Does the client see palettes?** No. The client link shows stages only. Print the sheets to share them.
