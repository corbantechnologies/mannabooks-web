"use client";

import { useQuery } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { useState } from "react";

import { InvoiceGroupForm } from "@/components/invoice-group-form";
import { Badge, Button, Card, EmptyState, ErrorState, Input, PageHeader, Select, Spinner, Table, Td } from "@/components/ui";
import { api, unwrap } from "@/lib/api/client";
import type { InvoiceGroup } from "@/lib/api/invoice-groups";
import { fmt } from "@/lib/format";
import { useWorkspace } from "@/lib/workspace";

/** Invoices that belong together for one customer: one total, one email, one payment. The invoices stay separate. */
export default function InvoiceGroupsPage() {
  const { slug, can } = useWorkspace();
  const router = useRouter();
  const [search, setSearch] = useState("");
  const [closed, setClosed] = useState("false");
  const [adding, setAdding] = useState(false);
  const q = useQuery({
    queryKey: ["invoice-groups", slug, search, closed],
    queryFn: async () => unwrap(await api.GET("/api/v1/w/{workspace}/invoice-groups/", {
      params: { path: { workspace: slug }, query: { search: search || undefined, ...(closed ? { is_closed: closed } : {}) } as never },
    })) as unknown as { results: InvoiceGroup[] },
  });
  const rows = q.data?.results ?? [];
  return (
    <div className="w-full">
      <PageHeader title="Invoice groups" guide="invoices"
        description="Put a customer's invoices for one job, LPO, month or stay together. You get one total, one email with every PDF, and one payment spread over them oldest first. Each invoice keeps its own number, eTIMS record and balance."
        actions={can("invoices.create") && <Button onClick={() => setAdding(true)}>New group</Button>} />
      <div className="mb-3 flex flex-wrap gap-3">
        <div className="w-full max-w-sm"><Input placeholder="Search group, reference or customer" value={search} onChange={(e) => setSearch(e.target.value)} /></div>
        <div className="w-44"><Select aria-label="Show" value={closed} onChange={(e) => setClosed(e.target.value)}><option value="false">Open</option><option value="true">Closed</option><option value="">All</option></Select></div>
      </div>
      <Card>
        {q.isLoading ? <div className="p-4"><Spinner /></div> : q.error ? <div className="p-4"><ErrorState error={q.error} /></div> : rows.length === 0 ? (
          <EmptyState title="No groups">Start one with New group, or from an invoice&apos;s Actions menu.</EmptyState>
        ) : (
          <Table head={["Group", "Customer", "Invoices", "Total", "Still to pay"]}>
            {rows.map((g) => (
              <tr key={g.id} className="cursor-pointer hover:bg-stone-50" onClick={() => router.push(`/w/${slug}/sales/invoice-groups/${g.id}`)}>
                <Td className="font-medium">{g.name}{g.is_closed && <> <Badge>Closed</Badge></>}{g.reference && <span className="block text-xs font-normal text-stone-500">{g.reference}</span>}</Td>
                <Td>{g.customer_name}</Td>
                <Td>{g.invoice_count}</Td>
                <Td className="whitespace-nowrap tabular-nums">{g.currency} {fmt(g.total ?? 0)}</Td>
                <Td className="whitespace-nowrap tabular-nums">{Number(g.balance_due ?? 0) > 0 ? <span className="font-medium">{fmt(g.balance_due)}</span> : <Badge tone="green">Paid</Badge>}</Td>
              </tr>
            ))}
          </Table>
        )}
      </Card>
      {adding && <InvoiceGroupForm onClose={() => setAdding(false)} onSaved={(g) => router.push(`/w/${slug}/sales/invoice-groups/${g.id}`)} />}
    </div>
  );
}
