# Fixed assets and asset management

The **asset register** (**Accounting > Asset register**) holds what the business owns and uses for more than a year: a lorry, laptops, shop fittings, a generator, a building. An asset **in the books** has its cost spread over its useful life as **depreciation**, a monthly expense.

With the **Asset management** add-on, the register also tracks:

- items kept **outside the books** (a fridge, an AC, a kettle);
- where every item is and who has it;
- its moves, warranty and insurance;
- planned maintenance and repairs.

Switch the add-on on in **Organisation > Add-ons**. Kampuni includes it.

## Adding an asset

Open the register and choose **Actions > Add an asset**. Pick the **category**: MannaBooks fills in the usual method, life, account and KRA wear and tear class (for example computers over 3 years; vehicles at 25% a year on the reducing balance). Change them if your accountant uses different ones.

- **How many:** one record can cover several items bought together (5 laptops).
- **In the books, or tracked only** (Asset management): tracked items have no accounts or depreciation and post nothing. You can still record what they cost.

How did you get it?

- **Bought with a bill or expense in MannaBooks.** Post the bill or expense with the line on a fixed asset account (such as *Motor vehicles*). The register then shows **Add from bills and expenses**, listing each such line not yet registered. One click adds it with its cost, date, supplier and category. The bill page shows the same lines. Nothing is posted again.
- **Owned before you started using MannaBooks.** Its cost, and the depreciation already charged up to a date, are brought into the books against *Opening balance equity*. Also enter its **tax value at the start** for the wear and tear register.

**In use from** is when depreciation starts (the whole month counts). **Worth at the end** (the residual value) is what you expect to sell it for when it is done; it is often 0.

## Methods

- **Straight line:** (cost less residual value) divided by the months of its life, the same every month.
- **Reducing balance:** a yearly percentage of the book value that is left, so the charge falls each year. Common for vehicles and machinery.
- **Not depreciated:** for land.

## Running depreciation

Open **Actions > Depreciation**, choose the month and **Run depreciation**. The preview shows each asset's charge. One journal is posted: *Depreciation* expense (by cost centre, if the asset has one) against *Accumulated depreciation*. Missed months are caught up in the same run. Made a mistake? **Undo** the latest run, fix the asset and run it again.

**Automatic depreciation** is on by default (asset **Settings**). On the day you choose (the 1st unless changed), last month's depreciation runs by itself. It runs only when every earlier month has been run and the month is open. Catching up several missed months stays your decision. The **month page** lists "Depreciation not run for this month" until it is done.

## Revaluation, impairment and improvements

**Actions > Revalue or impair** sets a new book value:

- **A rise** goes to *Revaluation surplus* (equity).
- **A fall** comes out of that asset's surplus first. The rest is an *Impairment of assets* expense.
- **An upgrade** marked "adds to its value" joins the cost once its bill is posted (see Repairs below).

After any of these, straight-line depreciation spreads the new value over the life left. Only the latest change can be undone, and only before later depreciation runs. When an asset is sold, any surplus left on it moves to *Retained earnings*.

## Selling or scrapping, in whole or in part

Run depreciation up to the month before, then choose **Actions > Sell or scrap**. Enter the date, the money received (0 if scrapped) and the account it went into. MannaBooks removes the cost and depreciation and posts the **gain or loss** (money received less book value).

- **Part of an asset:** for a record covering several items, say how many go (2 of 5 laptops). They are split off as their own asset, with their share of the cost and depreciation, and only they are disposed of.
- **Split off a part** does the split alone, so a part can be moved or sold later.

## KRA wear and tear

**Actions > KRA wear and tear** shows each asset's tax depreciation for a financial year, by class:

- opening tax value, additions, the allowance, disposals and balancing deductions or charges, and closing tax value;
- **Use on the income tax page** puts the total in the year's capital allowances.

The classes and rates start from Kenya's Second Schedule and can be changed in **Settings**. Confirm them with your tax adviser.

## Locations, moves and custody (Asset management)

**Asset locations** holds your sites, buildings, floors and rooms, each inside another (*Head office > Floor 2 > Server room*). A location can belong to a branch. Opening a location lists what is there, including the rooms inside it.

**Actions > Move or hand over** records a new location or holder. Each move is kept, with the date, who recorded it and a note. The asset's branch follows its new location's branch.

## Maintenance and repairs (Asset management)

- **Maintenance plans:** on an asset, **Add a maintenance plan** sets a service, refill or inspection every so many months or days, with the usual contractor and cost. The person responsible, or everyone who manages assets, is reminded before it is due. **Maintenance coming due** lists the next 30 days.
- **Repairs and services:** **Report a repair or book a service** opens a job. It records the asset, what is wrong, the **repair contractor**, the **supplier in charge** (the seller or warranty holder), whether it is under warranty, and the expected cost and return date.
    1. **Send it out:** the asset shows as *Away for repair* and appears under **Away for repair now**. You are reminded if it isn't back when expected.
    2. **It is back:** record the date, what was done, what it cost and its condition. A job for a maintenance plan moves the plan to its next date.
    3. **Make the contractor's bill:** a draft bill to the contractor, charged to *Repairs and maintenance* (or another account set in Settings). Check it and post it as usual. For an upgrade that adds to the asset's value, the bill goes to the asset's account; once it is posted, **Add its cost to the asset's value**.
- Each asset shows its jobs, their total cost and the days it spent away.

**Warranty and insurance:** enter the dates on the asset. You are reminded before either ends (30 days by default, set in Settings).

## The work on a repair (Asset management)

Open a job to record how the work went:

- **Your technician:** choose the employee in charge under **Actions > Give it to a technician**. If they have a login they are told.
- **Hours:** **Add hours** for each person, with what an hour costs. The usual rate is in the asset **Settings**. Hours count in the job's cost only and post nothing, because their pay is already in payroll.
- **Parts from stock:** **Add a part** takes it out of your stock at its cost and charges *Repairs*. **Put back** returns it.
- **Photos and papers:** photos before and after, the service report, the contractor's invoice. On a phone you can take the photo there and then.
- **Total cost** is the contractor, your people's time and the parts together. The asset's page adds up every job.

**Checklists** (**Maintenance and repairs > Actions > Checklists**) hold the steps of a service, inspection or repair. Choose one on a job, or on a maintenance plan so every job it books starts with it. Each step ticked keeps who did it and when. A checklist can insist that every step is ticked before the job is marked done. Changing a checklist later doesn't change jobs already open.

## The register for your auditor

**Actions > Download the register** gives a PDF as at today (assets in the books first, with totals) or a CSV of everything.

Using the old **Equipment and assets** register? **Maintenance and repairs** offers to move its items in as tracked assets. Their locations become asset locations, and the old register is switched off.
