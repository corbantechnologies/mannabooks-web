"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Plus, Trash2 } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import toast from "react-hot-toast";

import { ActionMenu } from "@/components/action-menu";
import { ask } from "@/components/confirm";
import { useLibrary } from "@/components/scoring-palette";
import { AsPage, Button, Card, EmptyState, ErrorState, Field, FormError, Input, PageHeader, Spinner, Textarea } from "@/components/ui";
import { api, unwrap } from "@/lib/api/client";
import type { ScoringInstrumentGroup } from "@/lib/api/types";
import { useFormParam } from "@/lib/page-form";
import { useWorkspace } from "@/lib/workspace";

/** The instruments a business has, in groups. Palettes choose from these and nothing else. */
export default function LibraryPage() {
  const { slug, can } = useWorkspace();
  const qc = useQueryClient();
  const [form, setForm] = useFormParam();
  const q = useLibrary();
  const manage = can("scoring.manage");
  const refresh = () => void qc.invalidateQueries({ queryKey: ["scoring-library", slug] });
  const start = useMutation({
    mutationFn: async () => unwrap(await api.POST("/api/v1/w/{workspace}/scoring/library/standard/", { params: { path: { workspace: slug } } })),
    onSuccess: () => { toast.success("Added: take off what you don't have"); refresh(); },
    onError: (e) => toast.error(e.message),
  });
  if (q.isLoading) return <Spinner />;
  if (!q.data) return <ErrorState error={q.error} />;
  const groups = q.data;
  const editing = groups.find((g) => g.id === form);
  if (manage && form && (form === "new" || editing)) {
    return <AsPage guide="scoring-songs-and-palettes"><GroupForm key={form} group={editing} onCancel={() => setForm(null)} onDone={() => { refresh(); setForm(null); }} /></AsPage>;
  }
  return (
    <div className="w-full space-y-4">
      <Link href={`/w/${slug}/scoring`} className="text-sm text-stone-500 hover:underline">&larr; Scoring</Link>
      <PageHeader title="Instrument library" guide="scoring-songs-and-palettes" description="The instruments you have, in groups. Palettes choose from these, so nobody writes for something you don't have."
        actions={manage && <ActionMenu label="Actions" actions={[{ label: "Add a group", onClick: () => setForm("new") }, ...(groups.length === 0 ? [{ label: "Start with a standard orchestra", onClick: () => start.mutate() }] : [])]} />} />
      {groups.length === 0 ? (
        <div className="space-y-3">
          <EmptyState title="No instruments yet">{manage ? "Add a group such as Strings and the instruments in it, or start with a standard orchestra and take off what you don't have." : "A scoring manager adds them."}</EmptyState>
          {manage && <div className="flex flex-wrap justify-center gap-2"><Button onClick={() => setForm("new")}>Add a group</Button><Button variant="secondary" loading={start.isPending} onClick={() => start.mutate()}>Start with a standard orchestra</Button></div>}
        </div>
      ) : (
        <div className="grid gap-4 *:min-w-0 sm:grid-cols-2 xl:grid-cols-3">
          {groups.map((g) => (
            <Card key={g.id} className="p-4">
              <div className="flex items-center justify-between gap-2">
                <h2 className="min-w-0 break-words font-semibold">{g.name} <span className="font-normal text-stone-500">({(g.instruments ?? []).filter((i) => i.is_active !== false).length})</span></h2>
                {manage && <Button variant="ghost" className="px-2 py-1" onClick={() => setForm(g.id)}>Change</Button>}
              </div>
              <ul className="mt-2 flex flex-wrap gap-1.5">
                {(g.instruments ?? []).map((i) => <li key={i.id} className={i.is_active === false ? "rounded-md border border-dashed border-stone-300 px-2 py-1 text-sm text-stone-400" : "rounded-md border border-stone-200 bg-stone-50 px-2 py-1 text-sm"}>{i.name}{i.is_active === false && " (off)"}</li>)}
                {(g.instruments ?? []).length === 0 && <li className="text-sm text-stone-400">No instruments yet</li>}
              </ul>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}

type Row = { id: string | null; name: string; is_active: boolean };

function GroupForm({ group, onDone, onCancel }: { group?: ScoringInstrumentGroup; onDone: () => void; onCancel: () => void }) {
  const { slug } = useWorkspace();
  const [name, setName] = useState(group?.name ?? "");
  const [order, setOrder] = useState(group ? String(group.order ?? 1) : "");
  const [rows, setRows] = useState<Row[]>(group ? (group.instruments ?? []).map((i) => ({ id: i.id ?? null, name: i.name, is_active: i.is_active ?? true })) : [{ id: null, name: "", is_active: true }]);
  const [many, setMany] = useState("");
  const put = (n: number, patch: Partial<Row>) => setRows(rows.map((x, j) => (j === n ? { ...x, ...patch } : x)));
  const save = useMutation({
    mutationFn: async () => {
      const listed = many.split(/[\n,]/).map((x) => x.trim()).filter(Boolean).map((x) => ({ id: null, name: x, is_active: true }));
      const body = { name, ...(order ? { order: Number(order) } : {}), instruments: [...rows.filter((r) => r.name.trim()), ...listed] } as never;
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
    <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); save.mutate(); }}>
      <h1 className="text-xl font-semibold">{group ? `Change ${group.name}` : "New group"}</h1>
      <Card className="space-y-4 p-5">
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Group"><Input required autoFocus={!group} value={name} onChange={(e) => setName(e.target.value)} maxLength={60} placeholder="Strings" /></Field>
          <Field label="Place in the list" hint="1 is first. Blank: at the end"><Input type="number" min={1} max={999} value={order} onChange={(e) => setOrder(e.target.value)} /></Field>
        </div>
        <div className="space-y-2">
          <p className="text-sm font-medium">Instruments</p>
          {rows.map((r, n) => (
            <div key={r.id ?? `new-${n}`} className="grid grid-cols-[1fr_auto_auto] items-center gap-2">
              <Input aria-label="Instrument" value={r.name} maxLength={80} placeholder="Violins" onChange={(e) => put(n, { name: e.target.value })} />
              <label className="flex items-center gap-1.5 text-sm"><input type="checkbox" checked={r.is_active} onChange={(e) => put(n, { is_active: e.target.checked })} /> In use</label>
              <Button type="button" variant="ghost" aria-label={`Remove ${r.name || "this line"}`} onClick={() => setRows(rows.filter((_, j) => j !== n))}><Trash2 size={14} /></Button>
            </div>
          ))}
          <Button type="button" variant="secondary" onClick={() => setRows([...rows, { id: null, name: "", is_active: true }])}><Plus size={14} /> Add an instrument</Button>
        </div>
        <Field label="Or add several at once" hint="Separate with commas or new lines"><Textarea rows={2} value={many} onChange={(e) => setMany(e.target.value)} placeholder="Violas, Cellos, Double basses" /></Field>
        <p className="text-xs text-stone-500">An instrument that a palette uses can&apos;t be removed. Untick <strong>In use</strong> and it can&apos;t be chosen again.</p>
      </Card>
      <FormError error={save.error} />
      <div className="flex flex-wrap justify-between gap-2">
        <div>{group && <Button type="button" variant="ghost" className="text-red-600" loading={remove.isPending} onClick={() => void ask(`Remove ${group.name} and its instruments from your library?`, { confirmLabel: "Remove the group", danger: true }).then((ok) => ok && remove.mutate())}>Remove the group</Button>}</div>
        <div className="flex gap-2"><Button type="button" variant="secondary" onClick={onCancel}>Cancel</Button><Button type="submit" loading={save.isPending}>Save</Button></div>
      </div>
    </form>
  );
}
