# Scoring

**Projects > Scoring** runs music for a film, series or advert from the signed contract to the final payment. It is the **Scoring** add-on: switch it on under **Add-ons**.

A **project** is one film. The **film** moves through its own stages (contracting, spotting, themes, orchestration, mockups and QC, client approval, the mix, rights registration, final settlement). Spotting produces the **cues** (1M01, 1M02...), and **every cue** moves through the same cue stages on its own (spotting and time lock, piano sketch, orchestration, reference mockup, pre-flight QC, client review, re-recording, rights registration). A film stage that spans cue stages finishes by itself once every cue is past them, so the film's stage always shows where the whole score stands.

## Who sees what

- **Scoring: view** sees every project. **Scoring: work** sees the projects where they have a stage, and works on the stages given to them. **Scoring: manage** starts projects, adds cues, changes stages, clears milestones, gives work to people and can accept any handoff.
- The project's **lead** sees it and can add cues.
- Clients don't log in: share the film's stage bar from the project page, which shows each stage and who's in charge.

## Starting a project

**Actions > New project**: the code and title, the client and director, the lead, the frame rate, 2-pop and first frame of action, the contract value and contracted minutes, how many revision passes each cue includes, the **payment milestones** (30% on signing, 50% on mockup approval and 20% on final delivery to start with; change the names and percentages, they add up to 100%), and the **tonal matrix**: each musical force with its key, palette and behaviour.

The project starts at the first film stage, given to the project lead unless the stage names someone.

## Cues

**Actions > Add a cue** on the project page, for each cue from the spotting session: the cue number, title and scene, the **IN** and **OUT** timecodes (HH:MM:SS:FF; the length works itself out at the project's frame rate), tempo, key, what happens on screen as it comes in, hit points, palette, and how it ends (hard cut, bleeds over, or natural decay).

The project page shows the cues as a **ledger** (timecodes, length, stage, who has it, version, ISRC) or a **board** with a column per cue stage. **Minutes through each cue stage** adds up the music past each stage, to pay contractors by approved minutes.

## Gates, handoffs and acceptance

Each stage has a **gate**: a checklist done before the work moves on. An item is something **to tick**, **a document** (a file attached to the stage, such as the pre-flight checklist or the stereo bounce), or **an approval** (ticked by whoever accepts, such as *Approved by the lead composer*).

1. The person with the stage ticks the items and attaches the files, then **Hand off**, with a note if they like.
2. Whoever accepts gets a message, ticks any approvals and **Accept**s: the cue (or the film) moves to the next stage and its owner is told. Or they **Send back** with what needs doing.
3. Until it's accepted the person who handed it off can **Take it back** to change something.

Who accepts: the person the stage names, else the next stage's owner, else the project lead. People with **Scoring: manage** can accept anything. **My scoring work** lists the stages with you and the handoffs waiting for you; the bell and email tell you too (your business chooses how under **Settings > Reminders and emails**). A stage left longer than its **Remind after** days sends a reminder each morning.

## Payment milestones

A stage can **wait for a milestone**: by default contracting waits for the retainer, client review waits for the mockup payment, and final settlement waits for the final balance. Until then the stage shows *Waiting for the ... milestone* and can't be worked on.

On the project page, under **Payment milestones**, **Link the invoice** you raised for each one: once that invoice is paid, the milestone clears by itself and the people waiting are told. Or **Mark cleared** by hand.

## Revisions

On a cue, **Log a client revision** with what the director or producer asked for: the cue's version goes up (v02, v03...). The cue shows how many passes the contract includes and how many it has gone beyond.

## Your own pipeline

**Actions > Stages and gates** (Scoring: manage) lists the film stages and the cue stages. Click one to change its name, who acts, who it's given to by default, who accepts, the payment it waits for, how many days before a reminder, which cue stages a film stage spans, and its gate checklist. Add stages at the end, switch off ones you don't use, and remove ones no work has used. Changes apply to work from then on; ticks already made are kept.
