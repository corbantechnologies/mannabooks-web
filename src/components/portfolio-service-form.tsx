"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { useState } from "react";
import toast from "react-hot-toast";

import { Button, Card, Field, FormError, Input, PageHeader, Select, Textarea } from "@/components/ui";
import { api, unwrap } from "@/lib/api/client";
import { useProducts, useVatRates } from "@/lib/api/sales";
import { CYCLES, type PortfolioDetail, type PortfolioService, SERVICE_KINDS } from "@/lib/portfolios";
import { useWorkspace } from "@/lib/workspace";

const blank = {
  name: "", kind: "other", status: "active", product_id: "", tax_rate_id: "", quantity: "1", price: "0", billing_cycle: "monthly", usage_based: "false",
  contract_start: "", contract_end: "", next_bill_date: "", prepaid_from: "", prepaid_to: "", cost: "0", cost_cycle: "monthly",
  supplier_id: "", supplier_renewal_date: "", remind_days: "30", notes: "", group_id: "", reason: "",
};

/** Where Add a service and Change go: their own pages. `back` is the page to return to (the portfolio, or a group). */
export function serviceNewHref(slug: string, portfolioId: string, groupId = "", back = "") {
  const q = new URLSearchParams({ ...(groupId ? { group: groupId } : {}), ...(back ? { back } : {}) }).toString();
  return `/w/${slug}/portfolios/${portfolioId}/services/new${q ? `?${q}` : ""}`;
}

export function serviceEditHref(slug: string, portfolioId: string, serviceId: string, back = "") {
  return `/w/${slug}/portfolios/${portfolioId}/services/${serviceId}/edit${back ? `?${new URLSearchParams({ back })}` : ""}`;
}

/** Only a page inside this workspace's portfolio is a place to go back to. */
export function safeBack(slug: string, portfolioId: string, back: string | null) {
  const home = `/w/${slug}/portfolios/${portfolioId}`;
  return back && back.startsWith(home) ? back : home;
}

/** The bill date most of the client's services share: a new service joins the same invoice. */
function usualBillDate(d: PortfolioDetail) {
  const count = new Map<string, number>();
  for (const s of d.services) if (s.status === "active" && s.next_bill_date) count.set(s.next_bill_date, (count.get(s.next_bill_date) ?? 0) + 1);
  return [...count.entries()].sort((a, b) => b[1] - a[1])[0]?.[0] ?? "";
}

/**
 * Add a service to a portfolio, or change one. Quick by default: pick a service you already sell (or a product) and it fills
 * the price, cost and cycle; it joins the client's usual bill date. Contract dates and supplier renewals are optional, under More.
 * Price, quantity and cost changes ask why, for the history.
 */
