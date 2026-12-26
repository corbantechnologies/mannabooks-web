"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import clsx from "clsx";
import { Plus, Trash2 } from "lucide-react";
import { useState } from "react";
import toast from "react-hot-toast";

import { ActionMenu } from "@/components/action-menu";
import { PeopleOptions } from "@/components/scoring";
import { READY_CHECKS } from "@/components/scoring-ready-checks";
import { AsPage, Badge, Button, Card, ErrorState, Field, FormError, Input, PageHeader, Select, Spinner, Textarea } from "@/components/ui";
import { api, unwrap } from "@/lib/api/client";
import type { ScoringStage } from "@/lib/api/types";
import { useFormParam } from "@/lib/page-form";
import { useWorkspace } from "@/lib/workspace";

type Kind = "check" | "document" | "approval" | "rights" | "stems" | "built" | "sketched";
type Item = { key?: string; description?: string; films?: boolean; songs?: boolean; verify?: boolean; verifier_id?: string | null; label: string; kind: Kind };
type Pipe = "film" | "song";
const KINDS: [Kind, string][] = [["check", "To tick"], ["document", "A document"], ["approval", "An approval"], ["rights", "Writers and shares"], ["stems", "Stems unmuted"], ["built", "No gaps"], ["sketched", "Sketch: no gaps"]];

export default function ScoringStagesPage() {
  const { slug, can } = useWorkspace();
  const qc = useQueryClient();
  const [form, setForm] = useFormParam();
  const [chosen, setPipe] = useFormParam("pipeline");
  const pipe: Pipe = chosen === "song" ? "song" : "film";
  const One = pipe === "song" ? "Song" : "Cue", Whole = pipe === "song" ? "Project" : "Film";
  const q = useQuery({ queryKey: ["scoring-stages", slug], queryFn: async () => unwrap(await api.GET("/api/v1/w/{workspace}/scoring/stages/", { params: { path: { workspace: slug } } })) });
  const every = q.data ?? [];
  const stages = every.filter((s) => s.pipeline === pipe);
  const film = stages.filter((s) => s.scope === "film");
  const cue = stages.filter((s) => s.scope === "cue");
  const editing = form === "new-film" ? "film" : form === "new-cue" ? "cue" : every.find((s) => s.id === form);
  if (form && editing) {
    return (
      <AsPage guide="scoring">
        <StageForm key={form} columns={[...new Set(every.map((x) => x.column ?? "").filter(Boolean))]} pipe={typeof editing === "string" ? pipe : editing.pipeline ?? "film"} pieces={every.filter((x) => x.scope === "cue" && x.is_active !== false && x.pipeline === (typeof editing === "string" ? pipe : editing.pipeline))} stage={typeof editing === "string" ? undefined : editing} scope={typeof editing === "string" ? editing : editing.scope}
          onDone={() => { void qc.invalidateQueries({ queryKey: ["scoring-stages", slug] }); setForm(null); }} onCancel={() => setForm(null)} />
      </AsPage>
    );
  }
  const list = (title: string, rows: ScoringStage[], hint: string) => (
    <Card>
      <div className="border-b border-stone-200 px-4 py-3"><p className="text-sm font-semibold">{title}</p><p className="text-xs text-stone-500">{hint}</p></div>
      <ul className="divide-y divide-stone-100">
        {rows.map((s) => (
          <li key={s.id}>
            <button type="button" disabled={!can("scoring.manage")} className="flex w-full flex-wrap items-start justify-between gap-2 px-4 py-3 text-left hover:bg-stone-50" onClick={() => setForm(s.id)}>
              <span className="min-w-0">
                <span className="font-medium">{s.position > 0 && `${s.position}. `}{s.name}</span>{!s.is_active && <span className="ml-2"><Badge>Off</Badge></span>}
                <span className="block text-xs text-stone-500">{s.owner_label}{s.owner_name ? ` · ${s.owner_name}` : ""}{s.acceptor_name ? ` · accepted by ${s.acceptor_name}` : ""}</span>
              </span>
              <span className="flex flex-wrap gap-1 text-xs">
                {(s.covers_from == null || (s.checklist ?? []).length > 0) && <Badge>{(s.checklist ?? []).length} gate items</Badge>}
                {s.column && <Badge>{s.column}</Badge>}
                {pipe === "film" && s.skip_songs && <Badge>Not for songs</Badge>}
                {s.needs_milestone && <Badge tone="amber">Waits for milestone {s.needs_milestone}</Badge>}
                {s.covers_from != null && <Badge tone="blue">{cue.filter((x) => x.position > 0 && x.number >= s.covers_from! && x.number <= (s.covers_to ?? s.covers_from!)).map((x) => `${One} stage ${x.position}`).join(", ") || "No stage in use"}</Badge>}
              </span>
            </button>
          </li>
        ))}
      </ul>
    </Card>
  );
  return (
    <div className="w-full space-y-4">
      <PageHeader title="Stages and gates" guide="scoring"
        description="Your own scoring pipeline: each stage's name, who's in charge, the gate checklist that must be done before handing off, who accepts, and the payment it waits for."
        actions={can("scoring.manage") && <ActionMenu label="Add a stage" actions={[{ label: `${Whole} stage`, onClick: () => setForm("new-film") }, { label: `${One} stage`, onClick: () => setForm("new-cue") }]} />} />
      <div className="flex gap-1" role="group" aria-label="Whose stages">
        {(["film", "song"] as const).map((k) => <Button key={k} variant={pipe === k ? "secondary" : "ghost"} aria-pressed={pipe === k} onClick={() => setPipe(k === "song" ? k : null)}>{k === "song" ? "Songs" : "Films"}</Button>)}
      </div>
      {q.isLoading ? <Spinner /> : q.error ? <ErrorState error={q.error} /> : (
        <div className="grid gap-4 xl:grid-cols-2">
          {list(pipe === "song" ? "The whole project" : "The whole film", film, pipe === "song" ? "A project stage that spans song stages finishes by itself when every song is past them. One without a span has a checklist of its own." : "A film stage that spans cue stages finishes by itself when every cue is past them.")}
          {list(pipe === "song" ? "Each song" : "Each cue", cue, `Every ${One.toLowerCase()} goes through these in order.`)}
        </div>
      )}
    </div>
  );
}

