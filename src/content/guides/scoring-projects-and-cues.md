# Scoring projects and cues

A **project** is one film (or episode, documentary or advert). Its **cues** are the pieces of music in it. This guide covers starting a project, adding cues from spotting, reading the ledger and board, and logging revisions. For the overview see [Scoring](/guide/scoring).

## Starting a project

**Scoring > Actions > New project** (Scoring: manage). The form is a page with five parts.

**The project**

- **A film, series or advert**, or **Songs**. Songs have stages of their own and are built in bars: see [Scoring songs and palettes](/guide/scoring-songs-and-palettes).
- **Code**: your internal code, unique in your business (for example `SC-2027-04`). It appears on every message and on the client link.
- **Title** and **Director**.
- **Client**: pick one of your customers, or choose **Type a new client** and write the name. If you can add customers, **Add them to Customers too** is ticked, so you can invoice them later. Untick it to keep only the name on the project.
- **Lead**: the person in charge of the whole project. If your business chose a department under **Scoring settings**, only its people are listed. They see the project, can add and change cues, get the film stages that have no default owner, and accept film-stage handoffs when nobody else is named.
- **Started** and **Due** dates.

**Picture and sync**

- **Frame rate**: 23.976, 24, 25, 29.97 or 30 fps. Cue lengths are worked out at this rate, so set it before adding cues.
- **Sample rate and bit depth**: choose one your business allows. Films start with 48 kHz only, and songs with 44.1, 48, 88.2 and 96 kHz. Change the lists under **Scoring settings > Sample rates**. An older project on a rate that is no longer allowed keeps it, with a note to choose another.
- **2-pop** and **first frame of action** (FFOA): usually `00:59:58:00` and `01:00:00:00`.
- **Files live in**: the drive or vault path where the session files are, so everyone looks in the same place.

**Contract and payments**

- **Contract value** and **currency**.
- **Contracted music**, in minutes and seconds: see *When the music is short* below.
- **Revision passes included per cue** (2 to start with). Each cue shows when the client has gone beyond this.
- **Payment milestones**: 30% on signing, 50% on mockup approval and 20% on final delivery to start with. Change the names, percentages and due dates, add or remove lines; they must add up to 100%. Amounts follow the contract value. See [Scoring payments and the client link](/guide/scoring-payments-and-client-link).

**Instalments you pay, and rights**

Only for projects where you pay people as cues are finished. Add as many as you like, each with their own rate. See [Scoring instalments and soundtrack](/guide/scoring-instalments-and-soundtrack).

**Tonal matrix**

The film's musical forces: one line each for a theme, character or idea, with its **key or mode**, **palette** (instruments and sounds) and **behaviour** (how it develops). It's the reference everyone writes to.

**Start the project**: it begins at the first film stage. That stage goes to its default owner, or to the lead.

### Changing a project

On the project page, **Actions > Change details**. Everything above can change, plus the **Status**:

| Status | Meaning |
|---|---|
| In progress | Work is going on. Reminders are sent. |
| On hold | Paused: no reminders, and it leaves people's My scoring work. |
| Delivered | Set by itself when the last film stage is accepted; you can set it too. |
| Cancelled | Stopped. The client link stops working. |

Changing the contract value updates the amounts of milestones not yet invoiced. A cleared milestone can't be taken off.

### When the music is short

If the cues spotted add up to less than the contracted music, the project page says how much is missing. What happens next is the project's own setting, **If less music is spotted**:

| Setting | What happens |
|---|---|
| **Stop the film and tell the lead** (to start with) | The film doesn't move past spotting, and can't be delivered, until the missing cues are added. It's written in the history and the lead gets a message. |
| **Tell the lead and carry on** | The history and the message only. |
| **Don't check** | Nothing. |

**Allowed under, in %** is how far under still passes. At 5%, 19:00 of 20:00 is fine and 18:59 is not. At 0, a second short counts.

The cues themselves are never stopped: people carry on with their stages while the film waits.

