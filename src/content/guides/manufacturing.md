# Manufacturing

For businesses that make what they sell: blocks, furniture, bakery goods, animal feed, restaurant meals.

## Recipes

A **recipe** (bill of materials) lists the ingredients or components that make a product, for example *10 concrete blocks = 1 bag of cement + 3 bags of sand*. The ingredients must track stock. The product made either tracks stock (made ahead, in batches) or is **made when sold** (see below).

For each ingredient:

- **Unit:** write it in the unit you measure it in. An ingredient stocked in kg can be written in grams, one in litres in ml, and one with other selling units (a crate, a carton) in those. Very small amounts are kept exactly: 0.3 g of a spice stocked in kg is fine.
- **Waste (%):** the share thrown away while preparing it, such as peel, bones or offcuts. With 20% waste, 800 g of potato in the dish takes 1 kg out of stock.

## Labour and overheads

Add what else a batch costs: the baker's time, gas, packing. Each has a rate **per batch**, **per unit made** or **per hour** (with the hours a batch takes).

They always count in the recipe's cost and margin. They **don't touch your books** unless you switch that on in **Production settings**:

- **Off (the start):** what you produce goes into stock at the cost of its ingredients. Wages and gas stay in expenses, as you paid them.
- **On:** labour and overheads are added to the value of what you produce, and the same amount comes off your expenses when an order is completed, under *Labour and overheads put into products*. The cost then reaches your profit when the goods are sold. Ask your accountant before switching it on.

Products made when sold always cost their ingredients only in the books.

## What a recipe costs

Each recipe shows **What it costs to make**:

- ingredients at the **average cost of the stock you have**, or their cost price when none is in stock;
- labour and overheads, the cost of one batch and of **one finished unit**;
- the **margin on one** at the product's selling price before VAT. It shows amber below 20% (change this in Production settings) and red when you would lose money;
- the **price to charge** for the margin you want. Set the usual margin in Production settings, or one for a single recipe;
- how much the cost has moved since the recipe was last saved.

The **Recipes** list shows the same for every recipe. For all of them on one page, with the dearest changes, open **Actions > Costs and margins report**.

## Making ahead: production orders

For products that track stock:

1. **Plan it.** **Production > Actions > New production order**: choose the recipe, how many and where. You see at once what it takes, what is in stock, what is short, and what it should cost.
2. **Buy what is short.** On the order, **Actions > Buy what is short**.
3. **Complete it.** Say how many good ones came out, and why if it isn't what you planned (*12 burnt*). Change any ingredient that was really different, add anything that wasn't in the recipe, and change the hours if it took longer. Then choose **Complete production**.

The ingredients come out of stock at their average cost, and what came out goes in. If fewer come out, each one costs more, so the loss is in their price. If nothing usable came out, the ingredients are recorded as a stock loss.

**Made a mistake?** Open the order and choose **Actions > Undo this production**. The ingredients go back into stock and the product comes out. It can't be undone once some of what was made has been sold; use a stock adjustment then.

## What to buy

**Manufacturing > What to buy** adds up everything your planned orders need in a warehouse, takes off what is in stock and what is already on approved purchase orders, and lists the rest. Tick what one supplier sells, change the quantities if needed, and choose **Draft a purchase order**. Do it again for the next supplier.

An ingredient you make yourself (dough, a sauce, a sub-assembly) is marked, so you can plan its production instead.

## Reports

In **Reports**, under stock:

- **Recipe costs and margins:** cost of one, margin, the price for the margin you want, and what has moved.
- **Production against plan:** what was planned and made, the yield, and planned against actual cost.
- **Ingredients used against recipes:** which ingredients go over what the recipes say, and what that costs.
- **Production by product:** how much of each was made and at what cost.

Each can be filtered by date, downloaded, and emailed to you on a schedule.

## Made when sold

For a restaurant, bar or anything made to order, tick **Made when sold, from a recipe** on the product (and leave **Track stock** off), then add its recipe.

- Each invoice, cash sale or till sale of the product takes its recipe's ingredients out of the branch's warehouse, scaled to the quantity sold. Two burgers take twice the beef and buns.
- The ingredients' cost is posted as the cost of sales of that sale.
- Voiding the sale puts the ingredients back.
- The sale is refused if an ingredient would go below zero, or if the product has no active recipe.
- These products aren't made ahead, so they can't have production orders.

## Orders that run over several days

Switch on **Orders can run over several days** in **Production settings**. A planned order then has **Start it, finish later**:

1. **Start** takes the ingredients out of stock on that day. Their cost waits in *Work in progress* in your accounts.
2. While it runs, change **Used** and choose **Save ingredients only** to take more out, or put some back.
3. **Finish production** on the day it is done. What came out goes into stock at the cost of everything used.

**Stop this order** puts the ingredients back.

## Recipe versions

Each time the ingredients, quantities, labour or overheads of a recipe change, a new version is kept, with who changed it and the reason you typed. See them under **Actions > Earlier versions**, and choose **Use this again** to go back to one. Each production order shows the version it was planned from, and orders already planned don't change.

## Batches of what you make

When the product is kept in batches, what you make goes into stock as a batch. Leave the number blank to use the order's number. The expiry date comes from the days the product keeps, counted from the day it was made. See [Batches, expiry dates and bins](/guide/batches-and-bins).
