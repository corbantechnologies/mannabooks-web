"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useState } from "react";
import toast from "react-hot-toast";

import { ActionMenu } from "@/components/action-menu";
import { Attachments } from "@/components/attachments";
import { ask } from "@/components/confirm";
import { Meta } from "@/components/document-view";
import { JobWork, useTechnicians } from "@/components/job-work";
import { Badge, Button, Card, ErrorState, Field, FormError, Input, Modal, PageHeader, Select, Spinner, Textarea } from "@/components/ui";
import { CONDITIONS, JOB_STATUS } from "@/lib/api/assets";
import { api, unwrap } from "@/lib/api/client";
import { useSuppliers } from "@/lib/api/purchasing";
import { fmt, fmtDate, todayIso } from "@/lib/format";
import { useWorkspace } from "@/lib/workspace";

/** One job: reported, sent out (or started), back with what was done and its cost, then the contractor's bill. */
export default function JobPage() {
  const { slug, can } = useWorkspace();
  const { id } = useParams<{ id: string }>();
  const qc = useQueryClient();
  const path = { params: { path: { workspace: slug, id } } };
  const [dialog, setDialog] = useState<null | "send" | "done" | "technician">(null);
  const job = useQuery({ queryKey: ["asset-job", slug, id], queryFn: async () => unwrap(await api.GET("/api/v1/w/{workspace}/assets/jobs/{id}/", path)) });
  const done = () => { void qc.invalidateQueries({ queryKey: ["asset-job", slug, id] }); setDialog(null); };
  const step = useMutation({
    mutationFn: async (body: Record<string, unknown>) => unwrap(await api.POST("/api/v1/w/{workspace}/assets/jobs/{id}/step/", { ...path, body: body as never })),
    onSuccess: (j) => { toast.success(j.status_label ?? "Saved"); done(); }, onError: (e) => { if (!dialog) toast.error(e.message); },
  });
  const bill = useMutation({
    mutationFn: async (capitalise: boolean) => unwrap(await api.POST("/api/v1/w/{workspace}/assets/jobs/{id}/bill/", { ...path, params: { ...path.params, query: capitalise ? { capitalise: 1 } : {} } as never })),
    onSuccess: (_, capitalise) => { toast.success(capitalise ? "Added to the asset's value" : "Draft bill made. Check and post it."); done(); }, onError: (e) => toast.error(e.message),
  });
  if (job.isLoading) return <Spinner />;
  if (job.error) return <ErrorState error={job.error} />;
  const j = job.data!;
  const manage = can("assets.manage");
  const open = j.status === "reported" || j.status === "sent";
  return (
    <div className="w-full">
      <Link href={`/w/${slug}/assets/maintenance`} className="text-sm text-stone-500 hover:underline">&larr; Maintenance and repairs</Link>
      <PageHeader title={`${j.number} ${j.title}`} description={`${j.kind_label} of ${j.asset_number} ${j.asset_name}`} guide="fixed-assets"
        actions={manage && <ActionMenu primary label="Actions" actions={[
          { label: j.takes_away ? "Send it out" : "Start the work", onClick: () => { step.reset(); setDialog("send"); }, hidden: j.status !== "reported" },
          { label: j.takes_away ? "It is back: record what was done" : "Mark it done", onClick: () => { step.reset(); setDialog("done"); }, hidden: !open },
          { label: "Make the contractor's bill (draft)", onClick: () => bill.mutate(false), hidden: Boolean(j.bill_id) || !j.contractor_id || !can("bills.create") || j.status === "cancelled" },
          { label: j.technician_id ? "Change the technician" : "Give it to a technician", onClick: () => setDialog("technician"), hidden: !open },
          { label: "Open the bill", href: `/w/${slug}/purchasing/bills/${j.bill_id}`, hidden: !j.bill_id },
          { label: "Add its cost to the asset's value", onClick: () => bill.mutate(true), hidden: !(j.capitalise && j.status === "done" && (j.bill_id ? j.bill_status !== "draft" : Number(j.parts_cost) > 0)) || !can("fixedassets.manage") },
          { label: "Cancel the job", danger: true, onClick: () => void ask("Cancel this job?").then((ok) => ok && step.mutate({ step: "cancel" })), hidden: !open },
          { label: "Reopen", onClick: () => step.mutate({ step: "reopen" }), hidden: j.status !== "cancelled" },
        ]} />} />
      <Card className="mb-4 grid gap-4 p-4 sm:grid-cols-2 lg:grid-cols-4">
        <Meta label="Status"><Badge tone={JOB_STATUS[j.status ?? "reported"].tone}>{j.status_label}</Badge></Meta>
        <Meta label="Asset"><Link className="text-brand-700 hover:underline" href={`/w/${slug}/accounting/fixed-assets/${j.asset_id}`}>{j.asset_number} {j.asset_name}</Link>{j.asset_place ? <span className="block text-xs text-stone-500">{j.asset_place}</span> : null}</Meta>
        <Meta label="Reported">{fmtDate(j.reported_on)}{j.reported_by_name ? ` by ${j.reported_by_name}` : ""}</Meta>
        <Meta label={j.takes_away ? "Sent out" : "Started"}>{j.sent_on ? fmtDate(j.sent_on) : "-"}</Meta>
        <Meta label="Expected back">{j.expected_back ? fmtDate(j.expected_back) : "-"}</Meta>
        <Meta label={j.takes_away ? "Back" : "Done"}>{j.returned_on ? fmtDate(j.returned_on) : "-"}{j.days_away != null ? ` (${j.days_away} days)` : ""}</Meta>
        <Meta label="Repair contractor">{j.contractor_name ?? "-"}</Meta>
        <Meta label="Your technician">{j.technician_name ?? "-"}</Meta>
        <Meta label="Supplier in charge">{j.supplier_in_charge_name ?? "-"}{j.under_warranty ? ", under warranty" : ""}</Meta>
        <Meta label="Expected cost">{fmt(j.estimated_cost)}</Meta>
        <Meta label="Contractor's cost">{Number(j.actual_cost) ? fmt(j.actual_cost) : "-"}</Meta>
        <Meta label="Total cost">{Number(j.total_cost) ? <>{fmt(j.total_cost)}{Number(j.labour_cost) || Number(j.parts_cost) ? <span className="block text-xs text-stone-500">
          {[Number(j.labour_cost) ? `${Number(j.labour_hours)} hours ${fmt(j.labour_cost)}` : "", Number(j.parts_cost) ? `parts ${fmt(j.parts_cost)}` : ""].filter(Boolean).join(", ")}</span> : null}</> : "-"}</Meta>
        <Meta label="Bill">{j.bill_id ? <Link className="text-brand-700 hover:underline" href={`/w/${slug}/purchasing/bills/${j.bill_id}`}>{j.bill_number || "Draft"} ({j.bill_status})</Link> : "-"}</Meta>
        {j.plan_name && <Meta label="Maintenance plan">{j.plan_name}</Meta>}
      </Card>
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <Card className="p-4"><h2 className="mb-1 text-sm font-semibold">What is wrong or to be done</h2><p className="whitespace-pre-line text-sm text-stone-700">{j.problem || "-"}</p></Card>
        <Card className="p-4"><h2 className="mb-1 text-sm font-semibold">What was done</h2><p className="whitespace-pre-line text-sm text-stone-700">{j.outcome || "-"}</p>
          {j.condition_after && <p className="mt-2 text-xs text-stone-500">Condition after: {CONDITIONS.find(([k]) => k === j.condition_after)?.[1]}</p>}</Card>
      </div>
      <JobWork job={j} manage={manage} />
      <div className="mt-4"><Attachments docType="asset_job" id={j.id} side="asset" canAdd={manage} /></div>
      {dialog === "technician" && <TechnicianDialog id={j.id} current={j.technician_id ?? ""} onDone={done} onClose={() => setDialog(null)} />}
      {dialog === "send" && <SendDialog takesAway={Boolean(j.takes_away)} contractorId={j.contractor_id ?? ""} expected={j.expected_back ?? ""} step={step} onClose={() => setDialog(null)} />}
      {dialog === "done" && <DoneDialog assetId={j.asset_id} takesAway={Boolean(j.takes_away)} estimate={j.estimated_cost ?? "0"} step={step} onClose={() => setDialog(null)} />}
    </div>
  );
}

