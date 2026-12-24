"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import toast from "react-hot-toast";

import { ChecklistEditor } from "@/components/checklist-editor";
import { ask } from "@/components/confirm";
import { Button, Card, Field, FormError, Input, Modal, Select, Table, Td } from "@/components/ui";
import { type AssetJob, useAssetSettings } from "@/lib/api/assets";
import { allPages } from "@/lib/api/all-pages";
import { api, unwrap } from "@/lib/api/client";
import { useWarehouses } from "@/lib/api/purchasing";
import { useProducts } from "@/lib/api/sales";
import { fmt, fmtDate, todayIso } from "@/lib/format";
import { useWorkspace } from "@/lib/workspace";

export function useTechnicians(slug: string) {
  return useQuery({
    queryKey: ["employees", slug, "picker"],
    queryFn: () => allPages(async (page) => unwrap(await api.GET("/api/v1/w/{workspace}/employees/", { params: { path: { workspace: slug }, query: { page, page_size: 200 } } }))),
  });
}

export function useAssetChecklists(slug: string) {
  return useQuery({
    queryKey: ["asset-checklists", slug],
    queryFn: async () => unwrap(await api.GET("/api/v1/w/{workspace}/assets/checklists/", { params: { path: { workspace: slug } } })),
  });
}

/** The work on a job: its checklist, your own people's hours, and spare parts taken from stock. */
export function JobWork({ job, manage }: { job: AssetJob; manage: boolean }) {
  const { slug } = useWorkspace();
  const qc = useQueryClient();
  const [dialog, setDialog] = useState<null | "time" | "part" | "steps" | "template">(null);
  const path = { params: { path: { workspace: slug, id: job.id } } };
  const saved = (j: AssetJob) => { qc.setQueryData(["asset-job", slug, job.id], j); setDialog(null); };
  const checklist = useMutation({
    mutationFn: async (body: { steps?: { text: string; done: boolean }[]; checklist_id?: string }) => unwrap(await api.PATCH("/api/v1/w/{workspace}/assets/jobs/{id}/checklist/", { ...path, body: body as never })),
    onSuccess: saved, onError: (e) => { if (!dialog) toast.error(e.message); },
  });
  const removeTime = useMutation({
    mutationFn: async (row: string) => unwrap(await api.DELETE("/api/v1/w/{workspace}/assets/jobs/{id}/time/{row}/", { params: { path: { workspace: slug, id: job.id, row } } })) as unknown as AssetJob,
    onSuccess: saved, onError: (e) => toast.error(e.message),
  });
  const removePart = useMutation({
    mutationFn: async (row: string) => unwrap(await api.DELETE("/api/v1/w/{workspace}/assets/jobs/{id}/parts/{row}/", { params: { path: { workspace: slug, id: job.id, row } } })) as unknown as AssetJob,
    onSuccess: (j) => { toast.success("Back in stock"); saved(j); }, onError: (e) => toast.error(e.message),
  });
  const steps = job.checklist ?? [];
  const closed = job.status === "done" || job.status === "cancelled";
  const ticked = steps.filter((s) => s.done).length;
  const link = "text-sm font-medium text-brand-700 hover:underline";
  return (
    <div className="mt-4 grid gap-4 lg:grid-cols-2">
      <Card className="p-4 lg:col-span-2">
        <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-sm font-semibold">{job.checklist_name || "Checklist"}{steps.length ? ` (${ticked} of ${steps.length})` : ""}</h2>
          {manage && !closed && <span className="flex flex-wrap gap-4">
            <button type="button" className={link} onClick={() => { checklist.reset(); setDialog("template"); }}>Use one of your checklists</button>
            <button type="button" className={link} onClick={() => { checklist.reset(); setDialog("steps"); }}>{steps.length ? "Change the steps" : "Type the steps"}</button>
          </span>}
        </div>
        {!steps.length ? <p className="text-sm text-stone-500">No checklist on this job.</p> : (
          <ul className="space-y-1">
            {steps.map((s, i) => (
              <li key={i}>
                <label className="flex items-start gap-2 rounded px-1 py-1 text-sm hover:bg-stone-50">
                  <input type="checkbox" className="mt-0.5 h-4 w-4" checked={Boolean(s.done)} disabled={!manage || closed || checklist.isPending}
                    onChange={(e) => checklist.mutate({ steps: steps.map((x, j) => ({ text: x.text, done: i === j ? e.target.checked : Boolean(x.done) })) })} />
                  <span className={s.done ? "text-stone-500" : ""}>{s.text}{s.done && s.on ? <span className="block text-xs text-stone-500">{s.by ? `${s.by}, ` : ""}{fmtDate(s.on)}</span> : null}</span>
                </label>
              </li>
            ))}
          </ul>
        )}
        {job.checklist_required && !closed && ticked < steps.length && <p className="mt-2 text-xs text-stone-500">Every step must be ticked before the job can be marked done.</p>}
      </Card>
      <Card>
        <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-3">
          <h2 className="text-sm font-semibold">Your technicians&apos; time</h2>
          {manage && job.status !== "cancelled" && <button type="button" className={link} onClick={() => setDialog("time")}>Add hours</button>}
        </div>
        {!job.times?.length ? <p className="px-4 pb-4 text-sm text-stone-500">No hours yet. For your own people; a contractor&apos;s work is on their bill.</p> : (
          <Table head={["Date", "Who", "Hours", "Cost", ""]}>
            {job.times.map((t) => (
              <tr key={t.id}>
                <Td className="whitespace-nowrap text-xs">{fmtDate(t.worked_on)}</Td><Td>{t.employee_name}{t.note && <span className="block text-xs text-stone-500">{t.note}</span>}</Td>
                <Td className="text-right font-mono">{Number(t.hours)}</Td><Td className="text-right font-mono">{fmt(t.cost)}</Td>
                <Td>{manage && <button type="button" className="text-xs text-red-600 hover:underline" onClick={() => void ask("Remove these hours?").then((ok) => ok && removeTime.mutate(t.id))}>Remove</button>}</Td>
              </tr>
            ))}
          </Table>
        )}
      </Card>
      <Card>
        <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-3">
          <h2 className="text-sm font-semibold">Parts from stock</h2>
          {manage && job.status !== "cancelled" && <button type="button" className={link} onClick={() => setDialog("part")}>Add a part</button>}
        </div>
        {!job.parts?.length ? <p className="px-4 pb-4 text-sm text-stone-500">No parts yet. Each comes out of stock at what it cost you.</p> : (
          <Table head={["Date", "Part", "Quantity", "Cost", ""]}>
            {job.parts.map((p) => (
              <tr key={p.id}>
                <Td className="whitespace-nowrap text-xs">{fmtDate(p.used_on)}</Td><Td>{p.product_name}<span className="block text-xs text-stone-500">from {p.warehouse_name}</span></Td>
                <Td className="text-right font-mono">{Number(p.quantity)} {p.unit}</Td><Td className="text-right font-mono">{fmt(p.value)}</Td>
                <Td>{manage && <button type="button" className="text-xs text-red-600 hover:underline" onClick={() => void ask("Put this part back into stock?").then((ok) => ok && removePart.mutate(p.id))}>Put back</button>}</Td>
              </tr>
            ))}
          </Table>
        )}
      </Card>
      {dialog === "time" && <TimeDialog job={job} onSaved={saved} onClose={() => setDialog(null)} />}
      {dialog === "part" && <PartDialog job={job} onSaved={saved} onClose={() => setDialog(null)} />}
      {dialog === "steps" && <StepsDialog steps={steps} save={checklist} onClose={() => setDialog(null)} />}
      {dialog === "template" && <TemplateDialog kind={job.kind} save={checklist} onClose={() => setDialog(null)} />}
    </div>
  );
}

