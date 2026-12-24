"use client";

import { useMutation, useQuery } from "@tanstack/react-query";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useState } from "react";
import toast from "react-hot-toast";

import { TASK_STATUS, type Task, dueLabel, holder } from "@/components/task-form";
import { useTaskGroups } from "@/components/task-groups";
import { Badge, Button, Card, EmptyState, ErrorState, FormError, Input, PageHeader, Select, Spinner, Table, Td } from "@/components/ui";
import { api, unwrap } from "@/lib/api/client";
import { fmtDate } from "@/lib/format";
import { useWorkspace } from "@/lib/workspace";

/** Tick the tasks that belong to a group: those you gave or have, and any you can see if you manage tasks. */
export default function GroupTasksPage() {
  const { gid } = useParams<{ gid: string }>();
  const { slug, can } = useWorkspace();
  const router = useRouter();
  const group = useTaskGroups().find((g) => g.id === gid);
  const [box, setBox] = useState<"mine" | "given" | "all">(can("tasks.view") ? "all" : "given");
  const [open, setOpen] = useState(true);
  const [find, setFind] = useState("");
  const [picked, setPicked] = useState<Record<string, boolean>>({});  // only what was changed here
  const q = useQuery({
    queryKey: ["tasks", slug, "group-picker", box, open],
    queryFn: async () => {
      const out: Task[] = [];
      for (let page = 1; page <= 25; page++) {
        const r = unwrap(await api.GET("/api/v1/w/{workspace}/tasks/", { params: { path: { workspace: slug }, query: { box, open, page, page_size: 200 } as never } }));
        out.push(...(r.results as Task[]));
        if (!r.next) break;
      }
      return out;
    },
  });
  const save = useMutation({
    mutationFn: async () => unwrap(await api.POST("/api/v1/w/{workspace}/tasks/groups/{id}/tasks/", { params: { path: { workspace: slug, id: gid } },
      body: { add: Object.keys(picked).filter((k) => picked[k]), remove: Object.keys(picked).filter((k) => !picked[k]) } })),
    onSuccess: () => { toast.success("Saved"); router.push(`/w/${slug}/tasks?group=${gid}`); },
  });
  const isIn = (t: Task) => t.groups.some((g) => g.id === gid);
  const on = (t: Task) => picked[t.id] ?? isIn(t);
  const set = (t: Task, v: boolean) => setPicked((p) => { const n = { ...p }; if (v === isIn(t)) delete n[t.id]; else n[t.id] = v; return n; });
  const needle = find.trim().toLowerCase();
  const rows = (q.data ?? []).filter((t) => !needle || [t.title, t.assigned_to_name, t.department_name, t.project_name, t.run_name].some((v) => (v ?? "").toLowerCase().includes(needle)));
  const changed = Object.keys(picked).length;
  return (
    <div className="w-full">
      <Link href={`/w/${slug}/tasks/groups`} className="text-sm text-stone-500 hover:underline">&larr; Task groups</Link>
      <PageHeader title={group ? `Tasks in ${group.name}` : "Tasks in the group"} guide="tasks" description="Tick the tasks that belong here. You can group tasks you gave or have." />
      <div className="mb-3 flex flex-wrap gap-2">
        <Input className="max-w-xs" placeholder="Search tasks and people" value={find} onChange={(e) => setFind(e.target.value)} />
        <div className="w-44"><Select aria-label="Whose tasks" value={box} onChange={(e) => setBox(e.target.value as typeof box)}><option value="mine">My tasks</option><option value="given">Tasks I gave</option>{can("tasks.view") && <option value="all">Everyone&apos;s</option>}</Select></div>
        <div className="w-44"><Select aria-label="Which tasks" value={open ? "open" : "all"} onChange={(e) => setOpen(e.target.value === "open")}><option value="open">Open</option><option value="all">Finished too</option></Select></div>
      </div>
      {q.isLoading ? <Spinner /> : q.error ? <ErrorState error={q.error} /> : (
        <Card>
          {rows.length === 0 ? <EmptyState title="No tasks here" /> : (
            <Table head={[<span key="in" className="sr-only">In the group</span>, "Task", "Who", "Due", "Status"]}>
              {rows.map((t) => (
                <tr key={t.id}>
                  <Td><input type="checkbox" aria-label={t.title} checked={on(t)} onChange={(e) => set(t, e.target.checked)} /></Td>
                  <Td className="min-w-44"><Link className="font-medium hover:underline" href={`/w/${slug}/tasks/${t.id}`}>{t.title}</Link>{t.groups.length > 0 && <span className="block text-xs text-stone-500">In {t.groups.map((g) => g.name).join(", ")}</span>}</Td>
                  <Td>{holder(t)}</Td><Td className="whitespace-nowrap">{dueLabel(t, fmtDate)}</Td>
                  <Td><Badge tone={TASK_STATUS[t.status ?? "todo"].tone}>{TASK_STATUS[t.status ?? "todo"].label}</Badge></Td>
                </tr>
              ))}
            </Table>
          )}
        </Card>
      )}
      <FormError error={save.error} />
      <div className="sticky bottom-3 mt-3 flex flex-wrap items-center justify-between gap-3 rounded-lg border border-stone-300 bg-white px-4 py-3 shadow-lg">
        <p className="text-sm text-stone-600">{changed ? `${changed} ${changed === 1 ? "change" : "changes"} to save` : "Nothing changed yet"}</p>
        <Button disabled={!changed} loading={save.isPending} onClick={() => save.mutate()}>Save</Button>
      </div>
    </div>
  );
}
