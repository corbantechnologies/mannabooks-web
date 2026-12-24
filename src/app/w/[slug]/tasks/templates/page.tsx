"use client";

import { useMutation, useQuery } from "@tanstack/react-query";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import toast from "react-hot-toast";

import { ActionMenu } from "@/components/action-menu";
import { ask } from "@/components/confirm";
import { GroupTags } from "@/components/task-groups";
import { Badge, Button, Card, EmptyState, ErrorState, PageHeader, Spinner, Table, Td } from "@/components/ui";
import { api, unwrap } from "@/lib/api/client";
import { fmtDate } from "@/lib/format";
import { useWorkspace, wsPath } from "@/lib/workspace";

/** Lists of tasks used again and again: start one for a new employee or a month-end, and follow the ones under way. */
export default function TaskTemplatesPage() {
  const { slug, can } = useWorkspace();
  const router = useRouter();
  const manage = can("tasks.manage");
  const employee = useSearchParams().get("employee");  // from an employee's page
  const forThem = employee ? `?employee=${employee}` : "";
  const q = useQuery({ queryKey: ["task-templates", slug], queryFn: async () => unwrap(await api.GET("/api/v1/w/{workspace}/tasks/templates/", wsPath(slug))) });
  const ready = useQuery({ queryKey: ["task-templates-ready", slug], enabled: manage, queryFn: async () => unwrap(await api.GET("/api/v1/w/{workspace}/tasks/templates/ready-made/", wsPath(slug))) });
  const runs = useQuery({ queryKey: ["task-runs", slug], queryFn: async () => unwrap(await api.GET("/api/v1/w/{workspace}/tasks/templates/runs/", wsPath(slug))) });
  const path = (id: string) => ({ params: { path: { workspace: slug, id } } });
  const edit = (id: string) => router.push(`/w/${slug}/tasks/templates/${id}`);
  const add = useMutation({
    mutationFn: async (key: string) => unwrap(await api.POST("/api/v1/w/{workspace}/tasks/templates/ready-made/", { ...wsPath(slug), body: { key } })),
    onSuccess: (t) => { toast.success("Added. Change what differs in your business."); edit(t.id); }, onError: (e) => toast.error(e.message),
  });
  const copy = useMutation({
    mutationFn: async (id: string) => unwrap(await api.POST("/api/v1/w/{workspace}/tasks/templates/{id}/duplicate/", path(id))),
    onSuccess: (t) => { toast.success("Copied"); edit(t.id); }, onError: (e) => toast.error(e.message),
  });
  const remove = useMutation({
    mutationFn: async (id: string) => unwrap(await api.DELETE("/api/v1/w/{workspace}/tasks/templates/{id}/", path(id))),
    onSuccess: () => toast.success("Template deleted"), onError: (e) => toast.error(e.message),
  });
  const rows = q.data ?? [];
  const names = new Set(rows.map((t) => t.name.toLowerCase()));
  const offers = (ready.data ?? []).filter((r) => !names.has(r.name.toLowerCase()));
  return (
    <div className="w-full space-y-4">
      <Link href={`/w/${slug}/tasks`} className="text-sm text-stone-500 hover:underline">&larr; Tasks</Link>
      <PageHeader title="Task templates" guide="tasks" description="Lists you use again and again, such as a new employee's first month or closing a month. Set each task once, then start the whole list with a date."
        actions={<ActionMenu label="Actions" primary actions={[{ label: "New template", href: `/w/${slug}/tasks/templates/new`, hidden: !manage }]} />} />
      {q.isLoading ? <Spinner /> : q.error ? <ErrorState error={q.error} /> : (
        <Card>
          {rows.length === 0 ? <EmptyState title="No templates yet">{manage ? "Start from a ready-made one below, or make your own from Actions." : "Someone who manages tasks can add them."}</EmptyState> : (
            <Table head={["Template", "Tasks", "Used", ""]}>
              {rows.map((t) => (
                <tr key={t.id} className={t.is_active ? "hover:bg-stone-50" : "opacity-60"}>
                  <Td><span className="font-medium text-stone-900">{t.name}</span>{!t.is_active && <> <Badge>Off</Badge></>}
                    {t.description && <span className="block text-xs text-stone-500">{t.description}</span>}<GroupTags groups={t.groups} /></Td>
                  <Td className="text-right tabular-nums">{t.steps.length}</Td>
                  <Td className="text-right tabular-nums">{t.times_used}</Td>
                  <Td>
                    <span className="flex flex-wrap items-center justify-end gap-2">
                      {t.is_active && <Link href={`/w/${slug}/tasks/templates/${t.id}/start${forThem}`}><Button variant="secondary">Start</Button></Link>}
                      <ActionMenu actions={[
                        { label: "Change", href: `/w/${slug}/tasks/templates/${t.id}`, hidden: !manage },
                        { label: "Duplicate", onClick: () => copy.mutate(t.id), hidden: !manage },
                        { label: "Delete", danger: true, hidden: !manage, onClick: () => void ask(`Delete the template ${t.name}? Tasks already given stay.`, { confirmLabel: "Delete the template", danger: true }).then((ok) => ok && remove.mutate(t.id)) },
                      ]} />
                    </span>
                  </Td>
                </tr>
              ))}
            </Table>
          )}
        </Card>
      )}
      {offers.length > 0 && (
        <section>
          <h2 className="mb-2 text-sm font-semibold">Ready-made, to change as you like</h2>
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {offers.map((r) => (
              <Card key={r.key} className="flex flex-col justify-between gap-3 p-4">
                <div><p className="font-medium">{r.name}</p><p className="text-sm text-stone-600">{r.description} {r.steps} tasks.</p></div>
                <Button variant="secondary" className="self-start" loading={add.isPending && add.variables === r.key} onClick={() => add.mutate(r.key)}>Add it</Button>
              </Card>
            ))}
          </div>
        </section>
      )}
      {(runs.data ?? []).length > 0 && (
        <section>
          <h2 className="mb-2 text-sm font-semibold">Started</h2>
          <Card>
            <Table head={["List", "Date", "Started by", "Progress", "Late"]}>
              {(runs.data ?? []).map((r) => (
                <tr key={r.id} className="hover:bg-stone-50">
                  <Td><Link className="font-medium text-brand-700 hover:underline" href={`/w/${slug}/tasks?run=${r.id}`}>{r.name}</Link></Td>
                  <Td className="whitespace-nowrap">{fmtDate(r.start_date)}</Td>
                  <Td>{r.started_by ?? "-"}</Td>
                  <Td className="min-w-36">
                    <span className="text-sm tabular-nums">{r.done} of {r.total} done</span>
                    <span className="mt-1 block h-1.5 overflow-hidden rounded bg-stone-100"><span className="block h-full rounded bg-brand-600" style={{ width: `${r.total ? (100 * r.done) / r.total : 0}%` }} /></span>
                  </Td>
                  <Td className="text-right tabular-nums">{r.late ? <span className="text-red-700">{r.late}</span> : 0}</Td>
                </tr>
              ))}
            </Table>
          </Card>
        </section>
      )}
    </div>
  );
}