function Buttons({ onClose, loading, label = "Save", disabled }: { onClose: () => void; loading: boolean; label?: string; disabled?: boolean }) {
  return <div className="flex justify-end gap-2"><Button type="button" variant="secondary" onClick={onClose}>Cancel</Button><Button type="submit" loading={loading} disabled={disabled}>{label}</Button></div>;
}

function TimeDialog({ job, onSaved, onClose }: { job: AssetJob; onSaved: (j: AssetJob) => void; onClose: () => void }) {
  const { slug } = useWorkspace();
  const staff = useTechnicians(slug);
  const settings = useAssetSettings(slug);
  const [f, setF] = useState({ employee_id: job.technician_id ?? "", worked_on: todayIso(), hours: "", hourly_cost: "", note: "" });
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => setF((x) => ({ ...x, [k]: e.target.value }));
  const save = useMutation({
    mutationFn: async () => unwrap(await api.POST("/api/v1/w/{workspace}/assets/jobs/{id}/time/", { params: { path: { workspace: slug, id: job.id } },
      body: { ...f, hourly_cost: f.hourly_cost || undefined } as never })),
    onSuccess: onSaved,
  });
  const usual = Number(settings.data?.technician_hourly_cost ?? 0);
  return (
    <Modal open title="Add hours" onClose={onClose}>
      <form className="space-y-3" onSubmit={(e) => { e.preventDefault(); save.mutate(); }}>
        <Field label="Who"><Select required value={f.employee_id} onChange={set("employee_id")}><option value="">Choose</option>{(staff.data?.results ?? []).map((e) => <option key={e.id} value={e.id}>{e.full_name}</option>)}</Select></Field>
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Date"><Input type="date" required value={f.worked_on} onChange={set("worked_on")} /></Field>
          <Field label="Hours"><Input type="number" required min="0.25" max="24" step="0.25" value={f.hours} onChange={set("hours")} /></Field>
        </div>
        <Field label="Cost of an hour" hint={usual ? `Blank: ${fmt(usual)}, from the asset settings. It counts in the job's cost only: their pay is already in payroll.` : "Counts in the job's cost only: their pay is already in payroll. Set the usual rate in the asset settings."}>
          <Input type="number" min="0" step="0.01" value={f.hourly_cost} onChange={set("hourly_cost")} /></Field>
        <Field label="Note"><Input value={f.note} onChange={set("note")} placeholder="Stripped and cleaned the filters" /></Field>
        <FormError error={save.error} />
        <Buttons onClose={onClose} loading={save.isPending} />
      </form>
    </Modal>
  );
}

