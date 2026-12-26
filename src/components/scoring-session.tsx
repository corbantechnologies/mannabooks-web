"use client";

import { useMutation } from "@tanstack/react-query";
import { Pencil, Plus, Trash2 } from "lucide-react";
import { useState } from "react";
import toast from "react-hot-toast";

import { ask } from "@/components/confirm";
import { APPROACH, PeopleOptions } from "@/components/scoring";
import { Chip, type Layer, toLayers, useScoringSettings } from "@/components/scoring-palette";
import { changes } from "@/components/scoring-timeline";
import { TimecodeInput } from "@/components/timecode-input";
import { Badge, Button, Card, Field, FormError, Input, Modal, Select, Textarea } from "@/components/ui";
import { api, unwrap } from "@/lib/api/client";
import type { ScoringCueDetail, ScoringRevision, ScoringSpot, ScoringStep } from "@/lib/api/types";
import { fmtDate, todayIso } from "@/lib/format";
import { useWorkspace } from "@/lib/workspace";

export function ApproachTags({ approach }: { approach?: string[] | null }) {
  return <>{(approach ?? []).map((a) => <span key={a} className="mr-1" title={APPROACH[a]?.hint}><Badge tone={APPROACH[a]?.tone ?? "stone"}>{APPROACH[a]?.short ?? a}</Badge></span>)}</>;
}

/** The parts of a cue. One with its own palette says what it leaves out of the cue's (`base`) and brings in. */
export function StepList({ steps, base }: { steps: ScoringStep[]; base: Layer[] }) {
  const settings = useScoringSettings();
  const functions = settings.data?.functions ?? [];
  return (
    <ol className="divide-y divide-stone-100">
      {steps.map((x, i) => (
        <li key={i} className="px-4 py-3 text-sm">
          <p className="font-medium">{(x.at || x.until) && <span className="mr-2 font-mono text-xs font-normal text-stone-500">{[x.at, x.until].filter(Boolean).join(" – ")}</span>}{x.title}</p>
          {x.text && <p className="mt-1 whitespace-pre-line text-stone-700">{x.text}</p>}
          {x.layers && <PartPalette base={base} own={toLayers(x.layers)} functions={functions} />}
        </li>
      ))}
    </ol>
  );
}

function PartPalette({ base, own, functions }: { base: Layer[]; own: Layer[]; functions: string[] }) {
  const { added, out } = changes(base, own);
  if (!added.length && !out.length) return <p className="mt-1.5 text-xs text-stone-500">The same instruments as the cue.</p>;
  const row = (label: string, rows: Layer[]) => rows.length > 0 && (
    <div className="mt-1.5 flex flex-wrap items-center gap-1.5"><span className="w-7 text-xs font-medium text-stone-500">{label}</span>{rows.map((x, i) => <Chip key={i} x={x} functions={functions} />)}</div>
  );
  return <>{row("Out", out)}{row("In", added)}{own.length === 0 && <p className="mt-1.5 text-xs text-stone-500">Nothing plays here.</p>}</>;
}

export function SpotLine({ spot }: { spot: ScoringSpot }) {
  return (
    <p className="text-sm">
      {spot.timecode && <span className="mr-1.5 font-mono text-xs text-stone-500">{spot.timecode}</span>}
      {spot.approach && <span className="mr-1.5"><Badge tone={APPROACH[spot.approach]?.tone ?? "stone"}>{APPROACH[spot.approach]?.short}</Badge></span>}
      <span className="whitespace-pre-line">{spot.text}</span>
    </p>
  );
}

const BLANK = { kind: "hard", approach: "", timecode: "", text: "" };

