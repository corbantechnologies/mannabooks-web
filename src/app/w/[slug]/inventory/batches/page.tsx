"use client";

import { useQuery } from "@tanstack/react-query";
import Link from "next/link";
import { useState } from "react";

import { Pager, usePage } from "@/components/pager";
import { Badge, Card, EmptyState, ErrorState, Input, PageHeader, Select, Spinner, Table, Td } from "@/components/ui";
import { api, unwrap } from "@/lib/api/client";
import { fmtDate, todayIso } from "@/lib/format";
import { useWorkspace } from "@/lib/workspace";

/** Every batch and what is left of it, the earliest expiry first. */
export default function BatchesPage() {
  const { slug } = useWorkspace();
  const [search, setSearch] = useState("");
  const [show, setShow] = useState("left");
  const [page, setPage] = usePage(["stock-batches", slug, search, show]);
  const q = useQuery({
    queryKey: ["stock-batches", slug, search, show, page],
    queryFn: async () => unwrap(await api.GET("/api/v1/w/{workspace}/stock/batches/", { params: { path: { workspace: slug },
      query: { page, page_size: 100, search: search || undefined, left: show === "all" ? undefined : "true", within: show === "left" || show === "all" ? undefined : show } as never } })),
  });
  const rows = q.data?.results ?? [];
  const today = todayIso();
  return (
    <div className="w-full">
      <Link href={`/w/${slug}/inventory`} className="text-sm text-stone-500 hover:underline">&larr; Stock</Link>
      <PageHeader title="Batches and expiry dates" guide="batches-and-bins" description="The earliest expiry comes first, and is sold first." />
      <div className="mb-4 flex flex-wrap gap-2">
        <div className="w-64"><Input type="search" placeholder="Batch or product" value={search} onChange={(e) => setSearch(e.target.value)} /></div>
        <div className="w-52"><Select aria-label="Show" value={show} onChange={(e) => setShow(e.target.value)}><option value="left">With stock left</option><option value="0">Expired or expiring today</option><option value="30">Expiring within 30 days</option><option value="90">Expiring within 90 days</option><option value="all">All, finished ones too</option></Select></div>
      </div>
      <Card>
        {q.isLoading ? <div className="px-4"><Spinner /></div> : q.error ? <div className="p-4"><ErrorState error={q.error} /></div> : rows.length === 0 ? <EmptyState title="No batches here">A batch is made when you receive or produce something kept in batches.</EmptyState> : <>
          <Table head={["Product", "Batch", "Expires", "Left", ""]}>
            {rows.map((b) => (
              <tr key={b.id}>
                <Td><Link className="font-medium hover:underline" href={`/w/${slug}/inventory/products/${b.product_id}`}>{b.product_name}</Link></Td>
                <Td><Link className="text-brand-700 hover:underline" href={`/w/${slug}/inventory/batches/${b.id}`}>{b.number}</Link></Td>
                <Td className="whitespace-nowrap">{b.expires_on ? fmtDate(b.expires_on) : "No date"}</Td>
                <Td className="whitespace-nowrap text-right font-mono">{Number(b.quantity)} {b.unit}</Td>
                <Td>{b.expires_on && b.expires_on < today && Number(b.quantity) > 0 && <Badge tone="red">Expired</Badge>}</Td>
              </tr>
            ))}
          </Table><Pager page={page} setPage={setPage} count={q.data?.count} pageSize={100} /></>}
      </Card>
    </div>
  );
}
