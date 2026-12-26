# Scoring

**Projects > Scoring** runs music for a film, series, documentary or advert from the signed contract to the final payment. It keeps every cue moving, shows who has each piece of work, stops work that isn't paid for yet, and gives the client a page that shows where their score stands.

Scoring is an **extra module**: switch it on under **Organisation > Modules** (see [Workspace settings](/guide/workspace-settings)).

This guide is the overview. The details are in seven more guides:

- [Scoring projects and cues](/guide/scoring-projects-and-cues): starting a project, spotting, the cue ledger and board, timecodes, revisions.
- [Scoring songs and palettes](/guide/scoring-songs-and-palettes): your instrument library, palettes in layers, and songs built in bars.
- [Scoring gates and handoffs](/guide/scoring-gates-and-handoffs): checklists, handing off, accepting, sending back, My scoring work, reminders.
- [Scoring payments and the client link](/guide/scoring-payments-and-client-link): milestones that unlock work, linking invoices, the client's read-only page.
- [Scoring spotting session](/guide/scoring-spotting-session): the score bible, the spotting log with soft and hard spots, and scene briefs.
- [Scoring instalments and soundtrack](/guide/scoring-instalments-and-soundtrack): paying per finished minute, ISRCs and registrations, and the album.
- [Applications from clients](/guide/scoring-client-applications): a public page where clients hear your instruments and ask for a score or a song.
- [Scoring cue sheet](/guide/scoring-cue-sheet): the sheet collecting societies and broadcasters ask for.
- [Scoring stages setup](/guide/scoring-stages-setup): changing the pipeline to the way your studio works.

## How it fits together

There are two levels of work.

**The film.** Each project (one film) moves through **film stages**. Out of the box there are nine:

| # | Film stage | Who acts | What finishes it |
|---|---|---|---|
| 1 | Contracting, setup and calibration | Lead composer + Music editor | Its own checklist, once the retainer clears |
| 2 | Spotting and cue bible | Lead composer + Music editor | Every cue past cue stage 1 |
| 3 | Themes and sketching | Lead composer | Every cue past cue stage 2 |
| 4 | Orchestration | Assistant composer and orchestrator | Every cue past cue stage 3 |
| 5 | Mockup polish and pre-flight QC | Assistant → Music editor → Lead composer | Every cue past cue stages 4–5 |
| 6 | Client approval and milestone | Lead composer + Music editor | Every cue past cue stage 6 |
| 7 | Re-recording mix and mastering | Mix and mastering engineer | Every cue past cue stage 7 |
| 8 | Rights and cue sheet registration | Lead composer + Company secretary | Every cue past cue stage 8 |
| 9 | Final settlement and distribution | Lead composer + Company secretary + Music editor | Its own checklist, once the final balance clears |

**The cues.** Spotting produces the cues (1M01, 1M02…). **Every cue moves through the cue stages on its own:**

| # | Cue stage | Who acts |
|---|---|---|
| 1 | Spotting and time lock | Lead composer + Music editor |
| 2 | Piano sketch | Lead composer |
| 3 | Orchestration | Assistant composer and orchestrator |
| 4 | Reference mockup | Assistant composer and orchestrator |
| 5 | Pre-flight QC | Assistant → Music editor → Lead composer |
| 6 | Client review | Music editor + Lead composer → Assistant |
| 7 | Theatrical re-recording | Mix and mastering engineer → Music editor |
| 8 | PRO registration | Lead composer + Company secretary + Music editor |

Film stages 2 to 8 **span** cue stages. They finish by themselves: when the last cue leaves cue stage 3, the film moves from *Orchestration* to *Mockup polish*. Film stages 1 and 9 are stages of their own, with their own checklist. So the film's stage always tells the truth about the whole score, and you never move it by hand.

Every stage, film or cue, has:

- **someone in charge** (a name in words, such as *Lead composer + Music editor*, and optionally a person on your team who gets the work by default);
- a **gate**: a checklist that must be complete before the work moves on;
- someone who **accepts** the handoff;
- optionally a **payment milestone** that must clear before work can start.

