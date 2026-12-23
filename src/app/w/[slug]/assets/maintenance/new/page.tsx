"use client";

import { useMutation, useQuery } from "@tanstack/react-query";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";
import toast from "react-hot-toast";

import { useAssetChecklists } from "@/components/job-work";
import { Button, Card, Field, FormError, Input, PageHeader, Select, Spinner, Textarea } from "@/components/ui";
import { JOB_KINDS, type MaintenancePlan } from "@/lib/api/assets";
import { api, unwrap } from "@/lib/api/client";
import { useSuppliers } from "@/lib/api/purchasing";
import { todayIso } from "@/lib/format";
import { useWorkspace } from "@/lib/workspace";

/** Report a repair, or book a service, inspection or upgrade, for one asset. */
export default function NewJobPage() {
  const { slug } = useWorkspace();
  const params = useSearchParams();
  const plans = useQuery({ queryKey: ["asset-plans", slug], queryFn: async () => unwrap(await api.GET("/api/v1/w/{workspace}/assets/plans/", { params: { path: { workspace: slug }, query: { page_size: 500 } as never } })) });
  if (plans.isLoading) return <Spinner />;
  const plan = (plans.data?.results ?? []).find((p) => p.id === params.get("plan"));
  return <JobForm assetId={params.get("asset") ?? ""} plan={plan} plans={plans.data?.results ?? []} />;
}

