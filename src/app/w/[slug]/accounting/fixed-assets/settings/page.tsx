"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import { useState } from "react";
import toast from "react-hot-toast";

import { Button, Card, ErrorState, Field, FormError, Input, PageHeader, Select, Spinner } from "@/components/ui";
import { useAccounts } from "@/lib/api/accounting";
import { type TaxClass, useAssetSettings } from "@/lib/api/assets";
import { api, unwrap } from "@/lib/api/client";
import { useWorkspace } from "@/lib/workspace";

/** How the business runs its assets: automatic depreciation, the repairs account, reminders, and its KRA wear and tear classes. */
type Form = { auto_depreciate: boolean; auto_depreciate_day: string; capitalise_from: string; repairs_account_id: string; technician_hourly_cost: string; maintenance_remind_days: string;
  warranty_remind_days: string; staff_reports: string; handover_confirm: boolean; collect_remind_days: string; replace_at_percent: string; lights_blink: boolean; tax_classes: TaxClass[] };

export default function AssetSettingsPage() {
  const { slug } = useWorkspace();
  const settings = useAssetSettings(slug);
  if (settings.error) return <ErrorState error={settings.error} />;
  if (!settings.data) return <Spinner />;
  const s = settings.data;
  return <SettingsForm initial={{ auto_depreciate: s.auto_depreciate ?? true, auto_depreciate_day: String(s.auto_depreciate_day ?? 1), capitalise_from: String(s.capitalise_from ?? "0"),
    repairs_account_id: s.repairs_account_id ?? "", technician_hourly_cost: String(s.technician_hourly_cost ?? "0"), maintenance_remind_days: String(s.maintenance_remind_days ?? 7), warranty_remind_days: String(s.warranty_remind_days ?? 30),
    staff_reports: s.staff_reports ?? "any", handover_confirm: s.handover_confirm ?? true, collect_remind_days: String(s.collect_remind_days ?? 7), replace_at_percent: String(s.replace_at_percent ?? 50),
    lights_blink: s.lights_blink ?? true, tax_classes: (s.tax_classes ?? []) as unknown as TaxClass[] }} />;
}

