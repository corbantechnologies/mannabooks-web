"use client";

import { useMutation, useQuery } from "@tanstack/react-query";
import toast from "react-hot-toast";
import { useState } from "react";

import { ask } from "@/components/confirm";
import { Button, Card, Field, FormError, Input, Modal, Select, Table, Td } from "@/components/ui";
import { api, fieldError, unwrap } from "@/lib/api/client";
import type { components } from "@/lib/api/schema";
import { useWorkspace, wsPath } from "@/lib/workspace";

type Group = components["schemas"]["DepartmentGroup"];

export function useDepartmentGroups() {
  const { slug } = useWorkspace();
  return useQuery({ queryKey: ["department-groups", slug], queryFn: async () => unwrap(await api.GET("/api/v1/w/{workspace}/departments/groups/", wsPath(slug))) });
}

/** Department groups, each under an executive head (and deputy) who leads every department in it. */
export function DepartmentGroups({ departments, people, editing, setEditing }: {
  departments: { id: string; name: string }[]; people: { value: string; label: string }[];
  editing: Group | "new" | null; setEditing: (g: Group | "new" | null) => void;
}) {
  const { can } = useWorkspace();
  const groups = useDepartmentGroups();
  const rows = groups.data ?? [];
  return (
    <>
      {rows.length > 0 && (
        <section className="mb-6">
          <h2 className="mb-2 text-sm font-semibold">Department groups</h2>
          <Card>
            <Table head={["Group", "Executive head", "Deputy", "Departments", ""]}>
              {rows.map((g) => (
                <tr key={g.id}>
                  <Td className="font-medium">{g.name}{g.description && <span className="block text-xs font-normal text-stone-500">{g.description}</span>}</Td>
                  <Td>{g.head_name || <span className="text-stone-400">No head</span>}</Td>
                  <Td>{g.deputy_name || "-"}</Td>
                  <Td className="text-sm">{(g.departments as { name: string }[]).map((d) => d.name).join(", ") || "-"}</Td>
                  <Td className="text-right">{can("departments.manage") && <Button variant="ghost" onClick={() => setEditing(g)}>Edit</Button>}</Td>
                </tr>
              ))}
            </Table>
          </Card>
          <p className="mt-1 text-xs text-stone-500">A group&apos;s head and deputy lead every department in it: they see and approve what each department head does, and approval rules can add a &ldquo;group head&rdquo; level.</p>
        </section>
      )}
      {editing && <GroupForm group={editing === "new" ? null : editing} departments={departments} people={people} onClose={() => setEditing(null)} />}
    </>
  );
}

function GroupForm({ group, departments, people, onClose }: {
  group: Group | null; departments: { id: string; name: string }[]; people: { value: string; label: string }[]; onClose: () => void;
}) {
  const { slug } = useWorkspace();
  const [f, setF] = useState({
    name: group?.name ?? "", description: group?.description ?? "", head_id: group?.head_id ?? "", deputy_id: group?.deputy_id ?? "",
    department_ids: ((group?.departments ?? []) as { id: string }[]).map((d) => d.id),
  });
  const save = useMutation({
    mutationFn: async () => {
      const body = { ...f, head_id: f.head_id || null, deputy_id: f.deputy_id || null } as never;
      return group
        ? unwrap(await api.PATCH("/api/v1/w/{workspace}/departments/groups/{id}/", { params: { path: { workspace: slug, id: group.id } }, body }))
        : unwrap(await api.POST("/api/v1/w/{workspace}/departments/groups/", { ...wsPath(slug), body }));
    },
    onSuccess: () => { toast.success("Group saved"); onClose(); },
  });
  const remove = useMutation({
    mutationFn: async () => unwrap(await api.DELETE("/api/v1/w/{workspace}/departments/groups/{id}/", { params: { path: { workspace: slug, id: group!.id } } })),
    onSuccess: () => { toast.success("Group deleted; its departments stay"); onClose(); },
  });
  return (
    <Modal open title={group ? "Edit department group" : "New department group"} onClose={onClose}>
      <form className="space-y-3" onSubmit={(e) => { e.preventDefault(); save.mutate(); }}>
        <Field label="Name" error={fieldError(save.error, "name")}><Input required value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} placeholder="e.g. Finance" /></Field>
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Executive head" hint="Leads every department in the group"><Select value={f.head_id} onChange={(e) => setF({ ...f, head_id: e.target.value })}>
            <option value="">No head yet</option>{people.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}</Select></Field>
          <Field label="Deputy (optional)"><Select value={f.deputy_id} onChange={(e) => setF({ ...f, deputy_id: e.target.value })}>
            <option value="">None</option>{people.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}</Select></Field>
        </div>
        <fieldset>
          <legend className="text-sm font-medium text-stone-700">Departments in it</legend>
          <div className="mt-2 grid grid-cols-2 gap-1.5">
            {departments.map((d) => (
              <label key={d.id} className="flex items-center gap-2 text-sm">
                <input type="checkbox" checked={f.department_ids.includes(d.id)}
                  onChange={(e) => setF({ ...f, department_ids: e.target.checked ? [...f.department_ids, d.id] : f.department_ids.filter((x) => x !== d.id) })} />
                {d.name}
              </label>
            ))}
          </div>
        </fieldset>
        <Field label="Description"><Input value={f.description} onChange={(e) => setF({ ...f, description: e.target.value })} /></Field>
        <FormError error={save.error ?? remove.error} />
        <div className="flex justify-between gap-2">
          {group ? <Button type="button" variant="ghost" className="text-red-600" onClick={() => void ask("Delete this group? Its departments stay, outside any group.").then((ok) => ok && remove.mutate())}>Delete</Button> : <span />}
          <div className="flex gap-2"><Button type="button" variant="secondary" onClick={onClose}>Cancel</Button><Button type="submit" loading={save.isPending}>Save</Button></div>
        </div>
      </form>
    </Modal>
  );
}
