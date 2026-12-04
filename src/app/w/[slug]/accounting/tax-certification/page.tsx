"use client";

import { useQuery } from "@tanstack/react-query";
import Link from "next/link";
import { useState } from "react";

import { Card, EmptyState, ErrorState, Field, Input, PageHeader, Spinner, Table, Td } from "@/components/ui";
import { api, unwrap } from "@/lib/api/client";
import { fmt, fmtDate } from "@/lib/format";
import { useWorkspace } from "@/lib/workspace";

type Row = { type: string; label: string; id: string; number: string; date: string; party: string; total: string; vat: string; link: string };
type Report = {
  from: string; to: string; sales: Row[]; purchases: Row[]; suppliers: { party: string; count: number; total: string; vat: string }[];
  totals: { sales: Side; purchases: Side; vat_unclaimed: string };
};
type Side = { documents: number; not_certified: number; certified_percent: number | null };

/** Which sales still need their eTIMS or ETR, and which suppliers to chase for theirs, before tax time. */
export default function TaxCertificationPage() {
  const { slug } = useWorkspace();
  const year = new Date().getFullYear();
  const [from, setFrom] = useState(`${year}-01-01`);
  const [to, setTo] = useState(new Date().toISOString().slice(0, 10));
  const q = useQuery({
    queryKey: ["tax-cert-report", slug, from, to],
    queryFn: async () => unwrap(await api.GET("/api/v1/w/{workspace}/tax-certified/report/", { params: { path: { workspace: slug }, query: { from, to } as never } })) as unknown as Report,
  });
  const r = q.data;
  const tile = (label: string, s?: Side) => (
    <Card className="p-4"><p className="text-xs text-stone-500">{label}</p>
      <p className="break-words text-xl tabular-nums sm:text-2xl">{s ? (s.certified_percent === null ? "-" : `${s.certified_percent}%`) : "-"}</p>
      <p className="text-xs text-stone-500">{s ? `${s.documents - s.not_certified} of ${s.documents} certified · ${s.not_certified} to follow up` : ""}</p></Card>
  );
  const table = (rows: Row[], partyLabel: string) => rows.length === 0 ? <EmptyState title="All certified" /> : (
    <Table head={["Date", "Document", partyLabel, "Total", "VAT"]}>
      {rows.map((x) => (
        <tr key={`${x.type}-${x.id}`}>
          <Td className="whitespace-nowrap">{fmtDate(x.date)}</Td>
          <Td><Link href={`/w/${slug}/${x.link}`} className="font-mono text-xs font-medium text-brand-700 hover:underline">{x.label} {x.number || ""}</Link></Td>
          <Td>{x.party || "-"}</Td>
          <Td className="text-right font-mono">{fmt(x.total)}</Td>
          <Td className="text-right font-mono">{Number(x.vat) ? fmt(x.vat) : "-"}</Td>
        </tr>
      ))}
    </Table>
  );
  return (
    <div className="w-full space-y-4">
      <PageHeader title="Tax certification" guide="tax-certification"
        description="Every sale should have its eTIMS invoice or ETR receipt, and every purchase the supplier's, so the VAT can be claimed and the books match KRA. This lists what is still missing, to follow up before filing." />
      <div className="flex flex-wrap gap-3">
        <Field label="From"><Input type="date" className="w-44" value={from} onChange={(e) => setFrom(e.target.value)} /></Field>
        <Field label="To"><Input type="date" className="w-44" value={to} onChange={(e) => setTo(e.target.value)} /></Field>
      </div>
      {q.isLoading ? <Spinner /> : q.error || !r ? <ErrorState error={q.error} /> : (
        <>
          <div className="grid gap-3 sm:grid-cols-3">
            {tile("Sales certified", r.totals.sales)}
            {tile("Purchases certified", r.totals.purchases)}
            <Card className="p-4"><p className="text-xs text-stone-500">VAT you can&apos;t claim yet</p><p className="break-words text-xl tabular-nums sm:text-2xl">{fmt(r.totals.vat_unclaimed)}</p>
              <p className="text-xs text-stone-500">on purchases with no eTIMS from the supplier</p></Card>
          </div>
          {r.suppliers.length > 0 && (
            <Card>
              <h2 className="border-b border-stone-200 px-4 py-2.5 text-sm font-semibold">Suppliers to chase</h2>
              <Table head={["Supplier", "Documents", "Total", "VAT waiting"]}>
                {r.suppliers.map((s) => (
                  <tr key={s.party}><Td className="font-medium">{s.party}</Td><Td>{s.count}</Td><Td className="text-right font-mono">{fmt(s.total)}</Td><Td className="text-right font-mono">{fmt(s.vat)}</Td></tr>
                ))}
              </Table>
            </Card>
          )}
          <Card><h2 className="border-b border-stone-200 px-4 py-2.5 text-sm font-semibold">Sales without eTIMS or ETR ({r.sales.length})</h2>{table(r.sales, "Customer")}</Card>
          <Card><h2 className="border-b border-stone-200 px-4 py-2.5 text-sm font-semibold">Purchases without the supplier&apos;s eTIMS or ETR ({r.purchases.length})</h2>{table(r.purchases, "Supplier or payee")}</Card>
        </>
      )}
    </div>
  );
}
