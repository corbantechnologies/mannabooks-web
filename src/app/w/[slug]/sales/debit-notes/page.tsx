"use client";

import { useQuery } from "@tanstack/react-query";
import { Plus } from "lucide-react";
import Link from "next/link";
import { useState } from "react";

import { ListFilters } from "@/components/doc-list";
import { Badge, Button, Card, EmptyState, ErrorState, PageHeader, Spinner, Table, Td } from "@/components/ui";
import { api, unwrap } from "@/lib/api/client";
import { INVOICE_STATUS } from "@/lib/api/sales";
import { fmt, fmtDate } from "@/lib/format";
import { useDateQuery } from "@/lib/period";
import { useWorkspace } from "@/lib/workspace";
import { Pager, usePage } from "@/components/pager";

type Status = keyof typeof INVOICE_STATUS;

export default function DebitNotesPage() {
  const { slug, can } = useWorkspace();
  const dates = useDateQuery("issue_date");
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("");
  const [listPage, setListPage] = usePage([dates,"invoices", slug, "debit_note", search, status]);
  const list = useQuery({
    queryKey: [dates,"invoices", slug, "debit_note", search, status, listPage],
    queryFn: async () => unwrap(await api.GET("/api/v1/w/{workspace}/invoices/", {
      params: { path: { workspace: slug }, query: { page: listPage, ...dates, kind: "debit_note", search: search || undefined, status: (status || undefined) as Status | undefined, page_size: 100 } },
    })),
  });
  const rows = list.data?.results ?? [];
  return (
    <div className="w-full">
      <PageHeader
        title="Debit notes"
        description="Charge a customer more against an invoice already issued: an undercharge, transport or extra work. They are paid like invoices."
        guide="debit-notes"
        actions={can("invoices.create") && <Link href={`/w/${slug}/sales/debit-notes/new`}><Button><Plus className="h-4 w-4" /> New debit note</Button></Link>}
      />
      <ListFilters dated count={{ path: "/api/v1/w/{workspace}/invoices/", query: { kind: "debit_note", search: search || undefined, status: (status || undefined) }, shown: list.data?.count }} search={search} setSearch={setSearch} status={status} setStatus={setStatus} statuses={Object.entries(INVOICE_STATUS).map(([k, v]) => [k, v.label])} />
      <Card>
        {list.isLoading ? <div className="px-4"><Spinner /></div> : list.error ? <div className="p-4"><ErrorState error={list.error} /></div> : rows.length === 0 ? (
          <EmptyState title="No debit notes found" />
        ) : (
          <><Table head={["Date", "Number", "Customer", "Original invoice", "Total", "Balance", "Status"]}>
            {rows.map((i) => (
              <tr key={i.id} className="hover:bg-stone-50">
                <Td className="whitespace-nowrap">{fmtDate(i.issue_date)}</Td>
                <Td><Link href={`/w/${slug}/sales/invoices/${i.id}`} className="font-mono text-xs font-medium hover:underline">{i.number || "Draft"}</Link></Td>
                <Td>{i.customer_name}</Td>
                <Td className="font-mono text-xs">{i.original_invoice_number}</Td>
                <Td className="text-right font-mono">{fmt(i.total)}</Td>
                <Td className="text-right font-mono">{fmt(i.balance_due)}</Td>
                <Td><Badge tone={INVOICE_STATUS[i.status].tone}>{INVOICE_STATUS[i.status].label}</Badge></Td>
              </tr>
            ))}
          </Table><Pager page={listPage} setPage={setListPage} count={list.data?.count} pageSize={100} /></>
        )}
      </Card>
    </div>
  );
}