function TechnicianDialog({ id, current, onDone, onClose }: { id: string; current: string; onDone: () => void; onClose: () => void }) {
  const { slug } = useWorkspace();
  const staff = useTechnicians(slug);
  const [who, setWho] = useState(current);
  const save = useMutation({
    mutationFn: async () => unwrap(await api.PATCH("/api/v1/w/{workspace}/assets/jobs/{id}/", { params: { path: { workspace: slug, id } }, body: { technician_id: who || null } as never })),
    onSuccess: () => { toast.success("Saved"); onDone(); },
  });
  return (
    <Modal open title="Your technician" onClose={onClose}>
      <form className="space-y-3" onSubmit={(e) => { e.preventDefault(); save.mutate(); }}>
        <Field label="Who is in charge of it" hint="They are told in MannaBooks if they have a login."><Select value={who} onChange={(e) => setWho(e.target.value)}><option value="">Nobody</option>
          {(staff.data?.results ?? []).map((e) => <option key={e.id} value={e.id}>{e.full_name}</option>)}</Select></Field>
        <FormError error={save.error} />
        <div className="flex justify-end gap-2"><Button type="button" variant="secondary" onClick={onClose}>Cancel</Button><Button type="submit" loading={save.isPending}>Save</Button></div>
      </form>
    </Modal>
  );
}

