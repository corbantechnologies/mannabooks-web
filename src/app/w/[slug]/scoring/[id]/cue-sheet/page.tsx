"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Plus, Trash2 } from "lucide-react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useState } from "react";
import toast from "react-hot-toast";

import { ActionMenu } from "@/components/action-menu";
import { type Right, RightsEditor, rightsBody, rightsOf } from "@/components/rights-editor";
import { Point, ProjectTabs, seconds, useScoreProject } from "@/components/scoring";
import { AsPage, Badge, Button, Card, EmptyState, ErrorState, Field, FormError, Input, PageHeader, Spinner, Table, Td } from "@/components/ui";
import { api, unwrap } from "@/lib/api/client";
import type { components } from "@/lib/api/schema";
import { openFile } from "@/lib/download";
import { useFormParam } from "@/lib/page-form";
import { useWorkspace } from "@/lib/workspace";

type Sheet = components["schemas"]["ScoringCueSheet"];
type Row = Sheet["rows"][number];

const people = (rows: Row["writers"]) => rows.map((r, i) => (
  <span key={i} className="block">{r.name} {Number(r.share)}%{(r.role || r.society || r.ipi) && <span className="block text-xs text-stone-500">{[r.role, r.society, r.ipi && `IPI ${r.ipi}`].filter(Boolean).join(", ")}</span>}</span>
));

