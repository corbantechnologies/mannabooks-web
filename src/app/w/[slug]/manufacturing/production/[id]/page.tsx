"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Plus, Trash2 } from "lucide-react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useState } from "react";
import toast from "react-hot-toast";

import { ActionMenu } from "@/components/action-menu";
import { ask } from "@/components/confirm";
import { Meta } from "@/components/document-view";
import { LotInputs, useLots } from "@/components/lot-inputs";
import { Badge, Button, Card, ErrorState, Field, FormError, Input, PageHeader, Select, Spinner, Table, Td } from "@/components/ui";
import { api, unwrap } from "@/lib/api/client";
import { COST_BASIS, fmtQty, plainQty, useManufacturingSettings } from "@/lib/api/manufacturing";
import { MO_STATUS, useStockProducts } from "@/lib/api/purchasing";
import type { ProductionOrder } from "@/lib/api/types";
import { type LotRow, lotBody } from "@/lib/api/stock";
import { fmt, fmtDate, todayIso } from "@/lib/format";
import { useWorkspace } from "@/lib/workspace";

export default function ProductionOrderPage() {
  const { slug, can } = useWorkspace();
  const qc = useQueryClient();
  const { id } = useParams<{ id: string }>();
  const path = { params: { path: { workspace: slug, id } } };
  const rules = useManufacturingSettings(slug);
  const order = useQuery({ queryKey: ["production-order", slug, id], queryFn: async () => unwrap(await api.GET("/api/v1/w/{workspace}/production-orders/{id}/", path)) });
  const act = useMutation({
    mutationFn: async (body: { action: "start" | "use" | "complete" | "cancel" | "undo" } & Record<string, unknown>) => unwrap(await api.POST("/api/v1/w/{workspace}/production-orders/{id}/action/", { ...path, body: body as never })),
    onSuccess: (o) => {
      toast.success(o.status === "completed" ? `Made ${fmtQty(o.quantity_made)} at ${fmt(o.unit_cost)} each` : o.status === "started" ? "Saved. The ingredients are out of stock." : o.status === "undone" ? "Undone. The stock is back as it was." : "Cancelled");
      qc.setQueryData(["production-order", slug, id], o);
      for (const key of ["production-orders", "products", "production-needs", "bom-requirements", "stock-lots", "stock-batches"]) void qc.invalidateQueries({ queryKey: [key, slug] });
    },
  });
  if (order.isLoading) return <Spinner />;
  if (order.error) return <ErrorState error={order.error} />;
  const o = order.data!;
  const manage = can("manufacturing.manage");
  const planned = o.status === "planned";
  const running = o.status === "started";
  const done = o.status === "completed" || o.status === "undone";
  const base = `/w/${slug}/manufacturing`;
  return (
    <div className="w-full">
      <Link href={`${base}/production`} className="text-sm text-stone-500 hover:underline">&larr; Production</Link>
      <PageHeader title={`Production ${o.number}`} description={`${fmtQty(o.quantity)} ${o.product_unit} of ${o.product_name}`} guide="manufacturing"
        actions={<ActionMenu primary label="Actions" actions={[
          { label: "Buy what is short", href: `${base}/needs?order=${o.id}`, hidden: !planned },
          { label: "Make it again", href: `${base}/production/new?recipe=${o.bom_id}&quantity=${Number(o.quantity)}&warehouse=${o.warehouse_id}`, hidden: planned || running || !manage },
          { label: "Open the recipe", href: `${base}/recipes/${o.bom_id}` },
          { label: "Cancel this order", danger: true, hidden: !planned || !manage, onClick: () => void ask("Cancel this order? Nothing has left stock yet.").then((ok) => ok && act.mutate({ action: "cancel" })) },
          { label: "Stop this order", danger: true, hidden: !running || !manage, onClick: () => void ask("Stop this order? The ingredients go back into stock.").then((ok) => ok && act.mutate({ action: "undo" })) },
          { label: "Undo this production", danger: true, hidden: o.status !== "completed" || !manage,
            onClick: () => void ask(`Undo ${o.number}? The ingredients go back into stock and the ${o.product_name} comes out. It can't be undone if some has been sold.`).then((ok) => ok && act.mutate({ action: "undo" })) },
        ]} />} />
      <Card className="mb-4 grid grid-cols-2 gap-4 p-4 sm:grid-cols-4">
        <Meta label="Status"><Badge tone={MO_STATUS[o.status ?? "planned"].tone}>{MO_STATUS[o.status ?? "planned"].label}</Badge></Meta>
        <Meta label={done ? "Finished" : "Planned for"}>{fmtDate(o.production_date)}</Meta>
        {o.started_on && <Meta label="Started">{fmtDate(o.started_on)}</Meta>}
        {o.recipe_version && <Meta label="Recipe">Version {o.recipe_version}</Meta>}
        {o.batch_id && <Meta label="Batch"><Link className="text-brand-700 hover:underline" href={`/w/${slug}/inventory/batches/${o.batch_id}`}>{o.batch_number}</Link>{o.expires_on ? `, expires ${fmtDate(o.expires_on)}` : ""}</Meta>}
        <Meta label="Warehouse">{o.warehouse_name}</Meta>
        <Meta label="Planned">{fmtQty(o.quantity)} {o.product_unit}</Meta>
        {done && <Meta label="Made">{fmtQty(o.quantity_made)} {o.product_unit}{Number(o.quantity) ? ` (${((Number(o.quantity_made) / Number(o.quantity)) * 100).toFixed(1)}%)` : ""}</Meta>}
        {done && <Meta label="Ingredients">{fmt(o.material_cost)}</Meta>}
        {done && <Meta label="Labour and overheads">{fmt(o.extra_cost)}</Meta>}
        {done && <Meta label="Went into stock at">{fmt(o.unit_cost)} each</Meta>}
        {done && o.shortfall_reason && <Meta label="Why it differs">{o.shortfall_reason}</Meta>}
        {o.notes && <Meta label="Notes">{o.notes}</Meta>}
      </Card>
      {act.error && <div className="mb-4"><FormError error={act.error} /></div>}
      {(planned || running) && manage ? <Complete key={`${o.id}:${o.status}:${o.lines.map((l) => l.quantity).join()}`} order={o} canStart={planned && Boolean(rules.data?.multi_day)} busy={act.isPending} onDone={(action, body) => act.mutate({ action, ...body })} /> : <Result o={o} done={done} />}
    </div>
  );
}

