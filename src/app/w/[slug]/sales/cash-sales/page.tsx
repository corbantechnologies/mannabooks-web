"use client";

import { useQuery } from "@tanstack/react-query";
import { Plus } from "lucide-react";
import Link from "next/link";
import { useState } from "react";

import { ListFilters } from "@/components/doc-list";
import { Badge, Button, Card, EmptyState, ErrorState, PageHeader, Spinner, Table, Td } from "@/components/ui";
import { api, unwrap } from "@/lib/api/client";
import { METHODS } from "@/lib/api/sales";
import { fmt, fmtDate } from "@/lib/format";
import { useDateQuery } from "@/lib/period";
import { TaxBadge } from "@/components/tax-certified";
import { useWorkspace } from "@/lib/workspace";
import { Pager, usePage } from "@/components/pager";

export default function CashSalesPage() {
  const { slug, can } = useWorkspace();
  const dates = useDateQuery("issue_date");
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("");
  const [listPage, setListPage] = usePage([dates,"receipts", slug, search, status]);
  const list = useQuery({
    queryKey: [dates,"receipts", slug, search, status, listPage],
    queryFn: async () => unwrap(await api.GET("/api/v1/w/{workspace}/receipts/", {
      params: { path: { workspace: slug }, query: { page: listPage, ...dates, search: search || undefined, status: (["issued", "void"].includes(status) ? status : undefined) as "issued" | "void" | undefined, tax_certified: status === "not_certified" ? false : status === "certified" ? true : undefined, page_size: 100 } as never },
    })),
  });
  const rows = list.data?.results ?? [];
  return (
    <div className="w-full">
      <PageHeader
        title="Cash sales"
        description="Sales paid on the spot by cash, M-Pesa or card. Each is posted straight to the account the money went into."
        guide="cash-sales"
        actions={can("receipts.create") && <Link href={`/w/${slug}/sales/cash-sales/new`}><Button><Plus className="h-4 w-4" /> New cash sale</Button></Link>}
      />
      <ListFilters dated count={{ path: "/api/v1/w/{workspace}/receipts/", query: { search: search || undefined, status: (["issued", "void"].includes(status) ? status : undefined), tax_certified: status === "not_certified" ? false : status === "certified" ? true : undefined } as never, shown: list.data?.count }} search={search} setSearch={setSearch} status={status} setStatus={setStatus} statuses={[["issued", "Issued"], ["void", "Void"], ["not_certified", "Not tax certified (no eTIMS or ETR yet)"], ["certified", "Tax certified"]]} placeholder="Search number, customer or M-Pesa code" />
      <Card>
        {list.isLoading ? <div className="px-4"><Spinner /></div> : list.error ? <div className="p-4"><ErrorState error={list.error} /></div> : rows.length === 0 ? (
          <EmptyState title="No cash sales found" />
        ) : (
          <><Table head={["Date", "Number", "Customer", "Paid by", "Total", "Tax", ""]}>
            {rows.map((r) => (
              <tr key={r.id} className="hover:bg-stone-50">
                <Td className="whitespace-nowrap">{fmtDate(r.issue_date)}</Td>
                <Td><Link href={`/w/${slug}/sales/cash-sales/${r.id}`} className="font-mono text-xs font-medium hover:underline">{r.number}</Link></Td>
                <Td>{r.customer_name || "Walk-in"}</Td>
                <Td>{METHODS.find((m) => m.value === r.method)?.label} {r.payment_reference && <span className="font-mono text-xs">{r.payment_reference}</span>}</Td>
                <Td className="text-right font-mono">{fmt(r.total)}</Td>
                <Td><TaxBadge number={r.etims_cu_invoice_number} status={r.status} /></Td>
                <Td>{r.status === "void" && <Badge>Void</Badge>}</Td>
              </tr>
            ))}
          </Table><Pager page={listPage} setPage={setListPage} count={list.data?.count} pageSize={100} /></>
        )}
      </Card>
    </div>
  );
}
