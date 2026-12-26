# Scoring gates and handoffs

Work moves from stage to stage only when its **gate** is complete and someone **accepts** it. That way nothing reaches the orchestrator with timecodes still loose, or the mix with QC still open. This guide explains how. For the overview see [Scoring](/guide/scoring).

## The gate

Every stage has a checklist, its gate. Each item is one of these kinds:

| Kind | Who ticks it | What it needs |
|---|---|---|
| **To tick** | The person with the stage | Just the tick. *IN and OUT timecodes locked.* |
| **A document** | The person with the stage | The tick **and a file attached to the stage**. *Pre-flight handoff checklist*, *Stereo reference bounce*. |
| **Writers and shares** | The person with the stage | The tick, once the cue has its writers and the shares add up. *Writers, publishers and shares filled in.* **Add or check them** beside it opens the form. |
| **An approval** | Whoever accepts the stage, the project's lead, or a studio manager | The tick, by them. *Approved by the lead composer*, *The sketch works on its own, before any instruments are added*. |
| **Stems unmuted** | The person with the stage | A tick for **every instrument** in the palette, and a **screenshot** of the session. See below. |
| **No gaps** | Nobody: it checks itself | Something written for every bar of a song, or every second of a cue. |

The card shows who ticked each item, and when. An item can have a **description** under it, saying exactly what is wanted: which document, or who the money comes from.

### Every instrument unmuted

You plan the horns, the track is finished, and the export goes out with the horns still muted. The stems check stops that. It lists every instrument in the palette under the stem it's exported in:

1. Tick each instrument once you see it's unmuted, or **Tick all** for a stem.
2. Attach a screenshot of the session under **Files**.
3. Hand off. MannaBooks won't let it through while an instrument isn't ticked: *Horns not ticked*.

Leaving an instrument out on purpose? On the cue's or song's page, under **Export stems > Change**, untick it. It then shows as *Not exported*, so nobody wonders. You can rename a stem there too. The usual stem for a group is set in the instrument library.

### Verifying the file

When a stage with a stems check, or a document marked **File verified before accepting**, is handed off, someone looks at the file and chooses **I've looked at the file: it's right**. The stage can't be accepted until they have.

**Who verifies** is set for each item under Stages and gates:

- **Whoever accepts the stage**, unless you choose someone.
- **A named person.** Then only they can verify it, not even a manager. For example, the stage is the lead composer's, but the secretary verifies the client's identity documents, and the music editor verifies the spotting log.

The named person gets a message when the stage is handed off, and finds it in **My scoring work**. If the file is wrong they choose **Send back** and say why. Once every named person has verified their files, whoever accepts is told. If the stage doesn't need anyone to accept it, it moves on by itself then.

If the work is sent back, its files are verified again next time. If the named person leaves the business, whoever accepts verifies instead.

### Nothing left to guess

A ten-second cue needs ten seconds of plan. **No gaps** looks for what's missing and names it: *nothing from 0:04 to 0:06*, or *nothing for bars 5 to 6*. **Fill it in** opens the form. You can save a cue with gaps while you work; you can't hand it off.

- A cue with a palette and no parts is covered: the palette plays throughout. Once you divide it into parts, they must run from IN to OUT.
- A song's section needs instruments, notes, or both.

A ticked document with no file yet shows as *(attach the file)* until one is added.

**Attaching files:** stages with a document item show a **Files** box. Pick the file kind (work file, contract or sign-off, payment proof) and upload. You can add documents, pictures, **sound** (WAV, MP3, M4A), **film** (MP4, MOV) and MIDI. Sound and film play on the card, so nobody has to download them to check them. They can be up to 50 MB each; change that, up to 100 MB, under **Scoring settings**. Documents and pictures can be up to 10 MB.

Files stay on that stage of that cue, so the sketch, the MIDI and the bounces are kept where they were made.

## Handing off

When your part is done:

1. Tick every item you can (everything except approvals).
2. Attach the files the document items ask for.
3. Choose **Hand off**, and add a note for whoever accepts if you want (*Bars 12–18 rewritten to clear the dialogue*).

If anything other than an approval is still open, MannaBooks won't hand off and lists what's missing.

The stage now shows **Waiting for acceptance**, and the acceptor gets a message.

Until it's accepted, you can **Take it back** to change something.

### What a stage always needs