/** What was planned and what it really took. */
function Result({ o, done }: { o: ProductionOrder; done: boolean }) {
  return (
    <div className="space-y-4">
      <Card>
        <Table head={["Ingredient", "Planned", "Used", "Difference", "Cost each", "Cost"]}>
          {o.lines.map((l) => {
            const over = Number(l.quantity) - Number(l.planned_quantity);
            return (
              <tr key={l.component_id}>
                <Td>{l.component_name}{Number(l.planned_quantity) === 0 && <span className="block text-xs text-stone-500">Added while making it</span>}</Td>
                <Td className="whitespace-nowrap text-right font-mono">{fmtQty(l.planned_quantity)} {l.unit}</Td>
                <Td className="text-right font-mono">{done ? fmtQty(l.quantity) : ""}</Td>
                <Td className={`text-right font-mono ${over > 0 ? "text-amber-700" : ""}`}>{done && Math.abs(over) > 1e-7 ? `${over > 0 ? "+" : ""}${fmtQty(over)}` : ""}</Td>
                <Td className="text-right font-mono">{done ? fmt(l.unit_cost) : ""}</Td>
                <Td className="text-right font-mono">{done ? fmt(l.value) : ""}</Td>
              </tr>
            );
          })}
        </Table>
      </Card>
      {o.costs.length > 0 && <Card>
        <Table head={["Labour and overheads", "Counted", "Planned", "Actual"]}>
          {o.costs.map((c) => <tr key={c.id}><Td>{c.name}</Td><Td>{fmtQty(c.units)} at {fmt(c.rate)}</Td><Td className="text-right font-mono">{fmt(c.planned_amount)}</Td><Td className="text-right font-mono">{done ? fmt(c.amount) : ""}</Td></tr>)}
        </Table>
        {done && <p className="border-t border-stone-100 p-4 text-sm text-stone-600">{o.extra_in_stock ? "These were added to the value of what was made, and came off the period's expenses." : "These are for your costing only: what went into stock is the cost of the ingredients."}</p>}
      </Card>}
    </div>
  );
}

