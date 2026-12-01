# Currencies and exchange rates

Your books are kept in one **base currency**, set when the workspace was created (usually KES). It can't be changed or switched off.

## Other currencies

USD is switched on, and EUR, GBP, UGX, TZS and RWF are ready to switch on. **Add currency** for any other. Switch off currencies you don't use so they don't clutter lists.

## Exchange rates

A rate says how much one unit of a currency is worth in the base currency on a date, for example 1 USD = 129.50 KES. **Record a rate** whenever you need one, typically the Central Bank of Kenya rate for the day.

When a document in a foreign currency is posted, MannaBooks uses the latest rate on or before its date. If there is none, it asks you to record one first.

## Documents in another currency

Once more than one currency is switched on, invoices, quotations, bills, purchase orders and service orders get a **Currency** box. A new invoice follows the customer's own currency (set on the customer). The document keeps its own currency and amounts; the books are kept in the base currency, converted at the rate for the document's date when it is issued or posted.

## Paying and getting paid

Customer payments and supplier payments have a **Currency** too, and a **Rate** box: leave it blank to use the rate recorded for the payment date, or type the rate the bank actually gave. Only invoices or bills in the payment's currency are listed to apply it to. Payment vouchers take the currency of the bills they pay.

## Exchange gains and losses

An invoice booked at 129.50 and paid when the rate is 131.00 brings in more shillings than it was booked at. MannaBooks posts the difference to **Exchange gains and losses** when the payment is applied (a gain here; a loss when the rate falls). For bills it works the other way: paying at a higher rate is a loss. The entry is redone whenever the payment's allocations change, and removed if the payment is voided.

## Foreign-currency bank accounts

A bank account can be in another currency: choose its **Currency** when you add it (it can't change once it has transactions). Then:

- **Its balance is in its own currency**, as the bank's statement shows it, with what the books hold in the base currency underneath.
- **Money in and out of it is in its currency:** a USD payment into the USD account, a USD bill paid from it, an expense or other income recorded on it. Each is posted at the rate for its date. A payment in one currency can't go into an account in another; a base-currency account can receive any currency (the bank converted it).
- **Transfers between currencies:** enter what left in the sending account's currency and **what arrived** in the receiving one's. The difference to the rates of the day is an exchange gain or loss.
- **Statements and reconciliation** use the account's own currency, so the statement lines match the amounts the bank shows.
- **Revalue:** the books hold the balance at the rates of each payment. At a month's end, open the account and choose **Revalue at today's rate**: the balance is valued at the rate for that date and the difference goes to Exchange gains and losses. Doing it again for the same date replaces it.

## Revaluing open invoices and bills

Invoices customers still owe and bills you still owe in another currency are held at the rate each was booked at. At a month's end, choose **Revalue open invoices and bills** (on this page, or in the month's menu under Accounting > Months). Pick the date, usually the month's last day, and MannaBooks shows, per currency, what is still open, what it was booked at, what it is worth at the rate on the date, and the gain or loss. **Post the revaluation** puts the difference in Exchange gains and losses on that date, so the balance sheet shows today's value, and reverses it the next day: when the invoice or bill is paid, the real gain or loss is worked out against its own rate, counted once. Doing it again for the same date replaces it.

Not yet covered: credit notes and card payments in another currency.
