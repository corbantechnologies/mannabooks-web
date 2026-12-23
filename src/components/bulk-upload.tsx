"use client";

import { useMutation } from "@tanstack/react-query";
import { Upload } from "lucide-react";
import { useState } from "react";

import { Button, Card, Field, FormError, Input, Select } from "@/components/ui";
import { AccountOptions } from "@/lib/api/accounting";
import { downloadFile, sendForm } from "@/lib/api/assets";
import { FileColumns, FileData, FileRow, guessFileColumns, readFileRows } from "@/lib/bulk-file";
import type { components } from "@/lib/api/schema";
import { useWorkspace } from "@/lib/workspace";

export type FileDefaults = { name: string; bank_account_id: string; kind: string; account_id: string; tax_rate_id: string };

/** The upload card on the bulk money pages: choose a file, confirm which column is which, say what blanks mean, and add its rows. */
export function BulkUpload({ direction, fixed, kinds, banks, accounts, rates, start, onAdd, onClose }: {
  direction: "in" | "out"; fixed: boolean; kinds: { value: string; label: string }[]; banks: { id: string; name: string }[];
  accounts: components["schemas"]["LedgerAccount"][]; rates: { id: string; name: string }[]; start: FileDefaults;
  onAdd: (rows: FileRow[], defaults: FileDefaults) => void; onClose: () => void;
}) {
  const { slug } = useWorkspace();
  const into = direction === "in";
  const base = `/api/v1/w/${slug}/${into ? "payments" : "supplier-payments"}/bulk/file/`;
  const [data, setData] = useState<FileData | null>(null);
  const [cols, setCols] = useState<FileColumns | null>(null);
  const [blank, setBlank] = useState<FileDefaults>(start);
  const read = useMutation({
    mutationFn: async (file: File) => {
      const form = new FormData();
      form.append("file", file);
      return { name: file.name, ...(await sendForm<{ headers: string[]; rows: string[][] }>(base, form)) };
    },
    onSuccess: (d) => { setData(d); setCols(guessFileColumns(d.headers, into)); },
  });
  const template = useMutation({ mutationFn: () => downloadFile(base, `money-${direction}-template.csv`) });
  const found = data && cols ? readFileRows(data, cols, into) : null;
  const undated = found?.rows.filter((r) => !r.date).length ?? 0;
  const pick = (key: keyof FileColumns, label: string, need = false) => (
    <Field label={label}>
      <Select value={cols?.[key] ?? ""} onChange={(e) => setCols((c) => (c ? { ...c, [key]: e.target.value } : c))}>
        <option value="">{need ? "Choose" : "Not in the file"}</option>
        {data?.headers.map((h) => <option key={h} value={h}>{h}</option>)}
      </Select>
    </Field>
  );
  const set = (key: keyof FileDefaults) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => setBlank((b) => ({ ...b, [key]: e.target.value }));
  return (
    <Card className="mb-4 space-y-4 p-4">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-sm font-semibold">Upload a CSV or Excel file</p>
          <p className="mt-1 text-sm text-stone-600">
            Any layout works: your own sheet, or a statement from the bank or M-Pesa. You confirm which column is which, then check the rows below.
            Nothing is recorded until you save. Up to 1,000 rows in a file.{" "}
            <button type="button" className="font-medium text-brand-700 hover:underline" onClick={() => template.mutate()}>Download a template</button>
          </p>
        </div>
        <button type="button" className="text-sm text-stone-500 hover:underline" onClick={onClose}>Close</button>
      </div>
      <label className="flex cursor-pointer flex-wrap items-center gap-3 rounded-md border border-dashed border-stone-300 px-4 py-3 text-sm hover:bg-stone-50">
        <Upload className="h-4 w-4 text-stone-500" />
        <span className="font-medium text-brand-700">{read.isPending ? "Reading..." : data ? "Choose another file" : "Choose a file"}</span>
        <span className="min-w-0 break-all text-stone-500">{data ? `${data.name}, ${data.rows.length} row(s)` : ".csv or .xlsx"}</span>
        <input type="file" className="sr-only" accept=".csv,.xlsx,.txt,text/csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" aria-label="File"
          onChange={(e) => { const f = e.target.files?.[0]; if (f) read.mutate(f); e.target.value = ""; }} />
      </label>
      <FormError error={read.error ?? template.error} />
      {data && cols && found && (
        <>
          <div>
            <p className="mb-2 text-sm font-medium">Which column is which?</p>
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              {pick("date", "Date", true)}
              {!fixed && pick("name", into ? "Customer" : "Supplier")}
              {!cols.money && pick("amount", "Amount", !cols.money)}
              {!cols.amount && pick("money", into ? "Money in" : "Money out", !cols.amount)}
              {pick("reference", "Reference")}
              {pick("description", "Description")}
              {pick("bank", into ? "Received into" : "Paid from")}
              {pick("kind", "What it was")}
              {pick("account", into ? "Income account" : "Expense account")}
              {pick("vat", "VAT")}
              {pick("item", "Item")}
              {pick("quantity", "Quantity")}
              {!into && pick("invoice", "Their invoice no.")}
              {pick("etims", into ? "eTIMS CU invoice no." : "Their eTIMS CU invoice no.")}
            </div>
          </div>
          <div>
            <p className="mb-2 text-sm font-medium">When the file leaves it blank, use</p>
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              {!fixed && <Field label={into ? "Customer" : "Supplier"} hint="Blank: you choose on each row"><Input value={blank.name} onChange={set("name")} placeholder={into ? "e.g. Walk-in customers" : "e.g. Sundry suppliers"} /></Field>}
              <Field label={into ? "Received into" : "Paid from"}><Select value={blank.bank_account_id} onChange={set("bank_account_id")}>{banks.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}</Select></Field>
              <Field label="What it was"><Select value={blank.kind} onChange={set("kind")}>{kinds.map((k) => <option key={k.value} value={k.value}>{k.label}</option>)}</Select></Field>
              <Field label={into ? "Income account" : "Expense account"}>
                <Select value={blank.account_id} onChange={set("account_id")}><option value="">{into ? "Sales" : "Choose on each row"}</option><AccountOptions accounts={accounts} /></Select>
              </Field>
              <Field label="VAT"><Select value={blank.tax_rate_id} onChange={set("tax_rate_id")}><option value="">No VAT</option>{rates.map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}</Select></Field>
            </div>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-stone-200 pt-3">
            <p className="text-sm text-stone-600">
              {found.rows.length} row(s) of money {into ? "in" : "out"}{found.skipped ? `; ${found.skipped} left out (the other direction, or empty)` : ""}.
              {undated > 0 && <span className="text-amber-700"> {undated} without a date we can read: days come first, as in 31/12/2026.</span>}
            </p>
            <Button type="button" disabled={!found.rows.length || !(cols.amount || cols.money)} onClick={() => onAdd(found.rows, blank)}>Add {found.rows.length} row(s) to check</Button>
          </div>
        </>
      )}
    </Card>
  );
}
