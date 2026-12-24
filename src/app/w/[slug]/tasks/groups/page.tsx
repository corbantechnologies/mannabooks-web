"use client";

import { useMutation, useQuery } from "@tanstack/react-query";
import Link from "next/link";
import { useState } from "react";
import toast from "react-hot-toast";

import { ActionMenu } from "@/components/action-menu";
import { ask } from "@/components/confirm";
import type { TaskGroup } from "@/components/task-groups";
import { Badge, Button, Card, EmptyState, ErrorState, Field, FormError, Input, Modal, PageHeader, Spinner, Table, Td, Textarea } from "@/components/ui";
import { api, fieldError, unwrap } from "@/lib/api/client";
import { useWorkspace, wsPath } from "@/lib/workspace";

/** The business's own labels for tasks, such as "Audit 2026", with how each one is going. */
export default function TaskGroupsPage() {
  const { slug, can } = useWorkspace();
  const manage = can("tasks.manage");
  const [editing, setEditing] = useState<TaskGroup | "new" | null>(null);
  const q = useQuery({ queryKey: ["task-groups", slug], queryFn: async () => unwrap(await api.GET("/api/v1/w/{workspace}/tasks/groups/", wsPath(slug))) });
  const path = (id: string) => ({ params: { path: { workspace: slug, id } } });
  const change = useMutation({
    mutationFn: async (g: TaskGroup) => unwrap(await api.PATCH("/api/v1/w/{workspace}/tasks/groups/{id}/", { ...path(g.id), body: { is_active: !g.is_active } })),
    onSuccess: () => toast.success("Saved"), onError: (e) => toast.error(e.message),
  });
  const remove = useMutation({
    mutationFn: async (g: TaskGroup) => unwrap(await api.DELETE("/api/v1/w/{workspace}/tasks/groups/{id}/", path(g.id))),
    onSuccess: () => toast.success("Group deleted"), onError: (e) => toast.error(e.message),
  });
  return (
    <div className="w-full">
      <Link href={`/w/${slug}/tasks`} className="text-sm text-stone-500 hover:underline">&larr; Tasks</Link>
      <PageHeader title="Task groups" guide="tasks" description="Your own names for sets of tasks, such as Audit 2026 or Shop opening. A task can be in several. The counts are of the tasks you can see."
        actions={<ActionMenu label="Actions" primary actions={[{ label: "New group", onClick: () => setEditing("new"), hidden: !manage }]} />} />
      {q.isLoading ? <Spinner /> : q.error ? <ErrorState error={q.error} /> : (
        <Card>
          {(q.data ?? []).length === 0 ? <EmptyState title="No task groups yet">{manage ? "Add one from Actions, then put tasks in it." : "Someone who manages tasks can add them."}</EmptyState> : (
            <Table head={["Group", "Open", "Late", "Done", ""]}>
              {(q.data ?? []).map((g) => (
                <tr key={g.id} className={g.is_active ? "hover:bg-stone-50" : "opacity-60"}>
                  <Td><Link className="font-medium text-brand-700 hover:underline" href={`/w/${slug}/tasks?group=${g.id}`}>{g.name}</Link>{!g.is_active && <> <Badge>Off</Badge></>}
                    {g.description && <span className="block text-xs text-stone-500">{g.description}</span>}</Td>
                  <Td className="text-right tabular-nums">{g.open}</Td>
                  <Td className="text-right tabular-nums">{g.late ? <span className="text-red-700">{g.late}</span> : 0}</Td>
                  <Td className="text-right tabular-nums">{g.done}</Td>
                  <Td className="text-right"><ActionMenu actions={[
                    { label: "See its tasks", href: `/w/${slug}/tasks?group=${g.id}` },
                    { label: "Add or remove tasks", href: `/w/${slug}/tasks/groups/${g.id}` },
                    { label: "Change", onClick: () => setEditing(g), hidden: !manage },
                    { label: g.is_active ? "Switch off" : "Switch on", onClick: () => change.mutate(g), hidden: !manage },
                    { label: "Delete", danger: true, hidden: !manage, onClick: () => void ask(`Delete the group ${g.name}? Its tasks stay, without the label.`, { confirmLabel: "Delete the group", danger: true }).then((ok) => ok && remove.mutate(g)) },
                  ]} /></Td>
                </tr>
              ))}
            </Table>
          )}
        </Card>
      )}
      {editing && <GroupModal key={editing === "new" ? "new" : editing.id} group={editing === "new" ? null : editing} onClose={() => setEditing(null)} />}
    </div>
  );
}

function GroupModal({ group, onClose }: { group: TaskGroup | null; onClose: () => void }) {
  const { slug } = useWorkspace();
  const [f, setF] = useState({ name: group?.name ?? "", description: group?.description ?? "" });
  const save = useMutation({
    mutationFn: async () => group
      ? unwrap(await api.PATCH("/api/v1/w/{workspace}/tasks/groups/{id}/", { params: { path: { workspace: slug, id: group.id } }, body: f }))
      : unwrap(await api.POST("/api/v1/w/{workspace}/tasks/groups/", { ...wsPath(slug), body: f as never })),
    onSuccess: () => { toast.success("Saved"); onClose(); },
  });
  return (
    <Modal open title={group ? `Change ${group.name}` : "New task group"} onClose={onClose}>
      <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); save.mutate(); }}>
        <Field label="Name" error={fieldError(save.error, "name")}><Input required autoFocus maxLength={80} value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} placeholder="e.g. Audit 2026" /></Field>
        <Field label="What it's for (optional)"><Textarea rows={2} maxLength={255} value={f.description} onChange={(e) => setF({ ...f, description: e.target.value })} /></Field>
        <FormError error={save.error} />
        <div className="flex justify-end gap-2"><Button type="button" variant="secondary" onClick={onClose}>Cancel</Button><Button type="submit" loading={save.isPending}>Save</Button></div>
      </form>
    </Modal>
  );
}
