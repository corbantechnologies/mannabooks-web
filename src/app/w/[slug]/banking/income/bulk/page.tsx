"use client";

import { useMutation } from "@tanstack/react-query";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import toast from "react-hot-toast";

import { Button, Card, Field, FormError, Input, PageHeader, Select } from "@/components/ui";
import { AccountOptions, useAccounts } from "@/lib/api/accounting";
import { useBankAccounts } from "@/lib/api/banking";
import { useCostCenters } from "@/lib/api/control";
import { api, unwrap } from "@/lib/api/client";
import { useCustomers, useVatRates } from "@/lib/api/sales";
import { fmt, fmtDate, startDate } from "@/lib/format";
import { useWorkspace, wsPath } from "@/lib/workspace";

type Row = {
  key: number; open: boolean; expense_date: string; paid_from_id: string; payee: string; account_id: string; amount: string;
  tax_rate_id: string; reference: string; description: string; cost_center_id: string; customer_id: string;
};

/** Several incomes at once (rent received, interest, commission, refunds), each folding away when done. All are saved or none. */
export default function BulkIncomePage() {
  const { slug } = useWorkspace();
  const router = useRouter();
  const banks = useBankAccounts(slug);
  const chart = useAccounts(slug);
  const rates = useVatRates(slug);
  const customers = useCustomers(slug).data?.results ?? [];
  const centres = (useCostCenters(slug).data ?? []).filter((c) => c.is_active);
  const active = (banks.data?.results ?? []).filter((a) => a.is_active);
  const expenseAccounts = (chart.data ?? []).filter((a) => a.is_active && a.account_type === "income");
  const [next, setNext] = useState(1);
  const blank = (key: number, from?: Row): Row => ({
    key, open: true, expense_date: from?.expense_date ?? startDate(), paid_from_id: from?.paid_from_id ?? "", payee: "", account_id: "",
    amount: "", tax_rate_id: from?.tax_rate_id ?? "", reference: "", description: "", cost_center_id: from?.cost_center_id ?? "", customer_id: "",
  });
  const [rows, setRows] = useState<Row[]>(() => [blank(0)]);
  const patch = (key: number, p: Partial<Row>) => setRows((rs) => rs.map((r) => (r.key === key ? { ...r, ...p } : r)));
  const remove = (key: number) => setRows((rs) => rs.filter((r) => r.key !== key));
  const fromId = (r: Row) => r.paid_from_id || active[0]?.id || "";
  const ready = (r: Row) => Boolean(Number(r.amount) > 0 && r.expense_date && fromId(r) && r.account_id);
  const add = () => {
    const last = rows[rows.length - 1];
    setRows((rs) => [...rs.map((r) => (ready(r) ? { ...r, open: false } : r)), blank(next, last)]);
    setNext((n) => n + 1);
  };
  const nameOf = (id: string, list: { id: string; name: string }[]) => list.find((x) => x.id === id)?.name ?? "";
  const save = useMutation({
    mutationFn: async () => unwrap(await api.POST("/api/v1/w/{workspace}/other-income/bulk/", {
      ...wsPath(slug),
      body: {
        rows: rows.map((r) => {
          return {
            income_date: r.expense_date, received_into_id: fromId(r), payer: r.customer_id ? "" : r.payee, customer_id: r.customer_id || null, reference: r.reference,
            prices_include_tax: true, cost_center_id: r.cost_center_id || null,
            lines: [{ description: r.description || r.payee || nameOf(r.customer_id, customers), amount: r.amount, account_id: r.account_id, tax_rate_id: r.tax_rate_id || null }],
          };
        }),
      } as never,
    })),
    onSuccess: (made) => { toast.success(`${made.length} income(s) saved`); router.push(`/w/${slug}/banking/income`); },
  });
  const total = rows.reduce((s, r) => s + (Number(r.amount) || 0), 0);
  return (
    <div className="w-full">
      <Link href={`/w/${slug}/banking/income`} className="text-sm text-stone-500 hover:underline">&larr; Other income</Link>
      <PageHeader title="Record income in bulk" guide="other-income"
        description="Rent received, interest, commission, refunds: one record each. Press Done to fold one away. Nothing is saved until you save them all, and if one has a problem none are saved." />
      <form className="space-y-3" onSubmit={(e) => { e.preventDefault(); save.mutate(); }}>
        {rows.map((r, i) => {
          const set = (key: keyof Row) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => patch(r.key, { [key]: e.target.value });
          if (!r.open) {
            return (
              <Card key={r.key} className="flex flex-wrap items-center justify-between gap-2 bg-stone-50 px-3 py-2 text-sm">
                <button type="button" className="min-w-0 flex-1 text-left" onClick={() => patch(r.key, { open: true })}>
                  <span className="font-medium">{i + 1}. {nameOf(r.customer_id, customers) || r.payee || nameOf(r.account_id, expenseAccounts)}</span>
                  <span className="ml-2 text-stone-600">{fmtDate(r.expense_date)} · {nameOf(r.account_id, expenseAccounts)} · {nameOf(fromId(r), active)}{r.reference ? ` · ${r.reference}` : ""}</span>
                </button>
                <span className="font-mono">{fmt(r.amount)}</span>
                <span className="flex gap-3">
                  <button type="button" className="text-xs text-brand-700 hover:underline" onClick={() => patch(r.key, { open: true })}>Change</button>
                  <button type="button" className="text-xs text-red-600 hover:underline" onClick={() => remove(r.key)}>Remove</button>
                </span>
              </Card>
            );
          }
          return (
            <Card key={r.key} className="space-y-3 p-4">
              <p className="text-sm font-semibold">Income {i + 1}</p>
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                <Field label="Date"><Input type="date" required value={r.expense_date} onChange={set("expense_date")} /></Field>
                <Field label="Received into"><Select value={fromId(r)} onChange={set("paid_from_id")}>{active.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}</Select></Field>
                <Field label="Customer (optional)"><Select value={r.customer_id} onChange={set("customer_id")}><option value="">Not one of my customers</option>{customers.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</Select></Field>
                {!r.customer_id && <Field label="Received from"><Input value={r.payee} onChange={set("payee")} placeholder="e.g. the tenant, the bank" /></Field>}
                <Field label="What it is">
                  <Select required value={r.account_id} onChange={set("account_id")}><option value="">Choose</option><AccountOptions accounts={expenseAccounts} /></Select>
                </Field>
                <Field label="Amount" hint="As received, VAT included"><Input required inputMode="decimal" value={r.amount} onChange={set("amount")} /></Field>
                <Field label="VAT">
                  <Select value={r.tax_rate_id} onChange={set("tax_rate_id")}><option value="">No VAT</option>{(rates.data?.results ?? []).map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}</Select>
                </Field>
                <Field label="Reference"><Input value={r.reference} onChange={set("reference")} placeholder="M-Pesa code, receipt no." /></Field>
                <Field label="Description"><Input value={r.description} onChange={set("description")} placeholder="e.g. November rent, shop 3" /></Field>
                {centres.length > 0 && <Field label="Cost centre (optional)"><Select value={r.cost_center_id} onChange={set("cost_center_id")}><option value="">None</option>{centres.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</Select></Field>}
              </div>
              <div className="flex flex-wrap justify-end gap-2">
                {rows.length > 1 && <Button type="button" variant="ghost" className="text-red-600" onClick={() => remove(r.key)}>Remove</Button>}
                <Button type="button" variant="secondary" disabled={!ready(r)} onClick={() => patch(r.key, { open: false })}>Done</Button>
              </div>
            </Card>
          );
        })}
        <Button type="button" variant="secondary" onClick={add}>Add another</Button>
        <div className="flex flex-wrap gap-x-6 gap-y-1 border-t border-stone-200 pt-3 text-sm text-stone-700">
          <span>{rows.length} income(s)</span><span>Total {fmt(total)}</span>
        </div>
        <p className="text-xs text-stone-500">Need several lines on one? Use <Link className="text-brand-700 hover:underline" href={`/w/${slug}/banking/income/new`}>Receive money</Link> for that one.</p>
        <FormError error={save.error} />
        <div className="flex justify-end gap-2">
          <Button type="button" variant="secondary" onClick={() => router.back()}>Cancel</Button>
          <Button type="submit" loading={save.isPending} disabled={!rows.length || !rows.every(ready)}>Save all {rows.length}</Button>
        </div>
      </form>
    </div>
  );
}