If the shorter score is agreed, a manager chooses **Go on with less music** and says why. The reason stays in the history. Changing the contracted minutes cancels that agreement and checks again.

### Cancelling, pausing and deleting a project

All on the project page, under **Actions** (Scoring: manage):

- **Put on hold** pauses it. **Put back in progress** resumes it.
- **Cancel project** stops it and keeps everything. The client link stops working. **Put back in progress** undoes it.
- **Delete project** removes it with its cues, files and history, and can't be undone. You type the project's code to confirm. Invoices linked to it stay in Sales. If an instalment paid on it is in the books, undo that payment first.

## Adding cues

On the project page, **Actions > Add a cue**. Studio managers, the project lead, and the person with the film's current stage (usually spotting) can add cues.

| Field | What to write |
|---|---|
| **Cue number** | The standard reel-and-cue code: `1M01` is reel 1, music cue 1; `2M03` is reel 2, cue 3. Unique in the project. Written in capitals. |
| **Title** and **Scene** | A working title, and where it sits in the film. |
| **Work order** | Which to work on first: 0 first. |
| **IN** and **OUT** | Timecodes as `HH:MM:SS:FF`, for example `01:02:42:00` and `01:04:08:12`. Type only the digits: the colons go in by themselves. A semicolon before the frames (drop-frame) is fine. |
| **IN bar** and **OUT bar** | The same points in the music: a bar (`5`) or a bar and beat (`5.3`). The OUT bar is where the cue ends, so 1 to 9 is 8 bars. |
| **Time signature** | `4/4` unless you change it. |
| **Tempo** and **Key** | For example *92 BPM*, *D minor*, or a note that there's a tempo map. |
| **Out-point** | How it ends: a **hard cut** (no tail), it **bleeds over** into the next scene, or a **natural decay**. |
| **ISRC** | Usually filled in at rights registration. |
| **IN action** | What happens on screen as it comes in. |
| **Hit points** | The moments the music must catch. |
| **Palette** | The instruments in layers, and what each does: see [Scoring songs and palettes](/guide/scoring-songs-and-palettes). |
| **Notes** | Anything else from spotting. |

The **length** is worked out from IN and OUT at the project's frame rate, to the second. If OUT is not after IN, or a timecode has too many frames for the frame rate (for example frame 25 at 24 fps), the cue isn't saved and the field says why.

**Start from a template** at the top fills in a palette you've kept from another cue.

Use timecodes, bars, or both. With **bars only**, the length comes from the bars, the time signature and the tempo, so write one steady tempo such as *92 BPM*. A cue with a tempo map has no length until you add timecodes. With **both**, the timecodes decide.

A new cue starts at the **first cue stage**, given to that stage's default owner (or to nobody, so anyone with Scoring: work can pick it up).

### Writers and publishers

The cue's page shows who wrote and publishes it, at every stage. **Add for every cue** sets them once for the project; **Only for this cue** is for one with a co-writer or lyricist of its own. You can do it on day one: **Actions > Writers and publishers** on the project page. They go on the [cue sheet](/guide/scoring-cue-sheet).

### Changing and dropping cues

On the cue page, **Actions > Change details**: studio managers, the project lead, and whoever has the cue's current stage. Changing IN or OUT works out the length again.

To take a cue out of the film, set its **Status** to **Dropped**. It's greyed out in the ledger, left out of the counts and minutes, and no longer holds up the film's stage. **Delete cue** (**Actions** on the cue page, Scoring: manage) removes it with its files and history, and can't be undone. You type the cue's number to confirm. Drop it instead if you want to keep what was done.

## The ledger and the board

The project page shows the cues two ways. Switch with **Ledger** and **Board**.

**Ledger**: one row a cue: number, title, IN, OUT, length, the stage it's in (with *Waiting for acceptance* or *Sent back* when that applies), who has it, its version (v01, v02…) and ISRC. Click a row to open the cue.

