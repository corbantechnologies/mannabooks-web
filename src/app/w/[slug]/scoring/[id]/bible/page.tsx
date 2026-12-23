"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Plus, Trash2 } from "lucide-react";
import { useParams } from "next/navigation";
import { useState } from "react";
import toast from "react-hot-toast";

import { ActionMenu } from "@/components/action-menu";
import { ProjectTabs, useScoreProject } from "@/components/scoring";
import { AsPage, Button, Card, EmptyState, ErrorState, Field, FormError, Input, PageHeader, Spinner, Textarea } from "@/components/ui";
import { api, unwrap } from "@/lib/api/client";
import type { ScoreProjectDetail } from "@/lib/api/types";
import { useFormFlag } from "@/lib/page-form";
import { useWorkspace } from "@/lib/workspace";

type Row = Record<string, string>;
type Section = { key: "movements" | "characters" | "rules"; title: string; hint: string; add: string; fields: [string, string, boolean][] };

// each field: its key, label, and whether it's long
const SECTIONS: Section[] = [
  { key: "movements", title: "Movements", hint: "How the film's sound changes from start to end.", add: "Add a movement",
    fields: [["name", "Movement", false], ["scenes", "Scenes", false], ["focus", "Drama and mood", true], ["tempo", "Tempo and feel", false], ["key", "Key and progression", true], ["purpose", "What it does to the audience", true]] },
  { key: "characters", title: "Characters and their motifs", hint: "The voice, harmony and instruments that belong to each character.", add: "Add a character",
    fields: [["name", "Character", false], ["trait", "In a few words", false], ["motif", "Motif and harmony", true], ["instruments", "Instruments and sounds", true]] },
  { key: "rules", title: "Counter-scoring", hint: "Where the music goes against the picture on purpose.", add: "Add a rule",
    fields: [["title", "Rule", false], ["scene", "Scene", false], ["visual", "What we see", true], ["music", "What the music does", true]] },
];

export default function BiblePage() {
  const { id } = useParams<{ id: string }>();
  const { can } = useWorkspace();
  const [editing, setEditing] = useFormFlag("edit");
  const p = useScoreProject(id);
  if (p.isLoading) return <Spinner />;
  if (!p.data) return <ErrorState error={p.error} />;
  const d = p.data;
  if (editing && can("scoring.manage")) {
    return <AsPage guide="scoring-spotting-session"><h1 className="mb-4 text-xl font-semibold">Score bible for {d.code}</h1><BibleForm project={d} onDone={() => setEditing(false)} /></AsPage>;
  }
  const bible = (d.bible ?? {}) as Record<string, unknown>;
  const rows = (k: string) => (bible[k] ?? []) as Row[];
  const mix = String(bible.mix ?? "");
  const tonal = d.tonal_matrix ?? [];
  const empty = SECTIONS.every((x) => rows(x.key).length === 0) && !mix && tonal.length === 0;
  return (
    <div className="w-full space-y-4">
      <PageHeader title={`${d.code} score bible`} guide="scoring-spotting-session" description={`${d.title}: the tone, motifs and rules everyone writes to.`}
        actions={<div className="print:hidden"><ActionMenu label="Actions" actions={[{ label: "Change the bible", onClick: () => setEditing(true), hidden: !can("scoring.manage") }, { label: "Print or save as PDF", onClick: () => window.print() }]} /></div>} />
      <ProjectTabs id={id} />
      {empty && <EmptyState title="Nothing written yet">Write the film&apos;s movements, each character&apos;s motif, where to counter-score, and the rules for the mix.</EmptyState>}
      {SECTIONS.map((x) => rows(x.key).length > 0 && (
        <section key={x.key} className="space-y-2">
          <h2 className="font-semibold">{x.title}</h2>
          <div className="grid gap-3 lg:grid-cols-2 2xl:grid-cols-3">
            {rows(x.key).map((r, i) => (
              <Card key={i} className="break-inside-avoid space-y-2 p-4 text-sm">
                <p className="font-semibold">{r[x.fields[0][0]]}{r[x.fields[1][0]] && <span className="block text-xs font-normal text-stone-500">{r[x.fields[1][0]]}</span>}</p>
                {x.fields.slice(2).map(([k, label]) => r[k] ? <div key={k}><p className="text-xs text-stone-500">{label}</p><p className="whitespace-pre-line">{r[k]}</p></div> : null)}
              </Card>
            ))}
          </div>
        </section>
      ))}
      {tonal.length > 0 && (
        <section className="space-y-2">
          <h2 className="font-semibold">Tonal matrix</h2>
          <div className="grid gap-3 lg:grid-cols-2 2xl:grid-cols-3">
            {tonal.map((t, i) => <Card key={i} className="p-4 text-sm"><p className="font-semibold">{t.force}</p><p className="text-stone-600">{[t.key, t.palette, t.behaviour].filter(Boolean).join(" · ")}</p></Card>)}
          </div>
        </section>
      )}
      {mix && <section className="space-y-2"><h2 className="font-semibold">Rules for the mix</h2><Card className="whitespace-pre-line p-4 text-sm">{mix}</Card></section>}
    </div>
  );
}

