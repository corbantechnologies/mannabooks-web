"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import toast from "react-hot-toast";

import { AsPage, Badge, Button, Card, ErrorState, Field, FormError, Input, Modal, PageHeader, Spinner, Table, Td, Textarea } from "@/components/ui";
import { api, unwrap } from "@/lib/api/client";
import { fmt, fmtDate } from "@/lib/format";
import { useFormParam } from "@/lib/page-form";

type AddOn = { id: string; key: string; label: string; price_monthly: string; price_yearly: string; free_until?: string | null; trial_days: number; plans: string[]; limits: Record<string, unknown>; is_active: boolean };

/** MannaBooks staff: what each add-on costs, its launch offer, its trial, the plans that include it and its limits. */
export default function AddOnsAdminPage() {
  const addons = useQuery({ queryKey: ["platform-addons"], queryFn: async () => unwrap(await api.GET("/api/v1/platform/addons/")) as unknown as AddOn[] });
  const plans = useQuery({ queryKey: ["platform-plans"], queryFn: async () => unwrap(await api.GET("/api/v1/platform/plans/")) });
  const [param, setParam] = useFormParam();
  const editing = (addons.data ?? []).find((a) => a.key === param) ?? null;
  if (addons.isLoading || plans.isLoading) return <Spinner />;
  if (addons.error || plans.error) return <ErrorState error={addons.error ?? plans.error} />;
  const planName = (key: string) => (plans.data ?? []).find((p) => p.key === key)?.name ?? key;
  if (editing) {
    return <AsPage guide="plan-and-billing"><EditAddOn addon={editing} plans={(plans.data ?? []).map((p) => ({ key: p.key, name: p.name }))} onClose={() => setParam(null)} /></AsPage>;
  }
  return (
    <div className="w-full">
      <PageHeader title="Add-ons and prices"
        description="Each add-on's price, free launch period, trial and the plans that include it. A new price applies from each business's next payment; nobody is charged more mid-period." />
      <Card>
        <Table head={["Add-on", "Monthly", "Yearly", "Free for everyone until", "Trial", "Included in", "Limits", ""]}>
          {(addons.data ?? []).map((a) => (
            <tr key={a.id}>
              <Td><span className="font-medium">{a.label}</span> <span className="font-mono text-xs text-stone-500">{a.key}</span>{!a.is_active && <Badge tone="red">Not offered</Badge>}</Td>
              <Td className="text-right font-mono">{fmt(a.price_monthly)}</Td>
              <Td className="text-right font-mono">{fmt(a.price_yearly)}</Td>
              <Td>{a.free_until ? fmtDate(a.free_until) : "-"}</Td>
              <Td className="text-right">{a.trial_days ? `${a.trial_days} days` : "-"}</Td>
              <Td className="text-xs text-stone-600">{a.plans.length ? a.plans.map(planName).join(", ") : "-"}</Td>
              <Td className="font-mono text-xs text-stone-600">{Object.keys(a.limits ?? {}).length ? JSON.stringify(a.limits) : "-"}</Td>
              <Td><button type="button" className="text-xs text-brand-700 hover:underline" onClick={() => setParam(a.key)}>Edit</button></Td>
            </tr>
          ))}
        </Table>
      </Card>
    </div>
  );
}

function EditAddOn({ addon, plans, onClose }: { addon: AddOn; plans: { key: string; name: string }[]; onClose: () => void }) {
  const qc = useQueryClient();
  const [f, setF] = useState({
    price_monthly: String(Number(addon.price_monthly)), price_yearly: String(Number(addon.price_yearly)), free_until: addon.free_until ?? "",
    trial_days: String(addon.trial_days), plans: addon.plans, limits: Object.keys(addon.limits ?? {}).length ? JSON.stringify(addon.limits, null, 2) : "",
    is_active: addon.is_active,
  });
  const save = useMutation({
    mutationFn: async () => {
      let limits: unknown = {};
      try { limits = f.limits.trim() ? JSON.parse(f.limits) : {}; } catch { throw new Error("Limits must be JSON, for example {\"storage_gb\": 5}."); }
      return unwrap(await api.PATCH("/api/v1/platform/addons/{id}/", { params: { path: { id: addon.id } }, body: {
        price_monthly: f.price_monthly || "0", price_yearly: f.price_yearly || "0", free_until: f.free_until || null, trial_days: Number(f.trial_days) || 0,
        plans: f.plans, limits, is_active: f.is_active,
      } as never }));
    },
    onSuccess: () => { toast.success("Add-on saved"); qc.invalidateQueries({ queryKey: ["platform-addons"] }); onClose(); },
  });
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => setF((p) => ({ ...p, [k]: e.target.value }));
  return (
    <Modal size="lg" open title={`Edit ${addon.label}`} onClose={onClose}>
      <form className="space-y-3" onSubmit={(e) => { e.preventDefault(); save.mutate(); }}>
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Monthly (KES, VAT included)"><Input inputMode="decimal" value={f.price_monthly} onChange={set("price_monthly")} /></Field>
          <Field label="Yearly (KES)" hint="A yearly payment never charges more than this"><Input inputMode="decimal" value={f.price_yearly} onChange={set("price_yearly")} /></Field>
          <Field label="Free for everyone until" hint="A launch offer. Blank: none"><Input type="date" value={f.free_until} onChange={set("free_until")} /></Field>
          <Field label="Trial days" hint="Free days when a business first switches it on"><Input inputMode="numeric" value={f.trial_days} onChange={set("trial_days")} /></Field>
        </div>
        <div>
          <p className="mb-1 text-sm font-medium text-stone-700">Included at no charge in</p>
          <div className="flex flex-wrap gap-3 text-sm">
            {plans.map((p) => <label key={p.key} className="flex items-center gap-1.5"><input type="checkbox" checked={f.plans.includes(p.key)} onChange={(e) => setF((x) => ({ ...x, plans: e.target.checked ? [...x.plans, p.key] : x.plans.filter((k) => k !== p.key) }))} /> {p.name}</label>)}
          </div>
        </div>
        <Field label="Limits (JSON)" hint='For example {"storage_gb": 5} for Documents. Blank: none'><Textarea rows={4} className="font-mono text-xs" value={f.limits} onChange={set("limits")} /></Field>
        <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={f.is_active} onChange={(e) => setF((p) => ({ ...p, is_active: e.target.checked }))} /> Offered (businesses can switch it on)</label>
        <FormError error={save.error} />
        <div className="flex justify-end gap-2"><Button type="button" variant="secondary" onClick={onClose}>Cancel</Button><Button type="submit" loading={save.isPending}>Save</Button></div>
      </form>
    </Modal>
  );
}
