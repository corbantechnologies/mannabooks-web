# Bank reconciliation

Reconciling proves your books agree with the bank or M-Pesa statement. Do it every month for every account.

## 1. Import the statement

Open the account in **Cash and banking** and choose **Import statement**. Download the statement as CSV from your bank's internet banking or the M-Pesa statement (open the PDF in Excel and save as CSV if needed). MannaBooks guesses the columns (date, details, money in, money out); check them and import. Lines already imported are skipped.

## 2. Match each line

For each line **To match**, choose **Match**:

- MannaBooks shows transactions in the books with the same amount within 10 days. Pick the right one.
- If it isn't in the books (bank charges, interest, a standing order), choose the account and **Record and match**. It is entered as an expense or other income.
- If it is money from or to an owner or director (a director's deposit, a loan repaid to them, drawings), use **Or: money from an owner or director** instead. See [Owners and directors](owners).
- Lines that don't belong (for example a reversal pair) can be **ignored**.

## 3. Reconcile

Choose **Reconcile**, and enter the statement date and **closing balance**. Matched transactions are ticked for you; tick any others that appear on the statement. When the **Difference** is 0.00, choose **Finish**.

Transactions in a finished reconciliation are locked: a document behind one can't be voided or changed until you **Reopen** the reconciliation (only the latest can be reopened). Unticked items, such as cheques not yet cleared, carry forward to next month.

## Foreign-currency accounts

A USD (or other foreign) account is matched and reconciled in its own currency: the statement lines, the amounts to tick and the closing balance are all in dollars, as the bank shows them.

## Keeping a copy

**Download (CSV)** on a reconciliation, or **Download** beside it on the account, saves the balances and every transaction with whether it was ticked.

## Money from a customer or to a supplier

For a line that isn't in your books yet, open the line and use **From a customer?** (money in) or **Paid to a supplier?** (money out). MannaBooks suggests who it is from the bank's description and the amount, and lists their unpaid invoices or bills with a suggested split. Check it, change it if you need to, and save. That records the payment, pays those invoices or bills and matches the line, all at once. Anything left over stays on their account as credit.