function Complete({ order: o, canStart, busy, onDone }: { order: ProductionOrder; canStart: boolean; busy: boolean; onDone: (action: "start" | "use" | "complete", body: Record<string, unknown>) => void }) {
  const { slug } = useWorkspace();
  const running = o.status === "started";
  const lots = useLots(slug, o.warehouse_id ?? "");
  const [into, setInto] = useState<LotRow>({});
  const [on, setOn] = useState(todayIso());
  const products = useStockProducts(slug);
  const needs = useQuery({
    queryKey: ["production-needs", slug, o.id], enabled: !running,
    queryFn: async () => unwrap(await api.GET("/api/v1/w/{workspace}/production-orders/needs/", { params: { path: { workspace: slug }, query: { order: o.id } } })),
  });
  const [made, setMade] = useState(plainQty(o.quantity));
  const [reason, setReason] = useState("");
  const [used, setUsed] = useState<Record<string, string>>({});
  const [added, setAdded] = useState<{ product_id: string; quantity: string }[]>([]);
  const [units, setUnits] = useState<Record<string, string>>({});
  const n = Number(made);
  const differs = made !== "" && n !== Number(o.quantity);
  const onHand = new Map((needs.data ?? []).map((r) => [r.component_id, Number(r.on_hand)]));
  const takes = (id: string, planned: string) => Number(used[id] ?? planned);
  const short = o.lines.filter((l) => onHand.has(l.component_id) && takes(l.component_id, l.quantity) > onHand.get(l.component_id)! + 1e-9);
  const taken = new Set([...o.lines.map((l) => l.component_id), ...added.map((a) => a.product_id), o.product_id]);
  const unitsOf = (c: ProductionOrder["costs"][number]) => units[c.id] ?? (c.basis === "unit" ? made || "0" : String(Number(c.units)));
  const usage = () => [...o.lines.filter((l) => used[l.component_id] !== undefined).map((l) => ({ component_id: l.component_id, quantity: used[l.component_id] || "0" })),
    ...added.filter((a) => a.product_id && Number(a.quantity) > 0).map((a) => ({ component_id: a.product_id, quantity: a.quantity }))];
  const submit = async () => {
    if (n === 0 && !(await ask("Nothing usable came out? The ingredients will be recorded as a stock loss."))) return;
    onDone("complete", {
      quantity_made: made || null, reason: differs ? reason : "", usage: usage(), ...(running ? { on } : {}), ...lotBody(into),
      costs: Object.entries(units).map(([id, u]) => ({ id, units: u || "0" })),
    });
  };
  return (
    <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); void submit(); }}>
      <Card className="p-4">
        <h2 className="font-semibold">What came out</h2>
        <div className="mt-3 grid gap-3 sm:grid-cols-3">
          <Field label={`Good ones made (${o.product_unit})`} hint={`Planned: ${fmtQty(o.quantity)}.`}><Input required inputMode="decimal" value={made} onChange={(e) => setMade(e.target.value)} /></Field>
          {(running || canStart) && <Field label={running ? "Day" : "Day it starts"} hint={running ? "The day it was finished, or the day the ingredients moved." : "Or complete it now in one step, below."}><Input type="date" required value={on} onChange={(e) => setOn(e.target.value)} /></Field>}
          {n > 0 && (o.in_batches || lots.bins) && <div><span className="text-sm font-medium text-stone-700">{o.in_batches ? "Its batch" : "Its bin"}</span><LotInputs lots={{ ...lots, batched: new Set(o.in_batches ? [o.product_id] : []) }} product={o.product_id} row={into} expiry onChange={(patch) => setInto((p) => ({ ...p, ...patch }))} />{o.in_batches && <p className="mt-1 text-xs text-stone-500">Blank: the batch number is {o.number}, and the expiry date comes from the days the product keeps.</p>}</div>}
          {differs && <div className="sm:col-span-2"><Field label="Why it differs" hint="Kept on the order and in the reports."><Input maxLength={255} placeholder={n < Number(o.quantity) ? "12 burnt, 3 broken" : "Smaller portions"} value={reason} onChange={(e) => setReason(e.target.value)} /></Field></div>}
        </div>
      </Card>
      <Card>
        <div className="p-4 pb-2"><h2 className="font-semibold">Ingredients used</h2><p className="mt-1 text-sm text-stone-600">{running ? "What this order takes in all. Raise a figure to take more out of stock, or lower it to put some back." : <>Filled in from the recipe. Change what was different, and add anything that wasn&apos;t in it.</>}</p>
          {short.length > 0 && <p className="mt-2 text-sm text-amber-700">There isn&apos;t enough {short.map((l) => l.component_name).join(", ")} in {o.warehouse_name}. <Link className="underline" href={`/w/${slug}/manufacturing/needs?order=${o.id}`}>Buy what is short</Link>, or move some in first.</p>}</div>
        <Table head={["Ingredient", "Planned", running ? "Taken so far" : "In stock", "Used"]}>
          {o.lines.map((l) => (
            <tr key={l.component_id}>
              <Td className="min-w-36">{l.component_name}</Td>
              <Td className="whitespace-nowrap text-right font-mono">{fmtQty(l.planned_quantity)} {l.unit}</Td>
              <Td className={`text-right font-mono ${short.includes(l) ? "text-amber-700" : "text-stone-500"}`}>{running ? fmtQty(l.issued_quantity) : onHand.has(l.component_id) ? fmtQty(onHand.get(l.component_id)) : ""}</Td>
              <Td className="w-40 min-w-28"><Input aria-label={`${l.component_name} used`} inputMode="decimal" className="text-right" value={used[l.component_id] ?? plainQty(l.quantity)} onChange={(e) => setUsed((p) => ({ ...p, [l.component_id]: e.target.value }))} /></Td>
            </tr>
          ))}
        </Table>
        <div className="space-y-3 border-t border-stone-100 p-4">
          {added.map((a, i) => (
            <div key={i} className="grid grid-cols-[minmax(0,1fr)_7rem_auto] items-end gap-2">
              <Field label="Also used"><Select value={a.product_id} onChange={(e) => setAdded((p) => p.map((x, k) => (k === i ? { ...x, product_id: e.target.value } : x)))}><option value="">Choose</option>
                {(products.data?.results ?? []).filter((p) => p.id === a.product_id || !taken.has(p.id)).map((p) => <option key={p.id} value={p.id}>{p.name} ({fmtQty(p.stock_on_hand)} {p.unit})</option>)}</Select></Field>
              <Field label="Quantity"><Input inputMode="decimal" className="text-right" value={a.quantity} onChange={(e) => setAdded((p) => p.map((x, k) => (k === i ? { ...x, quantity: e.target.value } : x)))} /></Field>
              <button type="button" aria-label="Remove" className="p-2.5 text-stone-400 hover:text-red-600" onClick={() => setAdded((p) => p.filter((_, k) => k !== i))}><Trash2 className="h-4 w-4" /></button>
            </div>
          ))}
          <Button type="button" variant="ghost" className="px-2 py-1" onClick={() => setAdded((p) => [...p, { product_id: "", quantity: "" }])}><Plus className="h-4 w-4" /> Add something not in the recipe</Button>
        </div>
      </Card>
      {o.costs.length > 0 && <Card>
        <div className="p-4 pb-2"><h2 className="font-semibold">Labour and overheads</h2><p className="mt-1 text-sm text-stone-600">Change the hours or batches if it took more or less than planned.</p></div>
        <Table head={["What", "Rate", "Hours, batches or units", "Cost"]}>
          {o.costs.map((c) => (
            <tr key={c.id}>
              <Td>{c.name}</Td>
              <Td className="whitespace-nowrap">{fmt(c.rate)} {COST_BASIS.find(([v]) => v === c.basis)?.[1].toLowerCase()}</Td>
              <Td className="w-44 min-w-28"><Input aria-label={`${c.name}: how many`} inputMode="decimal" className="text-right" value={unitsOf(c)} onChange={(e) => setUnits((p) => ({ ...p, [c.id]: e.target.value }))} /></Td>
              <Td className="text-right font-mono">{fmt(Number(unitsOf(c)) * Number(c.rate))}</Td>
            </tr>
          ))}
        </Table>
      </Card>}
      <div className="flex flex-wrap justify-end gap-2">
        {canStart && <Button type="button" variant="secondary" disabled={busy || !on} onClick={() => onDone("start", { on, usage: usage() })}>Start it, finish later</Button>}
        {running && <Button type="button" variant="secondary" disabled={busy || !on || usage().length === 0} onClick={() => onDone("use", { on, usage: usage() })}>Save ingredients only</Button>}
        <Button type="submit" loading={busy}>{running ? "Finish production" : "Complete production"}</Button>
      </div>
    </form>
  );
}
