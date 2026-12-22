"use client";

import { useQuery } from "@tanstack/react-query";
import { Plus } from "lucide-react";
import Link from "next/link";
import { useState } from "react";

import { ListFilters } from "@/components/doc-list";
import { Badge, Button, Card, EmptyState, ErrorState, PageHeader, Spinner, Table, Td } from "@/components/ui";
import { api, unwrap } from "@/lib/api/client";
import { fmt, fmtDate } from "@/lib/format";
import { useDateQuery } from "@/lib/period";
import { TaxBadge } from "@/components/tax-certified";
import { useWorkspace } from "@/lib/workspace";
import { Pager, usePage } from "@/components/pager";

export default function CreditNotesPage() {
  const { slug, can } = useWorkspace();
  const dates = useDateQuery("issue_date");
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("");
  const [listPage, setListPage] = usePage([dates,"credit-notes", slug, search, status]);
  const list = useQuery({
    queryKey: [dates,"credit-notes", slug, search, status, listPage],
    queryFn: async () => unwrap(await api.GET("/api/v1/w/{workspace}/credit-notes/", {
      params: { path: { workspace: slug }, query: { page: listPage, ...dates, search: search || undefined, status: (["issued", "void"].includes(status) ? status : undefined) as "issued" | "void" | undefined, tax_certified: status === "not_certified" ? false : status === "certified" ? true : undefined, page_size: 100 } as never },
    })),
  });
  const rows = list.data?.results ?? [];
  return (
    <div className="w-full">
      <PageHeader
        title="Credit notes"
        description="Reduce what a customer owes for returned goods, overcharges or discounts given after the sale."
        guide="credit-notes"
        actions={can("creditnotes.create") && <Link href={`/w/${slug}/sales/credit-notes/new`}><Button><Plus className="h-4 w-4" /> New credit note</Button></Link>}
      />
      <ListFilters dated count={{ path: "/api/v1/w/{workspace}/credit-notes/", query: { search: search || undefined, status: (["issued", "void"].includes(status) ? status : undefined), tax_certified: status === "not_certified" ? false : status === "certified" ? true : undefined } as never, shown: list.data?.count }} search={search} setSearch={setSearch} status={status} setStatus={setStatus} statuses={[["issued", "Issued"], ["void", "Void"], ["not_certified", "Not tax certified (no eTIMS or ETR yet)"], ["certified", "Tax certified"]]} />
      <Card>
        {list.isLoading ? <div className="px-4"><Spinner /></div> : list.error ? <div className="p-4"><ErrorState error={list.error} /></div> : rows.length === 0 ? (
          <EmptyState title="No credit notes found" />
        ) : (
          <><Table head={["Date", "Number", "Customer", "Invoice", "Reason", "Total", "Tax", ""]}>
            {rows.map((c) => (
              <tr key={c.id} className="hover:bg-stone-50">
                <Td className="whitespace-nowrap">{fmtDate(c.issue_date)}</Td>
                <Td><Link href={`/w/${slug}/sales/credit-notes/${c.id}`} className="font-mono text-xs font-medium hover:underline">{c.number}</Link></Td>
                <Td>{c.customer_name}</Td>
                <Td className="font-mono text-xs">{c.invoice_number || "-"}</Td>
                <Td className="text-stone-600">{c.reason}</Td>
                <Td className="text-right font-mono">{fmt(c.total)}</Td>
                <Td><TaxBadge number={c.etims_cu_invoice_number} status={c.status} /></Td>
                <Td>{c.status === "void" && <Badge>Void</Badge>}</Td>
              </tr>
            ))}
          </Table><Pager page={listPage} setPage={setListPage} count={list.data?.count} pageSize={100} /></>
        )}
      </Card>
    </div>
  );
}
