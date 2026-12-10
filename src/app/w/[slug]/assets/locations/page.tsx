"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import { useState } from "react";
import toast from "react-hot-toast";

import { ActionMenu } from "@/components/action-menu";
import { ask } from "@/components/confirm";
import { Badge, Button, Card, EmptyState, ErrorState, Field, FormError, Input, Modal, PageHeader, Select, Spinner } from "@/components/ui";
import { LOCATION_KINDS, type AssetLocation, useAssetLocations } from "@/lib/api/assets";
import { api, unwrap } from "@/lib/api/client";
import { useWorkspace } from "@/lib/workspace";

/** Where assets are: sites, buildings, floors and rooms, each inside another. */
export default function AssetLocationsPage() {
  const { slug, can } = useWorkspace();
  const qc = useQueryClient();
  const places = useAssetLocations(slug);
  const [editing, setEditing] = useState<AssetLocation | "new" | null>(null);
  const [parentFor, setParentFor] = useState("");
  const remove = useMutation({
    mutationFn: async (id: string) => unwrap(await api.DELETE("/api/v1/w/{workspace}/assets/locations/{id}/", { params: { path: { workspace: slug, id } } })),
    onSuccess: () => { toast.success("Removed"); void qc.invalidateQueries({ queryKey: ["asset-locations", slug] }); }, onError: (e) => toast.error(e.message),
  });
  const all = places.data ?? [];
  const children = (id: string | null) => all.filter((p) => (p.parent_id ?? null) === id).sort((a, b) => a.name.localeCompare(b.name));
  const manage = can("assets.manage");
  const node = (p: AssetLocation, depth: number): React.ReactNode => (
    <div key={p.id}>
      <div className="flex flex-wrap items-center gap-2 border-b border-stone-100 px-4 py-2.5 hover:bg-stone-50" style={{ paddingLeft: `${16 + depth * 24}px` }}>
        <Link className="font-medium hover:underline" href={`/w/${slug}/accounting/fixed-assets?place=${p.id}`}>{p.name}</Link>
        <span className="text-xs text-stone-500">{LOCATION_KINDS.find(([k]) => k === p.kind)?.[1]}{p.branch_name ? ` · ${p.branch_name}` : ""}</span>
        {!p.is_active && <Badge>Off</Badge>}
        <span className="ml-auto text-xs text-stone-600">{p.asset_count ?? 0} asset{p.asset_count === 1 ? "" : "s"}</span>
        {manage && <span className="flex gap-3 text-xs">
          <button type="button" className="text-brand-700 hover:underline" onClick={() => { setParentFor(p.id); setEditing("new"); }}>Add inside</button>
          <button type="button" className="text-brand-700 hover:underline" onClick={() => setEditing(p)}>Edit</button>
          <button type="button" className="text-red-600 hover:underline" onClick={() => void ask(`Remove ${p.name}?`).then((ok) => ok && remove.mutate(p.id))}>Remove</button>
        </span>}
      </div>
      {children(p.id).map((c) => node(c, depth + 1))}
    </div>
  );
  return (
    <div className="w-full">
      <Link href={`/w/${slug}/accounting/fixed-assets`} className="text-sm text-stone-500 hover:underline">&larr; Asset register</Link>
      <PageHeader title="Asset locations" guide="fixed-assets" description="Sites, buildings, floors and rooms where your assets are. Open one to see what is there, including the rooms inside it."
        actions={<ActionMenu primary label="Actions" actions={[
          { label: "Add a location", onClick: () => { setParentFor(""); setEditing("new"); }, hidden: !manage },
          { label: "Maintenance and repairs", href: `/w/${slug}/assets/maintenance` },
        ]} />} />
      <Card>
        {places.isLoading ? <Spinner /> : places.error ? <ErrorState error={places.error} /> : !all.length ? (
          <EmptyState title="No locations yet">Add your premises, then the buildings and rooms inside them, e.g. Head office &gt; Floor 2 &gt; Server room.</EmptyState>
        ) : children(null).map((p) => node(p, 0))}
      </Card>
      {editing && <LocationDialog place={editing === "new" ? null : editing} parentId={parentFor} all={all} onClose={() => setEditing(null)}
        onDone={() => { setEditing(null); void qc.invalidateQueries({ queryKey: ["asset-locations", slug] }); }} />}
    </div>
  );
}

function LocationDialog({ place, parentId, all, onClose, onDone }: { place: AssetLocation | null; parentId: string; all: AssetLocation[]; onClose: () => void; onDone: () => void }) {
  const { slug } = useWorkspace();
  const branches = useQuery({ queryKey: ["branches", slug], queryFn: async () => unwrap(await api.GET("/api/v1/w/{workspace}/branches/", { params: { path: { workspace: slug } } })) });
  const [f, setF] = useState({ name: place?.name ?? "", kind: place?.kind ?? (parentId ? "room" : "site"), parent_id: place?.parent_id ?? parentId, branch_id: place?.branch_id ?? "",
    notes: place?.notes ?? "", is_active: place?.is_active ?? true });
  const save = useMutation({
    mutationFn: async () => {
      const body = { ...f, parent_id: f.parent_id || null, branch_id: f.branch_id || null };
      return place
        ? unwrap(await api.PATCH("/api/v1/w/{workspace}/assets/locations/{id}/", { params: { path: { workspace: slug, id: place.id } }, body: body as never }))
        : unwrap(await api.POST("/api/v1/w/{workspace}/assets/locations/", { params: { path: { workspace: slug } }, body: body as never }));
    },
    onSuccess: () => { toast.success("Saved"); onDone(); },
  });
  return (
    <Modal open title={place ? `Edit ${place.name}` : "Add a location"} onClose={onClose}>
      <form className="space-y-3" onSubmit={(e) => { e.preventDefault(); save.mutate(); }}>
        <Field label="Name"><Input required value={f.name} onChange={(e) => setF((x) => ({ ...x, name: e.target.value }))} placeholder="Server room" /></Field>
        <Field label="Kind"><Select value={f.kind} onChange={(e) => setF((x) => ({ ...x, kind: e.target.value as never }))}>{LOCATION_KINDS.map(([k, l]) => <option key={k} value={k}>{l}</option>)}</Select></Field>
        <Field label="Inside"><Select value={f.parent_id} onChange={(e) => setF((x) => ({ ...x, parent_id: e.target.value }))}><option value="">Nowhere (a site of its own)</option>
          {all.filter((p) => p.id !== place?.id).sort((a, b) => a.path.localeCompare(b.path)).map((p) => <option key={p.id} value={p.id}>{p.path}</option>)}</Select></Field>
        <Field label="Branch" hint="Assets moved here take this branch."><Select value={f.branch_id} onChange={(e) => setF((x) => ({ ...x, branch_id: e.target.value }))}><option value="">None</option>
          {(branches.data?.results ?? []).map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}</Select></Field>
        <Field label="Notes"><Input value={f.notes} onChange={(e) => setF((x) => ({ ...x, notes: e.target.value }))} /></Field>
        {place && <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={f.is_active} onChange={(e) => setF((x) => ({ ...x, is_active: e.target.checked }))} /> In use</label>}
        <FormError error={save.error} />
        <div className="flex justify-end gap-2"><Button type="button" variant="secondary" onClick={onClose}>Cancel</Button><Button type="submit" loading={save.isPending}>Save</Button></div>
      </form>
    </Modal>
  );
}