Some handoffs must carry the same thing every time. A mix for picture, for example, can't start without the plugin that keeps the music clear of the dialogue. Write it once under **Stages and gates > Always needed at this handoff**. It then shows:

- to whoever hands work **into** that stage, as they write their note;
- in the message to whoever gets it, and on their work card.

## Accepting or sending back

The acceptor sees the handoff in **My scoring work**, in the bell, and on the cue. They:

1. Check the work, and the files.
2. Verify the files that ask for it, and tick any **approval** items.
3. Choose **Accept**, or **Send back** with what needs doing.

**Accept** moves the work on: the cue goes to its next cue stage (or is *Done* after the last), and the next stage's owner is told. The person who handed off is thanked. Accepting a film stage of its own moves the film on.

**Send back** needs a note. The stage shows **Sent back** with the note in red, the person who has it is told, and they fix it and hand off again.

### Who accepts

MannaBooks picks the acceptor in this order:

1. The person the stage names as **Accepted by** (under Stages and gates).
2. Otherwise, the **default owner of the next stage**: the person who takes the work over checks it before taking it. For example, the orchestrator accepts the composer's sketch.
3. Otherwise, the project's **lead**.

People with **Scoring: manage** can always accept.

A stage can skip acceptance (**Someone accepts the handoff** switched off under Stages and gates). Then handing off moves the work on at once. That suits small internal steps where a second look isn't needed.

## Who has a stage

Each stage of each cue is **with** one person:

- When a cue reaches a stage, it goes to that stage's **default owner**.
- A film stage with no default owner goes to the project's **lead**.
- A cue stage with no default owner is with **nobody**. Then anyone with **Scoring: work** can tick and hand it off.

A studio manager can hand it to someone else with **Give it to…** on the work card. The new person is told.

## Work that waits for a payment

A stage can wait for a **payment milestone** (for example client review waits for the mockup payment). Until it clears, the stage shows *Waiting for the ... milestone to clear*, and nothing can be ticked or handed off. When it clears, whoever has the stage is told they can start. See [Scoring payments and the client link](/guide/scoring-payments-and-client-link).

## Who, what and when

On the project page, click any stage in the row at the top. Its page shows everyone who had it, what they ticked, the files, who handed it off and accepted it, each with the date and time, and the history. A stage that spans cue stages shows every cue's.

## My scoring work

**Projects > My scoring work** (also under **Scoring > Actions**) lists:

- **Waiting for you to accept or verify**: handoffs where you're the acceptor, or where you're named to verify a file.
- **With you**: stages you have, being worked on or sent back.

Each card shows the project and cue, the checklist, and the buttons, so most days you can work from here without opening each cue.

## Reminders

Each stage has **Remind after (days)** (7 to start with). Every morning, a stage that has waited longer than that sends a reminder:

- to whoever has it, if it's being worked on or was sent back;
- to the acceptor, if it's waiting for acceptance, or to whoever still has a file to verify.

It reminds again after the same number of days. Stages waiting for a payment, projects on hold, and stages set to 0 days aren't reminded.

## A cue, start to finish

With the default pipeline, a cue moves like this:

1. **Spotting and time lock**: the music editor locks IN and OUT, notes tempo and hit points, builds the session shell, and hands off. The lead composer (next owner) accepts.
2. **Piano sketch**: the composer writes the sketch with orchestration notes and attaches the sketch and MIDI (a document item). The cue must have no gaps, and the lead confirms the sketch works by itself: an orchestra won't rescue one that doesn't. The orchestrator accepts.
3. **Orchestration**: the orchestrator expands it, melody untouched, and hands off.
4. **Reference mockup**: the mockup is balanced around dialogue and the stereo bounce attached.
5. **Pre-flight QC**: the pre-flight checklist is attached and sync and naming are audited; the lead composer ticks *Approved by the lead composer* and accepts.
6. **Client review**: opens only once the 50% milestone has cleared. The watermarked preview goes out; when the client approves, the acceptor ticks *Client approved the cue*, every instrument is ticked as unmuted with a screenshot of the session, and it's accepted. Revisions asked for along the way are logged on the cue.
7. **Theatrical re-recording**: the mix engineer prints the masters and stems; the music editor signs off loudness, phase and sync QC.
8. **PRO registration**: ISRC assigned, cue sheet logged, registration done. On acceptance the cue is **Done**.

As each group of cues finishes a stage, the film's own stage moves on by itself. When the last cue is done, the film reaches **Final settlement and distribution**, which waits for the final payment.
