"use client";

import { useQuery } from "@tanstack/react-query";
import { Plus } from "lucide-react";
import Link from "next/link";
import { useState } from "react";

import { ListFilters } from "@/components/doc-list";
import { Badge, Button, Card, EmptyState, ErrorState, Input, PageHeader, Spinner, Table, Td } from "@/components/ui";
import { api, unwrap } from "@/lib/api/client";
import { BILL_STATUS } from "@/lib/api/purchasing";
import { fmt, fmtDate } from "@/lib/format";
import { useDateQuery } from "@/lib/period";
import { TaxBadge } from "@/components/tax-certified";
import { useWorkspace } from "@/lib/workspace";
import { Pager, usePage } from "@/components/pager";

const PSEUDO = ["", "details", "not_certified", "certified"];  // filters that aren't a status

export default function BillsPage() {
  const { slug, can } = useWorkspace();
  const dates = useDateQuery("bill_date");
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("");
  const [listPage, setListPage] = usePage([dates,"bills", slug, search, status]);
  const list = useQuery({
    queryKey: [dates,"bills", slug, search, status, listPage],
    queryFn: async () => unwrap(await api.GET("/api/v1/w/{workspace}/bills/", {
      params: { path: { workspace: slug }, query: { page: listPage, ...dates, search: search || undefined, status: (!PSEUDO.includes(status) ? status || undefined : undefined) as never,
        needs_details: status === "details" ? true : undefined, tax_certified: status === "not_certified" ? false : status === "certified" ? true : undefined, page_size: 100 } },
    })),
  });
  const rows = list.data?.results ?? [];
  void Badge; void fmt; void fmtDate; void ListFilters; void Input; void status; void setStatus;
  return (
    <div className="w-full">
      <PageHeader title="Bills" description="Supplier invoices: what you owe. Posting a bill records the payable and the input VAT you can claim." guide="bills" actions={can("bills.create") && <Link href={`/w/${slug}/purchasing/bills/new`}><Button><Plus className="h-4 w-4" /> Enter bill</Button></Link>} />
      <ListFilters dated count={{ path: "/api/v1/w/{workspace}/bills/", query: { search: search || undefined, status: (!PSEUDO.includes(status) ? status || undefined : undefined), needs_details: status === "details" ? true : undefined, tax_certified: status === "not_certified" ? false : status === "certified" ? true : undefined } as never, shown: list.data?.count }} search={search} setSearch={setSearch} status={status} setStatus={setStatus} statuses={[...Object.entries(BILL_STATUS).map(([k, v]) => [k, v.label] as [string, string]), ["details", "Details to add (recorded in bulk)"] as [string, string], ["not_certified", "Not tax certified (no eTIMS or ETR yet)"] as [string, string], ["certified", "Tax certified"] as [string, string]]} placeholder="Search supplier or invoice number" />
      <Card>
        {list.isLoading ? <div className="px-4"><Spinner /></div> : list.error ? <div className="p-4"><ErrorState error={list.error} /></div> : rows.length === 0 ? (
          <EmptyState title="Nothing here yet" />
        ) : (
          <><Table head={["Date", "Supplier", "Their invoice", "Due", "Total", "Balance", "Status", "Tax"]}>
            {rows.map((r) => (
              <tr key={r.id} className="hover:bg-stone-50">
                <Td className="whitespace-nowrap">{fmtDate(r.bill_date)}</Td>
                <Td>{r.supplier_name}</Td>
                <Td><Link href={`/w/${slug}/purchasing/bills/${r.id}`} className="font-mono text-xs font-medium hover:underline">{r.supplier_invoice_number || "Draft"}</Link></Td>
                <Td className={r.is_overdue ? "font-medium text-red-600" : ""}>{fmtDate(r.due_date)}</Td>
                <Td className="text-right font-mono">{fmt(r.total)}</Td>
                <Td className="text-right font-mono">{fmt(r.balance_due)}</Td>
                <Td><Badge tone={BILL_STATUS[r.status ?? "draft"].tone}>{BILL_STATUS[r.status ?? "draft"].label}</Badge></Td>
                <Td><TaxBadge number={r.supplier_etims_number} status={r.status} /></Td>
              </tr>
            ))}
          </Table><Pager page={listPage} setPage={setListPage} count={list.data?.count} pageSize={100} /></>
        )}
      </Card>
    </div>
  );
}
