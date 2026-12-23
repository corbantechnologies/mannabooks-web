"use client";

import { useMutation } from "@tanstack/react-query";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";
import toast from "react-hot-toast";

import { ActionMenu } from "@/components/action-menu";
import { BulkUpload, FileDefaults } from "@/components/bulk-upload";
import { Button, Card, Field, FormError, Input, PageHeader, Select } from "@/components/ui";
import { AccountOptions, useAccounts } from "@/lib/api/accounting";
import { useBankAccounts } from "@/lib/api/banking";
import { api, unwrap } from "@/lib/api/client";
import { useSuppliers } from "@/lib/api/purchasing";
import { useCustomers, useProducts, useVatRates } from "@/lib/api/sales";
import { FileRow, matchByName, matchVat } from "@/lib/bulk-file";
import { fmt, fmtDate, startDate } from "@/lib/format";
import { useWorkspace, wsPath } from "@/lib/workspace";

type Row = {
  key: number; open: boolean; kind: string; person_id: string; new_name: string; date: string; amount: string; bank_account_id: string;
  account_id: string; tax_rate_id: string; reference: string; description: string; supplier_invoice_number: string;
  supplier_etims_number: string; etims_cu_invoice_number: string;
  product_id: string; new_product: string; new_product_stock: boolean; quantity: string;
  /** a payment recorded before that looks the same */
  repeat?: string;
  /** words from an uploaded file that matched nothing */
  unknown?: string[];
};

const CHUNK = 200; // the most the server records in one go

const NEW = "__new__";

/**
 * Money that already moved, in bulk (getting started, catching up). In: from customers, each sale a paid invoice. Out: to
 * suppliers, each purchase a paid bill. Or a payment only, for older documents or in advance. Each row folds away when done.
 * Rows can also come from a CSV or Excel file (bulk-upload.tsx).
 */
