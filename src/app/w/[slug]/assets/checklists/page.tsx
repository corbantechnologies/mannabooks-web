"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import { useState } from "react";
import toast from "react-hot-toast";

import { ActionMenu } from "@/components/action-menu";
import { ChecklistEditor } from "@/components/checklist-editor";
import { ask } from "@/components/confirm";
import { useAssetChecklists } from "@/components/job-work";
import { Badge, Button, Card, EmptyState, ErrorState, Field, FormError, Input, Modal, PageHeader, Select, Spinner, Table, Td } from "@/components/ui";
import { JOB_KINDS } from "@/lib/api/assets";
import { api, unwrap } from "@/lib/api/client";
import type { components } from "@/lib/api/schema";
import { useWorkspace } from "@/lib/workspace";

type Checklist = components["schemas"]["AssetChecklist"];

/** The steps of each kind of job, copied onto jobs and maintenance plans. */
export default function AssetChecklistsPage() {
  const { slug, can } = useWorkspace();
  const qc = useQueryClient();
  const lists = useAssetChecklists(slug);
  const [editing, setEditing] = useState<Checklist | "new" | null>(null);
  const refresh = () => void qc.invalidateQueries({ queryKey: ["asset-checklists", slug] });
  const remove = useMutation({
    mutationFn: async (id: string) => unwrap(await api.DELETE("/api/v1/w/{workspace}/assets/checklists/{id}/", { params: { path: { workspace: slug, id } } })),
    onSuccess: () => { toast.success("Removed. Jobs already open keep their steps."); refresh(); }, onError: (e) => toast.error(e.message),
  });
  const manage = can("assets.manage");
  return (
    <div className="w-full">
      <Link href={`/w/${slug}/assets/maintenance`} className="text-sm text-stone-500 hover:underline">&larr; Maintenance and repairs</Link>
      <PageHeader title="Job checklists" guide="fixed-assets" description="The steps of a service, an inspection or a repair, so every technician does the same work. Choose one on a job, or on a maintenance plan so each job it books starts with it."
        actions={<ActionMenu primary label="Actions" actions={[{ label: "Add a checklist", onClick: () => setEditing("new"), hidden: !manage }]} />} />
      <Card>
        {lists.isLoading ? <Spinner /> : lists.error ? <ErrorState error={lists.error} /> : !lists.data?.length ? <EmptyState title="No checklists yet">Add one for each kind of work you repeat, for example an air conditioner service.</EmptyState> : (
          <Table head={["Checklist", "For", "Steps", "", ""]}>
            {lists.data.map((c) => (
              <tr key={c.id}>
                <Td className="font-medium">{c.name}{c.must_finish && <span className="block text-xs font-normal text-stone-500">Every step before the job is done</span>}</Td>
                <Td>{JOB_KINDS.find(([k]) => k === c.kind)?.[1] ?? "Any job"}</Td>
                <Td className="text-sm text-stone-600">{c.steps.slice(0, 3).join(", ")}{c.steps.length > 3 ? ` and ${c.steps.length - 3} more` : ""}</Td>
                <Td>{!c.is_active && <Badge>Off</Badge>}</Td>
                <Td>{manage && <span className="flex gap-3 text-xs"><button type="button" className="text-brand-700 hover:underline" onClick={() => setEditing(c)}>Edit</button>
                  <button type="button" className="text-red-600 hover:underline" onClick={() => void ask(`Remove ${c.name}?`).then((ok) => ok && remove.mutate(c.id))}>Remove</button></span>}</Td>
              </tr>
            ))}
          </Table>
        )}
      </Card>
      {editing && <Edit item={editing === "new" ? null : editing} onClose={() => setEditing(null)} onDone={() => { setEditing(null); refresh(); }} />}
    </div>
  );
}

function Edit({ item, onClose, onDone }: { item: Checklist | null; onClose: () => void; onDone: () => void }) {
  const { slug } = useWorkspace();
  const [f, setF] = useState({ name: item?.name ?? "", kind: item?.kind ?? "", steps: (item?.steps ?? []).join("\n"), must_finish: item?.must_finish ?? false, is_active: item?.is_active ?? true });
  const save = useMutation({
    mutationFn: async () => {
      const body = { ...f, steps: f.steps.split("\n").map((s) => s.trim()).filter(Boolean) };
      return item
        ? unwrap(await api.PATCH("/api/v1/w/{workspace}/assets/checklists/{id}/", { params: { path: { workspace: slug, id: item.id } }, body }))
        : unwrap(await api.POST("/api/v1/w/{workspace}/assets/checklists/", { params: { path: { workspace: slug } }, body: body as never }));
    },
    onSuccess: () => { toast.success("Saved"); onDone(); },
  });
  return (
    <Modal open title={item ? `Edit ${item.name}` : "Add a checklist"} onClose={onClose}>
      <form className="space-y-3" onSubmit={(e) => { e.preventDefault(); save.mutate(); }}>
        <Field label="Name"><Input required value={f.name} onChange={(e) => setF((x) => ({ ...x, name: e.target.value }))} placeholder="Air conditioner service" /></Field>
        <Field label="For"><Select value={f.kind} onChange={(e) => setF((x) => ({ ...x, kind: e.target.value }))}><option value="">Any job</option>{JOB_KINDS.map(([k, l]) => <option key={k} value={k}>{l}</option>)}</Select></Field>
        <div><p className="mb-1 text-sm font-medium">Steps</p>
          <ChecklistEditor value={f.steps} onChange={(steps) => setF((x) => ({ ...x, steps }))} placeholder={["Clean the filters"]} /></div>
        <label className="flex items-start gap-2 text-sm"><input type="checkbox" className="mt-1" checked={f.must_finish} onChange={(e) => setF((x) => ({ ...x, must_finish: e.target.checked }))} />
          <span>Every step must be ticked before the job is marked done</span></label>
        {item && <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={f.is_active} onChange={(e) => setF((x) => ({ ...x, is_active: e.target.checked }))} /> In use</label>}
        <FormError error={save.error} />
        <div className="flex justify-end gap-2"><Button type="button" variant="secondary" onClick={onClose}>Cancel</Button><Button type="submit" loading={save.isPending}>Save</Button></div>
      </form>
    </Modal>
  );
}
