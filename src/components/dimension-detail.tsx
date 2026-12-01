"use client";

import { useQuery } from "@tanstack/react-query";
import clsx from "clsx";
import Link from "next/link";
import { useState } from "react";

import { ActionMenu } from "@/components/action-menu";
import { Card, EmptyState, ErrorState, Field, Input, PageHeader, Spinner, Table, Td } from "@/components/ui";
import { api, unwrap } from "@/lib/api/client";
import { downloadCsv, fmt, fmtDate } from "@/lib/format";
import { sourceLink } from "@/lib/source-links";
import { useWorkspace } from "@/lib/workspace";

/**
 * One cost centre or revenue stream: income, costs and profit for a period, month by month, its budgets, and every
 * document tagged with it, each opening the invoice, bill or expense it came from.
 */
export function DimensionDetail({ kind, id }: { kind: "cost_center" | "revenue_stream"; id: string }) {
  const { slug } = useWorkspace();
  const year = new Date().getFullYear();
  const [range, setRange] = useState({ from: `${year}-01-01`, to: new Date().toISOString().slice(0, 10) });
  const listPath = kind === "cost_center" ? "accounting/cost-centres" : "accounting/revenue-streams";
  const record = useQuery({
    queryKey: [kind, slug, id],
    queryFn: async () => kind === "cost_center"
      ? unwrap(await api.GET("/api/v1/w/{workspace}/cost-centers/{id}/", { params: { path: { workspace: slug, id } } }))
      : unwrap(await api.GET("/api/v1/w/{workspace}/revenue-streams/{id}/", { params: { path: { workspace: slug, id } } })),
  });
  const q = useQuery({
    queryKey: [kind, "summary", slug, id, range.from, range.to],
    queryFn: async () => kind === "cost_center"
      ? unwrap(await api.GET("/api/v1/w/{workspace}/cost-centers/{id}/summary/", { params: { path: { workspace: slug, id }, query: { from: range.from, to: range.to } } }))
      : unwrap(await api.GET("/api/v1/w/{workspace}/revenue-streams/{id}/summary/", { params: { path: { workspace: slug, id }, query: { from: range.from, to: range.to } } })),
  });
  if (record.isLoading) return <Spinner />;
  if (record.error || !record.data) return <ErrorState error={record.error} />;
  const r = record.data as { code?: string; name: string; description?: string; is_active?: boolean };
  const d = q.data;
  const label = kind === "cost_center" ? "Cost centres" : "Revenue streams";
  const download = () => d && downloadCsv(`${r.name} ${range.from} to ${range.to}.csv`, [
    ["Date", "Document", "Reference", "Description", "Income", "Costs"],
    ...d.documents.map((x) => [x.date, x.number, x.reference, x.description, Number(x.income).toFixed(2), Number(x.costs).toFixed(2)]),
  ]);
  return (
    <div className="w-full">
      <Link href={`/w/${slug}/${listPath}`} className="text-sm text-stone-500 hover:underline">&larr; {label}</Link>
      <PageHeader title={`${r.code ? `${r.code} ` : ""}${r.name}`} guide="cost-centres" description={r.description || undefined}
        actions={<ActionMenu actions={[
          { label: "Download its documents (CSV)", onClick: download },
          { label: "Profit and loss side by side", href: `/w/${slug}/accounting/reports/by-department?dimension=${kind}` },
          { label: `All ${label.toLowerCase()}`, href: `/w/${slug}/${listPath}` },
        ]} />} />
      <div className="mb-4 flex flex-wrap items-end gap-3">
        <Field label="From"><Input type="date" value={range.from} onChange={(e) => setRange({ ...range, from: e.target.value })} /></Field>
        <Field label="To"><Input type="date" value={range.to} onChange={(e) => setRange({ ...range, to: e.target.value })} /></Field>
      </div>
      {q.isLoading ? <Spinner /> : q.error || !d ? <ErrorState error={q.error} /> : (
        <>
          <div className="mb-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            <Stat label="Income" value={fmt(d.income)} />
            <Stat label="Costs" value={fmt(d.costs)} />
            <Stat label="Profit" value={fmt(d.profit)} bad={Number(d.profit) < 0} />
            <Stat label="Margin" value={d.margin_percent != null ? `${Number(d.margin_percent).toFixed(0)}%` : "-"} />
          </div>
          {d.months.length > 0 && (
            <Card className="mb-4">
              <h2 className="border-b border-stone-100 px-4 py-2 text-sm font-semibold">Month by month</h2>
              <Table head={["Month", "Income", "Costs", "Profit"]}>
                {d.months.map((m) => (
                  <tr key={m.month}>
                    <Td>{new Date(`${m.month}T00:00:00`).toLocaleDateString(undefined, { month: "long", year: "numeric" })}</Td>
                    <Td className="text-right font-mono">{fmt(m.income)}</Td>
                    <Td className="text-right font-mono">{fmt(m.costs)}</Td>
                    <Td className={clsx("text-right font-mono", Number(m.profit) < 0 && "text-red-700")}>{fmt(m.profit)}</Td>
                  </tr>
                ))}
              </Table>
            </Card>
          )}
          {(d.budgets ?? []).length > 0 && (
            <Card className="mb-4 p-4">
              <h2 className="mb-2 text-sm font-semibold">Budgets</h2>
              <ul className="space-y-1 text-sm">
                {d.budgets!.map((b) => <li key={b.id}><Link className="text-brand-700 hover:underline" href={`/w/${slug}/accounting/budgets/${b.id}`}>{b.name}</Link> <span className="text-stone-500">· {b.status}</span></li>)}
              </ul>
            </Card>
          )}
          <Card>
            <h2 className="border-b border-stone-100 px-4 py-2 text-sm font-semibold">Documents tagged with it</h2>
            {d.documents.length === 0 ? <EmptyState title="Nothing tagged in this period">Pick it in the Cost centre or Revenue stream box on invoices, bills and expenses.</EmptyState> : (
              <Table head={["Date", "Document", "What", "Income", "Costs"]}>
                {d.documents.map((x) => {
                  const l = sourceLink(slug, x);
                  return (
                    <tr key={x.entry_id} className="hover:bg-stone-50">
                      <Td className="whitespace-nowrap text-stone-600">{fmtDate(x.date)}</Td>
                      <Td><Link href={l?.href ?? `/w/${slug}/accounting/journals/${x.entry_id}`} className="font-medium text-brand-700 hover:underline">{l?.label ?? "Journal"}</Link>
                        <span className="block text-xs text-stone-500">{x.reference || x.number}</span></Td>
                      <Td className="max-w-md truncate">{x.description}</Td>
                      <Td className="text-right font-mono">{Number(x.income) ? fmt(x.income) : ""}</Td>
                      <Td className="text-right font-mono">{Number(x.costs) ? fmt(x.costs) : ""}</Td>
                    </tr>
                  );
                })}
              </Table>
            )}
          </Card>
        </>
      )}
    </div>
  );
}

function Stat({ label, value, bad }: { label: string; value: string; bad?: boolean }) {
  return (
    <Card className="p-3">
      <p className="text-xs text-stone-500">{label}</p>
      <p className={clsx("break-words font-mono text-xl tabular-nums", bad && "text-red-700")}>{value}</p>
    </Card>
  );
}
