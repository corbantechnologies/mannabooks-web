export type FieldType = "text" | "long_text" | "number" | "money" | "date" | "time" | "yes_no" | "choice" | "person" | "customer" | "supplier" | "project" | "table" | "heading";
export type FieldSpec = { key: string; label: string; type: FieldType; required: boolean; help?: string; options?: string[]; columns?: string[] };
export type DocTemplate = {
  id: string; name: string; category: string; category_label: string; description: string; prefix: string; fields: FieldSpec[]; body: string;
  department_ids: string[]; signatory_ids: string[]; signatory_names: string[]; paper_signers: string[]; is_active: boolean; used: number;
  is_word: boolean; word_name: string;
  word_info: { fields?: FieldSpec[]; auto?: { key: string; label: string }[]; signatures?: number; warnings?: string[] };
};
export type Doc = {
  id: string; template_id: string; template_name: string; fields_spec: FieldSpec[]; number: string; title: string; values: Record<string, unknown>;
  status: "draft" | "signing" | "final" | "cancelled"; status_label: string; department_id: string | null; customer_id: string | null; supplier_id: string | null;
  employee_id: string | null; project_id: string | null; linked_to: string; version: number; previous: string | null; finalised_at: string | null;
  created_by_name: string; signatures: { name: string; title: string; signed_at: string | null }[]; paper_signers: string[]; can_sign: boolean; is_word: boolean; needs: ("customer" | "employee")[]; created_at: string; updated_at: string;
};
export type Signatory = { id: string; membership_id: string; full_name: string; title: string; has_signature: boolean; is_active: boolean };

export const FIELD_TYPES: [FieldType, string][] = [
  ["text", "Short text"], ["long_text", "Long text"], ["number", "Number"], ["money", "Amount"], ["date", "Date"], ["time", "Time"], ["yes_no", "Yes or no"],
  ["choice", "A choice from a list"], ["table", "Table (rows you add)"], ["person", "A colleague"], ["customer", "A customer"], ["supplier", "A supplier"],
  ["project", "A project"], ["heading", "Section heading"],
];
export const CATEGORIES: [string, string][] = [["meetings", "Meetings"], ["reports", "Reports"], ["client", "Client documents"], ["hr", "HR letters"], ["operations", "Operations"], ["other", "Other"]];
export const DOC_STATUS: Record<Doc["status"], [string, "stone" | "amber" | "green" | "red"]> = {
  draft: ["Draft", "stone"], signing: ["Waiting for signatures", "amber"], final: ["Final", "green"], cancelled: ["Cancelled", "red"],
};

/** Starting points for a new template: each a business changes to fit its own documents. */
export const STARTERS: { name: string; category: string; prefix: string; body: string; fields: Omit<FieldSpec, "key">[]; paper_signers?: string[] }[] = [
  { name: "Meeting minutes", category: "meetings", prefix: "MIN", body: "", fields: [
    { label: "Date", type: "date", required: true }, { label: "Venue", type: "text", required: false }, { label: "Present", type: "long_text", required: true },
    { label: "Apologies", type: "long_text", required: false }, { label: "Discussion", type: "heading", required: false },
    { label: "Agenda and decisions", type: "table", required: true, columns: ["Item", "Discussion", "Decision"] },
    { label: "Action points", type: "table", required: false, columns: ["Action", "Who", "By when"] },
    { label: "Next meeting", type: "date", required: false } ] },
  { name: "Weekly reporting ledger", category: "reports", prefix: "LED", body: "", fields: [
    { label: "Week ending", type: "date", required: true }, { label: "Department or site", type: "text", required: true },
    { label: "Entries", type: "table", required: true, columns: ["Date", "Activity", "Outcome", "Amount", "Notes"] }, { label: "Remarks", type: "long_text", required: false } ] },
  { name: "Cue sheet", category: "operations", prefix: "CUE", body: "", fields: [
    { label: "Production", type: "text", required: true }, { label: "Date", type: "date", required: true },
    { label: "Cues", type: "table", required: true, columns: ["Scene", "Time", "Cue", "Who", "Notes"] } ] },
  { name: "Service contract", category: "client", prefix: "CON", fields: [
    { label: "Client", type: "customer", required: true }, { label: "Start date", type: "date", required: true }, { label: "End date", type: "date", required: false },
    { label: "Fee", type: "money", required: true }, { label: "Scope of work", type: "long_text", required: true } ],
    body: "# Service agreement\n\nThis agreement is between **{{business.name}}** and **{{client}}**, made on {{today}}.\n\nThe services start on {{start_date}} for a fee of {{fee}}." },
  { name: "Offer letter", category: "hr", prefix: "OFR", fields: [
    { label: "Name", type: "text", required: true }, { label: "Position", type: "text", required: true }, { label: "Start date", type: "date", required: true },
    { label: "Monthly salary", type: "money", required: true } ],
    body: "{{today}}\n\nDear {{name}},\n\nWe are pleased to offer you the position of **{{position}}** at {{business.name}}, starting on {{start_date}}, at a monthly salary of {{monthly_salary}}." },
  { name: "Work-for-hire agreement", category: "hr", prefix: "WFH", paper_signers: ["The worker"], fields: [
    { label: "Name", type: "text", required: true }, { label: "ID or KRA PIN", type: "text", required: false }, { label: "Project", type: "project", required: false },
    { label: "Work to be done", type: "long_text", required: true }, { label: "Fee", type: "money", required: true },
    { label: "How it is paid", type: "text", required: true }, { label: "Start date", type: "date", required: true }, { label: "Delivery date", type: "date", required: false } ],
    body: "# Work-for-hire agreement\n\nThis agreement is between **{{business.name}}** (the business) and **{{name}}** (the worker), made on {{today}}.\n\n"
      + "# The work\n\nThe worker does the work described below, starting on {{start_date}}, as an independent contractor and not as an employee.\n\n"
      + "# Payment\n\nThe business pays {{fee}}. How it is paid: {{how_it_is_paid}}. Any tax the law requires is held back and paid to KRA.\n\n"
      + "# Who owns the work\n\n- Everything the worker makes under this agreement belongs to the business, including drafts, recordings and source files.\n"
      + "- The worker transfers to the business all rights in the work, including copyright, everywhere and for as long as the rights last, once the fee is paid in full.\n"
      + "- The worker may show the work as an example of what they do only if the business agrees in writing.\n\n"
      + "# The worker's promises\n\n- The work is their own, and uses nobody else's material without permission.\n- They keep the business's information private, during the work and after it.\n\n"
      + "# Ending it early\n\nEither side may end this agreement in writing. The business pays for the work done up to that day, and owns that work once it is paid for." },
];
