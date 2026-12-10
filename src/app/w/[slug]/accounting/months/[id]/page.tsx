"use client";

import { useMutation, useQuery } from "@tanstack/react-query";
import { BarChart3, CheckCircle2, CircleAlert } from "lucide-react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useState } from "react";
import toast from "react-hot-toast";

import { ActionMenu } from "@/components/action-menu";
import { ask } from "@/components/confirm";
import { Badge, Card, EmptyState, ErrorState, Input, PageHeader, Spinner, Table, Td } from "@/components/ui";
import { api, unwrap } from "@/lib/api/client";
import { fmt, fmtDate, todayIso } from "@/lib/format";
import { usePeriod } from "@/lib/period";
import { sourceLink } from "@/lib/source-links";
import { useWorkspace } from "@/lib/workspace";

const DRAFT_PATH = { invoice: "sales/invoices", bill: "purchasing/bills", journal: "accounting/journals" } as const;
const PAYROLL: Record<string, string> = { draft: "Payroll is still a draft", approved: "Payroll approved, not yet paid", paid: "Payroll paid", none: "Payroll not run yet" };

/** The month's reports: each opens with the header's period set to this month. */
const REPORTS: [string, string, string][] = [
  ["Profit and loss", "accounting/reports/profit-and-loss", "Income, costs and profit for the month"],
  ["Balance sheet", "accounting/reports/balance-sheet", "What the business owns and owes at the month's end"],
  ["Trial balance", "accounting/trial-balance", "Every account's balance"],
  ["VAT", "accounting/reports/vat", "Output and input VAT, for the return"],
  ["Aged receivables", "accounting/reports/aged-receivables", "Who owes you, and how late"],
  ["Aged payables", "accounting/reports/aged-payables", "Who you owe, and how late"],
  ["Profit by department", "accounting/reports/by-department", "Side by side: departments, cost centres, projects or streams"],
  ["Spending by category", "accounting/reports/by-category", "Where the money went"],
  ["Revenue streams", "accounting/revenue-streams", "Income and profit per product or platform"],
];

/**
 * One month of the books: its figures, what is still unfinished, its reports, every document posted in it, and one menu to
 * record more into it (money in and out, transfers, invoices, bills, payments, journals) or to close it.
 */
