"use client";

import { useQuery } from "@tanstack/react-query";
import Link from "next/link";
import { useState } from "react";

import { ActionMenu } from "@/components/action-menu";
import { ListFilters } from "@/components/doc-list";
import { Pager, usePage } from "@/components/pager";
import { Badge, Card, EmptyState, ErrorState, PageHeader, Spinner, Table, Td } from "@/components/ui";
import { api, unwrap } from "@/lib/api/client";
import { fmtQty } from "@/lib/api/manufacturing";
import { MO_STATUS } from "@/lib/api/purchasing";
import { fmt, fmtDate } from "@/lib/format";
import { useWorkspace } from "@/lib/workspace";

export default function ProductionPage() {
  const { slug, can } = useWorkspace();
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("");
  const [listPage, setListPage] = usePage(["production-orders", slug, search, status]);
  const list = useQuery({
    queryKey: ["production-orders", slug, search, status, listPage],
    queryFn: async () => unwrap(await api.GET("/api/v1/w/{workspace}/production-orders/", {
      params: { path: { workspace: slug }, query: { page: listPage, search: search || undefined, status: (status || undefined) as never, page_size: 100 } },
    })),
  });
  const rows = list.data?.results ?? [];
  const base = `/w/${slug}/manufacturing`;
  return (
    <div className="w-full">
      <PageHeader title="Production" description="Making products from their recipes. Completing an order uses up the ingredients and adds what came out at its cost." guide="manufacturing"
        actions={<ActionMenu primary label="Actions" actions={[
          { label: "New production order", href: `${base}/production/new`, hidden: !can("manufacturing.manage") },
          { label: "What to buy", href: `${base}/needs` },
          { label: "Production against plan", href: `/w/${slug}/reports/production_against_plan` },
          { label: "Ingredients used against recipes", href: `/w/${slug}/reports/ingredient_use` },
          { label: "Production by product", href: `/w/${slug}/reports/production_by_product` },
          { label: "Production settings", href: `${base}/settings` },
        ]} />} />
      <ListFilters search={search} setSearch={setSearch} status={status} setStatus={setStatus} statuses={Object.entries(MO_STATUS).map(([k, v]) => [k, v.label])} placeholder="Search number or product" />
      <Card>
        {list.isLoading ? <div className="px-4"><Spinner /></div> : list.error ? <div className="p-4"><ErrorState error={list.error} /></div> : rows.length === 0 ? (
          <EmptyState title={search || status ? "Nothing matches that" : "Nothing produced yet"} />
        ) : (
          <><Table head={["Date", "Number", "Product", "Planned", "Made", "Cost of one", "Status"]}>
            {rows.map((r) => (
              <tr key={r.id} className="hover:bg-stone-50">
                <Td className="whitespace-nowrap">{fmtDate(r.production_date)}</Td>
                <Td><Link href={`${base}/production/${r.id}`} className="font-mono text-xs font-medium hover:underline">{r.number}</Link></Td>
                <Td>{r.product_name}</Td>
                <Td className="text-right font-mono">{fmtQty(r.quantity)}</Td>
                <Td className={`text-right font-mono ${r.quantity_made != null && Number(r.quantity_made) < Number(r.quantity) ? "text-amber-700" : ""}`}>{r.quantity_made != null ? fmtQty(r.quantity_made) : ""}</Td>
                <Td className="text-right font-mono">{r.status === "completed" ? fmt(r.unit_cost) : ""}</Td>
                <Td><Badge tone={MO_STATUS[r.status ?? "planned"].tone}>{MO_STATUS[r.status ?? "planned"].label}</Badge></Td>
              </tr>
            ))}
          </Table><Pager page={listPage} setPage={setListPage} count={list.data?.count} pageSize={100} /></>
        )}
      </Card>
    </div>
  );
}
