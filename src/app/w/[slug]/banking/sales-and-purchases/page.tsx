"use client";

import { keepPreviousData, useQuery } from "@tanstack/react-query";
import Link from "next/link";
import { useEffect, useState } from "react";

import { ActionMenu } from "@/components/action-menu";
import { RangePicker, useRange } from "@/components/range-picker";
import { TaxBadge } from "@/components/tax-certified";
import { Card, EmptyState, ErrorState, Input, PageHeader, Select, Spinner, Table, Td } from "@/components/ui";
import { api, unwrap } from "@/lib/api/client";
import { fmt, fmtDate } from "@/lib/format";
import { useWorkspace } from "@/lib/workspace";

type Row = { type: string; label: string; side: "sales" | "purchases"; id: string; date: string; number: string; party: string; total: string; tax: string;
  owed: string; status: string; certified: boolean; certificate: string; link: string };
type Result = { from: string; to: string; kinds: string[]; rows: Row[]; truncated: boolean;
  totals: { sales: string; purchases: string; sales_tax: string; purchases_tax: string; customers_owe: string; owed_to_suppliers: string; difference: string; not_certified: number; count: number } };

const KINDS: [string, string][] = [["invoice", "Invoices"], ["receipt", "Cash sales"], ["credit_note", "Credit notes"], ["other_income", "Other income"],
  ["bill", "Bills"], ["expense", "Expenses"]];

