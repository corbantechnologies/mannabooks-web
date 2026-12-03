export type ProjectDoc = {
  id: string; kind: string; number: string; date: string; party: string; total: string; status: string; project_id: string | null; project_name: string | null; link: string;
};

export const DOC_KINDS: [string, string, string][] = [
  ["invoice", "Invoices", "invoices.view"], ["quotation", "Quotations", "quotations.view"], ["credit_note", "Credit notes", "creditnotes.view"],
  ["receipt", "Cash sales", "receipts.view"], ["bill", "Bills", "bills.view"], ["purchase_order", "Purchase orders", "purchaseorders.view"],
  ["service_order", "Service orders", "purchaseorders.view"], ["expense", "Expenses", "banking.view"], ["other_income", "Other income", "banking.view"],
];
