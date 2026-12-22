"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import toast from "react-hot-toast";

import { AsPage, Badge, Button, Card, ErrorState, Field, FormError, Input, Modal, PageHeader, Spinner, Table, Td, Textarea } from "@/components/ui";
import { api, unwrap } from "@/lib/api/client";
import { fmt } from "@/lib/format";
import { useFormParam } from "@/lib/page-form";

const MODULES = ["sales", "pos", "store", "purchasing", "inventory", "manufacturing", "banking", "people", "projects", "crm", "control"];
type Plan = { id: string; key: string; all_addons?: boolean; addons?: string[]; name: string; description?: string; price_monthly?: string; price_yearly?: string; modules?: unknown; features?: unknown; highlights?: unknown; max_users?: number | null; max_documents_month?: number | null; email_allowance?: number | null; payroll_per_employee?: string; payroll_minimum?: string; is_free?: boolean; is_public?: boolean; is_active?: boolean };

const NEW_PLAN: Plan = { id: "", key: "", name: "", price_monthly: "0", price_yearly: "0", modules: ["sales", "banking"], is_public: false, is_active: true };

export default function PlansPage() {
  const plans = useQuery({ queryKey: ["platform-plans"], queryFn: async () => unwrap(await api.GET("/api/v1/platform/plans/")) });
  const [planParam, setPlanParam] = useFormParam();
  const editing = planParam === "new" ? NEW_PLAN : (plans.data ?? []).find((x) => x.key === planParam) ?? null;
  const setEditing = (v: Plan | null) => setPlanParam(v ? (v.id ? v.key : "new") : null);
  if (plans.isLoading) return <Spinner />;
  if (plans.error) return <ErrorState error={plans.error} />;
  if (editing) {
    return <AsPage guide="plan-and-billing"><EditPlan plan={editing as Plan} onClose={() => setEditing(null)} /></AsPage>;
  }
  return (
    <div className="w-full">
      <PageHeader title="Plans and prices" description="What each plan costs and includes, its add-ons among them. A new price applies from each business's next payment; nobody is charged more mid-period."
        actions={<Button onClick={() => setEditing(NEW_PLAN)}>New plan</Button>} />
      <Card>
        <Table head={["Plan", "Monthly", "Yearly", "Team", "Documents a month", "Payroll add-on", "Modules", "Add-ons included", ""]}>
          {(plans.data as Plan[]).map((p) => (
            <tr key={p.id}>
              <Td><span className="font-medium">{p.name}</span> <span className="font-mono text-xs text-stone-500">{p.key}</span>{!p.is_public && <Badge>Hidden</Badge>}{!p.is_active && <Badge tone="red">Off</Badge>}</Td>
              <Td className="text-right font-mono">{fmt(p.price_monthly)}</Td>
              <Td className="text-right font-mono">{fmt(p.price_yearly)}</Td>
              <Td className="text-right">{p.max_users ?? "Any"}</Td>
              <Td className="text-right">{p.max_documents_month ?? "Any"}</Td>
              <Td className="text-right font-mono text-xs">{Number(p.payroll_per_employee) ? `${fmt(p.payroll_per_employee)}/employee, min ${fmt(p.payroll_minimum)}` : "-"}</Td>
              <Td className="max-w-64 text-xs text-stone-600">{((p.modules as string[]) ?? []).join(", ")}</Td>
              <Td className="max-w-48 text-xs text-stone-600">{p.all_addons ? "All, new ones too" : ((p.addons ?? []).join(", ") || "-")}</Td>
              <Td><button type="button" className="text-xs text-brand-700 hover:underline" onClick={() => setEditing(p)}>Edit</button></Td>
            </tr>
          ))}
        </Table>
      </Card>
    </div>
  );
}

