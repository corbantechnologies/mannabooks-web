export type GroupInvoice = {
  id: string; number: string; kind: string; status: string; issue_date: string; due_date: string; total: string; amount_paid: string; balance_due: string; currency: string;
};
export type InvoiceGroup = {
  id: string; name: string; reference: string; notes: string; customer_id: string; customer_name: string; is_closed: boolean;
  invoice_count: number; total: string; balance_due: string; currency: string; created_at: string; invoices?: GroupInvoice[];
};
