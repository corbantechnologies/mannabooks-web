"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Plus, Trash2 } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import toast from "react-hot-toast";

import { allPages } from "@/lib/api/all-pages";
import { api, fieldError, unwrap } from "@/lib/api/client";
import { COST_BASIS, COST_KINDS, fmtQty, plainQty, useManufacturingSettings } from "@/lib/api/manufacturing";
import { useStockProducts } from "@/lib/api/purchasing";
import type { BillOfMaterials } from "@/lib/api/types";
import { fmt, fmtDate } from "@/lib/format";
import { useWorkspace, wsPath } from "@/lib/workspace";

import { Button, Card, Field, FormError, Input, Select, Textarea } from "./ui";

type Row = { product_id: string; quantity: string; unit: string; waste: string };
type Cost = { kind: string; name: string; basis: string; rate: string; hours: string };

export function RecipeForm({ existing }: { existing?: BillOfMaterials }) {
  const { slug, can } = useWorkspace();
  const router = useRouter();
  const qc = useQueryClient();
  const settings = useManufacturingSettings(slug);
  const products = useStockProducts(slug);
  const madeToOrder = useQuery({
    queryKey: ["products", slug, "made-to-order"],
    queryFn: () => allPages(async (page) => unwrap(await api.GET("/api/v1/w/{workspace}/products/", { params: { path: { workspace: slug }, query: { made_to_order: true, is_active: true, page, page_size: 200 } } }))),
  });
  const stock = products.data?.results ?? [];
  const outputs = [...new Map([...stock, ...(madeToOrder.data?.results ?? [])].map((p) => [p.id, p])).values()].sort((a, b) => a.name.localeCompare(b.name));
  const [head, setHead] = useState({ product_id: existing?.product_id ?? "", name: existing?.name ?? "", output_quantity: plainQty(existing?.output_quantity ?? 1),
    target_margin: existing?.target_margin != null ? String(Number(existing.target_margin)) : "", notes: existing?.notes ?? "", is_active: existing?.is_active ?? true });
  const [rows, setRows] = useState<Row[]>(existing?.lines.map((l) => ({ product_id: l.component_id, quantity: plainQty(l.quantity), unit: l.unit ?? "", waste: Number(l.waste_percent ?? 0) ? String(Number(l.waste_percent)) : "" }))
    ?? [{ product_id: "", quantity: "1", unit: "", waste: "" }]);
  const [costs, setCosts] = useState<Cost[]>((existing?.costs ?? []).map((c) => ({ kind: c.kind, name: c.name, basis: c.basis, rate: String(Number(c.rate)), hours: Number(c.hours ?? 0) ? String(Number(c.hours)) : "" })));
  const row = (i: number, patch: Partial<Row>) => setRows((p) => p.map((r, n) => (n === i ? { ...r, ...patch } : r)));
  const cost = (i: number, patch: Partial<Cost>) => setCosts((p) => p.map((r, n) => (n === i ? { ...r, ...patch } : r)));
  const [why, setWhy] = useState("");
  const save = useMutation({
    mutationFn: async () => {
      const body = { ...head, version_note: why, target_margin: head.target_margin === "" ? null : head.target_margin,
        lines: rows.filter((r) => r.product_id).map((r) => ({ component_id: r.product_id, quantity: r.quantity, unit: r.unit, waste_percent: r.waste || "0" })),
        costs: costs.filter((c) => c.name.trim()).map((c) => ({ kind: c.kind, name: c.name.trim(), basis: c.basis, rate: c.rate || "0", hours: c.basis === "hour" ? c.hours || "0" : "0" })) };
      return existing
        ? unwrap(await api.PATCH("/api/v1/w/{workspace}/bills-of-materials/{id}/", { params: { path: { workspace: slug, id: existing.id } }, body: body as never }))
        : unwrap(await api.POST("/api/v1/w/{workspace}/bills-of-materials/", { ...wsPath(slug), body: body as never }));
    },
    onSuccess: (b) => { toast.success("Recipe saved"); void qc.invalidateQueries({ queryKey: ["boms", slug] }); void qc.invalidateQueries({ queryKey: ["bom", slug] }); void qc.invalidateQueries({ queryKey: ["bom-versions", slug] }); router.push(`/w/${slug}/manufacturing/recipes/${b.id}`); },
  });

  // the figures as you type; saving works them out again from the stock's average cost
  const known = new Map((existing?.lines ?? []).map((l) => [l.component_id, Number(l.unit_cost ?? 0)]));
  const makes = Number(head.output_quantity) || 0;
  const lineOf = (r: Row) => {
    const p = stock.find((x) => x.id === r.product_id);
    const units = ((p?.measure_units ?? []) as string[][]).map(([u, f]) => ({ unit: u, factor: Number(f) }));
    const factor = units.find((u) => u.unit === r.unit)?.factor ?? 1;
    const waste = Math.min(Math.max(Number(r.waste) || 0, 0), 99.99);
    const taken = ((Number(r.quantity) || 0) * factor) / (1 - waste / 100);
    const each = known.get(r.product_id) ?? Number(p?.cost_price ?? 0);
    return { p, units, taken, value: taken * each };
  };
  const amountOf = (c: Cost) => (Number(c.rate) || 0) * (c.basis === "unit" ? makes : c.basis === "hour" ? Number(c.hours) || 0 : 1);
  const materials = rows.reduce((a, r) => a + lineOf(r).value, 0);
  const labour = costs.filter((c) => c.kind === "labour").reduce((a, c) => a + amountOf(c), 0);
  const overheads = costs.filter((c) => c.kind === "overhead").reduce((a, c) => a + amountOf(c), 0);
  const total = materials + labour + overheads;
  const one = makes ? total / makes : 0;
  const output = outputs.find((p) => p.id === head.product_id);
  const s = settings.data;
  // how much of the price is VAT, taken from the saved costing (a new recipe learns it once saved)
  const share = existing && Number(existing.costing.price_before_vat) ? Number(existing.costing.sale_price) / Number(existing.costing.price_before_vat) : 1;
  const price = Number(output?.sale_price ?? 0) / share;
  const margin = price ? ((price - one) / price) * 100 : null;
  const wanted = Number(head.target_margin || s?.target_margin || 0);
  const low = margin != null && margin < Number(s?.low_margin ?? 20);
  const change = existing?.costing.cost_change_percent != null ? Number(existing.costing.cost_change_percent) : 0;
  const manage = can("manufacturing.manage");
  const lineErrors = fieldError(save.error, "lines") ?? fieldError(save.error, "costs");

  return (
    <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); save.mutate(); }}>
      <fieldset disabled={!manage} className="min-w-0 space-y-4">
        <Card className="grid gap-3 p-4 sm:grid-cols-2 lg:grid-cols-4">
          <Field label="Product made" error={fieldError(save.error, "product_id")}><Select required value={head.product_id} onChange={(e) => setHead((p) => ({ ...p, product_id: e.target.value }))}><option value="">Choose</option>
            {existing && !outputs.some((p) => p.id === existing.product_id) && <option value={existing.product_id}>{existing.product_name}</option>}
            {outputs.map((p) => <option key={p.id} value={p.id}>{p.name}{p.made_to_order ? " (made when sold)" : ""}</option>)}</Select></Field>
          <Field label={`Recipe makes${output ? ` (${output.unit})` : ""}`} hint="How many of the product one batch gives." error={fieldError(save.error, "output_quantity")}><Input inputMode="decimal" value={head.output_quantity} onChange={(e) => setHead((p) => ({ ...p, output_quantity: e.target.value }))} /></Field>
          <Field label="Margin you want (%)" hint={Number(s?.target_margin) ? `Blank: your usual ${Number(s?.target_margin)}%.` : "Shows the price to charge."} error={fieldError(save.error, "target_margin")}><Input inputMode="decimal" value={head.target_margin} onChange={(e) => setHead((p) => ({ ...p, target_margin: e.target.value }))} /></Field>
          <Field label="Name (optional)"><Input value={head.name} onChange={(e) => setHead((p) => ({ ...p, name: e.target.value }))} /></Field>
        </Card>

        <Card>
          <div className="p-4 pb-0"><h2 className="font-semibold">Ingredients for one batch</h2>
            <p className="mt-1 text-sm text-stone-600">Write each in the unit you measure it in: 300 g of something you stock in kg is fine. Waste is the share thrown away while preparing it (peel, bones, offcuts), so more leaves stock than goes in.</p></div>
          <div className="divide-y divide-stone-100">
            {rows.map((r, i) => {
              const l = lineOf(r);
              return (
                <div key={i} className="grid grid-cols-2 items-end gap-3 p-4 sm:grid-cols-[minmax(0,3fr)_minmax(0,1fr)_minmax(0,1fr)_minmax(0,1fr)_minmax(0,1.2fr)_auto]">
                  <div className="col-span-2 sm:col-span-1"><Field label="Ingredient"><Select value={r.product_id} onChange={(e) => row(i, { product_id: e.target.value, unit: "" })}>
                    <option value="">Choose</option>{stock.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</Select></Field></div>
                  <Field label="Quantity"><Input inputMode="decimal" className="text-right" value={r.quantity} onChange={(e) => row(i, { quantity: e.target.value })} /></Field>
                  <Field label="Unit"><Select value={r.unit || l.p?.unit || ""} onChange={(e) => row(i, { unit: e.target.value })}>
                    {!l.units.some((u) => u.unit === (r.unit || l.p?.unit)) && <option value={r.unit || l.p?.unit || ""}>{r.unit || l.p?.unit || "-"}</option>}
                    {l.units.map((u) => <option key={u.unit} value={u.unit}>{u.unit}</option>)}</Select></Field>
                  <Field label="Waste (%)"><Input inputMode="decimal" className="text-right" placeholder="0" value={r.waste} onChange={(e) => row(i, { waste: e.target.value })} /></Field>
                  <div className="flex items-end justify-between gap-2 sm:contents">
                    <div className="pb-1 text-right text-sm"><p className="font-mono">{fmt(l.value)}</p><p className="text-xs text-stone-500">{fmtQty(l.taken)} {l.p?.unit} out of stock</p></div>
                    <button type="button" aria-label="Remove ingredient" disabled={rows.length <= 1} className="p-2 text-stone-400 hover:text-red-600 disabled:opacity-30" onClick={() => setRows((p) => p.filter((_, n) => n !== i))}><Trash2 className="h-4 w-4" /></button>
                  </div>
                </div>
              );
            })}
          </div>
          <div className="px-3 pb-3"><Button type="button" variant="ghost" className="px-2 py-1" onClick={() => setRows((p) => [...p, { product_id: "", quantity: "1", unit: "", waste: "" }])}><Plus className="h-4 w-4" /> Add ingredient</Button></div>
          {products.isSuccess && stock.length === 0 && <p className="px-4 pb-3 text-sm text-amber-700">No products track stock yet. Tick &quot;Track stock&quot; on a product first.</p>}
          {lineErrors && <p className="px-4 pb-3 text-sm text-red-600">{lineErrors}</p>}
        </Card>

        <Card>
          <div className="p-4 pb-0"><h2 className="font-semibold">Labour and overheads</h2>
            <p className="mt-1 text-sm text-stone-600">What else a batch costs: the baker&apos;s time, gas, packing. They count in the cost and margin below. {s?.add_costs_to_stock ? "Your settings also add them to the value of what you produce." : "They don't touch your books unless you switch that on in Production settings."}</p></div>
          <div className="divide-y divide-stone-100">
            {costs.map((c, i) => (
              <div key={i} className="grid grid-cols-2 items-end gap-3 p-4 sm:grid-cols-[minmax(0,2fr)_minmax(0,1.2fr)_minmax(0,1.3fr)_minmax(0,1fr)_minmax(0,1fr)_minmax(0,1fr)_auto]">
                <div className="col-span-2 sm:col-span-1"><Field label="What"><Input placeholder="Baker, gas, packing" value={c.name} onChange={(e) => cost(i, { name: e.target.value })} /></Field></div>
                <Field label="Kind"><Select value={c.kind} onChange={(e) => cost(i, { kind: e.target.value })}>{COST_KINDS.map(([v, t]) => <option key={v} value={v}>{t}</option>)}</Select></Field>
                <Field label="Counted"><Select value={c.basis} onChange={(e) => cost(i, { basis: e.target.value, ...(e.target.value === "hour" && c.kind === "labour" && !Number(c.rate) && Number(s?.labour_rate) ? { rate: String(Number(s?.labour_rate)) } : {}) })}>{COST_BASIS.map(([v, t]) => <option key={v} value={v}>{t}</option>)}</Select></Field>
                <Field label="Rate"><Input inputMode="decimal" className="text-right" value={c.rate} onChange={(e) => cost(i, { rate: e.target.value })} /></Field>
                <Field label="Hours a batch"><Input inputMode="decimal" className="text-right" disabled={c.basis !== "hour"} value={c.basis === "hour" ? c.hours : ""} onChange={(e) => cost(i, { hours: e.target.value })} /></Field>
                <p className="pb-2.5 text-right font-mono text-sm">{fmt(amountOf(c))}</p>
                <button type="button" aria-label="Remove cost" className="justify-self-end p-2 text-stone-400 hover:text-red-600" onClick={() => setCosts((p) => p.filter((_, n) => n !== i))}><Trash2 className="h-4 w-4" /></button>
              </div>
            ))}
          </div>
          <div className="px-3 pb-3 pt-1"><Button type="button" variant="ghost" className="px-2 py-1" onClick={() => setCosts((p) => [...p, { kind: "labour", name: "", basis: "batch", rate: "", hours: "" }])}><Plus className="h-4 w-4" /> Add labour or an overhead</Button></div>
        </Card>

        <Card className="p-4">
          <h2 className="font-semibold">What it costs to make</h2>
          <p className="mt-1 text-sm text-stone-600">Ingredients at the average cost of the stock you have, or their cost price when there is none.{existing?.made_to_order ? " This product is made when sold: each sale takes these ingredients out of stock." : ""}</p>
          <dl className="mt-3 grid grid-cols-2 gap-x-4 gap-y-3 text-sm sm:grid-cols-4">
            <Figure label="Ingredients" value={fmt(materials)} />
            <Figure label="Labour" value={fmt(labour)} />
            <Figure label="Overheads" value={fmt(overheads)} />
            <Figure label={`Batch of ${fmtQty(makes)}`} value={fmt(total)} />
            <Figure label="Cost of one" value={fmt(one)} strong />
            <Figure label={share > 1.0001 ? "Selling price before VAT" : "Selling price"} value={price ? fmt(price) : "Not set"} />
            <Figure label="Margin on one" value={margin != null ? `${fmt(price - one)} (${margin.toFixed(1)}%)` : "-"} tone={margin != null && margin < 0 ? "text-red-700" : low ? "text-amber-700" : ""} strong />
            <Figure label={wanted ? `Price for ${wanted}% margin${share > 1.0001 ? ", with VAT" : ""}` : "Price for your margin"} value={wanted && wanted < 100 ? fmt((one / (1 - wanted / 100)) * share) : "Set a margin"} />
          </dl>
          {low && margin! >= 0 && <p className="mt-3 text-sm text-amber-700">This is below the {Number(s?.low_margin ?? 20)}% you marked as a low margin.</p>}
          {margin != null && margin < 0 && <p className="mt-3 text-sm text-red-700">It sells for less than it costs to make.</p>}
          {existing?.checked_on && Math.abs(change) >= 1 && <p className="mt-3 text-sm text-stone-600">One costs {Math.abs(change)}% {change > 0 ? "more" : "less"} to make than when this recipe was last saved on {fmtDate(existing.checked_on)} ({fmt(existing.checked_cost)}).</p>}
        </Card>

        <Field label="Method or notes"><Textarea rows={3} value={head.notes} onChange={(e) => setHead((p) => ({ ...p, notes: e.target.value }))} /></Field>
        {existing && <Field label="What changed, and why" hint="Kept with the new version, made when the ingredients, quantities, labour or overheads change."><Input maxLength={255} value={why} onChange={(e) => setWhy(e.target.value)} /></Field>}
        {existing && <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={head.is_active} onChange={(e) => setHead((p) => ({ ...p, is_active: e.target.checked }))} /> Active</label>}
      </fieldset>
      <FormError error={save.error} />
      {manage ? <div className="flex justify-end gap-2"><Button type="button" variant="secondary" onClick={() => router.back()}>Cancel</Button><Button type="submit" loading={save.isPending}>Save recipe</Button></div>
        : <p className="text-sm text-stone-500">Your role can look at recipes but not change them. <Link className="underline" href={`/w/${slug}/manufacturing/recipes`}>Back to recipes</Link></p>}
    </form>
  );
}

function Figure({ label, value, tone = "", strong }: { label: string; value: string; tone?: string; strong?: boolean }) {
  return <div className="min-w-0"><dt className="text-stone-500">{label}</dt><dd className={`font-mono ${strong ? "text-base font-semibold" : "font-medium"} ${tone || "text-stone-900"}`}>{value}</dd></div>;
}
