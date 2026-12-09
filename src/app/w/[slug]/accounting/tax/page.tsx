"use client";

import { useMutation, useQuery } from "@tanstack/react-query";
import clsx from "clsx";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import toast from "react-hot-toast";

import { ActionMenu } from "@/components/action-menu";
import { ask } from "@/components/confirm";
import { Badge, Button, Card, EmptyState, ErrorState, Field, FormError, Input, Modal, PageHeader, Select, Spinner, Table, Td } from "@/components/ui";
import { useAccounts } from "@/lib/api/accounting";
import { api, unwrap } from "@/lib/api/client";
import { useFiscalYears } from "@/lib/api/control";
import { FILING_STATUS, TAX_TYPES, type Filing } from "@/lib/api/tax";
import { fmt, fmtDate } from "@/lib/format";
import { monthName } from "@/lib/period";
import { useWorkspace } from "@/lib/workspace";

type Computation = {
  fiscal_year_id: string; fiscal_year: string; from: string; to: string; regime: string; regime_label: string; rate: string; revenue: string; sales: string;
  net_profit: string; tax_in_books: string; profit_before_tax: string; depreciation: string; non_deductible: { account_id: string; name: string; code: string; amount: string }[];
  other_additions: string; capital_allowances: string; other_deductions: string; taxable_profit: string; tax: string; withholding_credits: string;
  withholding_from_books: boolean; paid: string; balance: string; posted_amount: string | null; notes: string;
  instalments: { number: number; due: string; amount: string; file_id: string | null; paid: string; left: string }[];
  balance_due: string; return_due: string;
};
type DueNow = { tax_type: string; label: string; period_start: string; period_end: string; estimate: string | null; how: string; due_date: string | null; file_id: string | null };
type Estimate = { amount: string | null; how: string; due_date: string | null; fiscal_year_id: string | null };
type Settings = { regime: string; corporation_rate: string; turnover_rate: string; instalments: boolean; non_deductible_account_ids: string[]; obligations: string[]; due_days: Record<string, number> };
const OBLIGATIONS: [string, string, string][] = [["income_tax", "Income tax", "Corporation or turnover tax, as chosen above"], ["vat", "VAT", "Monthly return"],
  ["paye", "PAYE", "Monthly, from the payroll"], ["withholding", "Withholding tax", "Monthly, on supplier payments"]];

/** Tax: income tax from the books, its instalments, and a tax file for every return with payments, balance and documents. */
export default function TaxPage() {
  const { slug, can } = useWorkspace();
  const manage = can("tax.manage");
  const [tab, setTab] = useState<"income" | "files" | "settings">("income");
  const [adding, setAdding] = useState(false);
  return (
    <div className="w-full">
      <PageHeader title="Tax" guide="tax"
        description="Income tax worked out from your books, its instalments and due dates, and a tax file for every return, this year's or past years': what was due, each payment, the balance and the documents. Figures are for your accountant to check before filing."
        actions={manage && <ActionMenu primary label="Actions" actions={[
          { label: "New tax file (a return, or a past year's tax)", onClick: () => { setTab("files"); setAdding(true); } },
          { label: "Tax certification (eTIMS and ETR)", href: `/w/${slug}/accounting/tax-certification` },
          { label: "VAT summary", href: `/w/${slug}/accounting/reports/vat` },
        ]} />} />
      <div className="mb-4 flex gap-1 border-b border-stone-200">
        {([["income", "Income tax"], ["files", "Tax files"], ["settings", "Settings"]] as const).filter(([k]) => k !== "settings" || manage).map(([k, l]) => (
          <button key={k} type="button" onClick={() => setTab(k)} className={clsx("border-b-2 px-3 py-2 text-sm", tab === k ? "border-brand-700 font-medium text-brand-800" : "border-transparent text-stone-500 hover:text-stone-800")}>{l}</button>
        ))}
      </div>
      {tab === "income" && <IncomeTax manage={manage} />}
      {tab === "files" && <Files adding={adding} setAdding={setAdding} manage={manage} />}
      {tab === "settings" && <TaxSettings />}
    </div>
  );
}

