"use client";

import { useMutation, useQuery } from "@tanstack/react-query";
import Link from "next/link";
import { useState } from "react";
import toast from "react-hot-toast";

import { ActionMenu } from "@/components/action-menu";
import { Card, EmptyState, ErrorState, PageHeader, Select, Spinner, Table, Td } from "@/components/ui";
import { api, unwrap } from "@/lib/api/client";
import { downloadCsv, fmt } from "@/lib/format";
import { usePeriod } from "@/lib/period";
import { useWorkspace } from "@/lib/workspace";

type Row = { asset_id: string; number: string; name: string; class_label: string; rate: string; method: string; opening: string; additions: string; allowance: string;
  disposals: string; balancing: string; closing: string };
type Register = { fiscal_year: string; rows: Row[]; total_allowance: string; total_balancing: string; total: string };

/** KRA wear and tear: tax depreciation by class for a financial year, separate from book depreciation, ready for the income tax page. */
export default function AssetTaxPage() {
  const { slug, can } = useWorkspace();
  const period = usePeriod();
  const years = [...period.years].sort((a, b) => b.start_date.localeCompare(a.start_date));
  const [fy, setFy] = useState("");
  const q = { fiscal_year: fy || undefined };
  const reg = useQuery({
    queryKey: ["asset-tax", slug, fy],
    queryFn: async () => unwrap(await api.GET("/api/v1/w/{workspace}/fixed-assets/tax-register/", { params: { path: { workspace: slug }, query: q } })) as unknown as Register,
  });
  const use = useMutation({
    mutationFn: async () => unwrap(await api.POST("/api/v1/w/{workspace}/fixed-assets/tax-register/", { params: { path: { workspace: slug }, query: q } })),
    onSuccess: () => toast.success("Put on the income tax page as capital allowances"),
    onError: (e) => toast.error(e.message),
  });
  const r = reg.data;
  return (
    <div className="w-full">
      <Link href={`/w/${slug}/accounting/fixed-assets`} className="text-sm text-stone-500 hover:underline">&larr; Asset register</Link>
      <PageHeader title="KRA wear and tear" guide="fixed-assets"
        description="Tax depreciation (capital allowances) for each asset in the books, by its wear and tear class. KRA allows these in place of book depreciation. The classes and rates are in the asset settings; confirm them with your tax adviser."
        actions={<ActionMenu primary label="Actions" actions={[
          { label: "Use on the income tax page", onClick: () => use.mutate(), hidden: !can("tax.manage") || !r },
          { label: "Download (CSV)", onClick: () => r && downloadCsv(`wear-and-tear-${r.fiscal_year}.csv`, [["Number", "Asset", "Class", "Rate", "Opening tax value", "Additions", "Allowance", "Disposals", "Balancing", "Closing tax value"],
            ...r.rows.map((x) => [x.number, x.name, x.class_label, x.rate, x.opening, x.additions, x.allowance, x.disposals, x.balancing, x.closing])]) },
          { label: "Change the classes and rates", href: `/w/${slug}/accounting/fixed-assets/settings`, hidden: !can("fixedassets.manage") },
        ]} />} />
      <div className="mb-4 w-64"><Select aria-label="Financial year" value={fy} onChange={(e) => setFy(e.target.value)}><option value="">The current financial year</option>
        {years.map((y) => <option key={y.id} value={y.id}>{y.name}</option>)}</Select></div>
      {reg.isLoading ? <Spinner /> : reg.error ? <ErrorState error={reg.error} /> : !r?.rows.length ? <Card><EmptyState title="No assets in the books for this year" /></Card> : (
        <>
          <div className="mb-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            <Card className="p-4"><p className="text-sm text-stone-500">Wear and tear allowance</p><p className="break-words text-xl font-semibold tabular-nums sm:text-2xl">{fmt(r.total_allowance)}</p></Card>
            <Card className="p-4"><p className="text-sm text-stone-500">Balancing deductions less charges</p><p className="break-words text-xl font-semibold tabular-nums sm:text-2xl">{fmt(r.total_balancing)}</p>
              <p className="text-xs text-stone-500">On assets sold or scrapped in the year</p></Card>
            <Card className="p-4"><p className="text-sm text-stone-500">Total capital allowances</p><p className="break-words text-xl font-semibold tabular-nums sm:text-2xl">{fmt(r.total)}</p>
              <p className="text-xs text-stone-500">{r.fiscal_year}</p></Card>
          </div>
          <Card>
            <Table head={["Asset", "Class", "Opening tax value", "Additions", "Allowance", "Disposals", "Balancing", "Closing"]}>
              {r.rows.map((x) => (
                <tr key={x.asset_id}>
                  <Td><Link className="font-medium hover:underline" href={`/w/${slug}/accounting/fixed-assets/${x.asset_id}`}>{x.number} {x.name}</Link></Td>
                  <Td className="text-xs">{x.class_label}, {x.rate}% {x.method === "straight_line" ? "of cost" : "of what is left"}</Td>
                  <Td className="text-right font-mono">{fmt(x.opening)}</Td><Td className="text-right font-mono">{fmt(x.additions)}</Td>
                  <Td className="text-right font-mono font-medium">{fmt(x.allowance)}</Td><Td className="text-right font-mono">{fmt(x.disposals)}</Td>
                  <Td className="text-right font-mono">{fmt(x.balancing)}</Td><Td className="text-right font-mono">{fmt(x.closing)}</Td>
                </tr>
              ))}
            </Table>
          </Card>
          <p className="mt-3 text-xs text-stone-500">Assets owned before MannaBooks use the tax value at the start you entered on each asset; without one, they are counted at cost in their first year here.</p>
        </>
      )}
    </div>
  );
}
