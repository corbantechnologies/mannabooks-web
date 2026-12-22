"use client";

import { useMutation, useQuery } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { useState } from "react";

import { ActionMenu } from "@/components/action-menu";
import { Badge, Button, Card, EmptyState, ErrorState, Field, FormError, Input, Modal, PageHeader, Select, Spinner, Table, Td } from "@/components/ui";
import { api, unwrap } from "@/lib/api/client";
import { useProducts } from "@/lib/api/sales";
import { fmtDate } from "@/lib/format";
import { useWorkspace, wsPath } from "@/lib/workspace";
import { Pager, usePage } from "@/components/pager";

export const RFQ_TONE: Record<string, "stone" | "blue" | "amber" | "green" | "red"> = { draft: "stone", open: "blue", closed: "amber", awarded: "green", cancelled: "red" };

/** Requests for quotation: what you need, sent to approved suppliers, who bid; the best bid becomes a purchase order. */
export default function RfqsPage() {
  const { slug, can } = useWorkspace();
  const router = useRouter();
  const [adding, setAdding] = useState(false);
  const [listPage, setListPage] = usePage([slug]);
  const q = useQuery({ queryKey: ["rfqs", slug, listPage], queryFn: async () => unwrap(await api.GET("/api/v1/w/{workspace}/sourcing/rfqs/", { params: { path: { workspace: slug }, query: { page: listPage } as never } })) });
  const rows = q.data?.results ?? [];
  return (
    <div className="w-full">
      <PageHeader title="Requests for quotation" guide="sourcing"
        description="Ask your approved suppliers for a price: each gets a private link to bid. Compare the bids side by side and award one; it becomes a draft purchase order."
        actions={<ActionMenu actions={[
          { label: "New request for quotation", onClick: () => setAdding(true), hidden: !can("suppliers.manage") },
          { label: "Approved suppliers", href: `/w/${slug}/purchasing/approved-suppliers` },
        ]} />} />
      <Card>
        {q.isLoading ? <div className="p-4"><Spinner /></div> : q.error ? <div className="p-4"><ErrorState error={q.error} /></div> : rows.length === 0 ? (
          <EmptyState title="No requests yet">Start one with New request for quotation.</EmptyState>
        ) : (
          <Table head={["Number", "What", "Quantity", "Bids close", "Bids", "Status"]}>
            {rows.map((r) => (
              <tr key={r.id} className="cursor-pointer hover:bg-stone-50" onClick={() => router.push(`/w/${slug}/purchasing/rfqs/${r.id}`)}>
                <Td className="font-mono text-xs">{r.number}</Td>
                <Td className="font-medium">{r.title}{r.product_name && <span className="block text-xs font-normal text-stone-500">{r.product_name}</span>}</Td>
                <Td>{Number(r.quantity)} {r.unit}</Td>
                <Td className="whitespace-nowrap">{r.closes_on ? fmtDate(r.closes_on) : "-"}</Td>
                <Td>{r.bids.length} of {r.invites.length}</Td>
                <Td><Badge tone={RFQ_TONE[r.status ?? "draft"]}>{r.status_label}</Badge></Td>
              </tr>
            ))}
          </Table>
        )}
      <Pager page={listPage} setPage={setListPage} count={q.data?.count} pageSize={50} /></Card>
      {adding && <NewRfq onClose={() => setAdding(false)} />}
    </div>
  );
}

function NewRfq({ onClose }: { onClose: () => void }) {
  const { slug } = useWorkspace();
  const router = useRouter();
  const products = useProducts(slug);
  const [f, setF] = useState({ title: "", product_id: "", quantity: "1", unit: "", needed_by: "", closes_on: "" });
  const save = useMutation({
    mutationFn: async () => unwrap(await api.POST("/api/v1/w/{workspace}/sourcing/rfqs/", { ...wsPath(slug), body: {
      ...f, product_id: f.product_id || null, needed_by: f.needed_by || null, closes_on: f.closes_on || null } as never })),
    onSuccess: (r) => router.push(`/w/${slug}/purchasing/rfqs/${r.id}`),
  });
  return (
    <Modal open title="New request for quotation" onClose={onClose}>
      <form className="space-y-3" onSubmit={(e) => { e.preventDefault(); save.mutate(); }}>
        <Field label="Product" hint="Its approved suppliers are invited"><Select value={f.product_id} onChange={(e) => {
          const p = (products.data?.results ?? []).find((x) => x.id === e.target.value);
          setF({ ...f, product_id: e.target.value, title: f.title || p?.name || "" });
        }}><option value="">Not a product in the list</option>{(products.data?.results ?? []).map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</Select></Field>
        <Field label="What you need"><Input required value={f.title} onChange={(e) => setF({ ...f, title: e.target.value })} placeholder="e.g. Sugar, 50kg bags" /></Field>
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Quantity"><Input type="number" inputMode="decimal" min="0.001" step="any" required value={f.quantity} onChange={(e) => setF({ ...f, quantity: e.target.value })} /></Field>
          <Field label="Unit"><Input value={f.unit} onChange={(e) => setF({ ...f, unit: e.target.value })} placeholder="bags" /></Field>
          <Field label="Needed by"><Input type="date" value={f.needed_by} onChange={(e) => setF({ ...f, needed_by: e.target.value })} /></Field>
          <Field label="Bids close"><Input type="date" value={f.closes_on} onChange={(e) => setF({ ...f, closes_on: e.target.value })} /></Field>
        </div>
        <FormError error={save.error} />
        <div className="flex justify-end gap-2"><Button type="button" variant="secondary" onClick={onClose}>Cancel</Button><Button type="submit" loading={save.isPending}>Create</Button></div>
      </form>
    </Modal>
  );
}