type Step = { mutate: (b: Record<string, unknown>) => void; isPending: boolean; error: Error | null };

function SendDialog({ takesAway, contractorId, expected, step, onClose }: { takesAway: boolean; contractorId: string; expected: string; step: Step; onClose: () => void }) {
  const { slug } = useWorkspace();
  const suppliers = useSuppliers(slug);
  const [f, setF] = useState({ date: todayIso(), contractor_id: contractorId, expected_back: expected });
  return (
    <Modal open title={takesAway ? "Send it out" : "Start the work"} onClose={onClose}>
      <form className="space-y-3" onSubmit={(e) => { e.preventDefault(); step.mutate({ step: "send", date: f.date, contractor_id: f.contractor_id || null, expected_back: f.expected_back || null }); }}>
        <Field label="Date"><Input type="date" required value={f.date} onChange={(e) => setF((x) => ({ ...x, date: e.target.value }))} /></Field>
        <Field label="Repair contractor"><Select value={f.contractor_id} onChange={(e) => setF((x) => ({ ...x, contractor_id: e.target.value }))}><option value="">Not chosen yet</option>
          {(suppliers.data?.results ?? []).map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</Select></Field>
        <Field label="Expected back"><Input type="date" value={f.expected_back} onChange={(e) => setF((x) => ({ ...x, expected_back: e.target.value }))} /></Field>
        <FormError error={step.error} />
        <div className="flex justify-end gap-2"><Button type="button" variant="secondary" onClick={onClose}>Cancel</Button><Button type="submit" loading={step.isPending}>Save</Button></div>
      </form>
    </Modal>
  );
}

function DoneDialog({ assetId, takesAway, estimate, step, onClose }: { assetId: string; takesAway: boolean; estimate: string; step: Step; onClose: () => void }) {
  const { slug } = useWorkspace();
  const asset = useQuery({
    queryKey: ["asset-lookup", slug, assetId],
    queryFn: async () => unwrap(await api.GET("/api/v1/w/{workspace}/assets/lookup/", { params: { path: { workspace: slug }, query: { id: assetId } } })),
  });
  const meter = asset.data?.[0]?.meter_unit;
  const [f, setF] = useState({ date: todayIso(), actual_cost: estimate, outcome: "", condition_after: "", meter_reading: "" });
  return (
    <Modal open title={takesAway ? "It is back" : "Mark it done"} onClose={onClose}>
      <form className="space-y-3" onSubmit={(e) => { e.preventDefault(); step.mutate({ step: "done", ...f, actual_cost: f.actual_cost || "0", meter_reading: f.meter_reading || null }); }}>
        <Field label="Date"><Input type="date" required value={f.date} onChange={(e) => setF((x) => ({ ...x, date: e.target.value }))} /></Field>
        <Field label="What the contractor charged" hint="Before VAT. 0 if under warranty or your own people did it: their hours and parts are added on the job."><Input type="number" min="0" step="0.01" value={f.actual_cost} onChange={(e) => setF((x) => ({ ...x, actual_cost: e.target.value }))} /></Field>
        <Field label="What was done"><Textarea rows={3} value={f.outcome} onChange={(e) => setF((x) => ({ ...x, outcome: e.target.value }))} placeholder="Compressor replaced, gas refilled" /></Field>
        <Field label="Condition now"><Select value={f.condition_after} onChange={(e) => setF((x) => ({ ...x, condition_after: e.target.value }))}><option value="">As before</option>
          {CONDITIONS.map(([k, l]) => <option key={k} value={k}>{l}</option>)}</Select></Field>
        {meter && <Field label={`Meter reading (${meter})`} hint={`Optional. The last one was ${Number(asset.data![0].meter_reading ?? 0)}. The next service by use counts from it.`}>
          <Input inputMode="decimal" value={f.meter_reading} onChange={(e) => setF((x) => ({ ...x, meter_reading: e.target.value }))} /></Field>}
        <FormError error={step.error} />
        <div className="flex justify-end gap-2"><Button type="button" variant="secondary" onClick={onClose}>Cancel</Button><Button type="submit" loading={step.isPending}>Save</Button></div>
      </form>
    </Modal>
  );
}