**Songs** have eight stages of their own, from the harmonic concept to distribution: see [Scoring songs and palettes](/guide/scoring-songs-and-palettes).

These are only the defaults. Your studio can rename, add, remove and reorder its stages and gates: see [Scoring stages setup](/guide/scoring-stages-setup).

## Who can do what

Give people a role with the **Scoring** permissions under **Organisation > Roles**:

| Permission | What it allows |
|---|---|
| **Scoring: view** | See every project, cue and stage (a producer or the finance team, for example). |
| **Scoring: work** | Work on stages given to them, and on stages given to nobody. See only the projects where they have a stage, have a handoff to accept, or are the lead. Log client revisions. |
| **Scoring: manage** | Everything: start and change projects, add and delete cues, give work to people, accept any handoff, clear milestones, make the client link, change stages and gates. |

The **lead** of a project always sees it, can add cues, change cues and accept film-stage handoffs when nobody else is named.

A typical setup: the lead composer and studio manager have **manage**; the music editor, assistant composers, orchestrators and mix engineer have **work**; the finance person has **view**.

## Setting up, step by step

1. **Switch on Scoring** under **Organisation > Modules**.
2. **Make a role** for your music team with **Scoring: work**, and give it to them under **Team and access**. Studio leads get **Scoring: manage**.
3. Open **Scoring > Actions > Stages and gates** and check the default pipeline. For each stage, pick who **gets it by default** (for example the music editor for pre-flight QC, the mix engineer for re-recording). Change any wording or checklist items that don't match how you work.
4. If the client is already under **Sales > Customers**, you'll pick them from the list; otherwise type their name on the project form in the next step.
5. **Start the project** (**Scoring > Actions > New project**): code, title, client, lead, frame rate, contract value and milestones.
6. Raise the **retainer invoice** and link it to the first milestone. Work on contracting opens once it is paid.
7. Tick through **contracting** and hand off. The film moves to spotting.
8. **Add each cue** from the spotting session. Each one starts at cue stage 1, with whoever owns it.
9. **Make the client link** on the project page and send it to the client.

From then on, people work from **My scoring work** and the bell; you watch the project page.

## The pages

- **Scoring**: every project with its film stage, cues done, lead, contract value, due date and status. Search by code, title, client or director.
- **A project**: the film's stage bar, the film stage's own work (when it has one), payment milestones, how much is done, the client link, the cues (ledger or board), minutes through each cue stage, and the history.
- **A cue**: its timing and spotting notes, the stage it's in now with its checklist, every stage it has been through, and its revisions.
- **Its other pages**, in the tabs under the title: **Score bible**, **Spotting log**, **Instalments and rights** and **Soundtrack**.
- **Scoring board**: every cue in progress across your projects, live. The Overview has a card with the same counts.
- **My scoring work**: what's with you, and handoffs waiting for you to accept.
- **Stages and gates**: your pipeline.

## Notifications

People hear about scoring work in the **bell**, and by **email** unless:

- your business chose otherwise for *Scoring* reminders under **Settings > More settings > Reminders and emails** (the morning digest, the bell only, or off); or
- the person switched reminder emails off for themselves under their name.

They're told when a stage is given to them, when a handoff waits for them, when their work is accepted or sent back, when a payment they were waiting for clears, and when a stage has waited too long.

## Common questions

**Can a cue go back to an earlier stage?** Not by moving it. If an accepted stage turns out wrong, the next stage's acceptor **sends it back** within that stage, or you log a **client revision**, which bumps the version. The history keeps what happened.

**Can two people work on one stage?** One person *has* each stage at a time. Write both names in the stage's "who acts" wording, and give it to whoever does the handoff.

**Does the client see money or notes?** No. The client link shows the stages, who's in charge, and (if you allow it) each cue's stage and version. Never amounts, milestones, notes or files.

**What happens if Scoring is switched off?** Projects and cues are kept. Nobody can open them until it is switched on again, and the client link stops working meanwhile.