export function ServiceEditor({ d, service, groupId = "", back }: { d: PortfolioDetail; service?: PortfolioService; groupId?: string; back: string }) {
  const { slug } = useWorkspace();
  const router = useRouter();
  const qc = useQueryClient();
  const products = useProducts(slug);
  const rates = useVatRates(slug);
  const saved = useQuery({
    queryKey: ["portfolio-saved-services", slug], enabled: !service,
    queryFn: async () => unwrap(await api.GET("/api/v1/w/{workspace}/portfolios/saved-services/", { params: { path: { workspace: slug } } })),
  });
  const groups = d.groups;
  const start = service ? Object.fromEntries(Object.keys(blank).map((k) => [k, String((service as Record<string, unknown>)[k] ?? "")])) as typeof blank : blank;
  const [f, setF] = useState({ ...start, ...(service ? {} : { group_id: groupId, next_bill_date: usualBillDate(d) }), reason: "" });
  const [more, setMore] = useState(Boolean(service && (service.contract_start || service.contract_end || service.supplier_renewal_date)));
  const hasSupplier = Boolean(service && (service.supplier_id || service.supplier_renewal_date));
  const pick = (v: string) => {
    if (v.startsWith("s:")) {
      const x = (saved.data ?? []).find((r) => r.name === v.slice(2));
      if (x) setF({ ...f, name: x.name, kind: x.kind, quantity: String(Number(x.quantity)), price: String(x.price), billing_cycle: x.billing_cycle,
        cost: String(x.cost), cost_cycle: x.cost_cycle, product_id: x.product_id ?? "", tax_rate_id: x.tax_rate_id ?? "" });
    } else if (v.startsWith("p:")) {
      const x = (products.data?.results ?? []).find((r) => r.id === v.slice(2));
      if (x) setF({ ...f, name: x.name, price: String(x.sale_price ?? "0"), cost: String(x.cost_price ?? "0"), product_id: x.id, tax_rate_id: x.tax_rate_id ?? "" });
    }
  };
  const productList = [...(products.data?.results ?? [])].sort((a, b) => (a.kind === "service" ? 0 : 1) - (b.kind === "service" ? 0 : 1));
  const set = (k: keyof typeof blank) => (e: { target: { value: string } }) => setF({ ...f, [k]: e.target.value });
  const money = service && (f.price !== String(service.price) || f.quantity !== String(service.quantity) || f.cost !== String(service.cost));
  const save = useMutation({
    mutationFn: async () => {
      const body: Record<string, unknown> = {};
      for (const [k, v] of Object.entries(f)) {
        if (k.endsWith("_id") || k.includes("date") || k.startsWith("contract_") || k.startsWith("prepaid_")) body[k] = v || null;
        else body[k] = v;
      }
      body.usage_based = f.usage_based === "true";
      if (!hasSupplier) { delete body.supplier_id; delete body.supplier_renewal_date; }
      if (!service) delete body.reason;
      return service
        ? unwrap(await api.PATCH("/api/v1/w/{workspace}/portfolios/services/{id}/", { params: { path: { workspace: slug, id: service.id } }, body: body as never }))
        : unwrap(await api.POST("/api/v1/w/{workspace}/portfolios/{id}/services/", { params: { path: { workspace: slug, id: d.id } }, body: body as never }));
    },
    onSuccess: (p) => {
      qc.setQueryData(["portfolio", slug, d.id], p);
      toast.success(service ? "Saved" : `${f.name} added`);
      router.push(back);
    },
  });
  return (
    <div className="w-full">
      <PageHeader title={service ? `Change ${service.name}` : "Add a service"} guide="client-portfolios"
        description={service ? `In ${d.customer_name}'s portfolio${service.group_name ? `, ${service.group_name}` : ""}.` : `To ${d.customer_name}'s portfolio.`} />
      <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); save.mutate(); }}>
        <Card className="p-4 sm:p-5">
          {!service && ((saved.data ?? []).length > 0 || productList.length > 0) && (
            <div className="mb-3">
              <Field label="Start from" hint="A service you already sell, or one of your products: fills the name, price, cost and cycle. Or just type a new name below.">
                <Select value="" onChange={(e) => pick(e.target.value)}>
                  <option value="">Pick to fill in, or type below</option>
                  {(saved.data ?? []).length > 0 && (
                    <optgroup label="Services you sell">
                      {(saved.data ?? []).map((x) => <option key={x.name} value={`s:${x.name}`}>{x.name} · {Number(x.price).toLocaleString()} {CYCLES.find(([c]) => c === x.billing_cycle)?.[1].toLowerCase()}{x.clients > 1 ? ` · ${x.clients} clients` : ""}</option>)}
                    </optgroup>
                  )}
                  {productList.length > 0 && (
                    <optgroup label="Products and services list">
                      {productList.map((p) => <option key={p.id} value={`p:${p.id}`}>{p.name}{p.sale_price ? ` · ${Number(p.sale_price).toLocaleString()}` : ""}</option>)}
                    </optgroup>
                  )}
                </Select>
              </Field>
            </div>
          )}
          <div className={groups.length ? "grid gap-3 sm:grid-cols-2 xl:grid-cols-4" : "grid gap-3 sm:grid-cols-3"}>
            {groups.length > 0 && (
              <Field label="Group"><Select value={f.group_id} onChange={set("group_id")}>
                <option value="">No group</option>
                {groups.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
              </Select></Field>
            )}
            <Field label="Service"><Input required value={f.name} onChange={set("name")} placeholder="e.g. Google Workspace, 12 users" /></Field>
            <Field label="Kind"><Select value={f.kind} onChange={set("kind")}>{SERVICE_KINDS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</Select></Field>
            <Field label="Status"><Select value={f.status} onChange={set("status")}><option value="active">Active</option><option value="paused">Paused</option><option value="ended">Ended</option></Select></Field>
          </div>
        </Card>
        <Card className="space-y-3 p-4 sm:p-5">
          <h2 className="text-sm font-semibold">The client pays</h2>
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            <Field label="Quantity"><Input type="number" inputMode="decimal" min="0.001" step="any" value={f.quantity} onChange={set("quantity")} /></Field>
            <Field label="Price each" hint={f.kind === "hosting" ? "Hosting with apps: worked out from the apps" : undefined}><Input type="number" inputMode="decimal" min="0" step="0.01" value={f.price} onChange={set("price")} /></Field>
            <Field label="Every"><Select value={f.billing_cycle} onChange={set("billing_cycle")}>{CYCLES.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</Select></Field>
            <Field label="Next bill date" hint={service ? "When to bill them next" : "Set to the client's usual bill date, so it joins the same invoice"}><Input type="date" value={f.next_bill_date} onChange={set("next_bill_date")} /></Field>
            <Field label="On the invoice as" hint="Its income account and VAT">
              <Select value={f.product_id} onChange={set("product_id")}><option value="">Service income</option>{(products.data?.results ?? []).map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</Select>
            </Field>
            <Field label="VAT">
              <Select value={f.tax_rate_id} onChange={set("tax_rate_id")}><option value="">As the product, or the usual rate</option>{(rates.data?.results ?? []).map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}</Select>
            </Field>
          </div>
          <label className="flex items-start gap-2 text-sm">
            <input type="checkbox" className="mt-0.5" checked={f.usage_based === "true"} onChange={(e) => setF({ ...f, usage_based: e.target.checked ? "true" : "false" })} />
            <span>Usage-based: the amount changes each bill<span className="block text-xs text-stone-500">The price is your estimate. When you make the invoice, type what they actually used; that becomes the next estimate.</span></span>
          </label>
          {f.kind === "prepaid" && (
            <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
              <Field label="Paid in advance from" hint="Shows how much is earned so far and how much is left"><Input type="date" value={f.prepaid_from} onChange={set("prepaid_from")} /></Field>
              <Field label="to"><Input type="date" value={f.prepaid_to} onChange={set("prepaid_to")} /></Field>
            </div>
          )}
        </Card>
        <Card className="space-y-3 p-4 sm:p-5">
          <h2 className="text-sm font-semibold">It costs you <span className="font-normal text-stone-500">(your estimate)</span></h2>
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            <Field label="Cost of providing it" hint="Your estimate, per cost cycle: your share of usage-based bills is fine"><Input type="number" inputMode="decimal" min="0" step="0.01" value={f.cost} onChange={set("cost")} /></Field>
            <Field label="Every"><Select value={f.cost_cycle} onChange={set("cost_cycle")}>{CYCLES.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</Select></Field>
          </div>
        </Card>
        <Card className="p-4 sm:p-5">
          <button type="button" className="text-sm font-medium text-brand-700 hover:underline" aria-expanded={more} onClick={() => setMore(!more)}>
            {more ? "Hide more" : "More: its own contract, reminders and notes"}
          </button>
          {more && (
            <div className="mt-3 space-y-3">
              <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
                <Field label="Own contract starts" hint="Only if this service has its own contract. Usually the client's account contract covers it."><Input type="date" value={f.contract_start} onChange={set("contract_start")} /></Field>
                <Field label="Own contract ends"><Input type="date" value={f.contract_end} onChange={set("contract_end")} /></Field>
                <Field label="Remind (days before)" hint="Before its bill date"><Input type="number" inputMode="numeric" min="0" max="365" value={f.remind_days} onChange={set("remind_days")} /></Field>
                {hasSupplier && d.track_supplier_payments && (
                  <Field label="Supplier renewal date" hint="Clear it to stop the supplier reminders for this service"><Input type="date" value={f.supplier_renewal_date} onChange={set("supplier_renewal_date")} /></Field>
                )}
              </div>
              <Field label="Notes"><Textarea rows={3} value={f.notes} onChange={set("notes")} /></Field>
            </div>
          )}
          {money && (
            <div className="mt-3"><Field label="Why the change?" hint="Kept in the history, to show the client when and why their bill changed">
              <Input value={f.reason} onChange={set("reason")} placeholder="e.g. Supplier price rise from January" />
            </Field></div>
          )}
        </Card>
        <FormError error={save.error} />
        <div className="sticky bottom-0 z-10 flex justify-end gap-2 rounded-lg border border-stone-200 bg-white/95 px-4 py-3 backdrop-blur">
          <Button type="button" variant="secondary" onClick={() => router.push(back)}>Cancel</Button>
          <Button type="submit" loading={save.isPending}>{service ? "Save" : "Add the service"}</Button>
        </div>
      </form>
    </div>
  );
}
