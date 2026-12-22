"use client";

import { useQuery } from "@tanstack/react-query";
import Link from "next/link";

import { ActionMenu } from "@/components/action-menu";
import { useState } from "react";

import { ListFilters } from "@/components/doc-list";
import { Badge, Card, EmptyState, ErrorState, Input, PageHeader, Spinner, Table, Td } from "@/components/ui";
import { api, unwrap } from "@/lib/api/client";
import { POSTED_STATUS } from "@/lib/api/purchasing";
import { fmt, fmtDate } from "@/lib/format";
import { useDateQuery } from "@/lib/period";
import { useWorkspace } from "@/lib/workspace";
import { Pager, usePage } from "@/components/pager";

export default function SupplierPaymentsPage() {
  const { slug, can } = useWorkspace();
  const dates = useDateQuery("payment_date");
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("");
  const [listPage, setListPage] = usePage([dates,"supplier-payments", slug, search, status]);
  const list = useQuery({
    queryKey: [dates,"supplier-payments", slug, search, status, listPage],
    queryFn: async () => unwrap(await api.GET("/api/v1/w/{workspace}/supplier-payments/", {
      params: { path: { workspace: slug }, query: { page: listPage, ...dates, search: search || undefined, status: (status || undefined) as never, page_size: 100 } },
    })),
  });
  const rows = list.data?.results ?? [];
  void Badge; void fmt; void fmtDate; void ListFilters; void Input; void status; void setStatus;
  return (
    <div className="w-full">
      <PageHeader title="Supplier payments" description="Money paid to suppliers. Most are made from approved payment vouchers." guide="supplier-payments" actions={can("supplierpayments.create") && <ActionMenu label="Actions" primary actions={[
          { label: "Record payment", href: `/w/${slug}/purchasing/payments/new` },
          { label: "Record in bulk (money already paid)", href: `/w/${slug}/purchasing/payments/bulk` },
        ]} />} />
      <ListFilters dated count={{ path: "/api/v1/w/{workspace}/supplier-payments/", query: { search: search || undefined, status: (status || undefined) }, shown: list.data?.count }} search={search} setSearch={setSearch} status={status} setStatus={setStatus} statuses={Object.entries(POSTED_STATUS).map(([k, v]) => [k, v.label])} placeholder="Search number or supplier" />
      <Card>
        {list.isLoading ? <div className="px-4"><Spinner /></div> : list.error ? <div className="p-4"><ErrorState error={list.error} /></div> : rows.length === 0 ? (
          <EmptyState title="Nothing here yet" />
        ) : (
          <><Table head={["Date", "Number", "Supplier", "Reference", "Paid", "Withheld", ""]}>
            {rows.map((r) => (
              <tr key={r.id} className="hover:bg-stone-50">
                <Td className="whitespace-nowrap">{fmtDate(r.payment_date)}</Td>
                <Td><Link href={`/w/${slug}/purchasing/payments/${r.id}`} className="font-mono text-xs font-medium hover:underline">{r.number}</Link></Td>
                <Td>{r.supplier_name}</Td>
                <Td className="font-mono text-xs">{r.reference || "-"}</Td>
                <Td className="text-right font-mono">{fmt(r.amount)}</Td>
                <Td className="text-right font-mono">{Number(r.withholding_amount) ? fmt(r.withholding_amount) : ""}</Td>
                <Td>{r.status === "void" && <Badge tone={POSTED_STATUS.void.tone}>Void</Badge>}</Td>
              </tr>
            ))}
          </Table><Pager page={listPage} setPage={setListPage} count={list.data?.count} pageSize={100} /></>
        )}
      </Card>
    </div>
  );
}
