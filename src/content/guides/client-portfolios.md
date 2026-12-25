# Client portfolios

**An extra module:** an admin switches on **Client portfolios** in **Organisation > Modules**. It is free for everyone until 31 January 2027.

A portfolio holds everything you provide one client: the services, what the client pays, what each service costs you, the margin, and the dates to bill them and renew with your suppliers. Open it from **Sales > Client portfolios**, or from the customer's page: **More > Client portfolio** (or **Start a client portfolio**).

## Starting one

**New portfolio**, choose the client, and choose the **portfolio lead**. The lead is the person in charge of this client. They find it under **My portfolios**, can change it, and get its reminders. Set your **standard margin** too, for example 30%. It is used to work out what each service should cost the client.

Two shortcuts make it quick:

- **Client since:** when they started using your business. It shows on their statement. A contract is optional: if the whole account has one, add it under **Client details** on the portfolio. Services follow it, so you don't enter contract dates on each service.
- **Copy the services of:** most clients take the same services. Pick another client and their groups, services, prices and costs are copied in. Change what differs.

Who sees what:

- with *Client portfolios: view*, a person sees every client's portfolio;
- with *Client portfolios: manage*, a person can start, change and delete portfolios;
- a lead always sees and changes their own portfolios, even without these.

## Services

**Add a service** for each thing you provide. **Start from** fills it in with one pick: a service you already sell to another client (its latest price, cost and cycle) or one of your products. Or just type a new name. Choose its kind: core product, maintenance retainer, renewal (domain, SSL), prepaid managed service, hosting or other.

- **The client pays:** the quantity, the price each, how often (monthly, every 3 or 6 months, yearly or one-off), and the **next bill date**. A new service starts on the client's usual bill date, so it lands on the same invoice. *On the invoice as* picks the product, which sets the income account and VAT.
- **It costs you:** your estimate of what it costs to provide, per cycle. For usage-based bills (hosting you buy in bulk and share), your estimated share is enough. There's no supplier to enter.
- **Usage-based:** tick it for a service whose amount changes each bill. The price is your estimate; when you make the invoice, type what they actually used on its line (highlighted). That becomes the next estimate. Statements mark it as an estimate.
- **More:** only when needed: the service's own contract dates, how many days before its bill date to remind the lead (30 unless you change it), and notes.

The portfolio works out every service's revenue, cost and margin **per month**, so monthly and yearly services can be compared. A service that costs more than it brings in is marked **Loses money**.

**Prepaid services** (for example Google Workspace paid for a year): enter the period paid for. The service shows how much is earned so far and how much is left. Billing it from the portfolio fills the period in.

## Groups

A **group** is a folder for services that belong together, for example *Members app* (the app licence, its hosting and its support) or *Branch A*. The services inside keep their own prices, dates and renewals. (It isn't the same as **Projects** in the menu, which tracks a job's costs in the books, but you can link the two: see below.)

- **New group:** click **New group** at the top of the portfolio and name it. It shows straight away, even before it has services.
- **The Groups tab** lists every group with its services, what it brings in a month, what it costs you and the margin. Click a group's name to open **its own page**: its services, totals, **Add a service**, and under **More**: change its name, place and project, add a group inside it, duplicate or delete it.
- **Add a service here:** on the group's row, to add a service straight into it. Or choose the group in a service's form.
- **Move to group:** open a service and pick another group, or **No group**.
- **Totals:** each group's row shows what its services bring in a month, what they cost you and the margin.
- **Open and close:** on the Services tab, click a group's folder icon to fold its services away, and again to open them.
- **Delete:** under **Change** on the group's row. Its services, and the groups inside it, stay: in the group it was in, or on their own.

### Groups inside groups

A group can sit inside another, up to three deep: *Members app* with *Hosting* and *Support* inside it. Choose **Inside another group** in the group's form, or **More > New group inside this one** on its page.

A group's totals include the groups inside it. So does a report for that group. On invoices, statements and reports a group inside another is named with both: *Members app / Support*.

### Real costs from a project

If you track a client's work as a **project**, link it to the group: **Change > Project (for real costs)**. The group's cost is then what the books say the project cost, from its bills, expenses and stock, instead of what each service says.