/** The film's cue sheet, to send to a collecting society or broadcaster. */
export default function CueSheetPage() {
  const { id } = useParams<{ id: string }>();
  const { slug, can } = useWorkspace();
  const qc = useQueryClient();
  const manage = can("scoring.manage");
  const [form, setForm] = useFormParam();
  const p = useScoreProject(id);
  const q = useQuery({ queryKey: ["scoring-cue-sheet", slug, id], queryFn: async () => unwrap(await api.GET("/api/v1/w/{workspace}/scoring/projects/{id}/cue-sheet/", { params: { path: { workspace: slug, id } } })) });
  if (p.isLoading || q.isLoading) return <Spinner />;
  if (!p.data || !q.data) return <ErrorState error={p.error ?? q.error} />;
  const d = q.data;
  const done = () => { for (const k of ["scoring-cue-sheet", "scoring-project", "scoring-cues"]) void qc.invalidateQueries({ queryKey: [k, slug, id] }); setForm(null); };
  const row = d.rows.find((r) => r.cue === form);
  if (row?.can_edit) return <AsPage guide="scoring-cue-sheet"><h1 className="mb-4 text-xl font-semibold">Cue sheet: {row.code} {row.title}</h1><CueForm row={row} usages={d.usages} onDone={done} onCancel={() => setForm(null)} /></AsPage>;
  if (form === "rights" && manage) return <AsPage guide="scoring-cue-sheet"><h1 className="mb-4 text-xl font-semibold">Writers, publishers and top lines</h1><ProjectRights project={p.data} onDone={done} onCancel={() => setForm(null)} /></AsPage>;
  const file = (as: "xlsx" | "csv") => void openFile(`/api/backend/api/v1/w/${slug}/scoring/projects/${id}/cue-sheet/?as=${as}`, `Cue-sheet-${d.code}.${as}`, {});
  return (
    <div className="w-full space-y-4">
      <PageHeader title={`${d.code} cue sheet`} guide="scoring-cue-sheet" description="Every cue in the film's order, with its length, use and rights holders, for collecting societies and broadcasters. Dropped cues are left out."
        actions={<ActionMenu label="Actions" primary actions={[
          { label: "Download Excel", onClick: () => file("xlsx"), hidden: !d.rows.length },
          { label: "Download CSV", onClick: () => file("csv"), hidden: !d.rows.length },
          { label: "Print or save as PDF", onClick: () => window.print(), hidden: !d.rows.length },
          { label: "Writers, publishers and top lines", onClick: () => setForm("rights"), hidden: !manage },
        ]} />} />
      <ProjectTabs id={id} />
      {d.incomplete > 0 && <p className="rounded-md border border-amber-300 bg-amber-50 px-3 py-2 text-sm text-amber-900 print:hidden">{d.incomplete === 1 ? "One cue has" : `${d.incomplete} cues have`} something missing. You can still download the sheet, but a society may send it back.{manage && d.rows.some((r) => !r.writers.length) && <> <button type="button" className="font-semibold underline" onClick={() => setForm("rights")}>Add the writers and publishers</button></>}</p>}
      <Card className="grid gap-3 p-4 text-sm sm:grid-cols-3 xl:grid-cols-5">
        {[["Title", d.title], ...d.header.map((h) => [h.label, h.value]), ["Total music", seconds(d.seconds)]].map(([k, v], i) => <div key={i} className="min-w-0"><p className="text-xs text-stone-500">{k}</p><p className="break-words font-medium">{v}</p></div>)}
      </Card>
      {d.rows.length === 0 ? <EmptyState title="No cues yet">Each cue gets a line here once it&apos;s added.</EmptyState> : (
        <Card>
          <Table head={["No.", "Cue", "In", "Out", "Length", "Use", "Writers", "Publishers", "ISRC", "Work no.", ""]}>
            {d.rows.map((r) => (
              <tr key={r.cue} className="align-top">
                <Td className="tabular-nums">{r.number}</Td>
                <Td className="min-w-36"><Link className="font-medium text-brand-700 hover:underline" href={`/w/${slug}/scoring/${id}/cues/${r.cue}`}>{r.code}</Link> {r.title}
                  {r.missing.length > 0 && <span className="mt-1 block print:hidden"><Badge tone="amber">Missing: {r.missing.join(", ")}</Badge></span>}</Td>
                <Td className="whitespace-nowrap font-mono text-xs"><Point time={r.smpte_in} bar={r.bar_in} /></Td>
                <Td className="whitespace-nowrap font-mono text-xs"><Point time={r.smpte_out} bar={r.bar_out} /></Td>
                <Td className="text-right tabular-nums">{seconds(r.seconds)}</Td>
                <Td className="whitespace-nowrap">{r.usage}<span className="block text-xs text-stone-500">{r.vocal ? "Vocal" : "Instrumental"}</span></Td>
                <Td className="min-w-40">{r.writers.length ? people(r.writers) : "—"}</Td>
                <Td className="min-w-40">{r.publishers.length ? people(r.publishers) : "—"}</Td>
                <Td className="whitespace-nowrap font-mono text-xs">{r.isrc || "—"}</Td>
                <Td className="whitespace-nowrap">{r.work_number || "—"}</Td>
                <Td className="print:hidden">{r.can_edit && <Button variant="ghost" className="px-2 py-1" onClick={() => setForm(r.cue)}>Change</Button>}</Td>
              </tr>
            ))}
          </Table>
        </Card>
      )}
    </div>
  );
}

function Buttons({ pending, onCancel }: { pending: boolean; onCancel: () => void }) {
  return <div className="flex justify-end gap-2"><Button type="button" variant="secondary" onClick={onCancel}>Cancel</Button><Button type="submit" loading={pending}>Save</Button></div>;
}