**Board**: a column for each cue stage and one for **Done**. Each card shows the cue, its length and who has it. The board shows at a glance where work is piling up.

Above them is **how much is done**, as a line that fills up to 100%. Every stage of the film counts the same. Stages that cues go through count the **music** past them, out of the music contracted. So with 7:00 contracted, one finished cue of 0:07 moves the line only a little, and the text under it says how much music is still to be written. The line also shows in the list of projects and on the client's link. It reaches 100% when the project is delivered.

**Adding a cue late.** The film goes back to the first stage the new cue still has to go through, and the line goes back with it, even if the film had reached final settlement or been delivered. The history says why, and the people in charge are told. Final settlement waits until the new cue is through; what was already ticked there stays ticked.

Then:

- **The film is at**: the film's current stage and who acts in it.
- **Cues done**: cues past every stage, against all cues.
- **Music spotted**: the total length of all cues, against the contracted minutes.
- **Contract**: the value, frame rate, 2-pop and FFOA.

For every project at once, open **Scoring board** in the menu: see *The live board* below.

Below them, **Minutes through each cue stage** shows for each cue stage how many cues are there now, how many are past it, and the minutes of music past it. Use it to pay contractors by approved minutes: an orchestrator paid per finished minute is owed for the minutes past *Orchestration*.

**History** lists everything that happened on the project, newest first: stages handed off, accepted and sent back, cues added and dropped, revisions, milestones cleared, and changes to the client link.

### The live board

**Scoring board** shows every cue in progress in every project you can see, in five columns to start with: *Composing*, *Orchestrating*, *Client review and stems*, *Masters*, and *Registration and payment*. Each card shows the project, the cue, its stage, who has it, its version and how many days it has been there. The column with the most cues is marked **Most cues waiting**. The page updates by itself every half minute, so it can stay open on a studio screen.

Pick a project at the top to see only that one. Which stage goes in which column is set on the stage: see [Scoring stages setup](/guide/scoring-stages-setup).

The **Overview** has a **Scoring** card with the count in each column. If you don't see it, choose **Customise** on the Overview and add it.

## The cue page

- **The facts**: IN, OUT, length, tempo, key, out-point, version, ISRC.
- **Now**: the stage the cue is in, with its checklist and handoff buttons (see [Scoring gates and handoffs](/guide/scoring-gates-and-handoffs)).
- **Every stage**: the stages it has been through and where it is now. Click a past stage to see who ticked what and who accepted it.
- **Timeline**: the cue from IN to OUT, once it has both timecodes. Each instrument is a bar in its layer, as long as it plays. The parts of the cue run along the top, and soft and hard spots are vertical lines. See [Scoring spotting session](/guide/scoring-spotting-session).
- **Palette**: the instruments by layer, and what each does.
- **How to build it**: the parts of the cue, with the instruments each one leaves out or brings in.
- **Soft and hard spots**: see [Scoring spotting session](/guide/scoring-spotting-session).
- **Spotting notes**: perspective, progression, IN action, hit points, mix note and notes.
- **Client revisions**: each round of changes.

## Client revisions

When the director or producer asks for changes to a cue, open the cue and choose **Log a client revision** (or **Log one** beside the revisions):

- **Asked by** and **Received**.
- **The changes**: a line each, with its timecode, what to change, and who fixes it. That person gets a message.
- **General notes**, for anything that isn't at one moment.

The cue's **version goes up by one** (v01 → v02). Earlier rounds are never overwritten.

As the work is done, tick each change. Click one to write what was done or give it to someone else. When the new version goes to the client, choose **Mark v02 sent**: the date is kept.

**Beyond the passes included.** Each project says how many passes a cue includes (2 to start with). After that, only the project's lead or a scoring manager can log another, by ticking **I allow an extra pass**. Their name is kept with it, so there's a record when you talk about charging for more.

Logging a revision doesn't move the cue. The person with the cue's stage carries on, or the acceptor sends the stage back with the notes.