- It counts **posted costs tagged with the project**, averaged a month over the finished months of the last 12, from the first one with a cost. In a project's first month it is that month's costs so far.
- It stands for **the whole group and the groups inside it**. A group inside with its own project brings its own costs.
- Each service still shows its own cost, as a guide. The group, the client's totals and the reports use the project.
- **Planned vs actual profit** uses the project's cost in each month, and shows a line for the difference from the services' own costs.
- A project with no costs in the last 12 months changes nothing yet: the group says so and uses the services' costs.

One project links to one group, for the same customer, so its costs are never counted twice. You need to be able to see projects to link one. Copying a group doesn't copy its project.

Salaries count only if they are tagged with the project in the books.

### Duplicate for quick setup

When services are alike, set one up and copy it:

- **Duplicate a service:** open it and click **Duplicate**. The copy, *name (copy)*, has the same prices, billing, dates, supplier, and hosted apps with their resources, in the same group. Open the copy and change what differs. Its history, bills and documents aren't copied.
- **Duplicate a group:** **Duplicate** on the group's row copies the group with a copy of each of its services, for example to set up *Branch B* like *Branch A*. Then rename it with **Change**.

## Hosting: apps and resources

Under a hosting service, **Add an app** for each app or site. Give each app its resources: vCPU, RAM, storage, bandwidth, backups, or anything else. Each resource has your cost per unit and the client's price per unit, per month. Each app shows its margin and what it should cost at your standard margin, and an app that loses money is flagged. **Switch off** an app that is paused: it stops being billed and counted, but its history stays.

## Actual costs from supplier bills

Typed costs are estimates. For real figures, open a service and click **Link a bill**. Choose the supplier's posted bill, the amount for this service (before VAT) and the month it covers. You can split one bill across several services or apps; it can't be split beyond its total. Once bills are linked, the margin uses their average over the last 12 months (shown as *from bills*).

## Dates and reminders

Each service shows when its next bill goes out, and which month it is for (**Bill 01 Jan 2027 for December 2026**), in the **Next dates** column on **Services**.

**Billing for the month just ended** is how portfolios work: November is billed on 1 December. If a client pays in advance instead, choose **More > Bill in advance instead** on their portfolio; December is then billed on 1 December. Prepaid services are always billed in advance.