/** What was sold and bought in a period, side by side: invoices, cash sales, credit notes and other income against bills and expenses. */
export default function SalesAndPurchasesPage() {
  const { slug, can, context } = useWorkspace();
  const period = useRange();
  const [side, setSide] = useState("");
  const [kind, setKind] = useState("");
  const [tax, setTax] = useState("");
  const [typed, setTyped] = useState("");
  const [search, setSearch] = useState("");
  useEffect(() => { const t = setTimeout(() => setSearch(typed.trim()), 350); return () => clearTimeout(t); }, [typed]);
  const query = { from: period.from, to: period.to, side: side || undefined, kind: kind || undefined, search: search || undefined, tax_certified: tax || undefined };
  const q = useQuery({
    queryKey: ["sales-and-purchases", slug, query],
    placeholderData: keepPreviousData,
    queryFn: async () => unwrap(await api.GET("/api/v1/w/{workspace}/reports/sales-and-purchases/", { params: { path: { workspace: slug }, query: query as never } })) as unknown as Result,
  });
  const cur = context.workspace.currency;
  const t = q.data?.totals;
  const add = [
    ...(can("invoices.create") ? [{ label: "New invoice", href: `/w/${slug}/sales/invoices/new` }] : []),
    ...(can("receipts.create") ? [{ label: "New cash sale", href: `/w/${slug}/sales/cash-sales/new` }] : []),
    ...(can("banking.receive") ? [{ label: "Receive other income", href: `/w/${slug}/banking/income/new` }, { label: "Other income in bulk", href: `/w/${slug}/banking/income/bulk` }] : []),
    ...(can("bills.create") ? [{ label: "Enter a bill", href: `/w/${slug}/purchasing/bills/new` }] : []),
    ...(can("banking.spend") ? [{ label: "Spend money (an expense)", href: `/w/${slug}/banking/expenses/new` }, { label: "Expenses in bulk", href: `/w/${slug}/banking/expenses/bulk` }] : []),
  ];
  return (
    <div className="w-full space-y-5">
      <PageHeader title="Sales and purchases" guide="banking"
        description={`What you sold and what you bought in ${period.label}, side by side: invoices, cash sales, credit notes and other income against bills and expenses. Money in and out shows the cash instead, including loans, payroll and transfers.`}
        actions={add.length > 0 && <ActionMenu primary label="Add" actions={add} />} />
      <div className="flex flex-wrap items-center gap-2">
        <RangePicker r={period} />
        <Select aria-label="Side" className="w-40" value={side} onChange={(e) => { setSide(e.target.value); setKind(""); }}>
          <option value="">Sales and purchases</option><option value="sales">Sales only</option><option value="purchases">Purchases only</option></Select>
        <Select aria-label="Kind" className="w-40" value={kind} onChange={(e) => setKind(e.target.value)}>
          <option value="">Every kind</option>{KINDS.filter(([k]) => !q.data || q.data.kinds.includes(k) || k === kind).map(([k, l]) => <option key={k} value={k}>{l}</option>)}</Select>
        <Select aria-label="Tax" className="w-48" value={tax} onChange={(e) => setTax(e.target.value)}>
          <option value="">Certified or not</option><option value="false">Not tax certified</option><option value="true">Tax certified</option></Select>
        <div className="w-full sm:w-64"><Input placeholder="Search number or name" value={typed} onChange={(e) => setTyped(e.target.value)} /></div>
      </div>
      {q.isLoading ? <Spinner /> : q.error || !q.data || !t ? <ErrorState error={q.error} /> : (
        <>
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            <Tile label="Sales" value={t.sales} note={`VAT on sales ${fmt(t.sales_tax)} · ${cur}`} tone="in" />
            <Tile label="Purchases" value={t.purchases} note={`VAT on purchases ${fmt(t.purchases_tax)} · ${cur}`} tone="out" />
            <Tile label="Sales less purchases" value={t.difference} note="Before payroll, depreciation and journals: see Profit and loss for the full picture" />
            <Tile label="Still owed" value={String(Number(t.customers_owe) - Number(t.owed_to_suppliers))} note={`Customers owe ${fmt(t.customers_owe)} · you owe suppliers ${fmt(t.owed_to_suppliers)}`} />
          </div>
          <Card>
            {q.data.rows.length === 0 ? <EmptyState title="Nothing sold or bought in this period" /> : (
              <Table head={["Date", "What", "Number", "Customer or supplier", "Sales", "Purchases", "Still owed", "Tax"]}>
                {q.data.rows.map((r) => (
                  <tr key={`${r.type}-${r.id}`} className="hover:bg-stone-50">
                    <Td className="whitespace-nowrap">{fmtDate(r.date)}</Td>
                    <Td className="whitespace-nowrap text-stone-600">{r.label}</Td>
                    <Td><Link className="font-mono text-xs font-medium hover:underline" href={`/w/${slug}/${r.link}`}>{r.number || "-"}</Link></Td>
                    <Td>{r.party || "-"}</Td>
                    <Td className="text-right font-mono text-emerald-700">{r.side === "sales" ? fmt(r.total) : ""}</Td>
                    <Td className="text-right font-mono text-red-700">{r.side === "purchases" ? fmt(r.total) : ""}</Td>
                    <Td className="text-right font-mono">{Number(r.owed) ? fmt(r.owed) : ""}</Td>
                    <Td><TaxBadge number={r.certificate} status={r.status} /></Td>
                  </tr>
                ))}
              </Table>
            )}
            <div className="flex flex-wrap gap-x-6 gap-y-1 border-t border-stone-100 px-4 py-2 text-xs text-stone-500">
              <span>{t.count} document{t.count === 1 ? "" : "s"}</span>
              {t.not_certified > 0 && <button type="button" className="text-amber-700 hover:underline" onClick={() => setTax("false")}>{t.not_certified} not tax certified</button>}
              <span>Amounts in {cur}; credit notes take away from sales.</span>
              {q.data.truncated && <span className="text-amber-700">Showing the latest 2,000. Choose a shorter period to see the rest.</span>}
            </div>
          </Card>
        </>
      )}
    </div>
  );
}

function Tile({ label, value, note, tone }: { label: string; value: string; note: string; tone?: "in" | "out" }) {
  return (
    <Card className="p-4">
      <p className="text-sm text-stone-500">{label}</p>
      <p className={`break-words text-xl tabular-nums sm:text-2xl ${tone === "in" ? "text-emerald-700" : tone === "out" ? "text-red-700" : Number(value) < 0 ? "text-red-600" : ""} font-semibold`}>{fmt(value)}</p>
      <p className="text-xs text-stone-500">{note}</p>
    </Card>
  );
}
