"use client";

import { useQuery } from "@tanstack/react-query";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";

import { Badge, Card, EmptyState, ErrorState, PageHeader, Select, Spinner, Table, Td } from "@/components/ui";
import { api, unwrap } from "@/lib/api/client";
import { fmtDate } from "@/lib/format";
import { useWorkspace } from "@/lib/workspace";
import { Pager, usePage } from "@/components/pager";

/** Businesses asking to supply you, from the public apply page. */
export default function SupplierApplicationsPage() {
  const { slug } = useWorkspace();
  const router = useRouter();
  const [status, setStatus] = useState("new");
  const [listPage, setListPage] = usePage(["supplier-applications", slug, status]);
  const q = useQuery({
    queryKey: ["supplier-applications", slug, status, listPage],
    queryFn: async () => unwrap(await api.GET("/api/v1/w/{workspace}/sourcing/applications/", { params: { path: { workspace: slug }, query: { page: listPage, ...(status ? { status } : {}) } as never } })),
  });
  const rows = q.data?.results ?? [];
  return (
    <div className="w-full">
      <Link href={`/w/${slug}/purchasing/approved-suppliers`} className="text-sm text-stone-500 hover:underline">&larr; Approved suppliers</Link>
      <PageHeader title="Supplier applications" guide="sourcing" description="Businesses asking to supply you. Approving one adds them as a supplier and puts each product they offered under review." />
      <div className="mb-3 w-56"><Select aria-label="Show" value={status} onChange={(e) => setStatus(e.target.value)}>
        <option value="new">New</option><option value="approved">Approved</option><option value="rejected">Not approved</option><option value="">All</option></Select></div>
      <Card>
        {q.isLoading ? <div className="p-4"><Spinner /></div> : q.error ? <div className="p-4"><ErrorState error={q.error} /></div> : rows.length === 0 ? (
          <EmptyState title="No applications">Turn on applications under Approved suppliers, then share the apply link.</EmptyState>
        ) : (
          <><Table head={["Company", "Contact", "Products", "Received", "Status"]}>
            {rows.map((a) => (
              <tr key={a.id} className="cursor-pointer hover:bg-stone-50" onClick={() => router.push(`/w/${slug}/purchasing/supplier-applications/${a.id}`)}>
                <Td className="font-medium">{a.company}{a.kra_pin && <span className="block text-xs font-normal text-stone-500">KRA PIN {a.kra_pin}</span>}</Td>
                <Td className="text-sm">{a.contact_name}<span className="block text-xs text-stone-500">{[a.email, a.phone].filter(Boolean).join(" · ")}</span></Td>
                <Td className="text-sm">{(a.products as { name: string }[]).map((p) => p.name).join(", ") || a.other_products || "-"}</Td>
                <Td className="whitespace-nowrap">{fmtDate(a.created_at)}</Td>
                <Td><Badge tone={a.status === "approved" ? "green" : a.status === "rejected" ? "stone" : "amber"}>{a.status_label}</Badge></Td>
              </tr>
            ))}
          </Table><Pager page={listPage} setPage={setListPage} count={q.data?.count} pageSize={50} /></>
        )}
      </Card>
    </div>
  );
}