Bill dates move on when you make the invoice from the portfolio (**Make the month's invoice**). An invoice made the ordinary way doesn't move them.

The lead gets an in-app message before each bill is due. Bills still to make also show on **Coming up** and the Overview as **to bill**: they aren't counted in money to collect or as overdue, because they aren't invoiced yet.

**Supplier payments:** a service's cost is what it costs you to provide, whoever you buy from, and it is what the margins use. Reminders to pay or renew with a supplier are off. If you want them for a client, choose **More > Remind me to pay suppliers** on their portfolio.

## Documents

**Documents > Add a document** keeps contracts, agreements and SLAs on the portfolio, or on one service. Give each an expiry date. The lead is reminded 30 days before, and the document is marked **Expires soon**.

## What if: repricing

**What if** compares what the client pays a month with what they would pay at a margin you type, service by service. A red difference means the client pays less than that margin needs. Nothing changes until you change a price.

## The month's invoice

Under **More**, choose **Make the month's invoice**, then pick the month the services were used: last month is filled in. The preview lists:

- that month for each service (and any earlier month not billed yet);
- a line per app for hosting;
- prepaid services and renewals whose next period starts by the end of that month.

The invoice is filed under the month it bills, and its reference names it (*Services November 2026*), whatever month you picked.

**Make the draft invoice** creates it. Check it, then issue it as usual. Each billed service moves on to its next bill date, so nothing is billed twice or forgotten. A month can be invoiced once; void that invoice to make it again.

**Group the lines by group:** when the client has groups, tick this to list the lines group by group, each starting with its group's name (for example *Members app: Hosting*). MannaBooks remembers the choice for this client's next invoices.

If the client also has a recurring invoice, the preview warns you. Stop the recurring invoice once the portfolio bills the same services.

## History

Every change of price, quantity, cost, billing cycle or status, and every app or resource added or removed on hosting, is kept with its date, who made it and why (the form asks when money changes). **Effect a month** shows how much each change moved what the client pays a month. Use it to show the client when and why their bill changed.

## Reports

**Reports** on the Client portfolios page (or **More > Reports for this client** on a portfolio, **More > Reports for this group** on a group) opens 16 reports. Each one works for all clients, one client, one of their groups, or one lead's clients: choose at the top. Every report prints, saves as PDF and downloads as CSV, and its filters stay in the page address, so you can bookmark or share it.

For a client or a group:

- **Planned vs actual profit:** month by month, what you planned to earn, what the month's invoices billed, what it really cost from linked supplier bills, and the margin. Then the same per service, lowest margin first.
- **Statement of services:** for the client, with no costs or margins: their services, prices, how often they're billed, contract dates and next bill. Safe to send them.
- **Cash forecast:** money in from billing the client against money out to suppliers, month by month for 3 to 24 months, with a running total. Months where more goes out than comes in show in red.
- **Billed vs collected:** the invoices made from the portfolio, what's paid, what's still owed and how many days late, with what's owed by age.
- **Prepaid services:** for prepaid services, what's earned and what's still to deliver on a date you choose. Still to deliver is income received in advance in the books.
- **Hosting resources:** each resource per app with its cost, price and margin, and totals by kind (vCPU, RAM, storage...).
- **Renewals and expiries:** contracts ending, supplier renewals, prepaid periods ending and documents expiring, with amounts.
- **Missed billing:** services whose bill date passed without an invoice, recurring services with no bill date, and contracts that are over but still active.
- **Change log:** every change with its date, reason, who made it and its effect a month.

Across all clients:

- **Recurring revenue:** what clients pay a month and a year by client, group, kind of service, product and lead.
- **Margin ranking:** clients, groups and services from the lowest margin, with how much more a month would bring each to your standard margin.
- **Client concentration:** how much of your recurring revenue your biggest one, three and five clients carry.
- **Supplier exposure:** what you pay each supplier across clients, what's billed on it, what you've paid in 12 months, and the next renewal.
- **Lead performance:** per lead, their clients, revenue, margin, clients below standard, services losing money, missed bills and dates coming up.
- **New and lost revenue:** month by month, services added, price rises and add-ons, cuts, and services ended or removed.
- **Hosting capacity:** total vCPU, RAM, storage and more sold, by kind and by client, to plan your servers.

A few things to know:

- Amounts are before VAT, except Billed vs collected, which shows invoices as the client pays them.
- Billed by service and by group comes from invoices made after 26 Nov 2026, when MannaBooks started keeping what each service was billed. Older invoices still count in their month.
- The effect a month of changes made before 26 Nov 2026 is known only for services added then; the reports say when something can't be valued.

## The portfolio summary

**More > Portfolio summary** gives a page to print or save as PDF:

- **For the client:** their services, prices, coming dates, price changes and agreements.
- **Internal** (tick the box): adds your costs, margins and what each service should cost at your standard margin.

## Tasks and notes

**Tasks and notes** shows the client's open tasks, and the calls, meetings and notes logged on the customer, in one place. To link a task to the client, choose this customer on it.

## Quick reference

- **Different bill dates:** the month's invoice bills everything due that month, whatever the day. A service added later, or due after the month's invoice was made, can go on a second invoice: it only holds what isn't billed yet.
- **Months billed outside the portfolio:** on the **Invoices** tab, **Record a past month**: link the invoice they got, or enter the amount. Nothing new is invoiced; reports then show the month as billed. **Remove** puts the bill dates back if it was a mistake.
- **Bill a client:** on **Coming up**, each client shows once per bill date ("Bill the client: 9 services"). Click it and the month's invoice opens ready. **Make the draft invoice**. That's two clicks.
- **Send a statement:** on **Client portfolios**, click **Statement** on the client's row, or on the portfolio open **Actions > Statement for the client (PDF)**. It's a landscape PDF, group by group with subtotals, with no costs.
- **Internal review:** **Actions > Internal review**: costs, margins, the next 90 days and price changes, landscape, to print.
