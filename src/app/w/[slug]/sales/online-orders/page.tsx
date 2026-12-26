"use client";

import { useQuery } from "@tanstack/react-query";
import Link from "next/link";
import { useState } from "react";

import { ActionMenu } from "@/components/action-menu";
import { ListFilters } from "@/components/doc-list";
import { Badge, Card, EmptyState, ErrorState, PageHeader, Spinner, Table, Td } from "@/components/ui";
import { api, unwrap } from "@/lib/api/client";
import { ONLINE_STATUS, PAYMENT_STATUS } from "@/lib/api/shop";
import { fmt, fmtDate } from "@/lib/format";
import { useWorkspace } from "@/lib/workspace";
import { Pager, usePage } from "@/components/pager";

export default function OnlineOrdersPage() {
  const { slug, context } = useWorkspace();
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("");
  const [listPage, setListPage] = usePage(["online-orders", slug, search, status]);
  const list = useQuery({
    queryKey: ["online-orders", slug, search, status, listPage],
    refetchInterval: 60000, // new orders show up without a reload
    queryFn: async () => unwrap(await api.GET("/api/v1/w/{workspace}/online-orders/", {
      params: { path: { workspace: slug }, query: { page: listPage, search: search || undefined, status: (status || undefined) as never, page_size: 100 } },
    })),
  });
  const rows = list.data?.results ?? [];
  const open = context.workspace.store_enabled;
  return (
    <div className="w-full">
      <PageHeader title="Online orders" guide="online-shop"
        description="Orders from your online shop. Confirm them, get them ready, then complete them to record the sale and take the stock out."
        actions={<ActionMenu label="Actions" primary actions={[
          { label: "See my shop", onClick: () => { window.open(`/shop/${slug}`, "_blank", "noopener"); }, hidden: !open },
          { label: "Promo codes", href: `/w/${slug}/sales/online-orders/promo-codes` },
          { label: "Shop settings", href: `/w/${slug}/settings?tab=shop` },
        ]} />} />
      {!open && <div className="mb-4 rounded-md border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">Your shop is closed. Switch it on in Settings and tick Sell online on the products to show.</div>}
      <ListFilters search={search} setSearch={setSearch} status={status} setStatus={setStatus} placeholder="Search number, name or phone"
        statuses={Object.entries(ONLINE_STATUS).map(([k, [l]]) => [k, l])} />
      <Card>
        {list.isLoading ? <div className="px-4"><Spinner /></div> : list.error ? <div className="p-4"><ErrorState error={list.error} /></div> : rows.length === 0 ? (
          <EmptyState title="No orders yet">Share your shop link on WhatsApp, Instagram or your website.</EmptyState>
        ) : (
          <><Table head={["Order", "Customer", "Collect or deliver", "Total", "Payment", "Status"]}>
            {rows.map((o) => (
              <tr key={o.id} className={`hover:bg-stone-50 ${o.status === "new" ? "font-semibold" : ""}`}>
                <Td><Link href={`/w/${slug}/sales/online-orders/${o.id}`} className="hover:underline">{o.number}</Link><div className="text-xs font-normal text-stone-500">{fmtDate(o.created_at)}</div></Td>
                <Td>{o.customer_name}<div className="text-xs font-normal text-stone-500">{o.phone}</div></Td>
                <Td className="font-normal text-stone-600">{o.fulfilment === "delivery" ? `Deliver: ${o.address}` : "Pickup"}</Td>
                <Td className="text-right font-mono">{fmt(o.total)}</Td>
                <Td><Badge tone={PAYMENT_STATUS[o.payment_status][1]}>{PAYMENT_STATUS[o.payment_status][0]}</Badge></Td>
                <Td><Badge tone={ONLINE_STATUS[o.status][1]}>{ONLINE_STATUS[o.status][0]}</Badge></Td>
              </tr>
            ))}
          </Table><Pager page={listPage} setPage={setListPage} count={list.data?.count} pageSize={100} /></>
        )}
      </Card>
    </div>
  );
}
