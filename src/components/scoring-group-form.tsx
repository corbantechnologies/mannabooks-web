"use client";

import { useMutation } from "@tanstack/react-query";
import { ChevronDown, ChevronRight, Plus, Trash2 } from "lucide-react";
import { useState } from "react";
import toast from "react-hot-toast";

import { ask } from "@/components/confirm";
import { Button, Card, Field, FormError, Input, Select, Textarea } from "@/components/ui";
import { sendForm } from "@/lib/api/assets";
import { api, unwrap } from "@/lib/api/client";
import type { ScoringInstrumentGroup } from "@/lib/api/types";
import { fmt } from "@/lib/format";
import { useWorkspace } from "@/lib/workspace";

type Row = { id: string | null; name: string; is_active: boolean; solo: boolean; articulations: string; offered: boolean; extra_cost: string; lowest_layer: string; highest_layer: string };
const blank = (name = ""): Row => ({ id: null, name, is_active: true, solo: /\bsolo\b/i.test(name), articulations: "", offered: true, extra_cost: "", lowest_layer: "", highest_layer: "" });

/** A section of the library: its instruments, how each can be played, and what clients see of them. */
export function InstrumentGroupForm({ group, onDone, onCancel, onChanged }: { group?: ScoringInstrumentGroup; onDone: () => void; onCancel: () => void; onChanged: () => void }) {
  const { slug } = useWorkspace();
  const [name, setName] = useState(group?.name ?? "");
  const [order, setOrder] = useState(group ? String(group.order ?? 1) : "");
  const [stem, setStem] = useState(group?.stem ?? "");
  const [rows, setRows] = useState<Row[]>(group ? (group.instruments ?? []).map((i) => ({ id: i.id ?? null, name: i.name, is_active: i.is_active ?? true, solo: i.solo ?? false, articulations: (i.articulations ?? []).join(", "),
    offered: i.offered ?? true, extra_cost: Number(i.extra_cost ?? 0) ? String(Number(i.extra_cost)) : "", lowest_layer: i.lowest_layer == null ? "" : String(i.lowest_layer), highest_layer: i.highest_layer == null ? "" : String(i.highest_layer) })) : [blank()]);
  const [open, setOpen] = useState<number | null>(null);
  const [many, setMany] = useState("");
  const put = (n: number, patch: Partial<Row>) => setRows(rows.map((x, j) => (j === n ? { ...x, ...patch } : x)));
  const save = useMutation({
    mutationFn: async () => {
      const listed = many.split(/[\n,]/).map((x) => x.trim()).filter(Boolean).map((x) => blank(x));
      const instruments = [...rows.filter((r) => r.name.trim()), ...listed].map((r) => ({ ...r, articulations: r.articulations.split(",").map((x) => x.trim()).filter(Boolean), extra_cost: r.extra_cost || "0", lowest_layer: r.lowest_layer === "" ? null : Number(r.lowest_layer), highest_layer: r.highest_layer === "" ? null : Number(r.highest_layer) }));
      const body = { name, stem, ...(order ? { order: Number(order) } : {}), instruments } as never;
      return group ? unwrap(await api.PATCH("/api/v1/w/{workspace}/scoring/library/{id}/", { params: { path: { workspace: slug, id: group.id } }, body }))
        : unwrap(await api.POST("/api/v1/w/{workspace}/scoring/library/", { params: { path: { workspace: slug } }, body }));
    },
    onSuccess: () => { toast.success("Saved"); onDone(); },
  });
  const remove = useMutation({
    mutationFn: async () => unwrap(await api.DELETE("/api/v1/w/{workspace}/scoring/library/{id}/", { params: { path: { workspace: slug, id: group!.id } } })),
    onSuccess: () => { toast.success("Group removed"); onDone(); },
    onError: (e) => toast.error(e.message),
  });
  return (
    <div className="space-y-4">
      <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); save.mutate(); }}>
        <h1 className="text-xl font-semibold">{group ? `Change ${group.name}` : "New group"}</h1>
        <Card className="space-y-4 p-5">
          <div className="grid gap-3 sm:grid-cols-3">
            <Field label="Group"><Input required autoFocus={!group} value={name} onChange={(e) => setName(e.target.value)} maxLength={60} placeholder="Strings" /></Field>
            <Field label="Place in the list" hint="1 is first. Blank: at the end"><Input type="number" min={1} max={999} value={order} onChange={(e) => setOrder(e.target.value)} /></Field>
            <Field label="Exported in the stem" hint={`Blank: ${name.trim() || "the group's name"}`}><Input value={stem} maxLength={60} onChange={(e) => setStem(e.target.value)} placeholder="STEM_01_STRINGS" /></Field>
          </div>
          <div className="space-y-2">
            <p className="text-sm font-medium">Instruments</p>
            {rows.map((r, n) => (
              <div key={r.id ?? `new-${n}`} className="rounded-md border border-stone-200">
                <div className="grid grid-cols-[1fr_auto_auto] items-center gap-2 p-2">
                  <Input aria-label="Instrument" value={r.name} maxLength={80} placeholder="Violins" onChange={(e) => put(n, { name: e.target.value, ...(!r.id && /\bsolo\b/i.test(e.target.value) ? { solo: true } : {}) })} />
                  <Button type="button" variant="ghost" aria-expanded={open === n} onClick={() => setOpen(open === n ? null : n)}>{open === n ? <ChevronDown size={14} /> : <ChevronRight size={14} />} Details</Button>
                  <Button type="button" variant="ghost" aria-label={`Remove ${r.name || "this line"}`} onClick={() => { setRows(rows.filter((_, j) => j !== n)); setOpen(null); }}><Trash2 size={14} /></Button>
                </div>
                {open !== n && (r.articulations || r.solo || !r.is_active || !r.offered || Number(r.extra_cost) > 0 || r.lowest_layer || r.highest_layer) && (
                  <p className="px-3 pb-2 text-xs text-stone-500">{[r.articulations, r.lowest_layer || r.highest_layer ? `layers ${r.lowest_layer || 0} to ${r.highest_layer || "the top"}` : "", r.solo && "solo", !r.is_active && "not in use", !r.offered && "not offered to clients", Number(r.extra_cost) > 0 && `adds ${fmt(r.extra_cost)}`].filter(Boolean).join(" · ")}</p>
                )}
                {open === n && (
                  <div className="space-y-3 border-t border-stone-100 p-3">
                    <Field label="Articulations" hint="How it can be played, separated by commas"><Input value={r.articulations} placeholder="Long, Spiccato, Pizzicato, Tremolo" onChange={(e) => put(n, { articulations: e.target.value })} /></Field>
                    <div className="grid grid-cols-2 gap-3">
                      <Field label="Lowest layer" hint="Blank: any"><Input type="number" min={0} max={12} value={r.lowest_layer} onChange={(e) => put(n, { lowest_layer: e.target.value })} /></Field>
                      <Field label="Highest layer" hint="Blank: any"><Input type="number" min={0} max={12} value={r.highest_layer} onChange={(e) => put(n, { highest_layer: e.target.value })} /></Field>
                    </div>
                    <div className="grid gap-3 sm:grid-cols-2">
                      <Field label="Adds to a client's price" hint="In your own currency. Blank: included"><Input inputMode="decimal" value={r.extra_cost} onChange={(e) => put(n, { extra_cost: e.target.value })} /></Field>
                      <div className="space-y-2 self-center text-sm">
                        <label className="flex items-start gap-2"><input type="checkbox" className="mt-0.5" checked={r.is_active} onChange={(e) => put(n, { is_active: e.target.checked })} /> In use: palettes can choose it</label>
                        <label className="flex items-start gap-2"><input type="checkbox" className="mt-0.5" checked={r.solo} onChange={(e) => put(n, { solo: e.target.checked })} /> A solo instrument: it can do more than one thing in a palette</label>
                        <label className="flex items-start gap-2"><input type="checkbox" className="mt-0.5" checked={r.offered} onChange={(e) => put(n, { offered: e.target.checked })} /> Clients can ask for it on your application page</label>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            ))}
            <Button type="button" variant="secondary" onClick={() => setRows([...rows, blank()])}><Plus size={14} /> Add an instrument</Button>
          </div>
          <Field label="Or add several at once" hint="Separate with commas or new lines"><Textarea rows={2} value={many} onChange={(e) => setMany(e.target.value)} placeholder="Violas, Cellos, Double basses" /></Field>
          <p className="text-xs text-stone-500">An instrument that a palette uses can&apos;t be removed. Untick <strong>In use</strong> in its details and it can&apos;t be chosen again.</p>
        </Card>
        <FormError error={save.error} />
        <div className="flex flex-wrap justify-between gap-2">
          <div>{group && <Button type="button" variant="ghost" className="text-red-600" loading={remove.isPending} onClick={() => void ask(`Remove ${group.name}, its instruments and its recordings from your library?`, { confirmLabel: "Remove the group", danger: true }).then((ok) => ok && remove.mutate())}>Remove the group</Button>}</div>
          <div className="flex gap-2"><Button type="button" variant="secondary" onClick={onCancel}>Cancel</Button><Button type="submit" loading={save.isPending}>Save</Button></div>
        </div>
      </form>
      {group ? <Recordings group={group} onChanged={onChanged} /> : <p className="text-sm text-stone-500">Save the group first, then open it again to add recordings people can listen to.</p>}
    </div>
  );
}

