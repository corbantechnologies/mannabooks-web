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
import { fmt } from "@/lib/format";
import { useWorkspace } from "@/lib/workspace";

export default function RecipesPage() {
  const { slug, can } = useWorkspace();
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("active");
  const [listPage, setListPage] = usePage(["boms", slug, search, status]);
  const list = useQuery({
    queryKey: ["boms", slug, search, status, listPage],
    queryFn: async () => unwrap(await api.GET("/api/v1/w/{workspace}/bills-of-materials/", {
      params: { path: { workspace: slug }, query: { page: listPage, search: search || undefined, page_size: 100, is_active: status ? status === "active" : undefined } },
    })),
  });
  const rows = list.data?.results ?? [];
  const base = `/w/${slug}/manufacturing`;
  return (
    <div className="w-full">
      <PageHeader title="Recipes (bills of materials)" description="What goes into each product you make, e.g. 10 blocks from 1 bag of cement and 3 bags of sand, and what one costs." guide="manufacturing"
        actions={<ActionMenu primary label="Actions" actions={[
          { label: "New recipe", href: `${base}/recipes/new`, hidden: !can("manufacturing.manage") },
          { label: "Costs and margins report", href: `/w/${slug}/reports/recipe_margins` },
          { label: "Production", href: `${base}/production` },
          { label: "Production settings", href: `${base}/settings` },
        ]} />} />
      <ListFilters search={search} setSearch={setSearch} status={status} setStatus={setStatus} statuses={[["active", "Active"], ["inactive", "Inactive"]]} placeholder="Search product" />
      <Card>
        {list.isLoading ? <div className="px-4"><Spinner /></div> : list.error ? <div className="p-4"><ErrorState error={list.error} /></div> : rows.length === 0 ? (
          <EmptyState title={search ? "No recipe matches that" : "No recipes yet"}>{!search && "Add one for each thing you make: its ingredients, labour and overheads."}</EmptyState>
        ) : (
          <><Table head={["Product", "Makes", "Ingredients", "Cost of one", "Margin", "Price for your margin", ""]}>
            {rows.map((r) => {
              const c = r.costing, up = Number(c.cost_change_percent ?? 0);
              return (
                <tr key={r.id} className="hover:bg-stone-50">
                  <Td><Link href={`${base}/recipes/${r.id}`} className="font-medium hover:underline">{r.product_name}</Link>{r.name && <span className="block text-xs text-stone-500">{r.name}</span>}</Td>
                  <Td className="whitespace-nowrap text-right font-mono">{fmtQty(r.output_quantity)} {r.product_unit}</Td>
                  <Td className="min-w-56 text-stone-600">{r.lines.map((l) => `${fmtQty(l.quantity)} ${l.unit} ${l.component_name}`).join(", ")}</Td>
                  <Td className="text-right font-mono">{fmt(c.unit_cost)}{Math.abs(up) >= 1 && <span className={`block text-xs ${up > 0 ? "text-amber-700" : "text-emerald-700"}`}>{up > 0 ? "+" : ""}{up}%</span>}</Td>
                  <Td className={`text-right font-mono ${c.margin != null && Number(c.margin) < 0 ? "text-red-700" : c.is_low ? "text-amber-700" : ""}`}>{c.margin_percent != null ? `${Number(c.margin_percent)}%` : "-"}</Td>
                  <Td className="text-right font-mono">{c.target_price != null ? fmt(c.target_price) : "-"}</Td>
                  <Td>{!r.is_active && <Badge>Inactive</Badge>}{r.made_to_order && <Badge tone="green">Made when sold</Badge>}</Td>
                </tr>
              );
            })}
          </Table><Pager page={listPage} setPage={setListPage} count={list.data?.count} pageSize={100} /></>
        )}
      </Card>
    </div>
  );
}
