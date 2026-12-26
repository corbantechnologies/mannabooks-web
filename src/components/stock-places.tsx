"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import { useState } from "react";
import toast from "react-hot-toast";

import { Button, Card, Field, FormError, Input, Modal, Select, Table, Td } from "@/components/ui";
import { useStockProducts, useWarehouses } from "@/lib/api/purchasing";
import { api, unwrap } from "@/lib/api/client";
import { type StockLot, useBins, useStockSettings } from "@/lib/api/stock";
import { fmtDate } from "@/lib/format";
import { useWorkspace } from "@/lib/workspace";

/** Where a product's stock is, or what a bin holds: by batch and bin. Any row can be moved to a bin or given its batch. */
export function WhereStockIs({ product, bin }: { product?: string; bin?: string }) {
  const { slug, can } = useWorkspace();
  const rules = useStockSettings(slug);
  const [moving, setMoving] = useState<StockLot | null>(null);
  const on = Boolean(rules.data?.use_batches || rules.data?.use_bins);
  const q = useQuery({
    queryKey: ["stock-lots", slug, product ?? "", bin ?? ""], enabled: on,
    queryFn: async () => unwrap(await api.GET("/api/v1/w/{workspace}/stock/lots/", { params: { path: { workspace: slug }, query: { product, bin } } })),
  });
  if (!on || !q.data || (product && !q.data.some((x) => x.batch_id || x.bin_id) && !can("inventory.manage"))) return null;
  return (
    <Card className="mb-4">
      <h2 className="p-4 pb-2 font-semibold">{bin ? "In this bin" : "Where it is"}</h2>
      {q.data.length === 0 ? <p className="px-4 pb-4 text-sm text-stone-500">Nothing here.</p> : (
        <Table head={[bin ? "Product" : "Warehouse", "Batch", "Expires", "Bin", "Quantity", ""]}>
          {q.data.map((x) => (
            <tr key={`${x.product_id}${x.warehouse_id}${x.batch_id}${x.bin_id}`}>
              <Td>{bin ? <Link className="hover:underline" href={`/w/${slug}/inventory/products/${x.product_id}`}>{x.product_name}</Link> : x.warehouse_name}</Td>
              <Td>{x.batch_id ? <Link className="text-brand-700 hover:underline" href={`/w/${slug}/inventory/batches/${x.batch_id}`}>{x.batch_number}</Link> : <span className="text-stone-500">None</span>}</Td>
              <Td className="whitespace-nowrap">{x.expires_on ? fmtDate(x.expires_on) : ""}</Td>
              <Td>{x.bin_code || <span className="text-stone-500">None</span>}</Td>
              <Td className="whitespace-nowrap text-right font-mono">{Number(x.quantity)} {x.unit}</Td>
              <Td>{can("inventory.manage") && <button type="button" className="text-sm text-brand-700 hover:underline" onClick={() => setMoving(x)}>Move</button>}</Td>
            </tr>
          ))}
        </Table>
      )}
      {moving && <MoveLot lot={moving} onClose={() => setMoving(null)} />}
    </Card>
  );
}

function MoveLot({ lot: x, onClose }: { lot: StockLot; onClose: () => void }) {
  const { slug } = useWorkspace();
  const qc = useQueryClient();
  const rules = useStockSettings(slug);
  const places = useWarehouses(slug);
  const products = useStockProducts(slug);
  const hasBins = Boolean(rules.data?.use_bins && places.data?.results.find((w) => w.id === x.warehouse_id)?.use_bins);
  const bins = useBins(slug, x.warehouse_id, hasBins);
  const canBatch = !x.batch_id && rules.data?.use_batches && products.data?.results.find((p) => p.id === x.product_id)?.track_batches;
  const [f, setF] = useState({ quantity: String(Number(x.quantity)), to_bin_id: x.bin_id ?? "", to_batch_number: "", expires_on: "" });
  const save = useMutation({
    mutationFn: async () => unwrap(await api.POST("/api/v1/w/{workspace}/stock/lots/", { params: { path: { workspace: slug } }, body: {
      product_id: x.product_id, warehouse_id: x.warehouse_id, quantity: f.quantity, from_batch_id: x.batch_id, from_bin_id: x.bin_id, to_bin_id: f.to_bin_id || null,
      to_batch_number: f.to_batch_number, expires_on: f.expires_on || null } })),
    onSuccess: () => { toast.success("Moved"); for (const k of ["stock-lots", "stock-batches", "stock-batch", "stock-bins"]) void qc.invalidateQueries({ queryKey: [k, slug] }); onClose(); },
  });
  return (
    <Modal open title={`${x.product_name}${x.batch_number ? `, batch ${x.batch_number}` : ""}`} onClose={onClose}>
      <form className="space-y-3" onSubmit={(e) => { e.preventDefault(); save.mutate(); }}>
        <Field label={`How much (${x.unit})`} hint={`${Number(x.quantity)} here`}><Input required inputMode="decimal" value={f.quantity} onChange={(e) => setF({ ...f, quantity: e.target.value })} /></Field>
        {hasBins && <Field label="To bin"><Select value={f.to_bin_id} onChange={(e) => setF({ ...f, to_bin_id: e.target.value })}><option value="">No bin</option>{(bins.data ?? []).map((b) => <option key={b.id} value={b.id}>{b.code}</option>)}</Select></Field>}
        {canBatch && <Field label="Its batch number"><Input maxLength={60} value={f.to_batch_number} onChange={(e) => setF({ ...f, to_batch_number: e.target.value })} /></Field>}
        {canBatch && f.to_batch_number && <Field label="Expires on"><Input type="date" value={f.expires_on} onChange={(e) => setF({ ...f, expires_on: e.target.value })} /></Field>}
        {!hasBins && !canBatch && <p className="text-sm text-stone-600">Bins are off for this warehouse. To move it to another warehouse, make a transfer.</p>}
        <FormError error={save.error} />
        <div className="flex justify-end gap-2"><Button type="button" variant="secondary" onClick={onClose}>Cancel</Button><Button type="submit" loading={save.isPending} disabled={!hasBins && !canBatch}>Move</Button></div>
      </form>
    </Modal>
  );
}