function Recordings({ group, onChanged }: { group: ScoringInstrumentGroup; onChanged: () => void }) {
  const { slug } = useWorkspace();
  const [f, setF] = useState({ instrument_id: "", articulation: "", title: "" });
  const [file, setFile] = useState<File | null>(null);
  const [round, setRound] = useState(0);
  const instruments = group.instruments ?? [];
  const chosen = instruments.find((i) => i.id === f.instrument_id);
  const add = useMutation({
    mutationFn: async () => {
      const form = new FormData();
      form.append("file", file!);
      if (f.instrument_id) form.append("instrument_id", f.instrument_id);
      form.append("articulation", f.articulation);
      form.append("title", f.title);
      return sendForm(`/api/v1/w/${slug}/scoring/library/${group.id}/samples/`, form);
    },
    onSuccess: () => { toast.success("Recording added"); setFile(null); setF({ ...f, articulation: "", title: "" }); setRound(round + 1); onChanged(); },
  });
  const remove = useMutation({
    mutationFn: async (id: string) => unwrap(await api.DELETE("/api/v1/w/{workspace}/scoring/samples/{id}/", { params: { path: { workspace: slug, id } } })),
    onSuccess: () => { toast.success("Recording removed"); onChanged(); },
    onError: (e) => toast.error(e.message),
  });
  return (
    <Card className="space-y-4 p-5">
      <div><h2 className="font-semibold">Recordings</h2><p className="text-xs text-stone-500">Short samples of the whole section, or of one instrument. Your team hears them here, and clients on your application page.</p></div>
      {group.samples.length > 0 && (
        <ul className="divide-y divide-stone-100">
          {group.samples.map((x) => (
            <li key={x.id} className="flex flex-wrap items-center gap-3 py-2">
              <span className="min-w-40 flex-1 text-sm font-medium">{x.title}<span className="block text-xs font-normal text-stone-500">{[instruments.find((i) => i.id === x.instrument)?.name ?? "Whole section", x.articulation].filter(Boolean).join(" · ")}</span></span>
              <audio controls preload="none" className="h-10 w-full max-w-xs" src={`/api/backend/api/v1/w/${slug}/scoring/samples/${x.id}/`} />
              <Button type="button" variant="ghost" aria-label={`Remove ${x.title}`} onClick={() => void ask(`Remove the recording ${x.title}?`, { confirmLabel: "Remove", danger: true }).then((ok) => ok && remove.mutate(x.id))}><Trash2 size={14} /></Button>
            </li>
          ))}
        </ul>
      )}
      <form className="space-y-3" onSubmit={(e) => { e.preventDefault(); if (file) add.mutate(); }}>
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          <Field label="Of"><Select value={f.instrument_id} onChange={(e) => setF({ ...f, instrument_id: e.target.value, articulation: "" })}><option value="">The whole section</option>{instruments.map((i) => <option key={i.id} value={i.id ?? ""}>{i.name}</option>)}</Select></Field>
          <Field label="Articulation"><Input list="group-articulations" maxLength={60} value={f.articulation} onChange={(e) => setF({ ...f, articulation: e.target.value })} />
          </Field>
          <Field label="Title" hint="Blank: named for you"><Input maxLength={120} value={f.title} onChange={(e) => setF({ ...f, title: e.target.value })} /></Field>
          <Field label="Sound file" hint="MP3, M4A, WAV or OGG, up to 10 MB"><input key={round} type="file" required accept="audio/*,.mp3,.m4a,.wav,.ogg,.aac" className="block w-full text-sm" onChange={(e) => setFile(e.target.files?.[0] ?? null)} /></Field>
        </div>
        <datalist id="group-articulations">{[...new Set((chosen ? [chosen] : instruments).flatMap((i) => i.articulations ?? []))].map((a) => <option key={a} value={a} />)}</datalist>
        <FormError error={add.error} />
        <Button type="submit" variant="secondary" loading={add.isPending} disabled={!file}>Add the recording</Button>
      </form>
    </Card>
  );
}
