# Scoring payments and the client link

Two things connect a scoring project to the client: **payment milestones**, which unlock work as the client pays, and the **client link**, a read-only page that shows them where their score stands. For the overview see [Scoring](/guide/scoring).

## Payment milestones

Each project has payment milestones that add up to 100% of the contract value. Out of the box:

| # | Milestone | Share | What it unlocks |
|---|---|---|---|
| 1 | Signing retainer | 30% | Film stage 1: contracting and setup (and so everything after it) |
| 2 | Mockup approval | 50% | Cue stage 6: client review, stem printing and everything after |
| 3 | Final delivery | 20% | Film stage 9: un-watermarked delivery and distribution |

You set the milestones when you start the project and change them under **Actions > Change details**. Which stage waits for which milestone is set on the stage, by the milestone's **order** (1, 2, 3), under **Stages and gates**: see [Scoring stages setup](/guide/scoring-stages-setup). A project with no milestone of that order doesn't wait.

### Clearing a milestone

A milestone is **cleared** in one of two ways:

1. **Link the invoice.** Raise the invoice under **Sales > Invoices** as usual (for example *Scoring retainer, 30%*), then on the project page, beside the milestone, choose **More > Link the invoice** and pick it. The milestone shows *Invoiced*. **Once that invoice is paid in full, the milestone counts as cleared by itself**: you record the payment as usual, nothing else.
2. **Mark cleared** by hand (**More > Mark cleared**), for example when the money arrived some other way. **Mark not cleared** undoes it.

When a milestone clears, everyone with a stage that was waiting for it is told they can start.

The milestone list shows each one's share and amount, the linked invoice and its status, the due date, and whether it's *Not invoiced*, *Invoiced* or *Cleared* (with the date).

### Money in the books

Milestones don't post anything to the books: the invoices and payments do, as for any sale. Money you **pay out** for finished cues can go in the books from the project's **Instalments and rights** page: see [Scoring instalments and soundtrack](/guide/scoring-instalments-and-soundtrack). To see the project's profit, link it to a job under **Projects** (the **Project** field on the scoring project) and tag its invoices and costs to that job. See [Projects](/guide/projects).

## The client link

Clients don't sign in to MannaBooks. Instead, send them a **link to a read-only page** about their film.

### What the client sees

- Your business name, logo, phone and email.
- The project code and title, the director, the lead, and its status.
- **The score is at**: the film's current stage.
- **Cues finished**: how many of the cues are done, with a progress bar.
- **Stages**: the film's stages, done, current and to come, with who acts in each and the person in charge (the person working on the current stage, otherwise the stage's default owner).
- **Cues** (if you allow it): each cue's number, title, length, stage and version.
- When it last changed. The page refreshes itself every few minutes.

### What the client never sees

Money (contract value, milestones, invoices, instalments), internal notes, spotting notes, checklists, handoff notes, files, or the history.

### Making and sending the link

On the project page (Scoring: manage):

1. In **Client link**, choose **Make a client link**.
2. **Copy** the link and send it to the client by email or WhatsApp. **Open** shows you exactly what they see.
3. Untick **Show each cue and its stage too** if you'd rather they see only the film's stages.

### Stopping a link

- **Make a new link**: a new address; the one you sent stops working at once. Use it if the link went to the wrong person.
- **Switch off**: the link stops working until you make one again.
- A **cancelled** project's link stops working by itself, and so does every link while the Scoring module is off.

The address is long and random, so it can't be guessed, and search engines are told not to list it. Anyone who has the link can open it, so send it only to the people at the client who should see it.
