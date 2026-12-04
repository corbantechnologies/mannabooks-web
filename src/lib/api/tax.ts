export type Filing = {
  id: string; tax_type: string; tax_type_label: string; title: string; period_start: string | null; period_end: string | null; fiscal_year_id: string | null;
  amount_due: string; due_date: string | null; filed_on: string | null; notes: string; paid: string; balance: string; status: "not_filed" | "filed" | "part_paid" | "paid";
  payments: { id: string; paid_on: string; amount: string; reference: string; paid_from_id: string | null; paid_from_name: string | null }[];
  files: { id: string; kind: string; kind_label: string; name: string; size: number; created_at: string }[];
};
export const FILING_STATUS: Record<Filing["status"], [string, "stone" | "blue" | "amber" | "green"]> = {
  not_filed: ["Not filed", "stone"], filed: ["Filed", "blue"], part_paid: ["Part paid", "amber"], paid: ["Paid", "green"],
};
export const TAX_TYPES: [string, string][] = [["income_tax", "Income tax (annual return)"], ["instalment", "Income tax instalment"], ["turnover", "Turnover tax"],
  ["vat", "VAT"], ["paye", "PAYE"], ["withholding", "Withholding tax"], ["other", "Other"]];