function BibleForm({ project, onDone }: { project: ScoreProjectDetail; onDone: () => void }) {
  const { slug } = useWorkspace();
  const qc = useQueryClient();
  const was = (project.bible ?? {}) as Record<string, unknown>;
  const [lists, setLists] = useState<Record<string, Row[]>>(Object.fromEntries(SECTIONS.map((x) => [x.key, ((was[x.key] ?? []) as Row[]).map((r) => ({ ...r }))])));
  const [mix, setMix] = useState(String(was.mix ?? ""));
  const save = useMutation({
    mutationFn: async () => {
      const kept = Object.fromEntries(SECTIONS.map((x) => [x.key, lists[x.key].filter((r) => Object.values(r).some((v) => v.trim()))]));
      return unwrap(await api.PATCH("/api/v1/w/{workspace}/scoring/projects/{id}/", { params: { path: { workspace: slug, id: project.id } }, body: { bible: { ...kept, mix } } as never }));
    },
    onSuccess: () => { toast.success("Saved"); void qc.invalidateQueries({ queryKey: ["scoring-project", slug, project.id] }); onDone(); },
  });
  return (
    <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); save.mutate(); }}>
      {SECTIONS.map((x) => (
        <Card key={x.key} className="space-y-3 p-5">
          <div><h2 className="font-semibold">{x.title}</h2><p className="text-xs text-stone-500">{x.hint}</p></div>
          {lists[x.key].map((r, i) => (
            <div key={i} className="space-y-3 rounded-md border border-stone-200 p-3">
              <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
                {x.fields.map(([k, label, long], n) => {
                  const props = { value: r[k] ?? "", required: n === 0, onChange: (e: { target: { value: string } }) => setLists({ ...lists, [x.key]: lists[x.key].map((y, j) => (j === i ? { ...y, [k]: e.target.value } : y)) }) };
                  return <Field key={k} label={label}>{long ? <Textarea rows={3} {...props} /> : <Input {...props} />}</Field>;
                })}
              </div>
              <Button type="button" variant="ghost" className="text-red-600" onClick={() => setLists({ ...lists, [x.key]: lists[x.key].filter((_, j) => j !== i) })}><Trash2 size={14} /> Remove</Button>
            </div>
          ))}
          <Button type="button" variant="secondary" onClick={() => setLists({ ...lists, [x.key]: [...lists[x.key], {}] })}><Plus size={14} /> {x.add}</Button>
        </Card>
      ))}
      <Card className="p-5"><Field label="Rules for the mix" hint="Loudness, low end, spatial placement, exports"><Textarea rows={5} value={mix} onChange={(e) => setMix(e.target.value)} /></Field></Card>
      <FormError error={save.error} />
      <div className="flex justify-end gap-2"><Button type="button" variant="secondary" onClick={onDone}>Cancel</Button><Button type="submit" loading={save.isPending}>Save</Button></div>
    </form>
  );
}