function IncomeTax({ manage }: { manage: boolean }) {
  const { slug } = useWorkspace();
  const router = useRouter();
  const years = useFiscalYears(slug);
  const [fy, setFy] = useState("");
  const q = useQuery({
    queryKey: ["income-tax", slug, fy],
    queryFn: async () => unwrap(await api.GET("/api/v1/w/{workspace}/tax/income-tax/", { params: { path: { workspace: slug }, query: (fy ? { fiscal_year: fy } : {}) as never } })) as unknown as Computation,
  });
  const [adj, setAdj] = useState<Record<string, string> | null>(null);
  const save = useMutation({
    mutationFn: async () => unwrap(await api.PATCH("/api/v1/w/{workspace}/tax/income-tax/", { params: { path: { workspace: slug }, query: (fy ? { fiscal_year: fy } : {}) as never },
      body: { ...adj, withholding_credits: adj?.withholding_credits === "" ? null : adj?.withholding_credits } as never })),
    onSuccess: () => { toast.success("Adjustments saved"); setAdj(null); void q.refetch(); },
  });
  const act = useMutation({
    mutationFn: async (action: "post" | "make_file" | "instalment_files") => unwrap(await api.POST("/api/v1/w/{workspace}/tax/income-tax/", { params: { path: { workspace: slug }, query: (fy ? { fiscal_year: fy } : {}) as never }, body: { action } as never })),
    onSuccess: (r, a) => { if (a === "make_file") router.push(`/w/${slug}/accounting/tax/files/${(r as unknown as { id: string }).id}`); else { toast.success(a === "post" ? "Tax charge posted to the books" : "Instalment tax files opened"); void q.refetch(); } },
    onError: (e) => toast.error(e.message),
  });
  if (q.isLoading) return <Spinner />;
  if (q.error || !q.data) return <ErrorState error={q.error} />;
  const c = q.data;
  const a = adj ?? { capital_allowances: c.capital_allowances, other_additions: c.other_additions, other_deductions: c.other_deductions, withholding_credits: c.withholding_from_books ? "" : c.withholding_credits };
  const row = (label: string, value: string, opts: { strong?: boolean; sign?: string; note?: string } = {}) => (
    <tr className={opts.strong ? "bg-stone-50 font-semibold" : ""}><Td>{label}{opts.note && <span className="block text-xs font-normal text-stone-500">{opts.note}</span>}</Td><Td className="text-right font-mono">{opts.sign ?? ""}{fmt(value)}</Td></tr>
  );
  const turnover = c.regime === "turnover";
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-3">
        <Select aria-label="Financial year" className="w-48" value={fy || c.fiscal_year_id} onChange={(e) => { setFy(e.target.value); setAdj(null); }}>
          {((years.data as unknown as { results?: { id: string; name: string }[] })?.results ?? (years.data as unknown as { id: string; name: string }[]) ?? []).map((y) => <option key={y.id} value={y.id}>{y.name}</option>)}
        </Select>
        <span className="text-sm text-stone-600">{fmtDate(c.from)} to {fmtDate(c.to)} · {c.regime_label} at {Number(c.rate)}%</span>
      </div>
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <Tile label={turnover ? "Sales" : "Taxable profit"} value={fmt(turnover ? c.sales : c.taxable_profit)} />
        <Tile label="Income tax" value={fmt(c.tax)} note={c.posted_amount ? `Posted to the books: ${fmt(c.posted_amount)}` : "Not posted to the books yet"} />
        <Tile label="Paid and withheld" value={fmt(Number(c.paid) + Number(c.withholding_credits))} note={`${fmt(c.paid)} paid · ${fmt(c.withholding_credits)} withheld by customers`} />
        <Tile label="Still to pay" value={fmt(c.balance)} strong note={`Balance due ${fmtDate(c.balance_due)} · return by ${fmtDate(c.return_due)}`} />
      </div>
      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <h2 className="border-b border-stone-200 px-4 py-2.5 text-sm font-semibold">How it is worked out</h2>
          <Table head={["", "Amount"]}>
            {turnover ? <>{row("Sales", c.sales)}{row(`Turnover tax at ${Number(c.rate)}%`, c.tax, { strong: true })}</> : <>
              {row("Profit in the books", c.net_profit)}
              {Number(c.tax_in_books) !== 0 && row("Add: income tax already in the books", c.tax_in_books, { sign: "+ " })}
              {row("Profit before tax", c.profit_before_tax, { strong: true })}
              {Number(c.depreciation) !== 0 && row("Add: depreciation", c.depreciation, { sign: "+ ", note: "KRA gives capital allowances instead" })}
              {c.non_deductible.map((x) => row(`Add: ${x.code} ${x.name}`, x.amount, { sign: "+ ", note: "Not allowed by KRA" }))}
              {Number(c.other_additions) !== 0 && row("Add: other additions", c.other_additions, { sign: "+ " })}
              {Number(c.capital_allowances) !== 0 && row("Less: capital allowances", c.capital_allowances, { sign: "- " })}
              {Number(c.other_deductions) !== 0 && row("Less: other deductions", c.other_deductions, { sign: "- " })}
              {row("Taxable profit", c.taxable_profit, { strong: true })}
              {row(`Corporation tax at ${Number(c.rate)}%`, c.tax, { strong: true, note: Number(c.taxable_profit) <= 0 ? "No tax on a loss" : undefined })}
            </>}
            {row("Less: withheld by customers", c.withholding_credits, { sign: "- " })}
            {row("Less: paid (instalments and payments on its tax file)", c.paid, { sign: "- " })}
            {row("Still to pay", c.balance, { strong: true })}
          </Table>
        </Card>
        <div className="space-y-4">
          {c.instalments.length > 0 && (
            <Card>
              <h2 className="border-b border-stone-200 px-4 py-2.5 text-sm font-semibold">Instalments: a quarter of this year&apos;s estimate each</h2>
              <Table head={["", "Due", "Amount", "Paid", "Left", ""]}>
                {c.instalments.map((i) => (
                  <tr key={i.due}>
                    <Td className="text-stone-500">{i.number}</Td>
                    <Td className="whitespace-nowrap">{fmtDate(i.due)}</Td>
                    <Td className="text-right font-mono">{fmt(i.amount)}</Td>
                    <Td className="text-right font-mono">{i.file_id ? fmt(i.paid) : "-"}</Td>
                    <Td className="text-right font-mono font-medium">{fmt(i.left)}</Td>
                    <Td>{i.file_id ? <Link className="text-xs text-brand-700 hover:underline" href={`/w/${slug}/accounting/tax/files/${i.file_id}`}>Its tax file</Link> : <span className="text-xs text-stone-400">No file yet</span>}</Td>
                  </tr>
                ))}
              </Table>
              <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-2">
                <p className="text-xs text-stone-500">The estimate grows as the year&apos;s books fill in. Opening the files sets each one&apos;s amount; a file with payments keeps its amount. Record each payment on its file.</p>
                {manage && <Button variant="secondary" loading={act.isPending && act.variables === "instalment_files"} onClick={() => act.mutate("instalment_files")}>
                  {c.instalments.every((i) => i.file_id) ? "Update the instalment files" : "Open the four instalment files"}</Button>}
              </div>
            </Card>
          )}
          {!c.instalments.length && c.regime === "corporation" && <p className="text-xs text-stone-500">Paying in four instalments is off. Turn it on under Settings to see each instalment and its due date.</p>}
          {manage && !turnover && (
            <Card className="space-y-3 p-4">
              <h2 className="text-sm font-semibold">Adjustments for this year</h2>
              <div className="grid gap-3 sm:grid-cols-2">
                <Field label="Capital allowances" hint="Wear and tear and other allowances"><Input inputMode="decimal" value={a.capital_allowances} onChange={(e) => setAdj({ ...a, capital_allowances: e.target.value })} /></Field>
                <Field label="Withheld by customers" hint="Blank: from the books"><Input inputMode="decimal" value={a.withholding_credits} onChange={(e) => setAdj({ ...a, withholding_credits: e.target.value })} /></Field>
                <Field label="Other additions"><Input inputMode="decimal" value={a.other_additions} onChange={(e) => setAdj({ ...a, other_additions: e.target.value })} /></Field>
                <Field label="Other deductions"><Input inputMode="decimal" value={a.other_deductions} onChange={(e) => setAdj({ ...a, other_deductions: e.target.value })} /></Field>
              </div>
              <FormError error={save.error} />
              <div className="flex justify-end"><Button variant="secondary" disabled={!adj} loading={save.isPending} onClick={() => save.mutate()}>Save adjustments</Button></div>
            </Card>
          )}
          {manage && (
            <Card className="flex flex-wrap items-center justify-between gap-3 p-4">
              <p className="text-sm text-stone-600">Put the tax charge in the books, and keep the return, payments and documents in this year&apos;s tax file.</p>
              <div className="flex gap-2">
                <Button variant="secondary" loading={act.isPending && act.variables === "post"} disabled={Number(c.tax) <= 0}
                  onClick={() => void ask(`Post ${fmt(c.tax)} as ${c.fiscal_year}'s income tax? Posting again replaces it.`, { confirmLabel: "Post it" }).then((ok) => ok && act.mutate("post"))}>Post to the books</Button>
                <Button loading={act.isPending && act.variables === "make_file"} onClick={() => act.mutate("make_file")}>Open the tax file</Button>
              </div>
            </Card>
          )}
        </div>
      </div>
    </div>
  );
}

