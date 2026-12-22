"use client";

import { useQuery } from "@tanstack/react-query";
import Link from "next/link";
import { useState } from "react";

import { ListFilters, PeriodShown } from "@/components/doc-list";
import { ActionMenu } from "@/components/action-menu";
import { Badge, Card, EmptyState, ErrorState, Input, PageHeader, Select, Spinner, Table, Td } from "@/components/ui";
import { api, unwrap } from "@/lib/api/client";
import { fmt, fmtDate } from "@/lib/format";
import { useDateQuery } from "@/lib/period";
import { TaxBadge } from "@/components/tax-certified";
import { useWorkspace } from "@/lib/workspace";
import { Pager, usePage } from "@/components/pager";

export default function OtherIncomePage() {
  const { slug, can } = useWorkspace();
  const dates = useDateQuery("income_date");
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("");
  const [listPage, setListPage] = usePage([dates,"other-income", slug, search, status]);
  const list = useQuery({
    queryKey: [dates,"other-income", slug, search, status, listPage],
    queryFn: async () => unwrap(await api.GET("/api/v1/w/{workspace}/other-income/", {
      params: { path: { workspace: slug }, query: { page: listPage, ...dates, search: search || undefined, tax_certified: status === "not_certified" ? false : status === "certified" ? true : undefined, page_size: 100 } as never },
    })),
  });
  const rows = list.data?.results ?? [];
  void ListFilters;
  return (
    <div className="w-full">
      <PageHeader title="Other income" description="Money received that isn't a sale: interest, rent received, commission, grants, refunds." guide="other-income" actions={can("banking.receive") && <ActionMenu label="Actions" primary actions={[
        { label: "Receive money", href: `/w/${slug}/banking/income/new` },
        { label: "Record in bulk", href: `/w/${slug}/banking/income/bulk` },
      ]} />} />
      <div className="mb-4 flex flex-wrap items-center gap-3"><div className="w-full max-w-sm"><Input placeholder="Search payer or reference" value={search} onChange={(e) => setSearch(e.target.value)} /></div><div className="w-56"><Select aria-label="Tax" value={status} onChange={(e) => setStatus(e.target.value)}>
        <option value="">Certified or not</option><option value="not_certified">Not tax certified</option><option value="certified">Tax certified</option></Select></div>
        <PeriodShown count={{ path: "/api/v1/w/{workspace}/other-income/", query: { search: search || undefined, tax_certified: status === "not_certified" ? false : status === "certified" ? true : undefined } as never, shown: list.data?.count }} /></div>
      <Card>
        {list.isLoading ? <div className="px-4"><Spinner /></div> : list.error ? <div className="p-4"><ErrorState error={list.error} /></div> : rows.length === 0 ? (
          <EmptyState title="Nothing here yet" />
        ) : (
          <><Table head={["Date", "Number", "From", "Into", "Amount", "Tax", ""]}>
            {rows.map((r) => (
              <tr key={r.id} className="hover:bg-stone-50">
                <Td className="whitespace-nowrap">{fmtDate(r.income_date)}</Td>
                <Td><Link href={`/w/${slug}/banking/income/${r.id}`} className="font-mono text-xs font-medium hover:underline">{r.number}</Link></Td>
                <Td>{r.payer || "-"}</Td>
                <Td>{r.received_into_name}</Td>
                <Td className="text-right font-mono">{fmt(r.total)}</Td>
                <Td><TaxBadge number={r.etims_number} status={r.status} /></Td>
                <Td>{r.status === "void" && <Badge>Void</Badge>}</Td>
              </tr>
            ))}
          </Table><Pager page={listPage} setPage={setListPage} count={list.data?.count} pageSize={100} /></>
        )}
      </Card>
    </div>
  );
}
