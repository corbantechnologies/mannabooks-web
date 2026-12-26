"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import { useState } from "react";
import toast from "react-hot-toast";

import { Button, Card, ErrorState, Field, FormError, Input, PageHeader, Select, Spinner } from "@/components/ui";
import { useAccounts } from "@/lib/api/accounting";
import { api, unwrap } from "@/lib/api/client";
import { type ManufacturingSettings, useManufacturingSettings } from "@/lib/api/manufacturing";
import { useWorkspace } from "@/lib/workspace";

/** How the business costs what it makes. */
export default function ProductionSettingsPage() {
  const { slug } = useWorkspace();
  const settings = useManufacturingSettings(slug);
  if (settings.error) return <ErrorState error={settings.error} />;
  if (!settings.data) return <Spinner />;
  return <SettingsForm initial={settings.data} />;
}

function SettingsForm({ initial: s }: { initial: ManufacturingSettings }) {
  const { slug, can } = useWorkspace();
  const qc = useQueryClient();
  const accounts = useAccounts(slug);
  const [f, setF] = useState({ multi_day: s.multi_day ?? false, add_costs_to_stock: s.add_costs_to_stock ?? false, labour_account_id: s.labour_account_id ?? "", overhead_account_id: s.overhead_account_id ?? "",
    labour_rate: String(Number(s.labour_rate ?? 0)), target_margin: String(Number(s.target_margin ?? 0)), low_margin: String(Number(s.low_margin ?? 20)),
    prices_include_vat: s.prices_include_vat == null ? "" : s.prices_include_vat ? "yes" : "no" });
  const save = useMutation({
    mutationFn: async () => unwrap(await api.PATCH("/api/v1/w/{workspace}/bills-of-materials/settings/", { params: { path: { workspace: slug } }, body: {
      ...f, labour_account_id: f.labour_account_id || null, overhead_account_id: f.overhead_account_id || null, labour_rate: f.labour_rate || "0", target_margin: f.target_margin || "0",
      low_margin: f.low_margin || "0", prices_include_vat: f.prices_include_vat === "" ? null : f.prices_include_vat === "yes" } as never })),
    onSuccess: () => { toast.success("Saved"); for (const key of ["manufacturing-settings", "boms", "bom"]) void qc.invalidateQueries({ queryKey: [key, slug] }); },
  });
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => setF((p) => ({ ...p, [k]: e.target.value }));
  const expense = (accounts.data ?? []).filter((a) => a.account_type === "expense" && a.is_active);
  const ro = !can("manufacturing.manage");
  const account = (label: string, key: "labour_account_id" | "overhead_account_id") => (
    <Field label={label}><Select disabled={!f.add_costs_to_stock} value={f[key]} onChange={set(key)}><option value="">Labour and overheads put into products (usual)</option>{expense.map((a) => <option key={a.id} value={a.id}>{a.code} {a.name}</option>)}</Select></Field>
  );
  return (
    <div className="w-full">
      <Link href={`/w/${slug}/manufacturing/production`} className="text-sm text-stone-500 hover:underline">&larr; Production</Link>
      <PageHeader title="Production settings" guide="manufacturing" description="How labour and overheads are treated, and the margins recipes are measured against." />
      <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); save.mutate(); }}>
        <fieldset disabled={ro} className="grid min-w-0 gap-4 lg:grid-cols-2">
          <Card className="space-y-3 p-4">
            <h2 className="text-sm font-semibold">Labour and overheads in your books</h2>
            <label className="flex items-start gap-2 text-sm"><input type="checkbox" className="mt-1" checked={f.add_costs_to_stock} onChange={(e) => setF((p) => ({ ...p, add_costs_to_stock: e.target.checked }))} />
              <span>Add them to the value of what is produced <span className="block text-xs text-stone-500">Wages and gas you already paid as expenses then sit in stock until the goods are sold. The same amount comes off your expenses when an order is completed, so nothing is counted twice. Ask your accountant before switching this on. Off: they only show in recipe costs and margins. Products made when sold always cost their ingredients only.</span></span></label>
            <label className="flex items-start gap-2 text-sm"><input type="checkbox" className="mt-1" checked={f.multi_day} onChange={(e) => setF((p) => ({ ...p, multi_day: e.target.checked }))} />
              <span>Orders can run over several days <span className="block text-xs text-stone-500">Starting an order takes its ingredients out of stock, and their cost waits in Work in progress until you finish it. Off: an order is completed in one step.</span></span></label>
            {account("Labour comes off", "labour_account_id")}
            {account("Overheads come off", "overhead_account_id")}
          </Card>
          <Card className="space-y-3 p-4">
            <h2 className="text-sm font-semibold">Costs and margins</h2>
            <Field label="What an hour of production labour costs (KES)" hint="Filled in when a recipe counts labour by the hour. 0: leave it blank."><Input inputMode="decimal" value={f.labour_rate} onChange={set("labour_rate")} /></Field>
            <Field label="Margin you want (%)" hint="Recipes show the price that gives it. A recipe can have its own. 0: none."><Input inputMode="decimal" value={f.target_margin} onChange={set("target_margin")} /></Field>
            <Field label="Mark margins below this as low (%)"><Input inputMode="decimal" value={f.low_margin} onChange={set("low_margin")} /></Field>
            <Field label="Do your product prices include VAT?" hint="Margins are worked out on the price before VAT."><Select value={f.prices_include_vat} onChange={set("prices_include_vat")}>
              <option value="">Work it out: yes if you use the till</option><option value="yes">Yes, they include VAT</option><option value="no">No, VAT is added on top</option></Select></Field>
          </Card>
        </fieldset>
        <FormError error={save.error} />
        {!ro && <div className="flex justify-end"><Button type="submit" loading={save.isPending}>Save settings</Button></div>}
      </form>
    </div>
  );
}