function Tile({ label, value, note, strong }: { label: string; value: string; note?: string; strong?: boolean }) {
  return <Card className="p-4"><p className="text-xs text-stone-500">{label}</p><p className={`break-words text-xl tabular-nums sm:text-2xl ${strong ? "font-semibold" : ""}`}>{value}</p>{note && <p className="text-xs text-stone-500">{note}</p>}</Card>;
}

function Files({ adding, setAdding, manage }: { adding: boolean; setAdding: (v: boolean) => void; manage: boolean }) {
  const { slug } = useWorkspace();
  const router = useRouter();
  const q = useQuery({
    queryKey: ["tax-files", slug],
    queryFn: async () => unwrap(await api.GET("/api/v1/w/{workspace}/tax/files/", { params: { path: { workspace: slug } } })) as unknown as Filing[],
  });
  const due = useQuery({
    queryKey: ["tax-due-now", slug],
    queryFn: async () => unwrap(await api.GET("/api/v1/w/{workspace}/tax/due-now/", { params: { path: { workspace: slug } } })) as unknown as DueNow[],
  });
  const open = useMutation({
    mutationFn: async (d: DueNow) => unwrap(await api.POST("/api/v1/w/{workspace}/tax/files/", { params: { path: { workspace: slug } }, body: {
      tax_type: d.tax_type, title: `${d.label} ${monthName(d.period_start.slice(0, 7), true)}`, period_start: d.period_start, period_end: d.period_end,
      amount_due: d.estimate ?? "0", due_date: d.due_date } as never })) as unknown as Filing,
    onSuccess: (r) => { toast.success("Tax file opened"); router.push(`/w/${slug}/accounting/tax/files/${r.id}`); },
    onError: (e) => toast.error(e.message),
  });
  const rows = q.data ?? [];
  const owed = rows.reduce((s, f) => s + Math.max(0, Number(f.balance)), 0);
  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm text-stone-600">Still owed to KRA across all tax files: <strong className="font-mono">{fmt(owed)}</strong></p>
        {manage && <Button onClick={() => setAdding(true)}>New tax file</Button>}
      </div>
      {(due.data ?? []).length > 0 && (
        <Card>
          <h2 className="border-b border-stone-200 px-4 py-2.5 text-sm font-semibold">Last month&apos;s returns, from your books</h2>
          <Table head={["Tax", "Period", "From the books", "Due", ""]}>
            {(due.data ?? []).map((d) => (
              <tr key={d.tax_type}>
                <Td className="font-medium">{d.label}<span className="block text-xs font-normal text-stone-500">{d.how}</span></Td>
                <Td className="whitespace-nowrap">{monthName(d.period_start.slice(0, 7), true)}</Td>
                <Td className="text-right font-mono">{d.estimate === null ? "-" : fmt(d.estimate)}</Td>
                <Td className="whitespace-nowrap">{d.due_date ? fmtDate(d.due_date) : "-"}</Td>
                <Td className="text-right">{d.file_id ? <Link className="text-xs text-brand-700 hover:underline" href={`/w/${slug}/accounting/tax/files/${d.file_id}`}>Its tax file</Link>
                  : manage && <Button variant="secondary" loading={open.isPending && open.variables?.tax_type === d.tax_type} onClick={() => open.mutate(d)}>Open its tax file</Button>}</Td>
              </tr>
            ))}
          </Table>
          <p className="px-4 py-2 text-xs text-stone-500">For the taxes ticked under Settings. The figures are as complete as the books: check them against the return before filing.</p>
        </Card>
      )}
      <Card>
        {q.isLoading ? <div className="p-4"><Spinner /></div> : rows.length === 0 ? (
          <EmptyState title="No tax files yet">Open one for each return: this year&apos;s income tax, a month&apos;s VAT, or a past year&apos;s tax you are still paying off.</EmptyState>
        ) : (
          <Table head={["Tax file", "Period", "Due", "Amount due", "Paid", "Balance", "Status"]}>
            {rows.map((f) => (
              <tr key={f.id} className="cursor-pointer hover:bg-stone-50" onClick={() => router.push(`/w/${slug}/accounting/tax/files/${f.id}`)}>
                <Td className="font-medium">{f.title}<span className="block text-xs font-normal text-stone-500">{f.tax_type_label}{f.files.length ? ` · ${f.files.length} document${f.files.length === 1 ? "" : "s"}` : ""}</span></Td>
                <Td className="whitespace-nowrap text-sm">{f.period_start ? `${fmtDate(f.period_start)} to ${fmtDate(f.period_end)}` : "-"}</Td>
                <Td className="whitespace-nowrap">{f.due_date ? fmtDate(f.due_date) : "-"}</Td>
                <Td className="text-right font-mono">{fmt(f.amount_due)}</Td>
                <Td className="text-right font-mono">{fmt(f.paid)}</Td>
                <Td className="text-right font-mono font-medium">{fmt(f.balance)}</Td>
                <Td><Badge tone={FILING_STATUS[f.status][1]}>{FILING_STATUS[f.status][0]}</Badge></Td>
              </tr>
            ))}
          </Table>
        )}
      </Card>
      {adding && <NewFiling onClose={() => setAdding(false)} onMade={(id) => router.push(`/w/${slug}/accounting/tax/files/${id}`)} />}
    </div>
  );
}

