"use client";

import { useQuery } from "@tanstack/react-query";
import Link from "next/link";

import { ActionMenu } from "@/components/action-menu";
import { useState } from "react";

import { ListFilters } from "@/components/doc-list";
import { Badge, Card, EmptyState, ErrorState, PageHeader, Spinner, Table, Td } from "@/components/ui";
import { api, unwrap } from "@/lib/api/client";
import { METHODS } from "@/lib/api/sales";
import { fmt, fmtDate } from "@/lib/format";
import { useDateQuery } from "@/lib/period";
import { useWorkspace } from "@/lib/workspace";
import { Pager, usePage } from "@/components/pager";

export default function PaymentsPage() {
  const { slug, can } = useWorkspace();
  const dates = useDateQuery("payment_date");
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("");
  const [listPage, setListPage] = usePage([dates,"payments", slug, search, status]);
  const list = useQuery({
    queryKey: [dates,"payments", slug, search, status, listPage],
    queryFn: async () => unwrap(await api.GET("/api/v1/w/{workspace}/payments/", {
      params: { path: { workspace: slug }, query: { page: listPage, ...dates, search: search || undefined, status: (status || undefined) as "posted" | "void" | undefined, page_size: 100 } },
    })),
  });
  const rows = list.data?.results ?? [];
  return (
    <div className="w-full">
      <PageHeader
        title="Customer payments"
        description="Money received against invoices. Each payment is applied to one or more invoices; anything left over stays as the customer's credit."
        guide="payments"
        actions={can("payments.create") && <ActionMenu label="Actions" primary actions={[
          { label: "Record payment", href: `/w/${slug}/sales/payments/new` },
          { label: "Record in bulk (money already received)", href: `/w/${slug}/sales/payments/bulk` },
        ]} />}
      />
      <ListFilters dated count={{ path: "/api/v1/w/{workspace}/payments/", query: { search: search || undefined, status: (status || undefined) }, shown: list.data?.count }} search={search} setSearch={setSearch} status={status} setStatus={setStatus} statuses={[["posted", "Posted"], ["void", "Void"]]} placeholder="Search number, M-Pesa code or customer" />
      <Card>
        {list.isLoading ? <div className="px-4"><Spinner /></div> : list.error ? <div className="p-4"><ErrorState error={list.error} /></div> : rows.length === 0 ? (
          <EmptyState title="No payments found" />
        ) : (
          <><Table head={["Date", "Number", "Customer", "Method", "Reference", "Amount", "Unapplied", ""]}>
            {rows.map((p) => (
              <tr key={p.id} className="hover:bg-stone-50">
                <Td className="whitespace-nowrap">{fmtDate(p.payment_date)}</Td>
                <Td><Link href={`/w/${slug}/sales/payments/${p.id}`} className="font-mono text-xs font-medium hover:underline">{p.number}</Link></Td>
                <Td>{p.customer_name}</Td>
                <Td>{METHODS.find((m) => m.value === p.method)?.label}</Td>
                <Td className="font-mono text-xs">{p.reference || "-"}</Td>
                <Td className="text-right font-mono">{fmt(p.amount)}</Td>
                <Td className="text-right font-mono">{Number(p.unallocated_amount) ? fmt(p.unallocated_amount) : ""}</Td>
                <Td>{p.status === "void" && <Badge>Void</Badge>}</Td>
              </tr>
            ))}
          </Table><Pager page={listPage} setPage={setListPage} count={list.data?.count} pageSize={100} /></>
        )}
      </Card>
    </div>
  );
}