function SettingsForm({ initial }: { initial: Form }) {
  const { slug, can, context } = useWorkspace();
  const qc = useQueryClient();
  const addon = ((context.addons_on ?? []) as string[]).includes("assets");
  const accounts = useAccounts(slug);
  const [f, setF] = useState<Form>(initial);
  const save = useMutation({
    mutationFn: async () => unwrap(await api.PATCH("/api/v1/w/{workspace}/fixed-assets/settings/", { params: { path: { workspace: slug } }, body: {
      ...f, auto_depreciate_day: Number(f.auto_depreciate_day), maintenance_remind_days: Number(f.maintenance_remind_days), warranty_remind_days: Number(f.warranty_remind_days), collect_remind_days: Number(f.collect_remind_days), replace_at_percent: Number(f.replace_at_percent),
      repairs_account_id: f.repairs_account_id || null, technician_hourly_cost: f.technician_hourly_cost || "0",
    } as never })),
    onSuccess: () => { toast.success("Saved"); for (const k of ["asset-settings", "asset-lights", "asset-locations", "fixed-assets", "fixed-asset"]) void qc.invalidateQueries({ queryKey: [k, slug] }); },
  });
  const set = (k: keyof Form) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => setF((p) => ({ ...p, [k]: e.target.value }));
  const setClass = (i: number, k: keyof TaxClass, v: string) => setF((p) => ({ ...p, tax_classes: p.tax_classes.map((c, j) => (j === i ? { ...c, [k]: v } : c)) }));
  const expense = (accounts.data ?? []).filter((a) => a.account_type === "expense" && a.is_active);
  const ro = !can("fixedassets.manage");
  return (
    <div className="w-full">
      <Link href={`/w/${slug}/accounting/fixed-assets`} className="text-sm text-stone-500 hover:underline">&larr; Asset register</Link>
      <PageHeader title="Asset settings" guide="fixed-assets" description="How depreciation runs, where repair costs go, when you are reminded, and the classes and rates used for KRA wear and tear." />
      <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); save.mutate(); }}>
        <fieldset disabled={ro} className="grid gap-4 lg:grid-cols-2">
          <Card className="space-y-3 p-4">
            <h2 className="text-sm font-semibold">Depreciation</h2>
            <label className="flex items-start gap-2 text-sm"><input type="checkbox" className="mt-1" checked={f.auto_depreciate} onChange={(e) => setF((p) => ({ ...p, auto_depreciate: e.target.checked }))} />
              <span>Run last month&apos;s depreciation by itself <span className="block text-xs text-stone-500">Only when every earlier month has been run and the month is open. Catching up several months stays with you; the month page shows when it is due.</span></span></label>
            <Field label="On day of the month" hint="1 to 28."><Input type="number" min="1" max="28" value={f.auto_depreciate_day} onChange={set("auto_depreciate_day")} /></Field>
            <Field label="Capitalise purchases from (KES)" hint="Bill lines on fixed asset accounts below this are marked as small, to track only. 0: no limit."><Input type="number" min="0" step="0.01" value={f.capitalise_from} onChange={set("capitalise_from")} /></Field>
          </Card>
          <Card className="space-y-3 p-4">
            <h2 className="text-sm font-semibold">Repairs and reminders</h2>
            <Field label="Repairs and servicing go to"><Select value={f.repairs_account_id} onChange={set("repairs_account_id")}><option value="">Repairs and maintenance (usual)</option>
              {expense.map((a) => <option key={a.id} value={a.id}>{a.code} {a.name}</option>)}</Select></Field>
            {addon && <>
              <Field label="What an hour of your own technician costs" hint="Filled in on jobs, and can be changed on each entry."><Input type="number" min="0" step="0.01" value={f.technician_hourly_cost} onChange={set("technician_hourly_cost")} /></Field>
              <Field label="Remind before maintenance is due (days)" hint="For new maintenance plans."><Input type="number" min="0" value={f.maintenance_remind_days} onChange={set("maintenance_remind_days")} /></Field>
              <Field label="Remind before a warranty or insurance ends (days)"><Input type="number" min="0" value={f.warranty_remind_days} onChange={set("warranty_remind_days")} /></Field>
            </>}
          </Card>
          {addon && <Card className="space-y-3 p-4">
            <h2 className="text-sm font-semibold">Staff</h2>
            <Field label="Staff can report a fault on" hint="From Report a fault in the menu, My page, or by scanning a label."><Select value={f.staff_reports} onChange={set("staff_reports")}>
              <option value="any">Any item</option><option value="own">Only the items they hold</option><option value="off">Nothing: only people who manage assets</option></Select></Field>
            <label className="flex items-start gap-2 text-sm"><input type="checkbox" className="mt-1" checked={f.handover_confirm} onChange={(e) => setF((p) => ({ ...p, handover_confirm: e.target.checked }))} />
              <span>Ask people to confirm what they are given <span className="block text-xs text-stone-500">Whoever an item is moved to is asked, on My page, to confirm they have it and its condition.</span></span></label>
            <Field label="Remind before someone leaves (days)" hint="You are told what to collect this many days before their last day, and on the day."><Input type="number" min="0" value={f.collect_remind_days} onChange={set("collect_remind_days")} /></Field>
          </Card>}
          {addon && <Card className="space-y-3 p-4">
            <h2 className="text-sm font-semibold">Repair or replace</h2>
            <Field label="Suggest replacing when a year's upkeep reaches (% of its cost)" hint="Used in the Repair or replace report."><Input type="number" min="1" value={f.replace_at_percent} onChange={set("replace_at_percent")} /></Field>
            <h2 className="pt-2 text-sm font-semibold">Lights</h2>
            <label className="flex items-start gap-2 text-sm"><input type="checkbox" className="mt-1" checked={f.lights_blink} onChange={(e) => setF((p) => ({ ...p, lights_blink: e.target.checked }))} />
              <span>Blink the lights that need attention <span className="block text-xs text-stone-500">Faults, missing items, overdue services and work under way. Off: the colours stay, without moving.</span></span></label>
          </Card>}
          <Card className="space-y-3 p-4 lg:col-span-2">
            <h2 className="text-sm font-semibold">KRA wear and tear classes</h2>
            <p className="text-xs text-stone-500">These start from Kenya&apos;s Second Schedule rates. Your tax adviser may change them as the law changes. Straight line takes the rate of the cost each year; reducing balance takes it of the tax value left.</p>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead><tr className="text-left text-xs text-stone-500"><th className="py-1 pr-2">Key</th><th className="py-1 pr-2">Class</th><th className="w-28 py-1 pr-2">Rate (%)</th><th className="w-48 py-1 pr-2">Method</th><th className="w-8" /></tr></thead>
                <tbody>
                  {f.tax_classes.map((c, i) => (
                    <tr key={i}>
                      <td className="py-1 pr-2"><Input aria-label="Key" value={c.key} onChange={(e) => setClass(i, "key", e.target.value)} /></td>
                      <td className="py-1 pr-2"><Input aria-label="Class" value={c.label} onChange={(e) => setClass(i, "label", e.target.value)} /></td>
                      <td className="py-1 pr-2"><Input aria-label="Rate" type="number" min="0" max="100" step="0.5" value={c.rate} onChange={(e) => setClass(i, "rate", e.target.value)} /></td>
                      <td className="py-1 pr-2"><Select aria-label="Method" value={c.method} onChange={(e) => setClass(i, "method", e.target.value)}><option value="straight_line">Straight line</option><option value="reducing_balance">Reducing balance</option></Select></td>
                      <td><button type="button" className="text-red-600" aria-label="Remove" onClick={() => setF((p) => ({ ...p, tax_classes: p.tax_classes.filter((_, j) => j !== i) }))}>&times;</button></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <Button type="button" variant="secondary" onClick={() => setF((p) => ({ ...p, tax_classes: [...p.tax_classes, { key: "", label: "", rate: "0", method: "reducing_balance" }] }))}>Add a class</Button>
          </Card>
        </fieldset>
        <FormError error={save.error} />
        {!ro && <div className="flex justify-end"><Button type="submit" loading={save.isPending}>Save settings</Button></div>}
      </form>
    </div>
  );
}