function JobForm({ assetId, plan, plans }: { assetId: string; plan?: MaintenancePlan; plans: MaintenancePlan[] }) {
  const { slug } = useWorkspace();
  const router = useRouter();
  const suppliers = useSuppliers(slug);
  const assets = useQuery({ queryKey: ["fixed-assets", slug, "picker"], queryFn: async () => unwrap(await api.GET("/api/v1/w/{workspace}/fixed-assets/", { params: { path: { workspace: slug }, query: { page_size: 500 } } })) });
  const staff = useQuery({ queryKey: ["employees", slug, "picker"], queryFn: async () => unwrap(await api.GET("/api/v1/w/{workspace}/employees/", { params: { path: { workspace: slug }, query: { page_size: 200 } } })) });
  const checklists = useAssetChecklists(slug);
  const [f, setF] = useState({
    asset_id: assetId, plan_id: plan?.id ?? "", kind: plan ? "service" : "repair", title: plan?.name ?? "", problem: "",
    reported_on: todayIso(), reported_by_id: "", technician_id: plan?.technician_id ?? "", checklist_id: plan?.checklist_id ?? "", contractor_id: plan?.contractor_id ?? "", supplier_in_charge_id: "", under_warranty: false,
    estimated_cost: plan?.estimated_cost ?? "0", expected_back: "", takes_away: !plan, capitalise: false,
  });
  const asset = (assets.data?.results ?? []).find((a) => a.id === f.asset_id);
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => setF((p) => ({ ...p, [k]: e.target.value }));
  const save = useMutation({
    mutationFn: async () => unwrap(await api.POST("/api/v1/w/{workspace}/assets/jobs/", { params: { path: { workspace: slug } }, body: {
      ...f, plan_id: f.plan_id || null, reported_by_id: f.reported_by_id || null, contractor_id: f.contractor_id || null, supplier_in_charge_id: f.supplier_in_charge_id || null,
      technician_id: f.technician_id || null, checklist_id: f.checklist_id || null,
      expected_back: f.expected_back || null, estimated_cost: f.estimated_cost || "0",
    } as never })),
    onSuccess: (j) => { toast.success(`${j.number} opened`); router.push(`/w/${slug}/assets/maintenance/${j.id}`); },
  });
  const supplierOptions = (suppliers.data?.results ?? []).map((s) => <option key={s.id} value={s.id}>{s.name}</option>);
  return (
    <div className="w-full">
      <Link href={`/w/${slug}/assets/maintenance`} className="text-sm text-stone-500 hover:underline">&larr; Maintenance and repairs</Link>
      <PageHeader title="Report a repair or book a service" guide="fixed-assets" />
      <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); save.mutate(); }}>
        <Card className="grid gap-3 p-4 sm:grid-cols-2 lg:grid-cols-4">
          <div className="sm:col-span-2"><Field label="Asset"><Select required value={f.asset_id} onChange={set("asset_id")}><option value="">Choose the asset</option>
            {(assets.data?.results ?? []).filter((a) => a.status !== "disposed").map((a) => <option key={a.id} value={a.id}>{a.number} {a.name}{a.tag ? ` (${a.tag})` : ""}</option>)}</Select></Field></div>
          <Field label="Kind"><Select value={f.kind} onChange={set("kind")}>{JOB_KINDS.map(([k, l]) => <option key={k} value={k}>{l}</option>)}</Select></Field>
          <Field label="Reported on"><Input type="date" required value={f.reported_on} onChange={set("reported_on")} /></Field>
          <div className="sm:col-span-2"><Field label="Title"><Input required value={f.title} onChange={set("title")} placeholder="Not cooling, screen cracked, 6-month service" /></Field></div>
          <Field label="Reported by"><Select value={f.reported_by_id} onChange={set("reported_by_id")}><option value="">Not set</option>{(staff.data?.results ?? []).map((e) => <option key={e.id} value={e.id}>{e.full_name}</option>)}</Select></Field>
          {plans.some((p) => p.asset_id === f.asset_id) && <Field label="Maintenance plan" hint="Its next date moves on when this is done.">
            <Select value={f.plan_id} onChange={set("plan_id")}><option value="">None</option>{plans.filter((p) => p.asset_id === f.asset_id).map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</Select></Field>}
          <div className="sm:col-span-2 lg:col-span-4"><Field label="What is wrong, or what is to be done"><Textarea rows={3} value={f.problem} onChange={set("problem")} /></Field></div>
        </Card>
        <Card className="grid gap-3 p-4 sm:grid-cols-2 lg:grid-cols-4">
          <h2 className="text-sm font-semibold sm:col-span-2 lg:col-span-4">Who does it and what it costs</h2>
          <Field label="Repair contractor"><Select value={f.contractor_id} onChange={set("contractor_id")}><option value="">Not chosen yet</option>{supplierOptions}</Select></Field>
          <Field label="Your technician" hint="When your own people do it."><Select value={f.technician_id} onChange={set("technician_id")}><option value="">Nobody</option>{(staff.data?.results ?? []).map((e) => <option key={e.id} value={e.id}>{e.full_name}</option>)}</Select></Field>
          <Field label="Checklist"><Select value={f.checklist_id} onChange={set("checklist_id")}><option value="">None</option>{(checklists.data ?? []).filter((c) => c.is_active && (!c.kind || c.kind === f.kind)).map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</Select></Field>
          <Field label="Supplier in charge" hint={asset?.service_supplier_name ? `Usually ${asset.service_supplier_name}.` : "The seller or warranty holder."}>
            <Select value={f.supplier_in_charge_id} onChange={set("supplier_in_charge_id")}><option value="">{asset?.service_supplier_name ? `${asset.service_supplier_name} (usual)` : "Not set"}</option>{supplierOptions}</Select></Field>
          <Field label="Expected cost"><Input type="number" min="0" step="0.01" value={f.estimated_cost} onChange={set("estimated_cost")} /></Field>
          <Field label="Expected back"><Input type="date" value={f.expected_back} onChange={set("expected_back")} /></Field>
          <label className="flex items-start gap-2 text-sm sm:col-span-2"><input type="checkbox" className="mt-1" checked={f.takes_away} onChange={(e) => setF((p) => ({ ...p, takes_away: e.target.checked }))} />
            <span>It leaves for the work <span className="block text-xs text-stone-500">It shows as away for repair until it is back.</span></span></label>
          <label className="flex items-start gap-2 text-sm"><input type="checkbox" className="mt-1" checked={f.under_warranty} onChange={(e) => setF((p) => ({ ...p, under_warranty: e.target.checked }))} />
            <span>Under warranty{asset?.warranty_until ? <span className="block text-xs text-stone-500">Warranty until {asset.warranty_until}</span> : null}</span></label>
          {f.kind === "upgrade" && asset?.capitalised && <label className="flex items-start gap-2 text-sm"><input type="checkbox" className="mt-1" checked={f.capitalise} onChange={(e) => setF((p) => ({ ...p, capitalise: e.target.checked }))} />
            <span>Adds to its value <span className="block text-xs text-stone-500">The bill goes to the asset account and the cost joins its book value.</span></span></label>}
        </Card>
        <FormError error={save.error} />
        <div className="flex justify-end gap-2"><Button type="button" variant="secondary" onClick={() => router.back()}>Cancel</Button><Button type="submit" loading={save.isPending}>Open the job</Button></div>
      </form>
    </div>
  );
}