/** A cue's soft and hard spots, added one at a time while watching the picture. */
export function SpotsCard({ cue, canEdit, onChanged }: { cue: ScoringCueDetail; canEdit: boolean; onChanged: () => void }) {
  const { slug } = useWorkspace();
  const [open, setOpen] = useState<string | null>(null); // "new" or a spot's id
  const [f, setF] = useState(BLANK);
  const done = () => { setOpen(null); onChanged(); };
  const save = useMutation({
    mutationFn: async (again: boolean) => open === "new" || again
      ? unwrap(await api.POST("/api/v1/w/{workspace}/scoring/cues/{id}/spots/", { params: { path: { workspace: slug, id: cue.id } }, body: f as never }))
      : unwrap(await api.PATCH("/api/v1/w/{workspace}/scoring/spots/{id}/", { params: { path: { workspace: slug, id: open ?? "" } }, body: f as never })),
    onSuccess: (_r, again) => { toast.success("Saved"); if (again) { setF({ ...BLANK, kind: f.kind }); onChanged(); } else done(); },
  });
  const remove = useMutation({
    mutationFn: async (id: string) => unwrap(await api.DELETE("/api/v1/w/{workspace}/scoring/spots/{id}/", { params: { path: { workspace: slug, id } } })),
    onSuccess: done,
    onError: (e) => toast.error(e.message),
  });
  const list = (kind: string, title: string) => {
    const rows = (cue.spots ?? []).filter((s) => s.kind === kind);
    return (
      <div>
        <p className="text-xs font-medium text-stone-500">{title}</p>
        {rows.length === 0 ? <p className="text-sm text-stone-400">None</p> : (
          <ul className="space-y-1.5">
            {rows.map((s) => (
              <li key={s.id} className="flex items-start justify-between gap-2">
                <SpotLine spot={s} />
                {canEdit && <button type="button" aria-label="Change this spot" className="shrink-0 rounded p-1 text-stone-400 hover:text-stone-800" onClick={() => { save.reset(); setF({ kind: s.kind, approach: s.approach ?? "", timecode: s.timecode ?? "", text: s.text }); setOpen(s.id); }}><Pencil size={13} /></button>}
              </li>
            ))}
          </ul>
        )}
      </div>
    );
  };
  return (
    <Card className="space-y-3 p-5">
      <div className="flex items-center justify-between gap-2">
        <p className="text-xs font-semibold uppercase text-stone-500">Soft and hard spots</p>
        {canEdit && <Button variant="ghost" className="px-2 py-1" onClick={() => { save.reset(); setF(BLANK); setOpen("new"); }}><Plus size={14} /> Add</Button>}
      </div>
      {list("soft", "Soft: sneaks in or out, ducks under dialogue, bleeds over")}
      {list("hard", "Hard: exact hits and cuts to silence")}
      <Modal open={open !== null} title={open === "new" ? `New spot in ${cue.code}` : "Change the spot"} onClose={() => setOpen(null)}>
        <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); save.mutate(false); }}>
          <div className="grid gap-3 sm:grid-cols-3">
            <Field label="Kind"><Select value={f.kind} onChange={(e) => setF({ ...f, kind: e.target.value })}><option value="hard">Hard</option><option value="soft">Soft</option></Select></Field>
            <Field label="Timecode"><TimecodeInput value={f.timecode} placeholder="01:01:05:00" onChange={(v) => setF({ ...f, timecode: v })} /></Field>
            <Field label="Approach">
              <Select value={f.approach} onChange={(e) => setF({ ...f, approach: e.target.value })}><option value="">As the cue</option>{Object.entries(APPROACH).map(([k, a]) => <option key={k} value={k}>{a.label}</option>)}</Select>
            </Field>
          </div>
          <Field label="What the music does"><Textarea required rows={3} value={f.text} onChange={(e) => setF({ ...f, text: e.target.value })} placeholder="Cut to silence on the phone ring" /></Field>
          <FormError error={save.error} />
          <div className="flex flex-wrap justify-between gap-2">
            <div>{open !== "new" && open && <Button type="button" variant="ghost" className="text-red-600" loading={remove.isPending} onClick={() => remove.mutate(open)}>Remove</Button>}</div>
            <div className="flex flex-wrap gap-2">
              {open === "new" && <Button type="button" variant="secondary" disabled={!f.text.trim() || save.isPending} onClick={() => save.mutate(true)}>Save and add another</Button>}
              <Button type="submit" loading={save.isPending}>Save</Button>
            </div>
          </div>
        </form>
      </Modal>
    </Card>
  );
}

type Item = { timecode: string; note: string; assignee_id: string };

