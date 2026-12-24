"use client";

import { keepPreviousData, useMutation, useQuery } from "@tanstack/react-query";
import Link from "next/link";
import { useParams, useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";
import toast from "react-hot-toast";

import { Badge, Button, Card, ErrorState, Field, FormError, Input, PageHeader, Select, Spinner, Table, Td } from "@/components/ui";
import { api, unwrap } from "@/lib/api/client";
import { useProjects } from "@/lib/api/control";
import { useCustomers } from "@/lib/api/sales";
import { fmtDate, todayIso } from "@/lib/format";
import { useWorkspace } from "@/lib/workspace";

/** Start a template: pick the date (and employee), look over who gets what and when, leave some out, then give them all. */
export default function StartTemplatePage() {
  const { slug, can } = useWorkspace();
  const { tid } = useParams<{ tid: string }>();
  const router = useRouter();
  const from = useSearchParams().get("employee") ?? "";
  const path = { params: { path: { workspace: slug, id: tid } } };
  const q = useQuery({ queryKey: ["task-template", slug, tid], queryFn: async () => unwrap(await api.GET("/api/v1/w/{workspace}/tasks/templates/{id}/", path)) });
  const staff = useQuery({
    queryKey: ["employees", slug, "picker"], enabled: Boolean(q.data?.needs_employee), retry: false,
    queryFn: async () => unwrap(await api.GET("/api/v1/w/{workspace}/employees/", { params: { path: { workspace: slug }, query: { page_size: 200 } } })),
  });
  const projects = useProjects(slug);
  const customers = useCustomers(slug);
  const [f, setF] = useState({ start_date: todayIso(), employee_id: from, label: "", project_id: "", customer_id: "" });
  const [skip, setSkip] = useState<number[]>([]);
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => setF((p) => ({ ...p, [k]: e.target.value }));
  const t = q.data;
  const body = { start_date: f.start_date, employee_id: f.employee_id || null, label: f.label, skip, project_id: f.project_id || null, customer_id: f.customer_id || null };
  const plan = useQuery({
    queryKey: ["task-template-plan", slug, tid, f.start_date, f.employee_id, f.label, skip], enabled: Boolean(t && f.start_date), placeholderData: keepPreviousData,
    queryFn: async () => unwrap(await api.POST("/api/v1/w/{workspace}/tasks/templates/{id}/preview/", { ...path, body })),
  });
  const start = useMutation({
    mutationFn: async () => unwrap(await api.POST("/api/v1/w/{workspace}/tasks/templates/{id}/start/", { ...path, body })),
    onSuccess: (r) => { toast.success(`${r.total} tasks given`); router.push(`/w/${slug}/tasks?run=${r.id}`); },
  });
  if (q.isLoading) return <Spinner />;
  if (q.error || !t) return <ErrorState error={q.error} />;
  const rows = plan.data ?? [];
  const going = rows.filter((r) => !r.skip);
  const stuck = going.filter((r) => r.problem);
  return (
    <div className="w-full space-y-4">
      <Link href={`/w/${slug}/tasks/templates`} className="text-sm text-stone-500 hover:underline">&larr; Task templates</Link>
      <PageHeader title={`Start ${t.name}`} guide="tasks" description={t.description || "Check who gets what, then give out the whole list."} />
      <Card className="grid gap-3 p-5 sm:grid-cols-2 xl:grid-cols-5">
        <Field label={t.date_label || "Start date"}><Input type="date" required value={f.start_date} onChange={set("start_date")} /></Field>
        {t.needs_employee && (
          <Field label="Which employee" hint={staff.error ? "Your role can't see employees: ask HR to start this one." : undefined}>
            <Select value={f.employee_id} onChange={set("employee_id")}><option value="">Choose</option>{(staff.data?.results ?? []).filter((e) => e.status !== "exited").map((e) => <option key={e.id} value={e.id}>{e.full_name}</option>)}</Select>
          </Field>
        )}
        <Field label="Name it (optional)" hint={t.needs_employee ? "Blank: the employee's name" : "Added to each task, e.g. December 2026"}><Input maxLength={60} value={f.label} onChange={set("label")} /></Field>
        {can("projects.view") && (projects.data?.results ?? []).length > 0 && <Field label="Project (optional)"><Select value={f.project_id} onChange={set("project_id")}><option value="">None</option>{(projects.data?.results ?? []).map((p) => <option key={p.id} value={p.id}>{p.code} {p.name}</option>)}</Select></Field>}
        {can("customers.view") && (customers.data?.results ?? []).length > 0 && <Field label="Customer (optional)"><Select value={f.customer_id} onChange={set("customer_id")}><option value="">None</option>{(customers.data?.results ?? []).map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</Select></Field>}
      </Card>
      {plan.isLoading ? <Spinner /> : plan.error ? <ErrorState error={plan.error} /> : (
        <Card>
          <Table head={[<span key="give" className="sr-only">Give it</span>, "Task", "Who", "Opens", "Due"]}>
            {rows.map((r) => (
              <tr key={r.position} className={r.skip ? "opacity-50" : undefined}>
                <Td><input type="checkbox" aria-label={`Give ${r.title}`} checked={!skip.includes(r.position)} onChange={(e) => setSkip(e.target.checked ? skip.filter((x) => x !== r.position) : [...skip, r.position])} /></Td>
                <Td className="min-w-44"><span className="font-medium">{r.position + 1}. {r.title}</span>{r.after.length > 0 && !r.skip && <span className="block text-xs text-stone-500">Waits for {r.after.map((a) => a + 1).join(", ")}</span>}</Td>
                <Td className="min-w-36">{r.problem ? <span className="text-sm text-red-700">{r.problem}</span> : r.who_name}{r.no_login && <span className="block text-xs text-stone-500">No login yet: waits until they join</span>}</Td>
                <Td className="whitespace-nowrap">{r.opens_on ? fmtDate(r.opens_on) : "At once"}</Td>
                <Td className="whitespace-nowrap">{r.due_date ? fmtDate(r.due_date) : "No deadline"}{r.due_moved && !r.skip && <> <Badge tone="amber">Day passed: today</Badge></>}</Td>
              </tr>
            ))}
          </Table>
        </Card>
      )}
      <FormError error={start.error} />
      <div className="flex flex-wrap items-center justify-end gap-3">
        {stuck.length > 0 && <p className="text-sm text-red-700">{stuck.length === 1 ? "One task can't" : `${stuck.length} tasks can't`} be given yet. Fix or untick {stuck.length === 1 ? "it" : "them"}.</p>}
        <Button disabled={!going.length || stuck.length > 0 || plan.isFetching} loading={start.isPending} onClick={() => start.mutate()}>Give {going.length} {going.length === 1 ? "task" : "tasks"}</Button>
      </div>
    </div>
  );
}