function CueForm({ row, usages, onDone, onCancel }: { row: Row; usages: string[]; onDone: () => void; onCancel: () => void }) {
  const { slug } = useWorkspace();
  const [usage, setUsage] = useState(row.usage);
  const [vocal, setVocal] = useState(row.vocal);
  const [own, setOwn] = useState(row.own_rights || !row.writers.length);
  const [writers, setWriters] = useState<Right[]>(rightsOf(row.writers));
  const [publishers, setPublishers] = useState<Right[]>(rightsOf(row.publishers));
  const save = useMutation({
    mutationFn: async () => unwrap(await api.PATCH("/api/v1/w/{workspace}/scoring/cues/{id}/", { params: { path: { workspace: slug, id: row.cue } },
      body: { usage, vocal, writers: own ? rightsBody(writers) : [], publishers: own ? rightsBody(publishers) : [] } as never })),
    onSuccess: () => { toast.success("Saved"); onDone(); },
  });
  return (
    <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); save.mutate(); }}>
      <Card className="space-y-4 p-5">
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="How the film uses it" hint="Pick one or type your own"><Input list="cue-usages" required maxLength={40} value={usage} onChange={(e) => setUsage(e.target.value)} /><datalist id="cue-usages">{usages.map((u) => <option key={u} value={u} />)}</datalist></Field>
        </div>
        <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={vocal} onChange={(e) => setVocal(e.target.checked)} /> It has vocals</label>
        <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={own} onChange={(e) => setOwn(e.target.checked)} /> This cue has other writers or publishers than the rest of the film</label>
        {own && <><RightsEditor title="Writers" role="Composer" rows={writers} onChange={setWriters} /><RightsEditor title="Publishers" rows={publishers} onChange={setPublishers} /></>}
      </Card>
      <FormError error={save.error} />
      <Buttons pending={save.isPending} onCancel={onCancel} />
    </form>
  );
}

function ProjectRights({ project, onDone, onCancel }: { project: components["schemas"]["ScoreProjectDetail"]; onDone: () => void; onCancel: () => void }) {
  const { slug } = useWorkspace();
  const [writers, setWriters] = useState<Right[]>(rightsOf(project.writers));
  const [publishers, setPublishers] = useState<Right[]>(rightsOf(project.publishers));
  const [lines, setLines] = useState<{ label: string; value: string }[]>(project.cue_sheet?.length ? project.cue_sheet : [{ label: "Production company", value: "" }, { label: "Year", value: "" }, { label: "Running time", value: "" }]);
  const save = useMutation({
    mutationFn: async () => unwrap(await api.PATCH("/api/v1/w/{workspace}/scoring/projects/{id}/", { params: { path: { workspace: slug, id: project.id } },
      body: { writers: rightsBody(writers), publishers: rightsBody(publishers), cue_sheet: lines.filter((l) => l.label.trim() && l.value.trim()) } as never })),
    onSuccess: () => { toast.success("Saved"); onDone(); },
  });
  const set = (i: number, k: "label" | "value", v: string) => setLines(lines.map((l, j) => (j === i ? { ...l, [k]: v } : l)));
  return (
    <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); save.mutate(); }}>
      <Card className="space-y-5 p-5">
        <p className="text-sm text-stone-600">These go on every cue, except the ones given their own. Some societies want writers and publishers to add up to 100% together, others 100% each: both are accepted.</p>
        <RightsEditor title="Writers" role="Composer" rows={writers} onChange={setWriters} />
        <RightsEditor title="Publishers" rows={publishers} onChange={setPublishers} />
      </Card>
      <Card className="space-y-2 p-5">
        <h2 className="font-semibold">Lines at the top</h2>
        <p className="text-xs text-stone-500">The title, client, director and total music are already there. Add whatever the society&apos;s form asks for.</p>
        {lines.map((l, i) => (
          <div key={i} className="grid grid-cols-[1fr_1.5fr_auto] gap-2">
            <Input aria-label="Label" maxLength={60} value={l.label} onChange={(e) => set(i, "label", e.target.value)} />
            <Input aria-label={l.label || "Value"} maxLength={200} value={l.value} onChange={(e) => set(i, "value", e.target.value)} />
            <Button type="button" variant="ghost" aria-label="Remove" onClick={() => setLines(lines.filter((_, j) => j !== i))}><Trash2 size={14} /></Button>
          </div>
        ))}
        <Button type="button" variant="secondary" onClick={() => setLines([...lines, { label: "", value: "" }])}><Plus size={14} /> Add a line</Button>
      </Card>
      <FormError error={save.error} />
      <Buttons pending={save.isPending} onCancel={onCancel} />
    </form>
  );
}