function NewFiling({ onClose, onMade }: { onClose: () => void; onMade: (id: string) => void }) {
  const { slug } = useWorkspace();
  const [f, setF] = useState({ tax_type: "income_tax", title: "", period_start: "", period_end: "", amount_due: "", due_date: "" });
  const est = useQuery({
    queryKey: ["tax-estimate", slug, f.tax_type, f.period_start, f.period_end],
    enabled: f.tax_type !== "other",
    queryFn: async () => unwrap(await api.GET("/api/v1/w/{workspace}/tax/estimate/", { params: { path: { workspace: slug },
      query: { tax_type: f.tax_type, from: f.period_start || undefined, to: f.period_end || undefined } as never } })) as unknown as Estimate,
  });
  const e = est.data;
  const save = useMutation({
    mutationFn: async () => unwrap(await api.POST("/api/v1/w/{workspace}/tax/files/", { params: { path: { workspace: slug } }, body: {
      ...f, title: f.title || TAX_TYPES.find(([k]) => k === f.tax_type)?.[1], period_start: f.period_start || null, period_end: f.period_end || null,
      due_date: f.due_date || null, amount_due: f.amount_due || "0", fiscal_year_id: e?.fiscal_year_id ?? null } as never })) as unknown as Filing,
    onSuccess: (r) => { toast.success("Tax file opened"); onMade(r.id); },
  });
  return (
    <Modal open title="New tax file" onClose={onClose}>
      <form className="space-y-3" onSubmit={(e) => { e.preventDefault(); save.mutate(); }}>
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Tax"><Select value={f.tax_type} onChange={(e) => setF({ ...f, tax_type: e.target.value })}>{TAX_TYPES.map(([k, l]) => <option key={k} value={k}>{l}</option>)}</Select></Field>
          <Field label="Title" hint="e.g. Income tax 2025"><Input maxLength={150} value={f.title} onChange={(e) => setF({ ...f, title: e.target.value })} /></Field>
          <Field label="Period from"><Input type="date" value={f.period_start} onChange={(e) => setF({ ...f, period_start: e.target.value })} /></Field>
          <Field label="Period to"><Input type="date" value={f.period_end} onChange={(e) => setF({ ...f, period_end: e.target.value })} /></Field>
          <Field label="Amount due" hint="As on the return or KRA's assessment"><Input inputMode="decimal" value={f.amount_due} onChange={(e) => setF({ ...f, amount_due: e.target.value })} /></Field>
          <Field label="Due by (optional)"><Input type="date" value={f.due_date} onChange={(e) => setF({ ...f, due_date: e.target.value })} /></Field>
        </div>
        {e && (e.amount !== null ? (
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-brand-100 bg-brand-50/60 px-3 py-2 text-sm">
            <span>From your books: <strong className="font-mono">{fmt(e.amount)}</strong>{e.due_date ? `, usually due ${fmtDate(e.due_date)}` : ""}<span className="block text-xs text-stone-600">{e.how}</span></span>
            <Button type="button" variant="secondary" onClick={() => setF({ ...f, amount_due: String(e.amount), due_date: f.due_date || e.due_date || "" })}>Use it</Button>
          </div>
        ) : e.how && <p className="text-xs text-stone-500">{e.how}</p>)}
        <p className="text-xs text-stone-500">Past years work too, from before MannaBooks: open the file, then record each payment as you make it.</p>
        <FormError error={save.error} />
        <div className="flex justify-end gap-2"><Button type="button" variant="secondary" onClick={onClose}>Cancel</Button><Button type="submit" loading={save.isPending}>Open it</Button></div>
      </form>
    </Modal>
  );
}

