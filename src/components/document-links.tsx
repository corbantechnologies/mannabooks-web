"use client";

import { useMutation, useQuery } from "@tanstack/react-query";
import { useState } from "react";
import toast from "react-hot-toast";

import { Button, Field, FormError, Modal, Select } from "@/components/ui";
import { api, unwrap } from "@/lib/api/client";
import { useProjects } from "@/lib/api/control";
import type { Doc } from "@/lib/api/documents";
import { useSuppliers } from "@/lib/api/purchasing";
import { useCustomers } from "@/lib/api/sales";
import { useWorkspace } from "@/lib/workspace";

type Named = { id: string; name?: string; full_name?: string };

/** Who and what a draft is about: it then shows on their pages, and their names fill the blanks nobody has typed in. */
export function DocumentLinks({ d, unsaved, onDone, onClose }: { d: Doc; unsaved: { values: Record<string, unknown>; title: string }; onDone: () => void; onClose: () => void }) {
  const { slug, can } = useWorkspace();
  const [f, setF] = useState({ employee_id: d.employee_id ?? "", supplier_id: d.supplier_id ?? "", customer_id: d.customer_id ?? "", project_id: d.project_id ?? "" });
  const customers = useCustomers(slug);
  const suppliers = useSuppliers(slug);
  const projects = useProjects(slug);
  const people = useQuery({
    queryKey: ["employees", slug, "for-documents"], enabled: can("employees.view"), retry: false,
    queryFn: async () => unwrap(await api.GET("/api/v1/w/{workspace}/employees/", { params: { path: { workspace: slug }, query: { page_size: 200 } as never } })) as unknown as { results: Named[] },
  });
  const save = useMutation({
    mutationFn: async () => unwrap(await api.PATCH("/api/v1/w/{workspace}/documents/{id}/", { params: { path: { workspace: slug, id: d.id } },
      body: { ...unsaved, ...Object.fromEntries(Object.entries(f).map(([k, v]) => [k, v || null])) } as never })),
    onSuccess: () => { toast.success("Saved"); onDone(); onClose(); },
  });
  const pick = (key: keyof typeof f, label: string, list: Named[] | undefined) => (
    <Field label={label}>
      <Select value={f[key]} onChange={(e) => setF({ ...f, [key]: e.target.value })}>
        <option value="">None</option>
        {f[key] && !(list ?? []).some((x) => x.id === f[key]) && <option value={f[key]}>As now</option>}
        {(list ?? []).map((x) => <option key={x.id} value={x.id}>{x.full_name ?? x.name}</option>)}
      </Select>
    </Field>
  );
  return (
    <Modal open title="Who and what it is about" onClose={onClose}>
      <form className="space-y-3" onSubmit={(e) => { e.preventDefault(); save.mutate(); }}>
        <p className="text-sm text-stone-600">The document then shows on each of their pages.</p>
        <div className="grid gap-3 sm:grid-cols-2">
          {(can("employees.view") || f.employee_id) && pick("employee_id", "Employee", people.data?.results)}
          {pick("supplier_id", "Supplier or freelancer", suppliers.data?.results as Named[] | undefined)}
          {pick("customer_id", "Customer", customers.data?.results as Named[] | undefined)}
          {pick("project_id", "Project", projects.data?.results as Named[] | undefined)}
        </div>
        <FormError error={save.error} />
        <div className="flex justify-end gap-2"><Button type="button" variant="secondary" onClick={onClose}>Cancel</Button><Button type="submit" loading={save.isPending}>Save</Button></div>
      </form>
    </Modal>
  );
}
