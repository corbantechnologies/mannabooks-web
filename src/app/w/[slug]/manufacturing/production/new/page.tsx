"use client";

import { keepPreviousData, useMutation, useQuery } from "@tanstack/react-query";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useDeferredValue, useState } from "react";
import toast from "react-hot-toast";

import { Requirements } from "@/components/requirements";
import { Button, Card, ErrorState, Field, FormError, Input, PageHeader, Select, Textarea } from "@/components/ui";
import { api, unwrap } from "@/lib/api/client";
import { fmtQty, useRecipes } from "@/lib/api/manufacturing";
import { useWarehouses } from "@/lib/api/purchasing";
import { fmt, todayIso } from "@/lib/format";
import { useWorkspace, wsPath } from "@/lib/workspace";

function NewProduction() {
  const { slug } = useWorkspace();
  const router = useRouter();
  const sp = useSearchParams();
  const boms = useRecipes(slug);
  const warehouses = useWarehouses(slug);
  const [form, setForm] = useState({ bom_id: sp.get("recipe") ?? "", quantity: sp.get("quantity") ?? "", warehouse_id: sp.get("warehouse") ?? "", production_date: todayIso(), notes: "" });
  const quantity = useDeferredValue(form.quantity);
  const ready = Boolean(form.bom_id) && Number(quantity) > 0;
  const needs = useQuery({
    queryKey: ["bom-requirements", slug, form.bom_id, quantity, form.warehouse_id], enabled: ready, placeholderData: keepPreviousData,
    queryFn: async () => unwrap(await api.GET("/api/v1/w/{workspace}/bills-of-materials/{id}/requirements/", {
      params: { path: { workspace: slug, id: form.bom_id }, query: { quantity: Number(quantity), warehouse_id: form.warehouse_id || undefined } } })),
  });
  const save = useMutation({
    mutationFn: async () => unwrap(await api.POST("/api/v1/w/{workspace}/production-orders/", { ...wsPath(slug), body: { ...form, warehouse_id: form.warehouse_id || undefined } as never })),
    onSuccess: (o) => { toast.success(`${o.number} planned`); router.push(`/w/${slug}/manufacturing/production/${o.id}`); },
  });
  const set = (key: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => setForm((p) => ({ ...p, [key]: e.target.value }));
  const recipes = (boms.data?.results ?? []).filter((b) => !b.made_to_order);
  const bom = recipes.find((b) => b.id === form.bom_id);
  const rows = ready ? needs.data ?? [] : [];
  const short = rows.filter((r) => Number(r.short) > 0);
  const materials = rows.reduce((a, r) => a + Number(r.cost), 0);
  const batches = bom ? Number(quantity) / Number(bom.output_quantity) : 0;
  const extra = (bom?.costs ?? []).reduce((a, c) => a + Number(c.rate) * (c.basis === "unit" ? Number(quantity) : batches * (c.basis === "hour" ? Number(c.hours ?? 0) : 1)), 0);
  return (
    <div className="w-full">
      <Link href={`/w/${slug}/manufacturing/production`} className="text-sm text-stone-500 hover:underline">&larr; Production</Link>
      <PageHeader title="New production order" guide="manufacturing" description="Plan it first. Stock moves when you complete the order and say what came out." />
      <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); save.mutate(); }}>
        <Card className="grid gap-3 p-4 sm:grid-cols-2 lg:grid-cols-4">
          <Field label="Recipe"><Select required value={form.bom_id} onChange={set("bom_id")}><option value="">{boms.isLoading ? "Loading" : "Choose"}</option>{recipes.map((b) => <option key={b.id} value={b.id}>{b.product_name}{b.name ? ` (${b.name})` : ""}</option>)}</Select></Field>
          <Field label={`Quantity to make${bom ? ` (${bom.product_unit})` : ""}`} hint={bom ? `One batch makes ${fmtQty(bom.output_quantity)}.` : undefined}><Input required inputMode="decimal" value={form.quantity} onChange={set("quantity")} /></Field>
          <Field label="Warehouse"><Select value={form.warehouse_id} onChange={set("warehouse_id")}><option value="">Default</option>{(warehouses.data?.results ?? []).map((w) => <option key={w.id} value={w.id}>{w.name}</option>)}</Select></Field>
          <Field label="Date"><Input type="date" required value={form.production_date} onChange={set("production_date")} /></Field>
          <div className="sm:col-span-2 lg:col-span-4"><Field label="Notes (optional)"><Textarea rows={2} value={form.notes} onChange={set("notes")} /></Field></div>
        </Card>
        {boms.error && <ErrorState error={boms.error} />}
        {ready && <Card>
          <div className="p-4"><h2 className="font-semibold">What it takes</h2>
            {needs.error ? <ErrorState error={needs.error} /> : <p className={`mt-1 text-sm ${short.length ? "text-amber-700" : "text-stone-600"}`}>
              {short.length ? `Short of ${short.length === 1 ? short[0].component_name : `${short.length} ingredients`}. You can still plan it and buy what is missing before completing it.` : rows.length ? "Everything needed is in stock." : "Working it out..."}</p>}</div>
          {rows.length > 0 && <Requirements rows={rows} />}
          {rows.length > 0 && <div className="grid grid-cols-2 gap-3 border-t border-stone-100 p-4 text-sm sm:grid-cols-4">
            <div><p className="text-stone-500">Ingredients</p><p className="font-mono font-medium">{fmt(materials)}</p></div>
            <div><p className="text-stone-500">Labour and overheads</p><p className="font-mono font-medium">{fmt(extra)}</p></div>
            <div><p className="text-stone-500">Expected cost</p><p className="font-mono font-medium">{fmt(materials + extra)}</p></div>
            <div><p className="text-stone-500">Cost of one</p><p className="font-mono font-medium">{fmt((materials + extra) / Number(quantity))}</p></div>
          </div>}
        </Card>}
        <FormError error={save.error} />
        <div className="flex justify-end"><Button type="submit" loading={save.isPending}>Plan it</Button></div>
      </form>
    </div>
  );
}

export default function NewProductionPage() {
  return <Suspense><NewProduction /></Suspense>;
}
