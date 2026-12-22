"use client";

import { useMutation, useQuery } from "@tanstack/react-query";
import { Plus, Trash2 } from "lucide-react";
import { useState } from "react";
import toast from "react-hot-toast";

import { useMembers } from "@/components/scoring";
import { Button, Card, Field, FormError, Input, Select, Textarea } from "@/components/ui";
import { api, fieldError, unwrap } from "@/lib/api/client";
import type { ScoreProjectDetail } from "@/lib/api/types";
import { useWorkspace } from "@/lib/workspace";

type Tonal = { force: string; key: string; palette: string; behaviour: string };
type Ms = { name: string; percent: string; due_on: string };

const RATES = ["23.976", "24", "25", "29.97", "30"];

/** A scoring project's details, tonal matrix and payment milestones: new (`project` blank) or changing one. */
export function ScoreProjectForm({ project, onDone, onCancel }: { project?: ScoreProjectDetail; onDone: (id: string) => void; onCancel: () => void }) {
  const { slug } = useWorkspace();
  const members = useMembers();
  const customers = useQuery({
    queryKey: ["customers-pick", slug],
    queryFn: async () => unwrap(await api.GET("/api/v1/w/{workspace}/customers/", { params: { path: { workspace: slug }, query: { page_size: 500 } as never } })),
  });
  const jobs = useQuery({
    queryKey: ["projects-pick", slug],
    queryFn: async () => unwrap(await api.GET("/api/v1/w/{workspace}/projects/", { params: { path: { workspace: slug }, query: { page_size: 500 } as never } })),
  });
  const [f, setF] = useState({
    code: project?.code ?? "", title: project?.title ?? "", customer_id: project?.customer_id ?? "", project_id: project?.project_id ?? "", director: project?.director ?? "",
    lead_id: project?.lead_id ?? "", frame_rate: project?.frame_rate ?? "24", sample_rate: project?.sample_rate ?? "48 kHz / 24-bit",
    two_pop: project?.two_pop ?? "00:59:58:00", first_frame: project?.first_frame ?? "01:00:00:00", contracted_minutes: project?.contracted_minutes ?? "",
    contract_value: project?.contract_value ?? "", currency: project?.currency ?? "KES", max_revisions: String(project?.max_revisions ?? 2),
    started_on: project?.started_on ?? "", due_on: project?.due_on ?? "", folder: project?.folder ?? "", notes: project?.notes ?? "",
    status: project?.status ?? "active",
  });
  const [tonal, setTonal] = useState<Tonal[]>(((project?.tonal_matrix ?? []) as Tonal[]).map((t) => ({ force: t.force, key: t.key ?? "", palette: t.palette ?? "", behaviour: t.behaviour ?? "" })));
  const [ms, setMs] = useState<Ms[]>(project
    ? (project.milestones_list ?? []).map((m) => ({ name: m.name, percent: String(Number(m.percent)), due_on: m.due_on ?? "" }))
    : [{ name: "Signing retainer", percent: "30", due_on: "" }, { name: "Mockup approval", percent: "50", due_on: "" }, { name: "Final delivery", percent: "20", due_on: "" }]);
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => setF((p) => ({ ...p, [k]: e.target.value }));
  const total = ms.reduce((n, m) => n + (Number(m.percent) || 0), 0);

  const save = useMutation({
    mutationFn: async () => {
      const body = {
        ...f, customer_id: f.customer_id || null, project_id: f.project_id || null, lead_id: f.lead_id || null, contracted_minutes: f.contracted_minutes || null,
        contract_value: f.contract_value || "0", max_revisions: Number(f.max_revisions) || 0, started_on: f.started_on || null, due_on: f.due_on || null,
        tonal_matrix: tonal.filter((t) => t.force.trim()),
      };
      const milestones = ms.filter((m) => m.name.trim()).map((m) => ({ name: m.name, percent: m.percent || "0", due_on: m.due_on || null }));
      if (!project) {
        return unwrap(await api.POST("/api/v1/w/{workspace}/scoring/projects/", { params: { path: { workspace: slug } }, body: { ...body, milestones } as never }));
      }
      const out = unwrap(await api.PATCH("/api/v1/w/{workspace}/scoring/projects/{id}/", { params: { path: { workspace: slug, id: project.id } }, body: body as never }));
      unwrap(await api.PUT("/api/v1/w/{workspace}/scoring/projects/{id}/milestones/", { params: { path: { workspace: slug, id: project.id } }, body: { milestones } as never }));
      return out;
    },
    onSuccess: (p) => { toast.success(project ? "Saved" : "Project started"); onDone(p.id); },
    onError: (e) => toast.error(e.message),
  });

  return (
    <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); save.mutate(); }}>
      <Card className="space-y-3 p-5">
        <h2 className="font-semibold">The project</h2>
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          <Field label="Code" hint="Your internal code" error={fieldError(save.error, "code")}><Input required value={f.code} onChange={set("code")} maxLength={30} /></Field>
          <Field label="Title" error={fieldError(save.error, "title")}><Input required value={f.title} onChange={set("title")} /></Field>
          <Field label="Client">
            <Select value={f.customer_id} onChange={set("customer_id")}>
              <option value="">Not set</option>
              {(customers.data?.results ?? []).map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </Select>
          </Field>
          <Field label="Director"><Input value={f.director} onChange={set("director")} /></Field>
          <Field label="Lead" hint="In charge of the whole project">
            <Select value={f.lead_id} onChange={set("lead_id")}>
              <option value="">Not set</option>
              {(members.data?.results ?? []).map((m) => <option key={m.id} value={m.id}>{m.user.full_name}</option>)}
            </Select>
          </Field>
          <Field label="Job in Projects" hint="Collects its income and costs, for its profit">
            <Select value={f.project_id} onChange={set("project_id")}>
              <option value="">None</option>
              {((jobs.data as { results?: { id: string; name: string; code?: string }[] } | undefined)?.results ?? []).map((j) => <option key={j.id} value={j.id}>{j.code ? `${j.code} ` : ""}{j.name}</option>)}
            </Select>
          </Field>
          <Field label="Started"><Input type="date" value={f.started_on} onChange={set("started_on")} /></Field>
          <Field label="Due"><Input type="date" value={f.due_on} onChange={set("due_on")} /></Field>
          {project && (
            <Field label="Status">
              <Select value={f.status} onChange={set("status")}>
                <option value="active">In progress</option><option value="on_hold">On hold</option><option value="done">Delivered</option><option value="cancelled">Cancelled</option>
              </Select>
            </Field>
          )}
        </div>
      </Card>
      <Card className="space-y-3 p-5">
        <h2 className="font-semibold">Picture and sync</h2>
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          <Field label="Frame rate"><Select value={f.frame_rate} onChange={set("frame_rate")}>{RATES.map((r) => <option key={r} value={r}>{r} fps</option>)}</Select></Field>
          <Field label="Sample rate and bit depth"><Input value={f.sample_rate} onChange={set("sample_rate")} /></Field>
          <Field label="2-pop" hint="HH:MM:SS:FF"><Input value={f.two_pop} onChange={set("two_pop")} placeholder="00:59:58:00" /></Field>
          <Field label="First frame of action" hint="HH:MM:SS:FF"><Input value={f.first_frame} onChange={set("first_frame")} placeholder="01:00:00:00" /></Field>
          <Field label="Files live in" hint="A drive or vault path"><Input value={f.folder} onChange={set("folder")} /></Field>
        </div>
      </Card>
      <Card className="space-y-3 p-5">
        <h2 className="font-semibold">Contract and payments</h2>
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          <Field label="Contract value"><Input inputMode="decimal" value={f.contract_value} onChange={set("contract_value")} /></Field>
          <Field label="Currency"><Input value={f.currency} onChange={set("currency")} maxLength={3} className="uppercase" /></Field>
          <Field label="Contracted minutes of music"><Input inputMode="decimal" value={f.contracted_minutes} onChange={set("contracted_minutes")} /></Field>
          <Field label="Revision passes included per cue"><Input type="number" min={0} value={f.max_revisions} onChange={set("max_revisions")} /></Field>
        </div>
        <div className="space-y-2">
          <p className="text-sm font-medium">Payment milestones <span className={total === 100 ? "text-stone-500" : "text-red-600"}>({total}% of 100%)</span></p>
          <p className="text-xs text-stone-500">Stages can wait for a milestone to clear (Scoring &gt; Stages). Amounts follow the contract value.</p>
          {ms.map((m, i) => (
            <div key={i} className="grid grid-cols-[1fr_5rem_auto] gap-2 sm:grid-cols-[1fr_6rem_10rem_auto]">
              <Input aria-label="Milestone" value={m.name} onChange={(e) => setMs(ms.map((x, j) => (j === i ? { ...x, name: e.target.value } : x)))} />
              <Input aria-label="Percent" inputMode="decimal" value={m.percent} onChange={(e) => setMs(ms.map((x, j) => (j === i ? { ...x, percent: e.target.value } : x)))} />
              <Input aria-label="Due" type="date" className="hidden sm:block" value={m.due_on} onChange={(e) => setMs(ms.map((x, j) => (j === i ? { ...x, due_on: e.target.value } : x)))} />
              <Button type="button" variant="ghost" aria-label="Remove" onClick={() => setMs(ms.filter((_, j) => j !== i))}><Trash2 size={14} /></Button>
            </div>
          ))}
          <Button type="button" variant="secondary" onClick={() => setMs([...ms, { name: "", percent: "", due_on: "" }])}><Plus size={14} /> Add a milestone</Button>
        </div>
      </Card>
      <Card className="space-y-3 p-5">
        <h2 className="font-semibold">Tonal matrix</h2>
        <p className="text-xs text-stone-500">The film&apos;s musical forces: what each one sounds like and how it behaves.</p>
        {tonal.map((t, i) => (
          <div key={i} className="grid gap-2 sm:grid-cols-2 xl:grid-cols-[1fr_10rem_1fr_1fr_auto]">
            <Input placeholder="Force or theme" value={t.force} onChange={(e) => setTonal(tonal.map((x, j) => (j === i ? { ...x, force: e.target.value } : x)))} />
            <Input placeholder="Key or mode" value={t.key} onChange={(e) => setTonal(tonal.map((x, j) => (j === i ? { ...x, key: e.target.value } : x)))} />
            <Input placeholder="Palette" value={t.palette} onChange={(e) => setTonal(tonal.map((x, j) => (j === i ? { ...x, palette: e.target.value } : x)))} />
            <Input placeholder="Behaviour" value={t.behaviour} onChange={(e) => setTonal(tonal.map((x, j) => (j === i ? { ...x, behaviour: e.target.value } : x)))} />
            <Button type="button" variant="ghost" aria-label="Remove" onClick={() => setTonal(tonal.filter((_, j) => j !== i))}><Trash2 size={14} /></Button>
          </div>
        ))}
        <Button type="button" variant="secondary" onClick={() => setTonal([...tonal, { force: "", key: "", palette: "", behaviour: "" }])}><Plus size={14} /> Add a force</Button>
        <Field label="Notes"><Textarea rows={3} value={f.notes} onChange={set("notes")} /></Field>
      </Card>
      <FormError error={save.error} />
      <div className="flex flex-wrap justify-end gap-2">
        <Button type="button" variant="secondary" onClick={onCancel}>Cancel</Button>
        <Button type="submit" loading={save.isPending}>{project ? "Save" : "Start the project"}</Button>
      </div>
    </form>
  );
}
