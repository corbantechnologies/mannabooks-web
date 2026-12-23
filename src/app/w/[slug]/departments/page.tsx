"use client";

import { useMutation, useQuery } from "@tanstack/react-query";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import toast from "react-hot-toast";

import { ActionMenu } from "@/components/action-menu";
import { DepartmentGroups, useDepartmentGroups } from "@/components/department-groups";
import { Badge, Button, Card, EmptyState, ErrorState, Field, FormError, Input, Modal, PageHeader, Select, Spinner, Table, Td } from "@/components/ui";
import { api, fieldError, unwrap } from "@/lib/api/client";
import { pickedPerson, usePeoplePicker } from "@/lib/api/people";
import type { Department } from "@/lib/api/types";
import { useWorkspace, wsPath } from "@/lib/workspace";
import { ask } from "@/components/confirm";

const EMPTY = { name: "", code: "", description: "", head_id: "" as string, group_id: "" as string, modules: [] as string[], is_active: true, employee_ids: [] as string[] };

export default function DepartmentsPage() {
  const { slug, can } = useWorkspace();
  const p = wsPath(slug);
  const [editing, setEditing] = useState<Department | "new" | null>(null);
  const [form, setForm] = useState(EMPTY);
  const [groupEditing, setGroupEditing] = useState<Parameters<typeof DepartmentGroups>[0]["editing"]>(null);
  const groups = useDepartmentGroups();

  const list = useQuery({ queryKey: ["departments", slug], queryFn: async () => unwrap(await api.GET("/api/v1/w/{workspace}/departments/", p)) });
  const people = usePeoplePicker(slug, can("employees.view"));
  const catalog = useQuery({ queryKey: ["permission-catalog", slug], queryFn: async () => unwrap(await api.GET("/api/v1/w/{workspace}/roles/permissions/", p)) });

  const save = useMutation({
    mutationFn: async () => {
      const body = { ...form, group_id: form.group_id || null, ...pickedPerson(form.head_id, "head_id", "head_membership_id") } as never;
      if (editing === "new") return unwrap(await api.POST("/api/v1/w/{workspace}/departments/", { ...p, body }));
      const id = (editing as Department).id;
      return unwrap(await api.PATCH("/api/v1/w/{workspace}/departments/{id}/", { params: { path: { workspace: slug, id } }, body }));
    },
    onSuccess: () => { toast.success("Department saved"); setEditing(null); },
  });
  const remove = useMutation({
    mutationFn: async (id: string) => unwrap(await api.DELETE("/api/v1/w/{workspace}/departments/{id}/", { params: { path: { workspace: slug, id } } })),
    onSuccess: () => { toast.success("Department deleted"); setEditing(null); },
    onError: (e) => toast.error(e.message),
  });

  function open(d: Department | "new") {
    save.reset();
    setForm(d === "new" ? EMPTY : { name: d.name, code: d.code ?? "", description: d.description ?? "", head_id: d.head_id ?? "", group_id: (d as { group_id?: string | null }).group_id ?? "", modules: (d.modules as string[]) ?? [], is_active: d.is_active ?? true, employee_ids: (d.employee_ids as string[] | undefined) ?? [] });
    setEditing(d);
  }
  const moduleLabels = (catalog.data?.department_modules ?? {}) as Record<string, string>;
  const manage = can("departments.manage");
  const rows = list.data?.results ?? [];
  const router = useRouter();
  // the department page's Edit button comes here with ?edit=<id>
  useEffect(() => {
    const want = new URLSearchParams(window.location.search).get("edit");
    const d = want ? rows.find((r) => r.id === want) : undefined;
    if (d && manage) {
      // opening the form once, from the department page's Edit link
      // eslint-disable-next-line react-hooks/set-state-in-effect
      open(d);
      window.history.replaceState(null, "", window.location.pathname);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [list.data]);

  return (
    <div className="w-full">
      <PageHeader
        title="Departments"
        description="Each department runs one or more modules. Its head is the in-charge of those modules and receives their approvals and alerts. Open one to see its people, documents and spending."
        guide="departments"
        actions={<ActionMenu label="Actions" primary actions={[
          { label: "New department", onClick: () => open("new"), hidden: !manage },
          { label: "Add many departments", href: `/w/${slug}/departments/bulk`, hidden: !manage },
          { label: "New department group", onClick: () => setGroupEditing("new"), hidden: !manage },
          { label: "Stand-ins", href: `/w/${slug}/stand-ins` },
        ]} />}
      />
      <DepartmentGroups departments={rows.map((d) => ({ id: d.id, name: d.name }))} people={people.employees} editing={groupEditing} setEditing={setGroupEditing} />
      <Card>
        {list.isLoading ? <div className="px-4"><Spinner /></div> : list.error ? <div className="p-4"><ErrorState error={list.error} /></div> : rows.length === 0 ? (
          <EmptyState title="No departments yet">For example: Sales, Stores, Finance, HR.</EmptyState>
        ) : (
          <Table head={["Department", "Group", "Head (in-charge)", "Runs", "Employees", ""]}>
            {rows.map((d) => (
              <tr key={d.id} className="cursor-pointer hover:bg-stone-50" onClick={() => router.push(`/w/${slug}/departments/${d.id}`)}>
                <Td className="font-medium"><Link href={`/w/${slug}/departments/${d.id}`} className="hover:underline" onClick={(e) => e.stopPropagation()}>{d.name}</Link> {!d.is_active && <Badge>Inactive</Badge>}</Td>
                <Td className="text-sm">{(d as { group_name?: string | null }).group_name || <span className="text-stone-400">-</span>}</Td>
                <Td>{d.head_name || <span className="text-stone-400">No head</span>}</Td>
                <Td>
                  <div className="flex flex-wrap gap-1">{((d.modules as string[]) ?? []).map((m) => <Badge key={m} tone="blue">{moduleLabels[m] ?? m}</Badge>)}</div>
                </Td>
                <Td>{d.employee_count}</Td>
                <Td className="text-right">{manage && <Button variant="ghost" onClick={(e) => { e.stopPropagation(); open(d); }}>Edit</Button>}</Td>
              </tr>
            ))}
          </Table>
        )}
      </Card>

      <Modal open={editing !== null} title={editing === "new" ? "New department" : "Edit department"} onClose={() => setEditing(null)}>
        <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); save.mutate(); }}>
          <div className="grid gap-3 sm:grid-cols-3">
            <div className="sm:col-span-2">
              <Field label="Name" error={fieldError(save.error, "name")}>
                <Input required value={form.name} onChange={(e) => setForm((prev) => ({ ...prev, name: e.target.value }))} />
              </Field>
            </div>
            <Field label="Code" hint="Blank: numbered for you." error={fieldError(save.error, "code")}>
              <Input value={form.code} onChange={(e) => setForm((prev) => ({ ...prev, code: e.target.value }))} />
            </Field>
          </div>
          <Field label="Head" error={fieldError(save.error, "head_id")} hint="The head is the in-charge of the modules below.">
            <Select value={form.head_id} onChange={(e) => setForm((prev) => ({ ...prev, head_id: e.target.value }))}>
              <option value="">No head yet</option>
              {people.employees.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
              {people.members.length > 0 && <optgroup label="Team members">{people.members.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}</optgroup>}
            </Select>
          </Field>
          {(groups.data ?? []).length > 0 && (
            <Field label="Department group" hint="Its executive head leads this department too">
              <Select value={form.group_id} onChange={(e) => setForm((prev) => ({ ...prev, group_id: e.target.value }))}>
                <option value="">No group</option>{(groups.data ?? []).map((g) => <option key={g.id} value={g.id}>{g.name}</option>)}
              </Select>
            </Field>
          )}
          {can("employees.view") && <PeopleIn value={form.employee_ids} options={people.employees} onChange={(ids) => setForm((prev) => ({ ...prev, employee_ids: ids }))} />}
          <fieldset>
            <legend className="text-sm font-medium text-stone-700">Modules this department runs</legend>
            <p className="mt-0.5 text-xs text-stone-500">Only for the one team in charge of a module company-wide (for example Finance or HR). Each module has one such department. Leave these empty for a division or business unit: its reports and approvals don&apos;t need them.</p>
            <div className="mt-2 grid grid-cols-2 gap-1.5">
              {Object.entries(moduleLabels).map(([key, label]) => (
                <label key={key} className="flex items-center gap-2 text-sm">
                  <input
                    type="checkbox"
                    checked={form.modules.includes(key)}
                    onChange={(e) => setForm((prev) => ({ ...prev, modules: e.target.checked ? [...prev.modules, key] : prev.modules.filter((m) => m !== key) }))}
                  />
                  {label}
                </label>
              ))}
            </div>
            {fieldError(save.error, "modules") && <p className="mt-1 text-xs text-red-600">{fieldError(save.error, "modules")}</p>}
          </fieldset>
          <Field label="Description" error={fieldError(save.error, "description")}>
            <Input value={form.description} onChange={(e) => setForm((prev) => ({ ...prev, description: e.target.value }))} />
          </Field>
          <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={form.is_active} onChange={(e) => setForm((prev) => ({ ...prev, is_active: e.target.checked }))} /> Active</label>
          <FormError error={save.error} />
          <div className="flex justify-between gap-2">
            {editing !== "new" && editing !== null ? (
              <Button type="button" variant="ghost" className="text-red-600" loading={remove.isPending} onClick={() => void ask("Delete this department?").then((ok) => ok && remove.mutate(editing.id))}>Delete</Button>
            ) : <span />}
            <div className="flex flex-wrap gap-2">
              <Button type="button" variant="secondary" onClick={() => setEditing(null)}>Cancel</Button>
              <Button type="submit" loading={save.isPending}>Save</Button>
            </div>
          </div>
        </form>
      </Modal>
    </div>
  );
}

