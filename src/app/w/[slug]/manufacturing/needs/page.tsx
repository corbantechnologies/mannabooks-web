"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense, useState } from "react";
import toast from "react-hot-toast";

import { Requirements } from "@/components/requirements";
import { Button, Card, EmptyState, ErrorState, Field, FormError, Input, PageHeader, Select, Spinner, Table, Td } from "@/components/ui";
import { api, unwrap } from "@/lib/api/client";
import { fmtQty, plainQty } from "@/lib/api/manufacturing";
import { useSuppliers, useWarehouses } from "@/lib/api/purchasing";
import { useWorkspace, wsPath } from "@/lib/workspace";

/** What the planned production orders need that isn't in stock, turned into a purchase order. */
function Needs() {
  const { slug, can } = useWorkspace();
  const qc = useQueryClient();
  const order = useSearchParams().get("order") ?? undefined;
  const warehouses = useWarehouses(slug);
  const suppliers = useSuppliers(slug);
  const [warehouse, setWarehouse] = useState("");
  const [supplier, setSupplier] = useState("");
  const [buy, setBuy] = useState<Record<string, string>>({});
  const [skip, setSkip] = useState<Record<string, boolean>>({});
  const [made, setMade] = useState<{ id: string; number: string }[]>([]);
  const needs = useQuery({
    queryKey: ["production-needs", slug, order ?? "all", warehouse],
    queryFn: async () => unwrap(await api.GET("/api/v1/w/{workspace}/production-orders/needs/", { params: { path: { workspace: slug }, query: { order, warehouse_id: order ? undefined : warehouse || undefined } } })),
  });
  const one = useQuery({
    queryKey: ["production-order", slug, order], enabled: Boolean(order),
    queryFn: async () => unwrap(await api.GET("/api/v1/w/{workspace}/production-orders/{id}/", { params: { path: { workspace: slug, id: order! } } })),
  });
  const rows = needs.data ?? [];
  // what is short once what is already on order arrives, rounded up to what an order line can hold
  const short = rows.map((r) => ({ ...r, buy: Math.ceil(Math.max(Number(r.short) - Number(r.on_order), 0) * 1000 - 1e-6) / 1000 })).filter((r) => r.buy > 0);
  const lines = short.filter((r) => !skip[r.component_id]).map((r) => ({ product_id: r.component_id, quantity: buy[r.component_id] ?? plainQty(r.buy) })).filter((l) => Number(l.quantity) > 0);
  const place = order ? one.data?.warehouse_id : warehouse;
  const raise = useMutation({
    mutationFn: async () => unwrap(await api.POST("/api/v1/w/{workspace}/purchase-orders/", { ...wsPath(slug), body: { supplier_id: supplier, warehouse_id: place || undefined, lines, notes: one.data ? `For production ${one.data.number}` : "For planned production" } as never })),
    onSuccess: (po) => {
      toast.success(`${po.number} drafted`);
      setMade((p) => [...p, { id: po.id, number: po.number }]);
      setSkip((p) => ({ ...p, ...Object.fromEntries(lines.map((l) => [l.product_id, true])) }));
      setSupplier("");
      void qc.invalidateQueries({ queryKey: ["purchase-orders", slug] });
    },
  });
  const base = `/w/${slug}`;
  return (
    <div className="w-full">
      <Link href={order ? `${base}/manufacturing/production/${order}` : `${base}/manufacturing/production`} className="text-sm text-stone-500 hover:underline">&larr; {order ? `Production ${one.data?.number ?? ""}` : "Production"}</Link>
      <PageHeader title="What to buy" guide="manufacturing" description={order ? "What this production order needs, against what is in its warehouse." : "What all the planned production orders need together, against what is in the warehouse."} />
      {!order && <div className="mb-4 max-w-xs"><Field label="Warehouse"><Select value={warehouse} onChange={(e) => { setWarehouse(e.target.value); setBuy({}); setSkip({}); }}><option value="">Default</option>{(warehouses.data?.results ?? []).map((w) => <option key={w.id} value={w.id}>{w.name}</option>)}</Select></Field></div>}
      {needs.isLoading ? <Spinner /> : needs.error ? <ErrorState error={needs.error} /> : rows.length === 0 ? <Card><EmptyState title="Nothing is planned here">Plan a production order and what it needs shows here.</EmptyState></Card> : (
        <div className="space-y-4">
          <Card>
            <div className="p-4 pb-2"><h2 className="font-semibold">To buy</h2>
              <p className="mt-1 text-sm text-stone-600">{short.length ? "Tick what to buy from one supplier, change the quantities if they sell in bigger packs, and make a draft purchase order. Do it again for the next supplier." : "Nothing. Everything needed is in stock or already on an approved purchase order."}</p></div>
            {short.length > 0 && <>
              <Table head={["", "Item", "Buy", "Short", "On order"]}>
                {short.map((r) => (
                  <tr key={r.component_id} className={skip[r.component_id] ? "opacity-50" : ""}>
                    <Td className="w-10"><input type="checkbox" aria-label={`Buy ${r.component_name}`} checked={!skip[r.component_id]} onChange={(e) => setSkip((p) => ({ ...p, [r.component_id]: !e.target.checked }))} /></Td>
                    <Td className="min-w-36">{r.component_name}{r.bom_id && <span className="block text-xs text-stone-500">You make this yourself</span>}</Td>
                    <Td className="w-36 min-w-28"><Input aria-label={`How much ${r.component_name}`} inputMode="decimal" className="text-right" value={buy[r.component_id] ?? plainQty(r.buy)} onChange={(e) => setBuy((p) => ({ ...p, [r.component_id]: e.target.value }))} /></Td>
                    <Td className="whitespace-nowrap text-right font-mono">{fmtQty(r.short)} {r.unit}</Td>
                    <Td className="text-right font-mono text-stone-500">{Number(r.on_order) ? fmtQty(r.on_order) : ""}</Td>
                  </tr>
                ))}
              </Table>
              {can("purchaseorders.create") ? <div className="grid items-end gap-3 border-t border-stone-100 p-4 sm:grid-cols-[minmax(0,20rem)_auto_1fr]">
                <Field label="Supplier"><Select value={supplier} onChange={(e) => setSupplier(e.target.value)}><option value="">Choose</option>{(suppliers.data?.results ?? []).map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</Select></Field>
                <Button type="button" disabled={!supplier || !lines.length} loading={raise.isPending} onClick={() => raise.mutate()}>Draft a purchase order</Button>
              </div> : <p className="border-t border-stone-100 p-4 text-sm text-stone-500">Ask someone who can raise purchase orders to buy these.</p>}
            </>}
            {raise.error && <div className="p-4"><FormError error={raise.error} /></div>}
            {made.length > 0 && <p className="border-t border-stone-100 p-4 text-sm text-stone-700">Drafted: {made.map((m, i) => <span key={m.id}>{i > 0 && ", "}<Link className="font-medium underline" href={`${base}/purchasing/orders/${m.id}`}>{m.number}</Link></span>)}. Approve them and they count as on order here.</p>}
          </Card>
          <Card><div className="p-4 pb-2"><h2 className="font-semibold">Everything needed</h2></div><Requirements rows={rows} /></Card>
        </div>
      )}
    </div>
  );
}

export default function NeedsPage() {
  return <Suspense><Needs /></Suspense>;
}
