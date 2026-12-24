"use client";

import { useMutation, useQuery } from "@tanstack/react-query";
import { ArrowDown, ArrowUp, ChevronDown, ChevronRight, Plus, Trash2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import toast from "react-hot-toast";

import { ChecklistEditor } from "@/components/checklist-editor";
import { GroupPicks } from "@/components/task-groups";
import { Button, Card, Field, FormError, Input, Select, Textarea } from "@/components/ui";
import { api, fieldError, unwrap } from "@/lib/api/client";
import type { components } from "@/lib/api/schema";
import { useWorkspace, wsPath } from "@/lib/workspace";

export type TaskTemplate = components["schemas"]["TaskTemplate"];
type Doer = "starter" | "person" | "manager" | "member" | "department";
/** `after` holds the keys of the steps it waits for, so moving steps about keeps them right. */
type Step = { key: number; title: string; details: string; doer: Doer; member_id: string; department_id: string; due: string; dueSide: "after" | "before"; opens: string; opensSide: "after" | "before"; due_time: string; priority: "low" | "normal" | "high"; needs_file: boolean; after: number[]; checklist: string };

const blank = (key: number, after: number[] = []): Step => ({ key, title: "", details: "", doer: "starter", member_id: "", department_id: "", due: "", dueSide: "after", opens: "", opensSide: "after", due_time: "", priority: "normal", needs_file: false, after, checklist: "" });
const side = (n: number | null | undefined): ["after" | "before", string] => [n != null && n < 0 ? "before" : "after", n == null ? "" : String(Math.abs(n))];
const days = (v: string, s: "after" | "before") => (v.trim() === "" ? null : (s === "before" ? -1 : 1) * Math.abs(Math.round(Number(v) || 0)));

const DOERS: [Doer, string][] = [["starter", "Whoever starts the list"], ["person", "The employee it's for"], ["manager", "That employee's manager"], ["member", "One person"], ["department", "A department"]];

/** A task template: its tasks, who does each, and the days counted from the date given when the list is started. */
export function TaskTemplateForm({ template }: { template?: TaskTemplate }) {
  const { slug } = useWorkspace();
  const router = useRouter();
  const back = `/w/${slug}/tasks/templates`;
  const people = useQuery({ queryKey: ["task-people", slug], queryFn: async () => unwrap(await api.GET("/api/v1/w/{workspace}/tasks/people/", wsPath(slug))) });
  const [f, setF] = useState({ name: template?.name ?? "", description: template?.description ?? "", date_label: template?.date_label ?? "Start date", needs_check: template?.needs_check ?? true, is_active: template?.is_active ?? true });
  const [groups, setGroups] = useState<string[]>((template?.groups ?? []).map((g) => g.id));
  const [steps, setSteps] = useState<Step[]>(template ? template.steps.map((s, i) => {
    const [dueSide, due] = side(s.due_after);
    const [opensSide, opens] = side(s.opens_after);
    return { key: i, title: s.title, details: s.details ?? "", doer: (s.doer ?? "starter") as Doer, member_id: s.member_id ?? "", department_id: s.department_id ?? "", due, dueSide, opens, opensSide,
      due_time: s.due_time?.slice(0, 5) ?? "", priority: s.priority ?? "normal", needs_file: s.needs_file ?? false, after: s.after ?? [], checklist: (s.checklist ?? []).join("\n") };
  }) : [blank(0), blank(1), blank(2)]);
  const [open, setOpen] = useState<number | null>(template ? null : 0);
  const set = (key: number, patch: Partial<Step>) => setSteps((all) => all.map((s) => (s.key === key ? { ...s, ...patch } : s)));
  const add = () => { const key = Math.max(-1, ...steps.map((s) => s.key)) + 1; setSteps([...steps, blank(key)]); setOpen(key); };
  const drop = (key: number) => setSteps((all) => all.filter((s) => s.key !== key).map((s) => ({ ...s, after: s.after.filter((a) => a !== key) })));
  const move = (i: number, by: -1 | 1) => setSteps((all) => {
    const n = [...all];
    [n[i], n[i + by]] = [n[i + by], n[i]];
    // a task can only wait for one above it
    return n.map((s, j) => ({ ...s, after: s.after.filter((a) => n.findIndex((x) => x.key === a) < j) }));
  });
  const kept = steps.filter((s) => s.title.trim());
  const label = f.date_label.trim() || "Start date";
  const who = (s: Step) => s.doer === "member" ? people.data?.people.find((p) => p.id === s.member_id)?.full_name ?? template?.steps.find((x) => x.member_id === s.member_id)?.member_name ?? "Choose a person"
    : s.doer === "department" ? people.data?.departments.find((d) => d.id === s.department_id)?.name ?? template?.steps.find((x) => x.department_id === s.department_id)?.department_name ?? "Choose a department" : DOERS.find(([d]) => d === s.doer)![1];
  const when = (v: string, sd: string) => v === "" ? "" : Number(v) === 0 ? "on the day" : `${v} ${Number(v) === 1 ? "day" : "days"} ${sd}`;
  const save = useMutation({
    mutationFn: async () => {
      const at = new Map(kept.map((s, i) => [s.key, i]));
      const body = { ...f, date_label: label, group_ids: groups, steps: kept.map((s) => ({
        title: s.title.trim(), details: s.details, doer: s.doer, member_id: s.doer === "member" ? s.member_id || null : null, department_id: s.doer === "department" ? s.department_id || null : null,
        due_after: days(s.due, s.dueSide), opens_after: days(s.opens, s.opensSide), due_time: s.due_time || null, priority: s.priority, needs_file: s.needs_file,
        after: s.after.filter((a) => at.has(a)).map((a) => at.get(a)!), checklist: s.checklist.split("\n").map((x) => x.trim()).filter(Boolean),
      })) };
      return template
        ? unwrap(await api.PATCH("/api/v1/w/{workspace}/tasks/templates/{id}/", { params: { path: { workspace: slug, id: template.id } }, body: body as never }))
        : unwrap(await api.POST("/api/v1/w/{workspace}/tasks/templates/", { ...wsPath(slug), body: body as never }));
    },
    onSuccess: () => { toast.success("Template saved"); router.push(back); },
    onError: (e) => toast.error(e.message),
  });
  return (
    <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); save.mutate(); }}>
      <Card className="space-y-3 p-5">
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          <Field label="Name" error={fieldError(save.error, "name")}><Input required maxLength={120} value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} placeholder="e.g. New employee" /></Field>
          <Field label="What it's for (optional)"><Input maxLength={255} value={f.description} onChange={(e) => setF({ ...f, description: e.target.value })} /></Field>
          <Field label="What the date is" hint="Asked when starting. The days below count from it."><Input maxLength={60} value={f.date_label} onChange={(e) => setF({ ...f, date_label: e.target.value })} placeholder="e.g. First day of work" /></Field>
        </div>
        <GroupPicks value={groups} onChange={setGroups} />
        <div className="flex flex-wrap gap-x-6 gap-y-2">
          <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={f.needs_check} onChange={(e) => setF({ ...f, needs_check: e.target.checked })} /> Whoever starts it checks each task when it&apos;s done</label>
          {template && <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={f.is_active} onChange={(e) => setF({ ...f, is_active: e.target.checked })} /> Can be started</label>}
        </div>
      </Card>
      <Card className="divide-y divide-stone-200">
        {steps.map((s, i) => {
          const above = steps.slice(0, i).filter((x) => x.title.trim());
          const isOpen = open === s.key;
          return (
            <div key={s.key} className="p-3 sm:p-4">
              <div className="flex items-center gap-2">
                <button type="button" aria-expanded={isOpen} className="flex min-w-0 flex-1 items-start gap-2 text-left" onClick={() => setOpen(isOpen ? null : s.key)}>
                  {isOpen ? <ChevronDown className="mt-0.5 h-4 w-4 shrink-0" /> : <ChevronRight className="mt-0.5 h-4 w-4 shrink-0" />}
                  <span className="min-w-0"><span className="block break-words font-medium">{i + 1}. {s.title || <span className="text-stone-400">New task</span>}</span>
                    <span className="block text-xs text-stone-500">{who(s)}{s.due !== "" ? ` · due ${when(s.due, s.dueSide)}` : " · no deadline"}{s.after.length ? ` · waits for ${s.after.map((a) => steps.findIndex((x) => x.key === a) + 1).join(", ")}` : ""}</span></span>
                </button>
                <button type="button" aria-label={`Move task ${i + 1} up`} disabled={i === 0} className="p-1 text-stone-500 hover:text-stone-900 disabled:opacity-30" onClick={() => move(i, -1)}><ArrowUp className="h-4 w-4" /></button>
                <button type="button" aria-label={`Move task ${i + 1} down`} disabled={i === steps.length - 1} className="p-1 text-stone-500 hover:text-stone-900 disabled:opacity-30" onClick={() => move(i, 1)}><ArrowDown className="h-4 w-4" /></button>
                <button type="button" aria-label={`Remove task ${i + 1}`} className="p-1 text-stone-500 hover:text-red-600" onClick={() => drop(s.key)}><Trash2 className="h-4 w-4" /></button>
              </div>
              {isOpen && (
                <div className="mt-3 space-y-3">
                  <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
                    <Field label="Task"><Input maxLength={200} value={s.title} onChange={(e) => set(s.key, { title: e.target.value })} /></Field>
                    <Field label="Who does it"><Select value={s.doer} onChange={(e) => set(s.key, { doer: e.target.value as Doer })}>{DOERS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</Select></Field>
                    {s.doer === "member" && <Field label="Person"><Select value={s.member_id} onChange={(e) => set(s.key, { member_id: e.target.value })}><option value="">Choose</option>
                      {s.member_id && !people.data?.people.some((p) => p.id === s.member_id) && <option value={s.member_id}>{who(s)}</option>}
                      {(people.data?.people ?? []).map((p) => <option key={p.id} value={p.id}>{p.full_name}</option>)}</Select></Field>}
                    {s.doer === "department" && <Field label="Department"><Select value={s.department_id} onChange={(e) => set(s.key, { department_id: e.target.value })}><option value="">Choose</option>
                      {s.department_id && !people.data?.departments.some((d) => d.id === s.department_id) && <option value={s.department_id}>{who(s)}</option>}
                      {(people.data?.departments ?? []).map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}</Select></Field>}
                  </div>
                  <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
                    <Days label="Due" hint="Blank: no deadline. 0: on the day." value={s.due} side={s.dueSide} date={label} onChange={(due, dueSide) => set(s.key, { due, dueSide })} />
                    <Days label="Opens" hint="Locked until then. Blank: at once." value={s.opens} side={s.opensSide} date={label} onChange={(opens, opensSide) => set(s.key, { opens, opensSide })} />
                    <Field label="By (time)"><Input type="time" disabled={s.due === ""} value={s.due === "" ? "" : s.due_time} onChange={(e) => set(s.key, { due_time: e.target.value })} /></Field>
                    <Field label="Priority"><Select value={s.priority} onChange={(e) => set(s.key, { priority: e.target.value as Step["priority"] })}><option value="normal">Normal</option><option value="high">High</option><option value="low">Low</option></Select></Field>
                  </div>
                  {above.length > 0 && (
                    <fieldset><legend className="mb-1 text-sm font-medium text-stone-700">Waits until these are done</legend>
                      <div className="flex flex-col gap-1.5">{above.map((x) => (
                        <label key={x.key} className="flex items-start gap-2 text-sm"><input type="checkbox" className="mt-0.5" checked={s.after.includes(x.key)} onChange={(e) => set(s.key, { after: e.target.checked ? [...s.after, x.key] : s.after.filter((a) => a !== x.key) })} />{steps.indexOf(x) + 1}. {x.title}</label>
                      ))}</div>
                    </fieldset>
                  )}
                  <div className="grid gap-3 lg:grid-cols-2">
                    <Field label="Details"><Textarea rows={3} value={s.details} onChange={(e) => set(s.key, { details: e.target.value })} /></Field>
                    <Field label="Checklist"><ChecklistEditor value={s.checklist} onChange={(checklist) => set(s.key, { checklist })} placeholder={["First thing to tick off"]} /></Field>
                  </div>
                  <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={s.needs_file} onChange={(e) => set(s.key, { needs_file: e.target.checked })} /> They upload a file back before it can be done</label>
                </div>
              )}
            </div>
          );
        })}
        <div className="p-3 sm:p-4"><Button type="button" variant="secondary" onClick={add}><Plus className="h-4 w-4" /> Add a task</Button></div>
      </Card>
      <FormError error={save.error} />
      <div className="flex justify-end gap-2">
        <Button type="button" variant="secondary" onClick={() => router.push(back)}>Cancel</Button>
        <Button type="submit" disabled={!kept.length} loading={save.isPending}>Save the template</Button>
      </div>
    </form>
  );
}

function Days({ label, hint, value, side: s, date, onChange }: { label: string; hint: string; value: string; side: "after" | "before"; date: string; onChange: (v: string, s: "after" | "before") => void }) {
  return (
    <Field label={`${label}, in days`} hint={hint}>
      <div className="flex gap-2">
        <Input type="number" min={0} max={730} className="w-20 shrink-0" aria-label={`${label}: days`} value={value} onChange={(e) => onChange(e.target.value, s)} />
        <Select aria-label={`${label}: before or after`} title={date} value={s} onChange={(e) => onChange(value, e.target.value as typeof s)}><option value="after">after the date</option><option value="before">before the date</option></Select>
      </div>
    </Field>
  );
}