export function BulkMoney({ direction }: { direction: "in" | "out" }) {
  const { slug } = useWorkspace();
  const router = useRouter();
  const into = direction === "in";
  const banks = useBankAccounts(slug);
  const chart = useAccounts(slug);
  const rates = useVatRates(slug);
  const products = useProducts(slug);
  const items = (products.data?.results ?? []) as { id: string; name: string; track_inventory?: boolean }[];
  const customers = useCustomers(slug);
  const suppliers = useSuppliers(slug);
  const people = ((into ? customers.data?.results : suppliers.data?.results) ?? []) as { id: string; name: string; is_active?: boolean }[];
  const active = (banks.data?.results ?? []).filter((a) => a.is_active);
  const accounts = (chart.data ?? []).filter((a) => a.is_active && a.account_type === (into ? "income" : "expense"));
  const docKind = into ? "sale" : "purchase";
  // opened from a customer's or supplier's page: every row is theirs, and payments are the usual thing to record
  const fixed = useSearchParams().get(into ? "customer" : "supplier") ?? "";
  const party = people.find((p) => p.id === fixed);
  const back = fixed ? `/w/${slug}/${into ? "sales/customers" : "purchasing/suppliers"}/${fixed}` : into ? `/w/${slug}/sales/payments` : `/w/${slug}/purchasing/payments`;
  const [next, setNext] = useState(1);
  const blank = (key: number, from?: Row): Row => ({
    key, open: true, kind: from?.kind ?? (fixed ? "payment" : docKind), person_id: fixed, new_name: "", date: from?.date ?? startDate(), amount: "",
    bank_account_id: from?.bank_account_id ?? "", account_id: from?.account_id ?? "", tax_rate_id: from?.tax_rate_id ?? "", reference: "", description: "",
    supplier_invoice_number: "", supplier_etims_number: "", etims_cu_invoice_number: "",
    product_id: "", new_product: "", new_product_stock: false, quantity: "",
  });
  const [rows, setRows] = useState<Row[]>(() => [blank(0)]);
  const [uploading, setUploading] = useState(false);
  const patch = (key: number, p: Partial<Row>) => setRows((rs) => rs.map((r) => (r.key === key ? { ...r, ...p } : r)));
  const remove = (key: number) => setRows((rs) => rs.filter((r) => r.key !== key));
  const bankOf = (r: Row) => r.bank_account_id || active[0]?.id || "";
  const who = (r: Row) => (r.person_id === NEW ? r.new_name.trim() : people.find((p) => p.id === r.person_id)?.name ?? "");
  const hasItem = (r: Row) => Boolean(r.product_id && (r.product_id !== NEW || r.new_product.trim()));
  // a stock item goes into stock, so it needs no account; any other item falls back to cost of sales
  const stocked = (r: Row) => !into && (r.product_id === NEW ? r.new_product_stock : Boolean(items.find((p) => p.id === r.product_id)?.track_inventory));
  const itemName = (r: Row) => (r.product_id === NEW ? r.new_product.trim() : items.find((p) => p.id === r.product_id)?.name ?? "");
  /** What a row still needs before it can be saved. */
  const missing = (r: Row) => [
    !r.date && "date", !(Number(r.amount) > 0) && "amount", !who(r) && (into ? "customer" : "supplier"), !bankOf(r) && "bank account",
    !into && r.kind !== "payment" && !r.account_id && !hasItem(r) && "what it was for",
  ].filter(Boolean) as string[];
  const ready = (r: Row) => !missing(r).length;
  const add = () => {
    const last = rows[rows.length - 1];
    setRows((rs) => [...rs.map((r) => (ready(r) ? { ...r, open: false } : r)), blank(next, last)]);
    setNext((n) => n + 1);
  };
  const check = useMutation({
    mutationFn: async (list: Row[]) => {
      const sent = list.filter((r) => r.date && Number(r.amount) > 0);
      if (!sent.length) return [];
      const body = { rows: sent.map((r) => ({ date: r.date, amount: Number(r.amount).toFixed(2), reference: r.reference, name: who(r) })) };
      const found = into
        ? unwrap(await api.POST("/api/v1/w/{workspace}/payments/bulk/check/", { ...wsPath(slug), body }))
        : unwrap(await api.POST("/api/v1/w/{workspace}/supplier-payments/bulk/check/", { ...wsPath(slug), body }));
      return found.map((f) => ({ key: sent[f.index].key, number: f.number }));
    },
    onSuccess: (found) => {
      const by = new Map(found.map((f) => [f.key, f.number]));
      if (by.size) setRows((rs) => rs.map((r) => (by.has(r.key) ? { ...r, repeat: by.get(r.key) } : r)));
    },
  });
  /** A file's rows, matched to what the business already has. Rows that need something say so and stay easy to find. */
  const fromFile = (file: FileRow[], d: FileDefaults) => {
    const rateList = (rates.data?.results ?? []) as { id: string; name: string; rate?: string; is_default?: boolean }[];
    const made = file.map((f, i): Row => {
      const name = f.name || d.name.trim();
      const person = fixed ? { id: fixed } : matchByName(people, name);
      const bank = matchByName(active, f.bank), item = matchByName(items, f.item), account = matchByName(accounts, f.account), vat = matchVat(rateList, f.vat);
      const unknown = [f.bank && !bank && `account "${f.bank}"`, f.account && !account && `"${f.account}"`, f.vat && vat === undefined && `VAT "${f.vat}"`].filter(Boolean) as string[];
      return {
        ...blank(next + i), open: false, kind: f.payOnly === null ? d.kind : f.payOnly ? "payment" : docKind,
        person_id: person?.id ?? (name ? NEW : ""), new_name: person ? "" : name, date: f.date, amount: f.amount,
        bank_account_id: bank?.id ?? d.bank_account_id, account_id: account?.id ?? d.account_id, tax_rate_id: f.vat ? vat?.id ?? "" : d.tax_rate_id,
        reference: f.reference, description: f.description, supplier_invoice_number: f.invoice, supplier_etims_number: into ? "" : f.etims,
        etims_cu_invoice_number: into ? f.etims : "", product_id: item?.id ?? (f.item ? NEW : ""), new_product: item ? "" : f.item, quantity: f.quantity, unknown,
      };
    });
    setRows((rs) => [...rs.filter((r) => r.amount || who(r) && !fixed || r.reference || r.description), ...made]); // the untouched first row goes
    setNext((n) => n + made.length);
    setUploading(false);
    check.mutate(made);
  };
  const saveRows = async (list: Row[]) => {
      const body = {
        rows: list.map((r) => ({
          ...(into
            ? { customer_id: r.person_id && r.person_id !== NEW ? r.person_id : null, new_customer: r.person_id === NEW ? r.new_name : "",
                etims_cu_invoice_number: r.etims_cu_invoice_number }
            : { supplier_id: r.person_id && r.person_id !== NEW ? r.person_id : null, new_supplier: r.person_id === NEW ? r.new_name : "",
                supplier_invoice_number: r.supplier_invoice_number, supplier_etims_number: r.supplier_etims_number,
                new_product_stock: r.product_id === NEW && r.new_product_stock }),
          ...(r.kind === "payment" || !hasItem(r) ? {} : {
            product_id: r.product_id === NEW ? null : r.product_id, new_product: r.product_id === NEW ? r.new_product : "", quantity: r.quantity || null,
          }),
          kind: r.kind, date: r.date, amount: r.amount, bank_account_id: bankOf(r), reference: r.reference, description: r.description,
          account_id: r.kind === "payment" || (!into && hasItem(r) && stocked(r)) ? null : r.account_id || null, tax_rate_id: r.kind === "payment" ? null : r.tax_rate_id || null,
        })),
      };
      return into
        ? unwrap(await api.POST("/api/v1/w/{workspace}/payments/bulk/", { ...wsPath(slug), body: body as never }))
        : unwrap(await api.POST("/api/v1/w/{workspace}/supplier-payments/bulk/", { ...wsPath(slug), body: body as never }));
  };
  const [saved, setSaved] = useState(0);
  const save = useMutation({
    // more than the server takes at once goes in parts: a part that is recorded leaves the list, so an error's row number is the one on screen
    mutationFn: async () => {
      const made = [];
      for (let at = 0; at < rows.length; at += CHUNK) {
        const part = rows.slice(at, at + CHUNK);
        made.push(...(await saveRows(part)));
        const done = new Set(part.map((r) => r.key));
        if (rows.length > CHUNK) { setRows((rs) => rs.filter((r) => !done.has(r.key))); setSaved((n) => n + part.length); }
      }
      return made;
    },
    onSuccess: (made) => {
      const docs = made.filter((m) => m.document_id).length;
      toast.success(`${made.length} recorded${docs ? `: ${docs} paid ${into ? "invoice" : "bill"}(s) to add details to` : ""}`);
      router.push(back);
    },
  });
  const unfinished = rows.filter((r) => !ready(r));
  const repeats = rows.filter((r) => r.repeat);
  const openNext = () => {
    const r = unfinished.find((x) => !x.open) ?? unfinished[0];
    if (!r) return;
    patch(r.key, { open: true });
    window.setTimeout(() => document.getElementById(`row-${r.key}`)?.scrollIntoView({ block: "center" }), 50);
  };
  const total = rows.reduce((s, r) => s + (Number(r.amount) || 0), 0);
  return (
    <div className="w-full">
      <Link href={back} className="text-sm text-stone-500 hover:underline">&larr; {fixed ? party?.name ?? "Back" : into ? "Customer payments" : "Supplier payments"}</Link>
      <PageHeader title={fixed ? `${into ? "Payments from" : "Payments to"} ${party?.name ?? "..."}, in bulk` : into ? "Money in from customers, in bulk" : "Money out to suppliers, in bulk"}
        guide={into ? "payments" : "supplier-payments"}
        description={fixed
          ? `Several payments ${into ? "received from" : "made to"} ${party?.name ?? "them"} in one go, each with its own date, amount and account. A payment is applied to their oldest unpaid ${into ? "invoices" : "bills"} first; anything left stays as credit. A row can also be a ${into ? "sale (a paid invoice)" : "purchase (a paid bill)"}.`
          : into
          ? "Money already received. Each sale becomes a paid invoice (not sent to eTIMS; type its eTIMS number if you raised one on KRA's portal), marked Details to add for whoever tidies them up. A new name is added as a customer. Nothing dated before your books start: that's in your opening balances."
          : "Money already paid. Each purchase becomes a paid bill, marked Details to add (the supplier's invoice and eTIMS numbers can come later). A new name is added as a supplier. Nothing dated before your books start."}
        actions={<ActionMenu label="Actions" primary actions={[
          { label: "Upload a CSV or Excel file", onClick: () => setUploading(true) },
          { label: "Add another", onClick: add },
          { label: "Fold the finished rows", onClick: () => setRows((rs) => rs.map((r) => (ready(r) ? { ...r, open: false } : r))) },
        ]} />} />
      {uploading ? (
        <BulkUpload direction={direction} fixed={Boolean(fixed)} banks={active} accounts={accounts} rates={rates.data?.results ?? []} onClose={() => setUploading(false)} onAdd={fromFile}
          kinds={[{ value: docKind, label: into ? "A sale (makes a paid invoice)" : "A purchase (makes a paid bill)" }, { value: "payment", label: into ? "Payment for older invoices or in advance" : "Payment for older bills or in advance" }]}
          start={{ name: "", bank_account_id: active[0]?.id ?? "", kind: fixed ? "payment" : docKind, account_id: "", tax_rate_id: "" }} />
      ) : (
        <p className="mb-3 text-sm text-stone-600">Have it in a sheet or a statement? <button type="button" className="font-medium text-brand-700 hover:underline" onClick={() => setUploading(true)}>Upload a CSV or Excel file</button></p>
      )}
      {(unfinished.length > 0 && rows.length > 1 || repeats.length > 0 || saved > 0) && (
        <Card className="mb-3 space-y-1 border-amber-200 bg-amber-50 p-3 text-sm text-amber-900">
          {saved > 0 && <p>{saved} already recorded; the rows below are still to go.</p>}
          {unfinished.length > 0 && rows.length > 1 && (
            <p>{unfinished.length} of {rows.length} rows need something before you can save. <button type="button" className="font-medium underline" onClick={openNext}>Open the next one</button></p>
          )}
          {repeats.length > 0 && (
            <p>{repeats.length} look recorded already (the same reference and amount, or the same name, date and amount).{" "}
              <button type="button" className="font-medium underline" onClick={() => setRows((rs) => rs.filter((r) => !r.repeat))}>Remove them</button></p>
          )}
        </Card>
      )}
      <form className="space-y-3" onSubmit={(e) => { e.preventDefault(); save.mutate(); }}>
        {rows.map((r, i) => {
          const set = (key: keyof Row) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => patch(r.key, { [key]: e.target.value });
          const payOnly = r.kind === "payment";
          if (!r.open) {
            return (
              <Card key={r.key} id={`row-${r.key}`} className={`flex flex-wrap items-center justify-between gap-2 px-3 py-2 text-sm ${ready(r) ? "bg-stone-50" : "border-amber-200 bg-amber-50"}`}>
                <button type="button" className="min-w-0 flex-1 text-left" onClick={() => patch(r.key, { open: true })}>
                  <span className="font-medium">{i + 1}. {fixed ? (r.kind === "payment" ? "Payment" : into ? "Sale" : "Purchase") : who(r) || "No name"}{r.person_id === NEW ? " (new)" : ""}</span>
                  <span className="ml-2 text-stone-600">
                    {r.date ? fmtDate(r.date) : "No date"} · {payOnly ? "Payment only" : hasItem(r) ? `${r.quantity && r.quantity !== "1" ? `${r.quantity} × ` : ""}${itemName(r)}` : accounts.find((a) => a.id === r.account_id)?.name ?? (into ? "Sales" : "")} · {active.find((a) => a.id === bankOf(r))?.name}
                    {r.reference ? ` · ${r.reference}` : ""}
                  </span>
                  {!ready(r) && <span className="block text-xs text-amber-800">Needs: {missing(r).join(", ")}</span>}
                  {Boolean(r.unknown?.length) && <span className="block text-xs text-amber-800">Not found, so left at your choice for blanks: {r.unknown!.join(", ")}</span>}
                  {r.repeat && <span className="block text-xs text-amber-800">Looks like {r.repeat}, recorded already</span>}
                </button>
                <span className="font-mono">{r.amount ? fmt(r.amount) : "-"}</span>
                <span className="flex gap-3">
                  <button type="button" className="text-xs text-brand-700 hover:underline" onClick={() => patch(r.key, { open: true })}>Change</button>
                  <button type="button" className="text-xs text-red-600 hover:underline" onClick={() => remove(r.key)}>Remove</button>
                </span>
              </Card>
            );
          }
          return (
            <Card key={r.key} id={`row-${r.key}`} className="space-y-3 p-4">
              <p className="text-sm font-semibold">{into ? "Money in" : "Money out"} {i + 1}{r.repeat && <span className="ml-2 font-normal text-amber-700">Looks like {r.repeat}, recorded already</span>}</p>
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                {!fixed && <Field label={into ? "From (customer)" : "To (supplier)"}>
                  <Select required value={r.person_id} onChange={set("person_id")}>
                    <option value="">Choose</option>
                    <option value={NEW}>+ Someone new</option>
                    {people.filter((p) => p.is_active !== false).map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
                  </Select>
                </Field>}
                {r.person_id === NEW && <Field label={into ? "New customer's name" : "New supplier's name"}><Input required value={r.new_name} onChange={set("new_name")} /></Field>}
                <Field label="What it was">
                  <Select value={r.kind} onChange={set("kind")}>
                    <option value={docKind}>{into ? "A sale (makes a paid invoice)" : "A purchase (makes a paid bill)"}</option>
                    <option value="payment">{into ? "Payment for older invoices or in advance" : "Payment for older bills or in advance"}</option>
                  </Select>
                </Field>
                <Field label="Date"><Input type="date" required value={r.date} onChange={set("date")} /></Field>
                <Field label="Amount" hint={payOnly ? undefined : "As paid, VAT included"}><Input required inputMode="decimal" value={r.amount} onChange={set("amount")} /></Field>
                <Field label={into ? "Received into" : "Paid from"}>
                  <Select value={bankOf(r)} onChange={set("bank_account_id")}>{active.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}</Select>
                </Field>
                {!payOnly && (
                  <Field label="Item" hint={into ? "Optional: a stock item comes out of stock" : "Optional: something you buy again"}>
                    <Select value={r.product_id} onChange={set("product_id")}>
                      <option value="">None, just a description</option>
                      <option value={NEW}>+ New item</option>
                      {items.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
                    </Select>
                  </Field>
                )}
                {!payOnly && r.product_id === NEW && (
                  <Field label="New item's name" hint="Added to Products"><Input required value={r.new_product} onChange={set("new_product")} /></Field>
                )}
                {!into && !payOnly && r.product_id === NEW && (
                  <Field label="Stock" hint="Ticked: it goes into stock, not an expense">
                    <span className="flex h-10 items-center gap-2 text-sm"><input type="checkbox" checked={r.new_product_stock}
                      onChange={(e) => patch(r.key, { new_product_stock: e.target.checked })} /> Keep stock of it</span>
                  </Field>
                )}
                {!payOnly && hasItem(r) && (
                  <Field label="Quantity" hint="The amount is for all of them"><Input inputMode="decimal" value={r.quantity} onChange={set("quantity")} placeholder="1" /></Field>
                )}
                {!payOnly && !(!into && hasItem(r) && stocked(r)) && (
                  <Field label="What for" hint={hasItem(r) ? (into ? "Blank: the item's income account" : "Blank: cost of goods sold") : undefined}>
                    <Select required={!into && !hasItem(r)} value={r.account_id} onChange={set("account_id")}>
                      <option value="">{into ? "Sales" : "Choose"}</option><AccountOptions accounts={accounts} />
                    </Select>
                  </Field>
                )}
                {!payOnly && (
                  <Field label="VAT">
                    <Select value={r.tax_rate_id} onChange={set("tax_rate_id")}><option value="">No VAT</option>{(rates.data?.results ?? []).map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}</Select>
                  </Field>
                )}
                <Field label="Reference"><Input value={r.reference} onChange={set("reference")} placeholder="M-Pesa code, bank reference" /></Field>
                {into && !payOnly && <Field label="eTIMS CU invoice no." hint="Blank: add it later"><Input value={r.etims_cu_invoice_number} onChange={set("etims_cu_invoice_number")} /></Field>}
                {!into && !payOnly && <Field label="Their invoice no." hint="Blank: add it later"><Input value={r.supplier_invoice_number} onChange={set("supplier_invoice_number")} /></Field>}
                {!into && !payOnly && <Field label="Their eTIMS CU invoice no." hint="Blank: add it later"><Input value={r.supplier_etims_number} onChange={set("supplier_etims_number")} /></Field>}
                <Field label="Description"><Input value={r.description} onChange={set("description")} placeholder={into ? "e.g. Website design" : "e.g. Flyers"} /></Field>
              </div>
              {payOnly && <p className="text-xs text-stone-500">Applied to their oldest unpaid {into ? "invoices" : "bills"} first; anything left stays as credit on their account.</p>}
              <div className="flex flex-wrap justify-end gap-2">
                {rows.length > 1 && <Button type="button" variant="ghost" className="text-red-600" onClick={() => remove(r.key)}>Remove</Button>}
                <Button type="button" variant="secondary" disabled={!ready(r)} onClick={() => patch(r.key, { open: false })}>Done</Button>
              </div>
            </Card>
          );
        })}
        <Button type="button" variant="secondary" onClick={add}>Add another</Button>
        <div className="flex flex-wrap gap-x-6 gap-y-1 border-t border-stone-200 pt-3 text-sm text-stone-700">
          <span>{rows.length} record(s)</span><span>Total {fmt(total)}</span>
        </div>
        <FormError error={save.error} />
        <div className="flex justify-end gap-2">
          <Button type="button" variant="secondary" onClick={() => router.back()}>Cancel</Button>
          <Button type="submit" loading={save.isPending} disabled={!rows.length || !rows.every(ready)}>Save all {rows.length}</Button>
        </div>
      </form>
    </div>
  );
}