function StageForm({ stage, scope, pipe, pieces, columns, onDone, onCancel }: { stage?: ScoringStage; scope: string; pipe: Pipe; pieces: ScoringStage[]; columns: string[]; onDone: () => void; onCancel: () => void }) {
  const { slug } = useWorkspace();
  const [f, setF] = useState({
    name: stage?.name ?? "", objective: stage?.objective ?? "", owner_label: stage?.owner_label ?? "", owner_id: stage?.owner_id ?? "", acceptor_id: stage?.acceptor_id ?? "",
    needs_acceptance: stage?.needs_acceptance ?? true, needs_milestone: stage?.needs_milestone ? String(stage.needs_milestone) : "",
    covers_from: stage?.covers_from != null ? String(stage.covers_from) : "", covers_to: stage?.covers_to != null ? String(stage.covers_to) : "",
    wait_days: String(stage?.wait_days ?? 7), column: stage?.column ?? "", is_active: stage?.is_active ?? true, handoff_note: stage?.handoff_note ?? "", skip_songs: stage?.skip_songs ?? false,
  });
  const [items, setItems] = useState<Item[]>(((stage?.checklist ?? []) as Item[]).map((i) => ({ ...i })));
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => setF((p) => ({ ...p, [k]: e.target.value }));
  const one = pipe === "song" ? "song" : "cue", whole = pipe === "song" ? "project" : "film";
  const what = scope === "film" ? whole : one;
  const kinds = KINDS.filter(([k]) => (scope === "cue" || !["stems", "built", "sketched"].includes(k)) && (k !== "sketched" || pipe === "song"));
  const num = (v: string) => (v === "" ? null : Number(v));
  const save = useMutation({
    mutationFn: async () => {
      const body = { ...f, scope, pipeline: pipe, owner_id: f.owner_id || null, acceptor_id: f.acceptor_id || null, needs_milestone: num(f.needs_milestone),
        covers_from: scope === "film" ? num(f.covers_from) : null, covers_to: scope === "film" ? num(f.covers_to) : null, wait_days: Number(f.wait_days) || 0,
        checklist: items.filter((i) => i.label.trim()) };
      return stage
        ? unwrap(await api.PATCH("/api/v1/w/{workspace}/scoring/stages/{id}/", { params: { path: { workspace: slug, id: stage.id } }, body: body as never }))
        : unwrap(await api.POST("/api/v1/w/{workspace}/scoring/stages/", { params: { path: { workspace: slug } }, body: body as never }));
    },
    onSuccess: () => { toast.success("Saved"); onDone(); },
    onError: (e) => toast.error(e.message),
  });
  const remove = useMutation({
    mutationFn: async () => unwrap(await api.DELETE("/api/v1/w/{workspace}/scoring/stages/{id}/", { params: { path: { workspace: slug, id: stage!.id } } })),
    onSuccess: () => { toast.success("Stage removed"); onDone(); },
    onError: (e) => toast.error(e.message),
  });
  return (
    <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); save.mutate(); }}>
      <h1 className="text-xl font-semibold">{stage ? `${what[0].toUpperCase()}${what.slice(1)} stage: ${stage.name}` : `New ${what} stage`}</h1>
      <Card className="space-y-3 p-5">
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          <Field label="Name"><Input required value={f.name} onChange={set("name")} /></Field>
          <Field label="Who acts, in words" hint="e.g. Lead composer + Music editor"><Input value={f.owner_label} onChange={set("owner_label")} /></Field>
          <Field label="Given to by default" hint="Each project or cue can have someone else">
            <Select value={f.owner_id} onChange={set("owner_id")}><option value="">Nobody{scope === "film" && " (the project lead)"}</option><PeopleOptions keep={stage?.owner_id} /></Select>
          </Field>
          <Field label="Accepted by" hint="Blank: the next stage's owner, else the project lead">
            <Select value={f.acceptor_id} onChange={set("acceptor_id")}><option value="">As usual</option><PeopleOptions keep={stage?.acceptor_id} /></Select>
          </Field>
          <Field label="Waits for payment milestone" hint="Its order in the project: 1, 2, 3">
            <Select value={f.needs_milestone} onChange={set("needs_milestone")}><option value="">None</option>{[1, 2, 3, 4, 5].map((n) => <option key={n} value={n}>Milestone {n}</option>)}</Select>
          </Field>
          <Field label="Remind after (days)" hint="0: never"><Input type="number" min={0} value={f.wait_days} onChange={set("wait_days")} /></Field>
          {scope === "cue" && (
            <Field label="Column on the live board" hint="Stages with the same column share it. Blank: its own">
              <Input list="score-columns" value={f.column} onChange={set("column")} maxLength={60} />
              <datalist id="score-columns">{columns.map((c) => <option key={c} value={c} />)}</datalist>
            </Field>
          )}
          {scope === "film" && (
            <>
              {(["covers_from", "covers_to"] as const).map((k) => (
                <Field key={k} label={k === "covers_from" ? `Spans ${one} stages from` : "to"} hint={k === "covers_from" ? "None: a stage of its own with its own checklist" : "None: only that one"}>
                  <Select value={f[k]} onChange={set(k)}><option value="">None</option>{f[k] && !pieces.some((x) => String(x.number) === f[k]) && <option value={f[k]}>A stage not in use</option>}{pieces.map((x) => <option key={x.id} value={x.number}>{x.position}. {x.name}</option>)}</Select>
                </Field>
              ))}
            </>
          )}
        </div>
        <Field label="What happens in this stage"><Textarea rows={3} value={f.objective} onChange={set("objective")} /></Field>
        <Field label="Always needed at this handoff" hint="Such as a plugin the mix can't start without. Whoever hands work into this stage sees it, and whoever gets it is told"><Textarea rows={2} value={f.handoff_note} onChange={set("handoff_note")} /></Field>
        <label className="flex items-start gap-2 text-sm"><input type="checkbox" className="mt-0.5" checked={f.needs_acceptance} onChange={(e) => setF({ ...f, needs_acceptance: e.target.checked })} /> Someone accepts the handoff before it moves on (off: handing off moves it on at once)</label>
        <label className="flex items-start gap-2 text-sm"><input type="checkbox" className="mt-0.5" checked={f.is_active} onChange={(e) => setF({ ...f, is_active: e.target.checked })} /> In use</label>
        {pipe === "film" && <label className="flex items-start gap-2 text-sm"><input type="checkbox" className="mt-0.5" checked={f.skip_songs} onChange={(e) => setF({ ...f, skip_songs: e.target.checked })} /> Song projects started on the film stages skip this one (it&apos;s about the picture, like spotting)</label>}
      </Card>
      <Card className="space-y-2 p-5">
        <h2 className="font-semibold">The gate</h2>
        <p className="text-xs text-stone-500">Everything here is done before handing off. A document needs a file attached to the stage; an approval is ticked by whoever accepts, or the project&apos;s lead.{scope === "cue" && ` "Stems unmuted" lists every instrument to tick, and needs a screenshot. "No gaps" checks itself: every bar or second must have something written.`}</p>
        {items.map((i, n) => {
          const change = (x: Partial<Item>) => setItems(items.map((y, j) => (j === n ? { ...y, ...x } : y)));
          const verified = i.kind === "stems" || (i.kind === "document" && Boolean(i.verify));
          return (
            <div key={i.key ?? n} className="space-y-2 rounded-lg border border-stone-200 p-3">
              <div className="flex items-start gap-2">
                <div className={clsx("grid min-w-0 flex-1 gap-2", pipe === "film" ? "sm:grid-cols-[1fr_11rem_11rem]" : "sm:grid-cols-[1fr_11rem]")}>
                  <Input aria-label="What must be done" value={i.label} maxLength={200} onChange={(e) => change({ label: e.target.value })} placeholder="e.g. IN and OUT timecodes locked" />
                  <Select aria-label="Kind of check" value={i.kind} onChange={(e) => change({ kind: e.target.value as Kind })}>
                    {kinds.map(([k, l]) => <option key={k} value={k}>{l}</option>)}
                  </Select>
                  {pipe === "film" && (
                    <Select aria-label="Asked of" value={i.films === false ? "songs" : i.songs === false ? "films" : "both"} onChange={(e) => change({ films: e.target.value !== "songs", songs: e.target.value !== "films" })}>
                      <option value="both">Films and songs</option><option value="films">Films only</option><option value="songs">Songs only</option>
                    </Select>
                  )}
                </div>
                <Button type="button" variant="ghost" aria-label="Remove" onClick={() => setItems(items.filter((_, j) => j !== n))}><Trash2 size={14} /></Button>
              </div>
              <Textarea aria-label="Description" rows={2} maxLength={1000} value={i.description ?? ""} onChange={(e) => change({ description: e.target.value })}
                placeholder={i.kind === "document" ? "Description (optional): which document, and what it must show" : "Description (optional): what it means, or who it comes from"} />
              {(i.kind === "document" || i.kind === "stems") && (
                <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-sm">
                  <label className="flex items-center gap-2"><input type="checkbox" checked={verified} disabled={i.kind === "stems"} onChange={(e) => change({ verify: e.target.checked })} /> File verified before accepting</label>
                  {verified && (
                    <label className="flex flex-wrap items-center gap-2">by
                      <Select className="w-64 max-w-full" value={i.verifier_id ?? ""} onChange={(e) => change({ verifier_id: e.target.value || null })}>
                        <option value="">Whoever accepts the stage</option><PeopleOptions everyone keep={i.verifier_id} />
                      </Select>
                    </label>
                  )}
                  {verified && i.verifier_id && <span className="text-xs text-stone-500">Only they can verify it, not even a manager.</span>}
                </div>
              )}
            </div>
          );
        })}
        <Button type="button" variant="secondary" onClick={() => setItems([...items, { key: `k${Date.now().toString(36)}`, label: "", kind: "check" }])}><Plus size={14} /> Add an item</Button>
        <div className="border-t border-stone-100 pt-3">
          <p className="text-sm font-medium">Ready-made checks</p>
          <p className="mb-2 text-xs text-stone-500">Add a set, then change the wording or take off what you don&apos;t need.</p>
          <div className="flex flex-wrap gap-2">
            {READY_CHECKS.map((x) => {
              const left = x.items.filter((i) => kinds.some(([k]) => k === (i.kind ?? "check")) && (pipe === "film" || i.songs !== false) && !items.some((y) => y.label === i.label));
              return <Button key={x.name} type="button" variant="secondary" disabled={left.length === 0} onClick={() => setItems([...items, ...left.map((i, n) => ({ key: `r${Date.now().toString(36)}${n}`, kind: "check" as Kind, ...i }))])}><Plus size={14} /> {x.name} ({left.length})</Button>;
            })}
          </div>
        </div>
      </Card>
      <FormError error={save.error} />
      <div className="flex flex-wrap justify-between gap-2">
        <div>{stage && <Button type="button" variant="ghost" className="text-red-600" loading={remove.isPending} onClick={() => { if (window.confirm("Remove this stage? A stage that work has used can only be switched off.")) remove.mutate(); }}>Remove</Button>}</div>
        <div className="flex gap-2">
          <Button type="button" variant="secondary" onClick={onCancel}>Cancel</Button>
          <Button type="submit" loading={save.isPending}>Save</Button>
        </div>
      </div>
    </form>
  );
}