export default function MonthPage() {
  const { slug, can } = useWorkspace();
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const period = usePeriod();
  const [find, setFind] = useState("");
  const act = useMutation({
    mutationFn: async (action: "close" | "reopen") => action === "close"
      ? unwrap(await api.POST("/api/v1/w/{workspace}/periods/{id}/close/", { params: { path: { workspace: slug, id } } }))
      : unwrap(await api.POST("/api/v1/w/{workspace}/periods/{id}/reopen/", { params: { path: { workspace: slug, id } } })),
    onSuccess: (pr) => toast.success(`${pr.name} is ${pr.status}`),
    onError: (e) => toast.error(e.message),
  });
  const q = useQuery({
    queryKey: ["period-summary", slug, id],
    queryFn: async () => unwrap(await api.GET("/api/v1/w/{workspace}/periods/{id}/summary/", { params: { path: { workspace: slug, id } } })),
  });
  if (q.isLoading) return <Spinner />;
  if (q.error) return <ErrorState error={q.error} />;
  const m = q.data!;
  const today = todayIso();
  const date = today >= m.start_date && today <= m.end_date ? today : m.start_date;  // new documents land in this month
  const open = m.status === "open";
  const w = (path: string) => `/w/${slug}/${path}`;
  const todo: { done: boolean; text: string; href?: string }[] = [
    ...m.drafts.map((d) => ({ done: false, text: `${d.label}${d.amount ? `, ${fmt(d.amount)}` : ""} (${fmtDate(d.date)})`, href: w(`${DRAFT_PATH[d.kind]}/${d.id}`) })),
    m.unmatched_lines
      ? { done: false, text: `${m.unmatched_lines} bank statement line${m.unmatched_lines === 1 ? "" : "s"} not matched`, href: w("banking/reconciliations") }
      : { done: true, text: "Bank statement lines matched" },
    ...(m.payroll ? [{ done: m.payroll === "paid", text: PAYROLL[m.payroll] ?? `Payroll: ${m.payroll}`, href: w("payroll") }] : []),
    ...(m.depreciation ? [{ done: m.depreciation === "done", text: m.depreciation === "done" ? "Depreciation run" : "Depreciation not run for this month", href: w("accounting/fixed-assets/depreciation") }] : []),
    ...(m.earlier_open.length ? [{ done: false, text: `Earlier months still open: ${m.earlier_open.join(", ")}`, href: w("accounting/years") }] : []),
  ];
  if (!m.drafts.length) todo.unshift({ done: true, text: "No drafts left in this month" });
  const needle = find.trim().toLowerCase();
  const docs = m.documents.filter((d) => !needle || `${d.description} ${d.reference} ${d.number} ${d.source}`.toLowerCase().includes(needle));
  const actions: [string, string, boolean][] = [
    ["Money in (other income)", `banking/income/new?date=${date}`, can("banking.receive") || can("banking.spend")],
    ["Money out (expense)", `banking/expenses/new?date=${date}`, can("banking.spend") || can("expenses.create")],
    ["Move money between accounts", `banking/transfers?form=new&date=${date}`, can("banking.transfer") || can("banking.spend")],
    ["New invoice", `sales/invoices/new?date=${date}`, can("invoices.create")],
    ["Record a customer payment", `sales/payments/new?date=${date}`, can("payments.create")],
    ["Enter a bill", `purchasing/bills/new?date=${date}`, can("bills.create")],
    ["Journal entry", `accounting/journals/new?date=${date}`, can("journals.create")],
  ];
  const year = period.years.find((y) => y.start_date <= m.start_date && y.end_date >= m.end_date);
  const openReport = (path: string) => {
    if (year) period.setPeriod({ yearId: year.id, month: m.start_date.slice(0, 7) });  // reports follow the header's period
    router.push(w(path));
  };

  return (
    <div className="w-full">
      <Link href={w("accounting/months")} className="text-sm text-stone-500 hover:underline">&larr; Months</Link>
      <PageHeader title={m.name} guide="financial-years"
        description={<>{fmtDate(m.start_date)} to {fmtDate(m.end_date)}, {m.fiscal_year_name}. <Badge tone={open ? "green" : "stone"}>{open ? "Open" : "Closed"}</Badge></>}
        actions={<ActionMenu actions={[
          ...actions.map(([label, href, allowed]) => ({ label, onClick: () => router.push(w(href)), hidden: !open || !allowed })),
          { label: "Reports for this month", onClick: () => document.getElementById("month-reports")?.scrollIntoView({ behavior: "smooth" }) },
          { label: "Revalue foreign-currency invoices and bills", onClick: () => router.push(w(`accounting/currencies?revalue=${m.end_date}`)), hidden: !open || !can("journals.create") },
          { label: `Close ${m.name}`, hidden: !open || !can("periods.manage"),
            onClick: () => void ask(`Close ${m.name}? Nothing can be recorded in it until it is reopened.`).then((ok) => ok && act.mutate("close")) },
          { label: `Reopen ${m.name}`, hidden: open || !can("periods.manage"), onClick: () => act.mutate("reopen") },
        ]} />} />
      {!open && <p className="mb-4 rounded-md bg-stone-100 px-3 py-2 text-sm text-stone-700">This month is closed, so nothing can be recorded in it. Reopen it on Financial years to make changes.</p>}
      {open && <p className="-mt-3 mb-4 text-xs text-stone-500">New documents from the menu are dated {fmtDate(date)}; change the date on the form if needed.</p>}

      <div className="mb-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-6">
        <Stat label="Income" value={fmt(m.income)} />
        <Stat label="Costs" value={fmt(m.expenses)} />
        <Stat label="Profit" value={fmt(m.profit)} bad={Number(m.profit) < 0} />
        <Stat label="Money in" value={fmt(m.money_in)} />
        <Stat label="Money out" value={fmt(m.money_out)} />
        <Stat label="Entries" value={String(m.entries)} />
      </div>
      {m.voided > 0 && (
        <p className="-mt-3 mb-6 text-sm text-stone-600">
          {m.voided} {m.voided === 1 ? "document" : "documents"} dated in this month {m.voided === 1 ? "was" : "were"} voided.{" "}
          <Link className="text-brand-700 hover:underline" href={`/w/${slug}/accounting/voided?from=${m.start_date}&to=${m.end_date}`}>See which</Link>
        </p>
      )}

      <h2 className="mb-2 text-sm font-semibold">Before closing</h2>
      <Card className="mb-6 divide-y divide-stone-100">
        {todo.map((t) => (
          <div key={t.text} className="flex items-center gap-2 px-4 py-2.5 text-sm">
            {t.done ? <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" /> : <CircleAlert className="h-4 w-4 shrink-0 text-amber-600" />}
            {t.href && !t.done ? <Link href={t.href} className="text-brand-700 hover:underline">{t.text}</Link> : <span className={t.done ? "text-stone-600" : ""}>{t.text}</span>}
          </div>
        ))}
      </Card>

      {can("reports.view") && (
        <section id="month-reports" className="mb-6 scroll-mt-20">
          <h2 className="mb-2 text-sm font-semibold">Reports for {m.name}</h2>
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {REPORTS.map(([label, path, hint]) => (
              <button key={path} type="button" onClick={() => openReport(path)}
                className="flex items-start gap-3 rounded-lg border border-stone-200 bg-white p-3 text-left hover:border-brand-300 hover:bg-stone-50">
                <BarChart3 className="mt-0.5 h-4 w-4 shrink-0 text-brand-700" />
                <span><span className="block text-sm font-medium text-stone-900">{label}</span><span className="block text-xs text-stone-500">{hint}</span></span>
              </button>
            ))}
          </div>
          <p className="mt-2 text-xs text-stone-500">Each opens with the period at the top set to {m.name}. Print or download from the report.</p>
        </section>
      )}

      <div className="mb-2 flex flex-wrap items-end justify-between gap-2">
        <h2 className="text-sm font-semibold">Everything recorded in {m.name}</h2>
        <Input className="max-w-xs" placeholder="Find a supplier, number, description" value={find} onChange={(e) => setFind(e.target.value)} />
      </div>
      <Card>
        {docs.length === 0 ? <EmptyState title={m.documents.length ? "Nothing matches" : "Nothing recorded in this month yet"} /> : (
          <Table head={["Date", "Document", "What", "Amount"]}>
            {docs.map((d) => {
              const l = sourceLink(slug, d);
              return (
                <tr key={d.entry_id} className="hover:bg-stone-50">
                  <Td className="whitespace-nowrap text-stone-600">{fmtDate(d.date)}</Td>
                  <Td><Link href={l?.href ?? w(`accounting/journals/${d.entry_id}`)} className="font-medium text-brand-700 hover:underline">{l?.label ?? (d.source === "manual" ? "Journal" : d.source.replace(/_/g, " "))}</Link>
                    <span className="block text-xs text-stone-500">{d.reference || d.number}</span></Td>
                  <Td className="max-w-md truncate">{d.description}</Td>
                  <Td className="text-right font-mono">{fmt(d.amount)}</Td>
                </tr>
              );
            })}
          </Table>
        )}
        {m.documents.length >= m.documents_limit && <p className="px-4 py-2 text-xs text-stone-500">Showing the latest {m.documents_limit}. The journal entries list has them all.</p>}
      </Card>
    </div>
  );
}

function Stat({ label, value, bad }: { label: string; value: string; bad?: boolean }) {
  return (
    <Card className="p-3">
      <p className="text-xs uppercase tracking-wide text-stone-500">{label}</p>
      <p className={`mt-1 font-mono text-base font-semibold ${bad ? "text-red-700" : "text-stone-900"}`}>{value}</p>
    </Card>
  );
}