function PartDialog({ job, onSaved, onClose }: { job: AssetJob; onSaved: (j: AssetJob) => void; onClose: () => void }) {
  const { slug } = useWorkspace();
  const products = useProducts(slug);
  const stores = useWarehouses(slug);
  const qc = useQueryClient();
  const items = ((products.data?.results ?? []) as { id: string; name: string; unit?: string; track_inventory?: boolean }[]).filter((p) => p.track_inventory);
  const places = (stores.data ?? []) as { id: string; name: string }[];
  const [f, setF] = useState({ product_id: "", warehouse_id: "", quantity: "1", used_on: todayIso() });
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => setF((x) => ({ ...x, [k]: e.target.value }));
  const save = useMutation({
    mutationFn: async () => unwrap(await api.POST("/api/v1/w/{workspace}/assets/jobs/{id}/parts/", { params: { path: { workspace: slug, id: job.id } }, body: { ...f, warehouse_id: f.warehouse_id || null } as never })),
    onSuccess: (j) => { void qc.invalidateQueries({ queryKey: ["stock-levels", slug] }); onSaved(j); },
  });
  return (
    <Modal open title="Add a part from stock" onClose={onClose}>
      <form className="space-y-3" onSubmit={(e) => { e.preventDefault(); save.mutate(); }}>
        <Field label="Part" hint={products.isSuccess && !items.length ? "None of your products keep stock yet. Add the part under Products with stock switched on." : undefined}>
          <Select required value={f.product_id} onChange={set("product_id")}><option value="">Choose</option>{items.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</Select></Field>
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Quantity"><Input type="number" required min="0.001" step="any" value={f.quantity} onChange={set("quantity")} /></Field>
          <Field label="Date"><Input type="date" required value={f.used_on} onChange={set("used_on")} /></Field>
        </div>
        {places.length > 1 && <Field label="From"><Select value={f.warehouse_id} onChange={set("warehouse_id")}><option value="">The usual warehouse</option>{places.map((w) => <option key={w.id} value={w.id}>{w.name}</option>)}</Select></Field>}
        <FormError error={save.error} />
        <Buttons onClose={onClose} loading={save.isPending} label="Take it from stock" />
      </form>
    </Modal>
  );
}

type Save = { mutate: (b: { steps?: { text: string; done: boolean }[]; checklist_id?: string }) => void; isPending: boolean; error: Error | null };

function StepsDialog({ steps, save, onClose }: { steps: { text: string; done?: boolean }[]; save: Save; onClose: () => void }) {
  const [text, setText] = useState(steps.map((s) => s.text).join("\n"));
  const was = new Map(steps.map((s) => [s.text, Boolean(s.done)]));
  return (
    <Modal open title="The job's steps" onClose={onClose}>
      <form className="space-y-3" onSubmit={(e) => { e.preventDefault(); save.mutate({ steps: [...new Set(text.split("\n").map((t) => t.trim()).filter(Boolean))].map((t) => ({ text: t, done: was.get(t) ?? false })) }); }}>
        <ChecklistEditor value={text} onChange={setText} placeholder={["Check the gas pressure"]} />
        <p className="text-xs text-stone-500">Only this job changes. To use the same steps again, save them under Checklists.</p>
        <FormError error={save.error} />
        <Buttons onClose={onClose} loading={save.isPending} />
      </form>
    </Modal>
  );
}

function TemplateDialog({ kind, save, onClose }: { kind?: string; save: Save; onClose: () => void }) {
  const { slug } = useWorkspace();
  const lists = useAssetChecklists(slug);
  const [id, setId] = useState("");
  const usable = (lists.data ?? []).filter((c) => c.is_active && (!c.kind || c.kind === kind));
  return (
    <Modal open title="Use one of your checklists" onClose={onClose}>
      <form className="space-y-3" onSubmit={(e) => { e.preventDefault(); save.mutate({ checklist_id: id }); }}>
        <Field label="Checklist" hint={lists.isSuccess && !usable.length ? "None for this kind of job yet. Add one under Maintenance and repairs > Checklists." : "Its steps replace the ones on this job."}>
          <Select required value={id} onChange={(e) => setId(e.target.value)}><option value="">Choose</option>{usable.map((c) => <option key={c.id} value={c.id}>{c.name} ({c.steps.length} steps)</option>)}</Select></Field>
        <FormError error={save.error} />
        <Buttons onClose={onClose} loading={save.isPending} disabled={!id} label="Use it" />
      </form>
    </Modal>
  );
}