/** A round of client changes: each one with its timecode and who fixes it. */
export function RevisionForm({ cue, included, mayAllow, onDone, onCancel }: { cue: ScoringCueDetail; included: number; mayAllow: boolean; onDone: () => void; onCancel: () => void }) {
  const { slug } = useWorkspace();
  const [f, setF] = useState({ notes: "", requested_by: "", received_on: todayIso() });
  const [items, setItems] = useState<Item[]>([{ timecode: "", note: "", assignee_id: "" }]);
  const [extraOk, setExtraOk] = useState(false);
  const over = cue.revision > included;
  const put = (i: number, k: keyof Item, v: string) => setItems(items.map((x, j) => (j === i ? { ...x, [k]: v } : x)));
  const save = useMutation({
    mutationFn: async () => unwrap(await api.POST("/api/v1/w/{workspace}/scoring/cues/{id}/revisions/", {
      params: { path: { workspace: slug, id: cue.id } },
      body: { ...f, allow_extra: extraOk, items: items.filter((x) => x.note.trim()).map((x) => ({ ...x, assignee_id: x.assignee_id || null })) } as never,
    })),
    onSuccess: (r) => { toast.success(`Now v${String(r.version).padStart(2, "0")}`); onDone(); },
  });
  return (
    <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); save.mutate(); }}>
      {over && (
        <div className="rounded-md bg-amber-50 px-4 py-3 text-sm text-amber-900">
          <p>The {included} revision passes included for this cue are used.{!mayAllow && " Ask the project's lead or a scoring manager to log this one."}</p>
          {mayAllow && <label className="mt-2 flex items-start gap-2"><input type="checkbox" className="mt-0.5" checked={extraOk} onChange={(e) => setExtraOk(e.target.checked)} /> I allow an extra pass (your name is kept with it)</label>}
        </div>
      )}
      <Card className="space-y-3 p-5">
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          <Field label="Asked by"><Input value={f.requested_by} onChange={(e) => setF({ ...f, requested_by: e.target.value })} placeholder="Director, producer…" /></Field>
          <Field label="Received"><Input type="date" required value={f.received_on} onChange={(e) => setF({ ...f, received_on: e.target.value })} /></Field>
        </div>
        <p className="text-sm font-medium">The changes</p>
        {items.map((x, i) => (
          <div key={i} className="grid grid-cols-[1fr_auto] gap-2 lg:grid-cols-[9rem_1fr_14rem_auto]">
            <TimecodeInput aria-label="Timecode" placeholder="01:02:14:08" value={x.timecode} onChange={(v) => put(i, "timecode", v)} />
            <Textarea aria-label="Change" rows={2} className="max-lg:order-3 max-lg:col-span-2" placeholder="What to change" value={x.note} onChange={(e) => put(i, "note", e.target.value)} />
            <Select aria-label="Who fixes it" className="max-lg:order-4 max-lg:col-span-2" value={x.assignee_id} onChange={(e) => put(i, "assignee_id", e.target.value)}>
              <option value="">Nobody yet</option><PeopleOptions />
            </Select>
            <Button type="button" variant="ghost" aria-label="Remove" onClick={() => setItems(items.filter((_, j) => j !== i))}><Trash2 size={14} /></Button>
          </div>
        ))}
        <Button type="button" variant="secondary" onClick={() => setItems([...items, { timecode: "", note: "", assignee_id: "" }])}><Plus size={14} /> Add a change</Button>
        <Field label="General notes"><Textarea rows={3} value={f.notes} onChange={(e) => setF({ ...f, notes: e.target.value })} /></Field>
        <p className="text-xs text-stone-500">The cue becomes v{String(cue.revision + 1).padStart(2, "0")}. People given a change are told.</p>
      </Card>
      <FormError error={save.error} />
      <div className="flex flex-wrap justify-end gap-2">
        <Button type="button" variant="secondary" onClick={onCancel}>Cancel</Button>
        <Button type="submit" loading={save.isPending} disabled={over && !extraOk}>Log the changes</Button>
      </div>
    </form>
  );
}

