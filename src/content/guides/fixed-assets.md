# Fixed assets and asset management

The **asset register** (**Accounting > Asset register**) holds what the business owns and uses for more than a year: a lorry, laptops, shop fittings, a generator, a building. An asset **in the books** has its cost spread over its useful life as **depreciation**, a monthly expense.

With the **Asset management** add-on, the register also tracks:

- items kept **outside the books** (a fridge, an AC, a kettle);
- where every item is and who has it;
- its moves, warranty and insurance;
- planned maintenance and repairs;
- faults reported by your staff, printed QR labels, and physical counts.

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

**Asset locations** holds your sites, buildings, floors and rooms, each inside another (*Head office > Floor 2 > Server room*). A location can belong to a branch. Opening a location lists what is there, including the rooms inside it. **Show assets** beside a location lists what is kept in it without leaving the page, so you can see that the generator is in the plant room and how it is doing.

**Actions > Move or hand over** records a new location or holder. Each move is kept, with the date, who recorded it and a note. The asset's branch follows its new location's branch.

## Lights: how each asset is doing (Asset management)

Every asset has a light, worked out from its repairs, its maintenance plans and where it is. Nobody sets it.

| Light | Means | Blinks |
|---|---|---|
| Red, **Fault reported** | Someone reported a repair and the work hasn't started, or its condition is *Not working* | Yes |
| Purple, **Missing** | Marked missing, by hand or after a count | Yes |
| Orange, **Service overdue** | A maintenance plan's date, km or hours has passed | Yes |
| Amber, **Being worked on** | The repair or service has started, or it is away | Yes |
| Blue, **Service due or booked** | A plan is within its reminder days, or a service is booked | No |
| Green, **Healthy** | None of these | No |
| Grey, **Spare, in store** | Kept in store, with nothing wrong | No |

If more than one is true, the first in this table shows. The words are always beside the light, with the reason: *Won't start, reported 3 Dec 2026*.

You see them on the **Asset register**, the asset's page, **Maintenance and repairs** and **Asset locations**. A location counts every light in it and in the rooms inside it, so one red light on *Head office* leads you to the room, then to the generator. On the register, click a light above the list to see only those assets. The pages update by themselves every minute.

For example, staff report that the generator won't start: its light turns red. Someone sends it out for repair: amber. The job is marked done: green.

To stop the blinking and keep the colours, untick **Blink the lights that need attention** in **Settings**. They also stay still for anyone whose device is set to reduce motion.

## Handing items to people (Asset management)

When you move an item to someone, they are asked to **confirm they have it** and its condition, on **My page**. If they say they don't have it, whoever manages assets is told.

- **Who has what** lists what was given out and what came back, with each answer. Choose a person to see everything they hold.
- **No login?** Choose the person and print **their form to sign**, then mark the item **Signed on paper**.
- **When someone leaves,** their employee page lists the **company items to collect**. The people who manage assets are reminded 7 days before the last day, and on the day.

For items people already hold, open the asset and choose **Actions > Ask them to confirm they have it**. You can switch the asking off, or change the 7 days, in **Settings**.

## Staff report faults (Asset management)

Anyone who works for you can choose **Report a fault** in the menu: find the item (or scan its label), say what is wrong and add a photo. It opens a repair, and whoever manages assets is told. The person sees how it is going on **My page** and hears when it is fixed.

In **Settings**, choose whether staff can report on any item, only on what they hold, or not at all.

## Labels (Asset management)

**Asset register > Actions > Print labels** makes stickers with a QR code, the number and the name, for one item, a location or everything. Choose the sticker sheet you have (24, 65 or 8 on an A4 page) or a label printer. Print one sheet on plain paper first, with no margins and at 100%, and hold it against the stickers.

Scanning a label with any phone opens the item after signing in: what it is, who has it, and a button to report a fault.

## Counting what is there (Asset management)

**Asset counts > Actions > Start a count** lists what should be in a place, or everywhere.

1. Go round with a phone or a laptop. Scan each label with the camera or a USB scanner, type its number, or press **Found** in the list. Several people can count at once.
2. Choose the **room you are in** first, and anything that belongs elsewhere is listed as in the wrong place.
3. **Finish the count.** You can move what was found elsewhere to where it was found, and mark what wasn't found as *Missing*. Nothing is written off in the books: use **Sell or scrap** for that.

Scanning with the camera inside the page works in Chrome on Android. On an iPhone, scan the label with the phone's own camera and choose **Seen**.

## Maintenance and repairs (Asset management)

- **Maintenance plans:** on an asset, **Add a maintenance plan** sets a service, refill or inspection every so many months or days, with the usual contractor and cost. The person responsible, or everyone who manages assets, is reminded before it is due. **Maintenance coming due** lists the next 30 days and anything due by use.
- **Service by use:** for a vehicle, generator or copier, say what its **meter counts** (km, hours, copies) when you edit the asset. A plan can then be due every so many km, months, or whichever comes first. Whoever holds the item can enter readings from **My page**, and you can enter one when a job is done.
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

## Asset reports (Asset management)

In **Reports**, under assets:

- **Running cost of each asset:** repairs, servicing, your people's time and parts, with the cost per km or hour where there is a meter.
- **Days out of use:** how long each was away or broken.
- **Maintenance due,** by date and by use.
- **Repair or replace:** the assets whose upkeep in a year has reached a share of what they cost (50% unless you change it in Settings).
- **Who holds what,** with whether they confirmed it.

## The register for your auditor

**Actions > Download the register** gives a PDF as at today (assets in the books first, with totals) or a CSV of everything.

Using the old **Equipment and assets** register? **Maintenance and repairs** offers to move its items in as tracked assets. Their locations become asset locations, and the old register is switched off.