function TaxSettings() {
  const { slug } = useWorkspace();
  const chart = useAccounts(slug);
  const q = useQuery({
    queryKey: ["tax-settings", slug],
    queryFn: async () => unwrap(await api.GET("/api/v1/w/{workspace}/tax/settings/", { params: { path: { workspace: slug } } })) as unknown as Settings,
  });
  const [edit, setEdit] = useState<Settings | null>(null);
  const s = edit ?? q.data;
  const save = useMutation({
    mutationFn: async () => unwrap(await api.PATCH("/api/v1/w/{workspace}/tax/settings/", { params: { path: { workspace: slug } }, body: s as never })),
    onSuccess: () => { toast.success("Tax settings saved"); setEdit(null); void q.refetch(); },
  });
  if (!s) return <Spinner />;
  const expenses = (chart.data ?? []).filter((x) => x.is_active && x.account_type === "expense");
  return (
    <Card className="space-y-4 p-4">
      <div className="grid gap-3 sm:grid-cols-3">
        <Field label="How the business is taxed"><Select value={s.regime} onChange={(e) => setEdit({ ...s, regime: e.target.value })}>
          <option value="corporation">Corporation tax on taxable profit</option><option value="turnover">Turnover tax on sales</option><option value="none">Not worked out here</option></Select></Field>
        <Field label="Corporation tax rate (%)"><Input inputMode="decimal" value={s.corporation_rate} onChange={(e) => setEdit({ ...s, corporation_rate: e.target.value })} /></Field>
        <Field label="Turnover tax rate (%)"><Input inputMode="decimal" value={s.turnover_rate} onChange={(e) => setEdit({ ...s, turnover_rate: e.target.value })} /></Field>
      </div>
      <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={s.instalments} onChange={(e) => setEdit({ ...s, instalments: e.target.checked })} /> Pay income tax in four instalments during the year
        <span className="text-xs text-stone-500">(the Income tax tab then shows each one, its due date and amount)</span></label>
      <div>
        <p className="text-sm font-medium text-stone-700">Taxes the business is registered for</p>
        <p className="mb-2 text-xs text-stone-500">As on your KRA PIN. Tick all that apply: each monthly one shows last month&apos;s figure from the books under Tax files, ready to open its tax file.</p>
        <div className="grid gap-2 sm:grid-cols-2 xl:grid-cols-4">
          {OBLIGATIONS.map(([k, l, hint]) => {
            const on = (s.obligations ?? []).includes(k);
            const dayKey = k === "income_tax" ? (s.regime === "turnover" ? "turnover" : "") : k;
            return (
              <div key={k} className={clsx("rounded-md border p-3", on ? "border-brand-600 bg-brand-50/40" : "border-stone-200")}>
                <label className="flex items-center gap-2 text-sm font-medium"><input type="checkbox" checked={on}
                  onChange={(e) => setEdit({ ...s, obligations: e.target.checked ? [...(s.obligations ?? []), k] : (s.obligations ?? []).filter((x) => x !== k) })} /> {l}</label>
                <p className="mt-0.5 text-xs text-stone-500">{hint}</p>
                {on && dayKey && (
                  <label className="mt-2 flex items-center gap-2 text-xs text-stone-600">Due on day
                    <Input className="w-16" inputMode="numeric" value={String(s.due_days?.[dayKey] ?? "")} onChange={(e) => setEdit({ ...s, due_days: { ...s.due_days, [dayKey]: Number(e.target.value.replace(/[^0-9]/g, "")) || 0 } })} />
                    of the next month</label>
                )}
              </div>
            );
          })}
        </div>
      </div>
      <div>
        <p className="text-sm font-medium text-stone-700">Expenses KRA doesn&apos;t allow</p>
        <p className="mb-2 text-xs text-stone-500">Tick expense accounts that are added back to profit (fines and penalties, private or personal costs, some entertainment). Depreciation is always added back.</p>
        <div className="grid max-h-72 gap-1 overflow-y-auto sm:grid-cols-2 lg:grid-cols-3">
          {expenses.map((x) => (
            <label key={x.id} className="flex items-center gap-2 text-sm"><input type="checkbox" checked={s.non_deductible_account_ids.includes(x.id)}
              onChange={(e) => setEdit({ ...s, non_deductible_account_ids: e.target.checked ? [...s.non_deductible_account_ids, x.id] : s.non_deductible_account_ids.filter((v) => v !== x.id) })} />
              <span className="font-mono text-xs text-stone-400">{x.code}</span> {x.name}</label>
          ))}
        </div>
      </div>
      <FormError error={save.error} />
      <div className="flex justify-end"><Button disabled={!edit} loading={save.isPending} onClick={() => save.mutate()}>Save settings</Button></div>
      <p className="text-xs text-stone-500">Rates follow the law: change them here when it changes. <Link className="text-brand-700 hover:underline" href={`/w/${slug}/guide/tax`}>How the computation works</Link></p>
    </Card>
  );
}
