# Scoring stages setup

The default pipeline is a common film-scoring workflow, but every studio works differently. **Scoring > Actions > Stages and gates** (Scoring: manage) is where you make it yours. For the overview and the default stages see [Scoring](/guide/scoring).

**Films** and **Songs** at the top switch between two sets of stages, since a song isn't made the way a film score is. Each has two lists:

- **The whole film** (or **the whole project**): the stages of the job.
- **Each cue** (or **each song**): the stages every one goes through, in order.

Each stage shows who acts, the default person, who accepts, how many gate items it has, the milestone it waits for, and (for film stages) which cue stages it spans. Click one to change it.

The default pipeline is set up the first time anyone opens Scoring, so there's always something to start from.

## Changing a stage

| Setting | What it does |
|---|---|
| **Name** | Shown everywhere: the board, the ledger, messages and the client link. |
| **Who acts, in words** | Roles rather than names, such as *Assistant composer → Music editor*. Shown on the stage bar and the client link. |
| **Given to by default** | The person who gets this stage when work reaches it. Leave blank for a cue stage that anyone with Scoring: work can pick up; a blank film stage goes to the project's lead. |
| **Accepted by** | Who accepts handoffs from this stage. Blank: the next stage's default owner, else the project lead. |
| **Waits for payment milestone** | The milestone, by its order in the project (1, 2, 3…), that must clear before work can start here. |
| **Remind after (days)** | Send a reminder when work waits here longer than this. 0: never. |
| **Column on the live board** | Cue stages only. Stages with the same column name share one column on the **Scoring board**. Blank: the stage gets a column of its own. |
| **Spans cue stages from … to** | Film stages only. A film stage that spans cue stages finishes by itself when every cue is past the last of them. Choose **None** for a film stage with its own checklist, like contracting or final settlement. |
| **What happens in this stage** | A short description, shown on the work card so everyone knows what's expected. |
| **Always needed at this handoff** | What must come with the work every time, such as a plugin the mix can't start without. Shown to whoever hands work into this stage and whoever gets it. |
| **Someone accepts the handoff** | Off: handing off moves the work on at once, with no acceptance step. |
| **In use** | Off: the stage is skipped from now on. Work already in it can still be finished. |

## Writing a good gate

The gate is the checklist done before handing off. **Add an item**, write it as something that's either done or not, and pick its kind:

- **To tick**: a fact the person working confirms. *Low end and low-mids cleaned up.*
- **A document**: something that must be attached as a file. *Sketch and MIDI exported for the assistant.* MannaBooks won't accept the stage until a file is attached.
- **An approval**: a sign-off only the acceptor, the project's lead or a studio manager can tick. *Approved by the lead composer.*

- **Writers and shares**: can be ticked only once the cue has its writers, and the shares add up.
- **Stems unmuted**: lists every instrument to tick, and needs a screenshot of the session.
- **No gaps**: checks itself. Every bar or second must have something written. For songs, **Sketch: no gaps** looks at the piano sketch instead.

**Description** says exactly what is wanted. *Retainer received* could say whether it comes from the client or from your own budget; *Master spotting log* could say which document to attach.

**Films and songs**, **Films only** or **Songs only** (on the film stages) says which projects are asked for the item. Songs that follow their own stages have their own gates: choose **Songs** at the top of the page.

**File verified before accepting**, on a document, means someone must look at the file and say it's right. Choose who beside it: whoever accepts the stage, or one named person. When you name someone, nobody else can verify it. They need **Scoring: work** in their role, so they can open the file. The stems check always asks for this.

**Ready-made checks** adds a whole set at once: timecode and sync, MIDI clean-up, routing and headroom, *Is it all there?* (the sketch works, no gaps, stems unmuted), reference bounce and files, rights, and handoff to the mix. Reword them, or take off what you don't need. Studios that started before January 2027 can add **Rights** to their registration stage, and **Handoff to the mix** to their mixing stage, this way.

Tips:

- Keep each gate to the few things that, if missed, cause trouble later. Five sharp items beat fifteen vague ones.
- Put sign-offs as **approvals**, not ticks, so the person doing the work can't sign off their own work.
- Use **document** items for anything the next person needs in hand: sketches, MIDI, bounces, QC sheets, signed releases.

Changing a checklist applies from then on. Items already ticked on work in progress stay ticked; new items start unticked.

## Adding, removing and reordering

- **Add a stage > Film stage** or **Cue stage** (**Project stage** or **Song stage** for songs) adds one at the end of its list. Stages are always counted 1, 2, 3 in the order shown, whatever is switched off.
- **Remove** works only for a stage no work has used yet. Otherwise switch it off (**In use** unticked): it's skipped from then on and its history stays.
- To insert a step in the middle, add a stage at the end and rename the stages so the order reads right, or fold the step into an existing stage's gate.

If you add or remove cue stages, check that the film stages' **Spans cue stages** still name the right ones.

## Examples

**A smaller studio with no separate orchestrator:** switch off *Orchestration* (cue stage 3) and the film stage that spans it, and give *Piano sketch* the gate items for a finished mockup.

**An advert with a single sign-off:** switch off *Client review* acceptance for internal stages, and keep one approval, *Agency approved the final mix*, on the last stage.

**Payment on delivery only:** set a single 100% milestone on each project, and make only the last film stage wait for milestone 1.

## Whose names you choose from

**Scoring > Actions > Scoring settings** (Scoring: manage). Under **Choose leads from**, pick a department. The **Lead** list on a project then shows only people whose department that is, or who also work in it. They need to be linked to an employee record, and able to sign in.

Tick **Give stages, handoffs and client changes only to them too** to narrow those lists as well. Leave it off if someone outside the department accepts a stage. Whoever is already chosen stays.

## Sample rates

Also under **Scoring settings**. **Films** and **Songs** each have a list of the sample rates a project can choose, separated by commas, with the usual one first. Films start with *48 kHz / 24-bit* and *48 kHz / 32-bit float*. Clear a list to let people type anything.

## Songs

Songs have stages of their own, under **Songs**. Change them without touching the films'. See [Scoring songs and palettes](/guide/scoring-songs-and-palettes) for the eight they start with.

A song project started before songs had their own stages stays on the film's until you move it. For those, a film stage can say **Song projects started on the film stages skip this one**.