/** Who works in the department: ticking someone moves them in (from any other department); unticking takes them out. */
function PeopleIn({ value, options, onChange }: { value: string[]; options: { value: string; label: string }[]; onChange: (ids: string[]) => void }) {
  const [find, setFind] = useState("");
  const shown = options.filter((o) => !find || o.label.toLowerCase().includes(find.toLowerCase()));
  return (
    <fieldset>
      <legend className="text-sm font-medium text-stone-700">People in it {value.length > 0 && <span className="font-normal text-stone-500">({value.length})</span>}</legend>
      <p className="mt-0.5 text-xs text-stone-500">Ticking someone moves them here from any other department. The head is added by themselves.</p>
      {options.length > 8 && <Input className="mt-2" placeholder="Find someone" value={find} onChange={(e) => setFind(e.target.value)} />}
      <div className="mt-2 grid max-h-48 grid-cols-1 gap-1 overflow-y-auto rounded-md border border-stone-200 p-2 sm:grid-cols-2">
        {shown.length === 0 ? <p className="text-sm text-stone-500">No employees{find ? " match" : " yet"}.</p> : shown.map((o) => (
          <label key={o.value} className="flex items-center gap-2 text-sm">
            <input type="checkbox" checked={value.includes(o.value)} onChange={(e) => onChange(e.target.checked ? [...value, o.value] : value.filter((v) => v !== o.value))} />
            <span className="truncate">{o.label}</span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}