function EditPlan({ plan, onClose }: { plan: Plan; onClose: () => void }) {
  const qc = useQueryClient();
  const creating = !plan.id;
  const addons = useQuery({ queryKey: ["platform-addons"], queryFn: async () => unwrap(await api.GET("/api/v1/platform/addons/")) as unknown as { key: string; label: string }[] });
  const [extra, setExtra] = useState({ key: plan.key, all_addons: plan.all_addons ?? false, addon_keys: plan.addons ?? [] });
  const [f, setF] = useState({
    name: plan.name, description: plan.description ?? "", price_monthly: String(Number(plan.price_monthly ?? 0)), price_yearly: String(Number(plan.price_yearly ?? 0)),
    max_users: plan.max_users != null ? String(plan.max_users) : "", max_documents_month: plan.max_documents_month != null ? String(plan.max_documents_month) : "",
    email_allowance: plan.email_allowance != null ? String(plan.email_allowance) : "",
    payroll_per_employee: String(Number(plan.payroll_per_employee ?? 0)), payroll_minimum: String(Number(plan.payroll_minimum ?? 0)),
    modules: (plan.modules as string[]) ?? [], is_public: plan.is_public ?? true, is_active: plan.is_active ?? true,
    highlights: ((plan.highlights as string[]) ?? []).join(String.fromCharCode(10)),
  });
  const monthly = Number(f.price_monthly) || 0;
  const freeMonths = monthly ? Math.round((12 * monthly - (Number(f.price_yearly) || 0)) / monthly) : 0;
  const save = useMutation({
    mutationFn: async () => {
      const body = {
        ...f, max_users: f.max_users ? Number(f.max_users) : null, max_documents_month: f.max_documents_month ? Number(f.max_documents_month) : null,
        email_allowance: f.email_allowance ? Number(f.email_allowance) : null,
        highlights: f.highlights.split(String.fromCharCode(10)).map((x) => x.trim()).filter(Boolean), all_addons: extra.all_addons, addon_keys: extra.addon_keys,
      };
      return creating
        ? unwrap(await api.POST("/api/v1/platform/plans/", { body: { ...body, key: extra.key.trim().toLowerCase() } as never }))
        : unwrap(await api.PATCH("/api/v1/platform/plans/{id}/", { params: { path: { id: plan.id } }, body: body as never }));
    },
    onSuccess: () => { toast.success(creating ? "Plan created" : "Plan saved"); void qc.invalidateQueries({ queryKey: ["platform-plans"] }); onClose(); },
  });
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => setF((p) => ({ ...p, [k]: e.target.value }));
  return (
    <Modal size="lg" open title={creating ? "New plan" : `Edit ${plan.name}`} onClose={onClose}>
      <form className="space-y-3" onSubmit={(e) => { e.preventDefault(); save.mutate(); }}>
        <div className="grid gap-3 sm:grid-cols-2">
          {creating && <Field label="Key" hint="Short and lower case, e.g. biashara-plus. It can't change later."><Input required pattern="[a-z0-9-]+" value={extra.key} onChange={(e) => setExtra((x) => ({ ...x, key: e.target.value }))} /></Field>}
          <Field label="Name"><Input required value={f.name} onChange={set("name")} /></Field>
          <Field label="Description"><Input value={f.description} onChange={set("description")} /></Field>
          <Field label="Monthly (KES, VAT included)"><Input inputMode="decimal" value={f.price_monthly} onChange={set("price_monthly")} /></Field>
          <Field label="Yearly (KES)" hint={monthly ? (freeMonths > 0 ? `${freeMonths} month${freeMonths === 1 ? "" : "s"} free against paying monthly` : "No saving against paying monthly") : undefined}>
            <Input inputMode="decimal" value={f.price_yearly} onChange={set("price_yearly")} />
          </Field>
          <Field label="Team members" hint="Blank: any. Accountants and self-service staff are free."><Input inputMode="numeric" value={f.max_users} onChange={set("max_users")} /></Field>
          <Field label="Documents a month" hint="Blank: any"><Input inputMode="numeric" value={f.max_documents_month} onChange={set("max_documents_month")} /></Field>
          <Field label="Automatic emails a month" hint="Reminders by email; after that only in the bell. Blank: any"><Input inputMode="numeric" value={f.email_allowance} onChange={set("email_allowance")} /></Field>
          <Field label="Payroll per employee (KES)"><Input inputMode="decimal" value={f.payroll_per_employee} onChange={set("payroll_per_employee")} /></Field>
          <Field label="Payroll minimum (KES)"><Input inputMode="decimal" value={f.payroll_minimum} onChange={set("payroll_minimum")} /></Field>
        </div>
        <div>
          <p className="mb-1 text-sm font-medium text-stone-700">Modules</p>
          <div className="flex flex-wrap gap-3 text-sm">
            {MODULES.map((m) => <label key={m} className="flex items-center gap-1.5"><input type="checkbox" checked={f.modules.includes(m)} onChange={(e) => setF((p) => ({ ...p, modules: e.target.checked ? [...p.modules, m] : p.modules.filter((x) => x !== m) }))} /> {m}</label>)}
          </div>
        </div>
        <div>
          <p className="mb-1 text-sm font-medium text-stone-700">Add-ons included at no charge</p>
          <label className="mb-2 flex items-center gap-2 text-sm"><input type="checkbox" checked={extra.all_addons} onChange={(e) => setExtra((x) => ({ ...x, all_addons: e.target.checked }))} /> Every add-on, new ones too</label>
          {!extra.all_addons && <div className="flex flex-wrap gap-3 text-sm">
            {(addons.data ?? []).map((a) => <label key={a.key} className="flex items-center gap-1.5"><input type="checkbox" checked={extra.addon_keys.includes(a.key)}
              onChange={(e) => setExtra((x) => ({ ...x, addon_keys: e.target.checked ? [...x.addon_keys, a.key] : x.addon_keys.filter((k) => k !== a.key) }))} /> {a.label}</label>)}
          </div>}
          <p className="mt-1 text-xs text-stone-500">Businesses on this plan still switch on the add-ons they want; included ones cost nothing.</p>
        </div>
        <Field label="Extra lines on the pricing page" hint="One per line, shown under the modules, e.g. Tasks with insights. Changes show on the pricing page straight away.">
          <Textarea rows={5} value={f.highlights} onChange={set("highlights")} />
        </Field>
        <div className="flex gap-4 text-sm">
          <label className="flex items-center gap-2"><input type="checkbox" checked={f.is_public} onChange={(e) => setF((p) => ({ ...p, is_public: e.target.checked }))} /> Shown on the pricing page</label>
          <label className="flex items-center gap-2"><input type="checkbox" checked={f.is_active} onChange={(e) => setF((p) => ({ ...p, is_active: e.target.checked }))} /> Available</label>
        </div>
        <FormError error={save.error} />
        <div className="flex justify-end gap-2"><Button type="button" variant="secondary" onClick={onClose}>Cancel</Button><Button type="submit" loading={save.isPending}>Save</Button></div>
      </form>
    </Modal>
  );
}
