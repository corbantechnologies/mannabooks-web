"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Plus, Trash2 } from "lucide-react";
import { useState } from "react";
import toast from "react-hot-toast";

import { PeopleOptions, useScoringPeople } from "@/components/scoring";
import { TimecodeInput } from "@/components/timecode-input";
import { Button, Card, Field, FormError, Input, Select, Textarea } from "@/components/ui";
import { api, fieldError, unwrap } from "@/lib/api/client";
import { useSuppliers } from "@/lib/api/purchasing";
import type { ScoreProjectDetail } from "@/lib/api/types";
import { useWorkspace } from "@/lib/workspace";

type Tonal = { force: string; key: string; palette: string; behaviour: string };
type Ms = { name: string; percent: string; due_on: string };

const RATES = ["23.976", "24", "25", "29.97", "30"];

/** A scoring project's details, tonal matrix and payment milestones: new (`project` blank) or changing one. */
export function ScoreProjectForm({ project, onDone, onCancel }: { project?: ScoreProjectDetail; onDone: (id: string) => void; onCancel: () => void }) {
  const { slug, can } = useWorkspace();
  const suppliers = useSuppliers(slug);
  const cueStages = useQuery({
    queryKey: ["scoring-stages", slug],
    queryFn: async () => unwrap(await api.GET("/api/v1/w/{workspace}/scoring/stages/", { params: { path: { workspace: slug } } })),
  });
  const qc = useQueryClient();
  const people = useScoringPeople();
  const customers = useQuery({
    queryKey: ["customers-pick", slug],
    queryFn: async () => unwrap(await api.GET("/api/v1/w/{workspace}/customers/", { params: { path: { workspace: slug }, query: { page_size: 500 } as never } })),
  });
  const jobs = useQuery({
    queryKey: ["projects-pick", slug],
    queryFn: async () => unwrap(await api.GET("/api/v1/w/{workspace}/projects/", { params: { path: { workspace: slug }, query: { page_size: 500 } as never } })),
  });
  const [f, setF] = useState({
    kind: (project?.kind ?? "film") as string, code: project?.code ?? "", title: project?.title ?? "", customer_id: project?.customer_id ?? "", project_id: project?.project_id ?? "", director: project?.director ?? "",
    lead_id: project?.lead_id ?? "", frame_rate: project?.frame_rate ?? "24", sample_rate: project?.sample_rate ?? "48 kHz / 24-bit",
    two_pop: project?.two_pop ?? "00:59:58:00", first_frame: project?.first_frame ?? "01:00:00:00", contracted_minutes: project?.contracted_minutes ?? "",
    contract_value: project?.contract_value ?? "", currency: project?.currency ?? "KES", max_revisions: String(project?.max_revisions ?? 2),
    started_on: project?.started_on ?? "", due_on: project?.due_on ?? "", folder: project?.folder ?? "", notes: project?.notes ?? "",
    status: project?.status ?? "active", client_name: project?.client_name ?? "", minutes_rule: project?.minutes_rule ?? "block",
    minutes_tolerance: String(project?.minutes_tolerance ?? 5), payee_id: project?.payee_id ?? "", payee_name: project?.payee_name ?? "",
    rate_per_minute: project?.rate_per_minute ?? "", payout_cap: project?.payout_cap ?? "", payout_after: project?.payout_after ? String(project.payout_after) : "",
    isrc_prefix: project?.isrc_prefix ?? "", registries: (project?.registries ?? ["Mechanical rights", "Digital performance rights"]).join(", "),
  });
  const [typed, setTyped] = useState(Boolean(project && !project.customer_id && project.client_name));
  const [addCustomer, setAddCustomer] = useState(true);
  const [newPayee, setNewPayee] = useState<string | null>(null);  // a supplier being added from here
  const [needsIsrc, setNeedsIsrc] = useState(project?.payout_needs_isrc ?? true);
  const [tonal, setTonal] = useState<Tonal[]>(((project?.tonal_matrix ?? []) as Tonal[]).map((t) => ({ force: t.force, key: t.key ?? "", palette: t.palette ?? "", behaviour: t.behaviour ?? "" })));
  const [ms, setMs] = useState<Ms[]>(project
    ? (project.milestones_list ?? []).map((m) => ({ name: m.name, percent: String(Number(m.percent)), due_on: m.due_on ?? "" }))
    : [{ name: "Signing retainer", percent: "30", due_on: "" }, { name: "Mockup approval", percent: "50", due_on: "" }, { name: "Final delivery", percent: "20", due_on: "" }]);
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => setF((p) => ({ ...p, [k]: e.target.value }));
  const song = f.kind === "song";
  const total = ms.reduce((n, m) => n + (Number(m.percent) || 0), 0);

  const save = useMutation({
    mutationFn: async () => {
      let customer_id: string | null = typed ? null : f.customer_id || null;
      let client_name = typed ? f.client_name.trim() : "";
      if (typed && client_name && addCustomer && can("customers.create")) {
        const known = (customers.data?.results ?? []).find((c) => c.name.trim().toLowerCase() === client_name.toLowerCase());
        customer_id = known ? known.id : unwrap(await api.POST("/api/v1/w/{workspace}/customers/", { params: { path: { workspace: slug } }, body: { name: client_name } as never })).id;
        // kept on the form, so saving again after an error doesn't add them twice
        setF((p) => ({ ...p, customer_id: customer_id ?? "", client_name: "" }));
        setTyped(false);
        client_name = "";
        void qc.invalidateQueries({ queryKey: ["customers-pick", slug] });
      }
      let payee_id: string | null = f.payee_id || null;
      if (newPayee?.trim()) {
        const name = newPayee.trim();
        const known = (suppliers.data?.results ?? []).find((x) => x.name.trim().toLowerCase() === name.toLowerCase());
        payee_id = known ? known.id : unwrap(await api.POST("/api/v1/w/{workspace}/suppliers/", { params: { path: { workspace: slug } }, body: { name } as never })).id;
        setF((p) => ({ ...p, payee_id: payee_id ?? "" }));
        setNewPayee(null);
        void suppliers.refetch();
      }
      const body = {
        ...f, customer_id, client_name, payee_id, payee_name: f.payee_name.trim(), rate_per_minute: f.rate_per_minute || null,
        payout_cap: f.payout_cap || null, payout_after: f.payout_after ? Number(f.payout_after) : null, payout_needs_isrc: needsIsrc,
        minutes_tolerance: Number(f.minutes_tolerance) || 0, registries: f.registries.split(",").map((x) => x.trim()).filter(Boolean), project_id: f.project_id || null, lead_id: f.lead_id || null, contracted_minutes: f.contracted_minutes || null,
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
        {!project && (
          <div role="radiogroup" aria-label="What it is" className="flex flex-wrap gap-x-6 gap-y-2">
            {([["film", "A film, series or advert", "Cues from spotting, timed to the picture"], ["song", "Songs", "No spotting: each song is built in sections of bars, such as Intro and Verse"]] as const).map(([v, label, hint]) => (
              <label key={v} className="flex items-start gap-2 text-sm"><input type="radio" name="kind" className="mt-0.5" checked={f.kind === v} onChange={() => setF((p) => ({ ...p, kind: v }))} />
                <span>{label}<span className="block text-xs text-stone-500">{hint}</span></span></label>
            ))}
          </div>
        )}
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          <Field label="Code" hint="Your internal code" error={fieldError(save.error, "code")}><Input required value={f.code} onChange={set("code")} maxLength={30} /></Field>
          <Field label="Title" error={fieldError(save.error, "title")}><Input required value={f.title} onChange={set("title")} /></Field>
          <Field label="Client">
            <Select value={typed ? "new" : f.customer_id} onChange={(e) => { setTyped(e.target.value === "new"); if (e.target.value !== "new") setF((p) => ({ ...p, customer_id: e.target.value })); }}>
              <option value="">Not set</option>
              <option value="new">+ Type a new client</option>
              {(customers.data?.results ?? []).map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </Select>
          </Field>
          {typed && (
            <div className="min-w-0 space-y-1.5">
              <Field label="New client's name"><Input required autoFocus value={f.client_name} onChange={set("client_name")} maxLength={200} /></Field>
              {can("customers.create") && (
                <label className="flex items-start gap-2 text-xs text-stone-600"><input type="checkbox" className="mt-0.5" checked={addCustomer} onChange={(e) => setAddCustomer(e.target.checked)} /> Add them to Customers too, so you can invoice them</label>
              )}
            </div>
          )}
          <Field label={song ? "Artist or director" : "Director"}><Input value={f.director} onChange={set("director")} /></Field>
          <Field label="Lead" hint={people.data?.department ? `In charge of the whole project. People in ${people.data.department}` : "In charge of the whole project"}>
            <Select value={f.lead_id} onChange={set("lead_id")}>
              <option value="">Not set</option>
              <PeopleOptions lead keep={project?.lead_id} />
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
        <h2 className="font-semibold">{song ? "Session" : "Picture and sync"}</h2>
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          {!song && <Field label="Frame rate"><Select value={f.frame_rate} onChange={set("frame_rate")}>{RATES.map((r) => <option key={r} value={r}>{r} fps</option>)}</Select></Field>}
          <Field label="Sample rate and bit depth"><Input value={f.sample_rate} onChange={set("sample_rate")} /></Field>
          {!song && <><Field label="2-pop" hint="Type the digits: the colons are added"><TimecodeInput value={f.two_pop} onChange={(v) => setF((p) => ({ ...p, two_pop: v }))} placeholder="00:59:58:00" /></Field>
          <Field label="First frame of action" hint="HH:MM:SS:FF"><TimecodeInput value={f.first_frame} onChange={(v) => setF((p) => ({ ...p, first_frame: v }))} placeholder="01:00:00:00" /></Field></>}
          <Field label="Files live in" hint="A drive or vault path"><Input value={f.folder} onChange={set("folder")} /></Field>
        </div>
      </Card>
      <Card className="space-y-3 p-5">
        <h2 className="font-semibold">Contract and payments</h2>
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          <Field label="Contract value"><Input inputMode="decimal" value={f.contract_value} onChange={set("contract_value")} /></Field>
          <Field label="Currency"><Input value={f.currency} onChange={set("currency")} maxLength={3} className="uppercase" /></Field>
          <Field label="Contracted minutes of music"><Input inputMode="decimal" value={f.contracted_minutes} onChange={set("contracted_minutes")} /></Field>
          <Field label={song ? "If less music is written" : "If less music is spotted"} hint={song ? "Checked as the songs move on, and at delivery" : "Checked as the film leaves spotting, and at delivery"}>
            <Select value={f.minutes_rule} onChange={set("minutes_rule")}>
              <option value="block">Stop {song ? "the project" : "the film"} and tell the lead</option><option value="warn">Tell the lead and carry on</option><option value="off">Don&apos;t check</option>
            </Select>
          </Field>
          <Field label="Allowed under, in %" hint="5: 19:00 of 20:00 is fine"><Input type="number" min={0} max={100} value={f.minutes_tolerance} onChange={set("minutes_tolerance")} /></Field>
          <Field label={`Revision passes included per ${song ? "song" : "cue"}`}><Input type="number" min={0} value={f.max_revisions} onChange={set("max_revisions")} /></Field>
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
        <h2 className="font-semibold">Instalments you pay, and rights</h2>
        <p className="text-xs text-stone-500">Only if you pay someone for each finished cue, such as a director under a co-production deal. Leave the rate blank otherwise.</p>
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          <Field label="Paid to: studio or supplier" hint="Leave as is if you pay a person directly">
            <Select value={newPayee !== null ? "new" : f.payee_id} onChange={(e) => { const v = e.target.value; setNewPayee(v === "new" ? "" : null); if (v !== "new") setF((p) => ({ ...p, payee_id: v })); }}>
              <option value="">No studio or supplier</option>
              {can("suppliers.manage") && <option value="new">+ Add a new studio or supplier</option>}
              {(suppliers.data?.results ?? []).map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}
            </Select>
          </Field>
          {newPayee !== null && <Field label="New studio or supplier's name" hint="Added to Suppliers when you save"><Input required autoFocus value={newPayee} onChange={(e) => setNewPayee(e.target.value)} maxLength={200} /></Field>}
          <Field label="Person's name" hint={f.payee_id || newPayee !== null ? "Who it's for at that studio or supplier" : "Anyone: they needn't be a supplier"}><Input value={f.payee_name} onChange={set("payee_name")} maxLength={200} /></Field>
          <Field label={`Rate per finished minute (${f.currency || "currency"})`}><Input inputMode="decimal" value={f.rate_per_minute} onChange={set("rate_per_minute")} /></Field>
          <Field label="Most paid in all" hint="Blank: no cap"><Input inputMode="decimal" value={f.payout_cap} onChange={set("payout_cap")} /></Field>
          <Field label="Due once the cue is past">
            <Select value={f.payout_after} onChange={set("payout_after")}><option value="">Every stage</option>{(cueStages.data ?? []).filter((x) => x.scope === "cue").map((x) => <option key={x.id} value={x.number}>{x.number}. {x.name}</option>)}</Select>
          </Field>
          <Field label="ISRC prefix" hint="Suggests the next code, e.g. XX-ABC-26-"><Input value={f.isrc_prefix} onChange={set("isrc_prefix")} maxLength={20} className="uppercase" /></Field>
          <Field label="Where cues are registered" hint="Separate with commas"><Input value={f.registries} onChange={set("registries")} /></Field>
        </div>
        <label className="flex items-start gap-2 text-sm"><input type="checkbox" className="mt-0.5" checked={needsIsrc} onChange={(e) => setNeedsIsrc(e.target.checked)} /> An instalment waits for the cue&apos;s ISRC</label>
      </Card>
      <Card className="space-y-3 p-5">
        <h2 className="font-semibold">Tonal matrix</h2>
        <p className="text-xs text-stone-500">{song ? "The music" : "The film"}&apos;s forces: what each one sounds like and how it behaves.</p>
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
