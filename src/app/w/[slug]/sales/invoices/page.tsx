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
import { TaxBadge } from "@/components/tax-certified";
import { useWorkspace } from "@/lib/workspace";
import { Pager, usePage } from "@/components/pager";

type Status = keyof typeof INVOICE_STATUS;

const PSEUDO = ["", "details", "not_certified", "certified"];  // filters that aren't a status

export default function InvoicesPage() {
  const { slug, can } = useWorkspace();
  const dates = useDateQuery("issue_date");
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("");
  const [listPage, setListPage] = usePage([dates,"invoices", slug, search, status]);
  const list = useQuery({
    queryKey: [dates,"invoices", slug, search, status, listPage],
    queryFn: async () => unwrap(await api.GET("/api/v1/w/{workspace}/invoices/", {
      params: { path: { workspace: slug }, query: { page: listPage, ...dates, kind: "invoice", search: search || undefined, status: (!PSEUDO.includes(status) ? status || undefined : undefined) as Status | undefined,
        needs_details: status === "details" ? true : undefined, tax_certified: status === "not_certified" ? false : status === "certified" ? true : undefined, page_size: 100 } },
    })),
  });
  const rows = list.data?.results ?? [];

  return (
    <div className="w-full">
      <PageHeader
        title="Invoices"
        description="Sales on credit. Drafts can be changed; issuing numbers the invoice, posts it to the books and sends it to KRA eTIMS when signing is on."
        guide="invoices"
        actions={can("invoices.create") && <Link href={`/w/${slug}/sales/invoices/new`}><Button><Plus className="h-4 w-4" /> New invoice</Button></Link>}
      />
      <ListFilters dated count={{ path: "/api/v1/w/{workspace}/invoices/", query: { kind: "invoice", search: search || undefined, status: (!PSEUDO.includes(status) ? status || undefined : undefined), needs_details: status === "details" ? true : undefined, tax_certified: status === "not_certified" ? false : status === "certified" ? true : undefined } as never, shown: list.data?.count }} search={search} setSearch={setSearch} status={status} setStatus={setStatus} statuses={[...Object.entries(INVOICE_STATUS).map(([k, v]) => [k, v.label] as [string, string]), ["details", "Details to add (recorded in bulk)"] as [string, string], ["not_certified", "Not tax certified (no eTIMS or ETR yet)"] as [string, string], ["certified", "Tax certified"] as [string, string]]} />
      <Card>
        {list.isLoading ? <div className="px-4"><Spinner /></div> : list.error ? <div className="p-4"><ErrorState error={list.error} /></div> : rows.length === 0 ? (
          <EmptyState title="No invoices found" />
        ) : (
          <><Table head={["Date", "Number", "Customer", "Due", "Total", "Balance", "Status", "Tax"]}>
            {rows.map((i) => (
              <tr key={i.id} className="hover:bg-stone-50">
                <Td className="whitespace-nowrap">{fmtDate(i.issue_date)}</Td>
                <Td><Link href={`/w/${slug}/sales/invoices/${i.id}`} className="font-mono text-xs font-medium hover:underline">{i.number || "Draft"}</Link></Td>
                <Td>{i.customer_name}</Td>
                <Td className={`whitespace-nowrap ${i.is_overdue ? "font-medium text-red-600" : ""}`}>{fmtDate(i.due_date)}</Td>
                <Td className="text-right font-mono">{fmt(i.total)}</Td>
                <Td className="text-right font-mono">{fmt(i.balance_due)}</Td>
                <Td>
                  <Badge tone={INVOICE_STATUS[i.status].tone}>{INVOICE_STATUS[i.status].label}</Badge>
                  {i.is_overdue && <span className="ml-1"><Badge tone="red">Overdue</Badge></span>}
                </Td>
                <Td><TaxBadge number={i.etims_cu_invoice_number} status={i.status} /></Td>
              </tr>
            ))}
          </Table><Pager page={listPage} setPage={setListPage} count={list.data?.count} pageSize={100} /></>
        )}
      </Card>
    </div>
  );
}