/** One round: its changes, who fixes each, what was done, and when the new version went out. */
export function RevisionCard({ revision: r, onChanged }: { revision: ScoringRevision; onChanged: () => void }) {
  const { slug } = useWorkspace();
  const [open, setOpen] = useState<string | null>(null); // "new" or a change's id
  const [f, setF] = useState({ timecode: "", note: "", assignee_id: "", fix: "" });
  const items = r.items ?? [];
  const patchNote = async (id: string, body: object) => unwrap(await api.PATCH("/api/v1/w/{workspace}/scoring/revision-notes/{id}/", { params: { path: { workspace: slug, id } }, body: body as never }));
  const tick = useMutation({ mutationFn: ({ id, done }: { id: string; done: boolean }) => patchNote(id, { done }), onSuccess: onChanged, onError: (e) => toast.error(e.message) });
  const save = useMutation({
    mutationFn: async () => {
      const body = { ...f, assignee_id: f.assignee_id || null };
      return open === "new" ? unwrap(await api.POST("/api/v1/w/{workspace}/scoring/revisions/{id}/", { params: { path: { workspace: slug, id: r.id } }, body: body as never })) : patchNote(open ?? "", body);
    },
    onSuccess: () => { setOpen(null); onChanged(); },
  });
  const remove = useMutation({
    mutationFn: async (id: string) => unwrap(await api.DELETE("/api/v1/w/{workspace}/scoring/revision-notes/{id}/", { params: { path: { workspace: slug, id } } })),
    onSuccess: () => { setOpen(null); onChanged(); },
    onError: (e) => toast.error(e.message),
  });
  const deliver = useMutation({
    mutationFn: async (on: string | null) => unwrap(await api.PATCH("/api/v1/w/{workspace}/scoring/revisions/{id}/", { params: { path: { workspace: slug, id: r.id } }, body: { delivered_on: on } as never })),
    onSuccess: onChanged,
    onError: (e) => toast.error(e.message),
  });
  const left = items.filter((x) => !x.done_at).length;
  return (
    <div className="space-y-2 rounded-md bg-stone-50 p-3">
      <p className="text-xs text-stone-500">
        <span className="font-semibold text-stone-700">v{String(r.version).padStart(2, "0")}</span> · {fmtDate(r.received_on)}{r.requested_by ? ` · ${r.requested_by}` : ""}
        {r.authorised_by_name ? ` · extra pass allowed by ${r.authorised_by_name}` : ""}
      </p>
      {r.notes && <p className="whitespace-pre-line">{r.notes}</p>}
      {items.length > 0 && (
        <ul className="space-y-2">
          {items.map((x, i) => (
            <li key={x.id} className="flex items-start gap-2">
              <input type="checkbox" className="mt-1" aria-label={`Change ${i + 1} done`} checked={Boolean(x.done_at)} disabled={tick.isPending} onChange={(e) => tick.mutate({ id: x.id, done: e.target.checked })} />
              <button type="button" className="min-w-0 flex-1 text-left hover:underline" onClick={() => { save.reset(); setF({ timecode: x.timecode ?? "", note: x.note, assignee_id: x.assignee_id ?? "", fix: x.fix ?? "" }); setOpen(x.id); }}>
                {x.timecode && <span className="mr-1.5 font-mono text-xs text-stone-500">{x.timecode}</span>}<span className={x.done_at ? "text-stone-500 line-through" : ""}>{x.note}</span>
                <span className="block text-xs text-stone-500">{[x.assignee_name ?? "nobody yet", x.fix && `Done: ${x.fix}`].filter(Boolean).join(" · ")}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs">
        <button type="button" className="font-medium text-brand-700 hover:underline" onClick={() => { save.reset(); setF({ timecode: "", note: "", assignee_id: "", fix: "" }); setOpen("new"); }}>Add a change</button>
        {r.delivered_on ? <span className="text-green-700">Sent {fmtDate(r.delivered_on)} <button type="button" className="text-stone-500 underline" onClick={() => deliver.mutate(null)}>undo</button></span>
          : <button type="button" className="font-medium text-brand-700 hover:underline" onClick={async () => { if (!left || await ask(`${left} change${left === 1 ? " isn't" : "s aren't"} ticked done. Mark it sent anyway?`, { confirmLabel: "Mark sent" })) deliver.mutate(todayIso()); }}>Mark v{String(r.version).padStart(2, "0")} sent</button>}
      </div>
      <Modal open={open !== null} title={open === "new" ? "Add a change" : "Change"} onClose={() => setOpen(null)}>
        <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); save.mutate(); }}>
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Timecode"><Input value={f.timecode} placeholder="01:02:14:08" onChange={(e) => setF({ ...f, timecode: e.target.value })} /></Field>
            <Field label="Who fixes it"><Select value={f.assignee_id} onChange={(e) => setF({ ...f, assignee_id: e.target.value })}><option value="">Nobody yet</option><PeopleOptions keep={f.assignee_id} /></Select></Field>
          </div>
          <Field label="What to change"><Textarea required rows={3} value={f.note} onChange={(e) => setF({ ...f, note: e.target.value })} /></Field>
          <Field label="What was done"><Textarea rows={2} value={f.fix} onChange={(e) => setF({ ...f, fix: e.target.value })} /></Field>
          <FormError error={save.error} />
          <div className="flex flex-wrap justify-between gap-2">
            <div>{open !== "new" && open && <Button type="button" variant="ghost" className="text-red-600" onClick={() => remove.mutate(open)}>Remove</Button>}</div>
            <div className="flex gap-2"><Button type="button" variant="secondary" onClick={() => setOpen(null)}>Cancel</Button><Button type="submit" loading={save.isPending}>Save</Button></div>
          </div>
        </form>
      </Modal>
    </div>
  );
}
