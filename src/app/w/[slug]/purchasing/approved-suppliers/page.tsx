"use client";

import { useMutation, useQuery } from "@tanstack/react-query";
import { useState } from "react";
import toast from "react-hot-toast";

import { ActionMenu } from "@/components/action-menu";
import { ask } from "@/components/confirm";
import { Badge, Button, Card, EmptyState, ErrorState, Field, FormError, Input, Modal, PageHeader, Select, Spinner, Table, Td } from "@/components/ui";
import { api, unwrap } from "@/lib/api/client";
import { useSuppliers } from "@/lib/api/purchasing";
import { useProducts } from "@/lib/api/sales";
import type { components } from "@/lib/api/schema";
import { fmt, fmtDate } from "@/lib/format";
import { useWorkspace, wsPath } from "@/lib/workspace";

type Row = components["schemas"]["ApprovedSupplier"];
const STATUSES = [["approved", "Approved"], ["review", "Under review"], ["applied", "Applied"], ["suspended", "Suspended"], ["rejected", "Rejected"]] as const;
const TONE: Record<string, "green" | "amber" | "blue" | "red" | "stone"> = { approved: "green", review: "amber", applied: "blue", suspended: "red", rejected: "stone" };

/** Which suppliers may supply which product: one product can have many, each approved, under review or suspended. */
export default function ApprovedSuppliersPage() {
  const { slug, can } = useWorkspace();
  const manage = can("suppliers.manage");
  const [product, setProduct] = useState("");
  const [editing, setEditing] = useState<Row | "new" | null>(null);
  const [settings, setSettings] = useState(false);
  const products = useProducts(slug);
  const list = useQuery({
    queryKey: ["approved-suppliers", slug, product],
    queryFn: async () => unwrap(await api.GET("/api/v1/w/{workspace}/sourcing/approved/", { params: { path: { workspace: slug }, query: { ...(product ? { product } : {}) } as never } })),
  });
  const rows = list.data ?? [];
  const byProduct = new Map<string, Row[]>();
  for (const r of rows) byProduct.set(r.product_name, [...(byProduct.get(r.product_name) ?? []), r]);
  return (
    <div className="w-full">
      <PageHeader title="Approved suppliers" guide="sourcing"
        description="Which suppliers may supply each product. A product can have several, each approved, under review or suspended, with their price and lead time. Requests for quotation go to the approved ones."
        actions={<ActionMenu actions={[
          { label: "Approve a supplier for a product", onClick: () => setEditing("new"), hidden: !manage },
          { label: "Supplier applications", href: `/w/${slug}/purchasing/supplier-applications` },
          { label: "Requests for quotation", href: `/w/${slug}/purchasing/rfqs` },
          { label: "Supplier documents", href: `/w/${slug}/purchasing/supplier-documents` },
          { label: "Supplier scorecard", href: `/w/${slug}/purchasing/supplier-scorecard` },
          { label: "Settings and the apply link", onClick: () => setSettings(true), hidden: !manage },
        ]} />} />
      <div className="mb-3 max-w-sm">
        <Select aria-label="Product" value={product} onChange={(e) => setProduct(e.target.value)}>
          <option value="">Every product</option>{(products.data?.results ?? []).map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
        </Select>
      </div>
      <Card>
        {list.isLoading ? <div className="p-4"><Spinner /></div> : list.error ? <div className="p-4"><ErrorState error={list.error} /></div> : rows.length === 0 ? (
          <EmptyState title="No approved suppliers yet">Approve a supplier for a product, or open supplier applications and share the apply link.</EmptyState>
        ) : (
          <Table head={["Product", "Supplier", "Status", "Price", "Lead time", "Review by", ""]}>
            {[...byProduct.entries()].map(([name, rs]) => rs.map((r, i) => (
              <tr key={r.id} className="hover:bg-stone-50">
                <Td className="font-medium">{i === 0 ? name : ""}</Td>
                <Td>{r.supplier_name}{r.is_preferred && <span className="ml-2"><Badge tone="green">Preferred</Badge></span>}</Td>
                <Td><Badge tone={TONE[r.status ?? "review"]}>{r.status_label}</Badge></Td>
                <Td className="text-right font-mono">{r.price != null ? fmt(r.price) : "-"}</Td>
                <Td>{r.lead_time_days != null ? `${r.lead_time_days} days` : "-"}</Td>
                <Td className="whitespace-nowrap">{r.valid_until ? fmtDate(r.valid_until) : "-"}</Td>
                <Td className="text-right">{manage && <Button variant="ghost" onClick={() => setEditing(r)}>Change</Button>}</Td>
              </tr>
            )))}
          </Table>
        )}
      </Card>
      {editing && <ApprovalForm row={editing === "new" ? null : editing} onClose={() => setEditing(null)} />}
      {settings && <SourcingSettings onClose={() => setSettings(false)} />}
    </div>
  );
}

function ApprovalForm({ row, onClose }: { row: Row | null; onClose: () => void }) {
  const { slug } = useWorkspace();
  const products = useProducts(slug);
  const suppliers = useSuppliers(slug);
  const [f, setF] = useState({ product_id: row?.product_id ?? "", supplier_id: row?.supplier_id ?? "", status: row?.status ?? "approved",
    price: row?.price ?? "", lead_time_days: row?.lead_time_days != null ? String(row.lead_time_days) : "", is_preferred: row?.is_preferred ?? false });
  const save = useMutation({
    mutationFn: async () => {
      const body = { ...f, price: f.price || null, lead_time_days: f.lead_time_days || null } as never;
      return row
        ? unwrap(await api.PATCH("/api/v1/w/{workspace}/sourcing/approved/{id}/", { params: { path: { workspace: slug, id: row.id } }, body }))
        : unwrap(await api.POST("/api/v1/w/{workspace}/sourcing/approved/", { ...wsPath(slug), body }));
    },
    onSuccess: () => { toast.success("Saved"); onClose(); },
  });
  const remove = useMutation({
    mutationFn: async () => unwrap(await api.DELETE("/api/v1/w/{workspace}/sourcing/approved/{id}/", { params: { path: { workspace: slug, id: row!.id } } })),
    onSuccess: () => { toast.success("Removed"); onClose(); },
  });
  return (
    <Modal open title={row ? `${row.supplier_name}: ${row.product_name}` : "Approve a supplier for a product"} onClose={onClose}>
      <form className="space-y-3" onSubmit={(e) => { e.preventDefault(); save.mutate(); }}>
        {!row && <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Product"><Select required value={f.product_id} onChange={(e) => setF({ ...f, product_id: e.target.value })}>
            <option value="">Choose</option>{(products.data?.results ?? []).map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</Select></Field>
          <Field label="Supplier"><Select required value={f.supplier_id} onChange={(e) => setF({ ...f, supplier_id: e.target.value })}>
            <option value="">Choose</option>{(suppliers.data?.results ?? []).map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</Select></Field>
        </div>}
        <div className="grid gap-3 sm:grid-cols-3">
          <Field label="Status"><Select value={f.status} onChange={(e) => setF({ ...f, status: e.target.value as typeof f.status })}>{STATUSES.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</Select></Field>
          <Field label="Price a unit"><Input type="number" inputMode="decimal" min="0" step="any" value={f.price} onChange={(e) => setF({ ...f, price: e.target.value })} /></Field>
          <Field label="Lead time (days)"><Input type="number" inputMode="numeric" min="0" value={f.lead_time_days} onChange={(e) => setF({ ...f, lead_time_days: e.target.value })} /></Field>
        </div>
        <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={f.is_preferred} onChange={(e) => setF({ ...f, is_preferred: e.target.checked })} /> Preferred supplier for this product</label>
        <FormError error={save.error ?? remove.error} />
        <div className="flex justify-between gap-2">
          {row ? <Button type="button" variant="ghost" className="text-red-600" onClick={() => void ask("Remove this supplier from the product?").then((ok) => ok && remove.mutate())}>Remove</Button> : <span />}
          <div className="flex gap-2"><Button type="button" variant="secondary" onClick={onClose}>Cancel</Button><Button type="submit" loading={save.isPending}>Save</Button></div>
        </div>
      </form>
    </Modal>
  );
}

function SourcingSettings({ onClose }: { onClose: () => void }) {
  const { slug } = useWorkspace();
  const q = useQuery({ queryKey: ["sourcing-settings", slug], queryFn: async () => unwrap(await api.GET("/api/v1/w/{workspace}/sourcing/settings/", wsPath(slug))) });
  const save = useMutation({
    mutationFn: async (body: { supplier_applications_open?: boolean; approved_suppliers_only?: boolean }) =>
      unwrap(await api.PATCH("/api/v1/w/{workspace}/sourcing/settings/", { ...wsPath(slug), body: body as never })),
    onSuccess: () => toast.success("Saved"),
  });
  const d = save.data ?? q.data;
  return (
    <Modal open title="Sourcing settings" onClose={onClose}>
      {!d ? <Spinner /> : (
        <div className="space-y-4 text-sm">
          <label className="flex items-start gap-2"><input type="checkbox" className="mt-0.5" checked={d.supplier_applications_open ?? false} onChange={(e) => save.mutate({ supplier_applications_open: e.target.checked })} />
            <span>Take supplier applications<span className="block text-xs text-stone-500">Suppliers apply from a public page, pick the products they offer, and you approve them.</span></span></label>
          {d.supplier_applications_open && (
            <div className="rounded-md bg-stone-50 p-3">
              <p className="text-xs text-stone-500">Share this link (website, email, WhatsApp):</p>
              <div className="mt-1 flex items-center gap-2"><code className="break-all text-xs">{d.apply_link}</code>
                <button type="button" className="shrink-0 text-xs text-brand-700 hover:underline" onClick={() => { void navigator.clipboard.writeText(d.apply_link); toast.success("Copied"); }}>Copy</button></div>
            </div>
          )}
          <label className="flex items-start gap-2"><input type="checkbox" className="mt-0.5" checked={d.approved_suppliers_only ?? false} onChange={(e) => save.mutate({ approved_suppliers_only: e.target.checked })} />
            <span>Order only from approved suppliers<span className="block text-xs text-stone-500">A purchase order can&apos;t be approved if a product on it isn&apos;t approved for that supplier.</span></span></label>
          <FormError error={save.error} />
          <div className="flex justify-end"><Button variant="secondary" onClick={onClose}>Done</Button></div>
        </div>
      )}
    </Modal>
  );
}
