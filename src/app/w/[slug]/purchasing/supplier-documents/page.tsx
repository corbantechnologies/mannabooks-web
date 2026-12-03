"use client";

import { useMutation, useQuery } from "@tanstack/react-query";
import { useState } from "react";
import toast from "react-hot-toast";

import { ActionMenu } from "@/components/action-menu";
import { ask } from "@/components/confirm";
import { Badge, Button, Card, EmptyState, ErrorState, Field, FormError, Input, Modal, PageHeader, Select, Spinner, Table, Td } from "@/components/ui";
import { sendForm } from "@/lib/api/assets";
import { api, fieldError, unwrap } from "@/lib/api/client";
import { useSuppliers } from "@/lib/api/purchasing";
import { fmtDate } from "@/lib/format";
import { useWorkspace } from "@/lib/workspace";

type Doc = {
  id: string; supplier_id: string; supplier_name: string; name: string; number: string; issued_on: string | null; expires_on: string | null;
  file_url: string; notes: string; state: "valid" | "expiring" | "expired" | "no_expiry"; days_left: number | null;
};

const STATE: Record<Doc["state"], [string, "green" | "amber" | "red" | "stone"]> = {
  valid: ["In date", "green"], expiring: ["Running out", "amber"], expired: ["Expired", "red"], no_expiry: ["Doesn't expire", "stone"],
};

/** Suppliers' papers on file (tax compliance, permits, certificates, contracts), with what is running out first. */
export default function SupplierDocumentsPage() {
  const { slug, can } = useWorkspace();
  const manage = can("suppliers.manage");
  const suppliers = useSuppliers(slug);
  const [supplier, setSupplier] = useState("");
  const [onlyExpiring, setOnlyExpiring] = useState(false);
  const [adding, setAdding] = useState(false);
  const q = useQuery({
    queryKey: ["supplier-documents", slug, supplier, onlyExpiring],
    queryFn: async () => unwrap(await api.GET("/api/v1/w/{workspace}/sourcing/documents/", {
      params: { path: { workspace: slug }, query: { ...(supplier ? { supplier } : {}), ...(onlyExpiring ? { state: "expiring" } : {}) } as never },
    })) as unknown as Doc[],
  });
  const remove = useMutation({
    mutationFn: async (id: string) => unwrap(await api.DELETE("/api/v1/w/{workspace}/sourcing/documents/{id}/", { params: { path: { workspace: slug, id } } })),
    onSuccess: () => toast.success("Document removed"), onError: (e) => toast.error(e.message),
  });
  const rows = q.data ?? [];
  return (
    <div className="w-full">
      <PageHeader title="Supplier documents" guide="sourcing"
        description="Each supplier's papers: tax compliance, business permit, KEBS and other certificates, contracts. Purchasing is told 30 days before one runs out, and again when it has."
        actions={<ActionMenu primary label="Actions" actions={[
          { label: "Add a document", onClick: () => setAdding(true), hidden: !manage },
          { label: "Supplier scorecard", href: `/w/${slug}/purchasing/supplier-scorecard` },
          { label: "Approved suppliers", href: `/w/${slug}/purchasing/approved-suppliers` },
        ]} />} />
      <div className="mb-3 flex flex-wrap items-center gap-3">
        <div className="w-full max-w-sm">
          <Select aria-label="Supplier" value={supplier} onChange={(e) => setSupplier(e.target.value)}>
            <option value="">Every supplier</option>{(suppliers.data?.results ?? []).map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
          </Select>
        </div>
        <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={onlyExpiring} onChange={(e) => setOnlyExpiring(e.target.checked)} /> Only expired or running out</label>
      </div>
      <Card>
        {q.isLoading ? <div className="p-4"><Spinner /></div> : q.error ? <div className="p-4"><ErrorState error={q.error} /></div> : rows.length === 0 ? (
          <EmptyState title={onlyExpiring ? "Nothing running out" : "No documents yet"}>{onlyExpiring ? "Every paper with a date is in date for the next 30 days." : "Add a supplier's tax compliance certificate, permit or contract, with its expiry date."}</EmptyState>
        ) : (
          <Table head={["Supplier", "Document", "Number", "Expires", "", ""]}>
            {rows.map((d) => (
              <tr key={d.id}>
                <Td className="font-medium">{d.supplier_name}</Td>
                <Td>{d.file_url ? <a href={d.file_url} target="_blank" rel="noreferrer" className="text-brand-700 hover:underline">{d.name}</a> : d.name}
                  {d.notes && <span className="block text-xs text-stone-500">{d.notes}</span>}</Td>
                <Td className="text-sm">{d.number || "-"}</Td>
                <Td className="whitespace-nowrap">{d.expires_on ? fmtDate(d.expires_on) : "-"}
                  {d.days_left !== null && d.days_left >= 0 && d.days_left <= 30 && <span className="block text-xs text-amber-700">{d.days_left === 0 ? "today" : `in ${d.days_left} days`}</span>}</Td>
                <Td><Badge tone={STATE[d.state][1]}>{STATE[d.state][0]}</Badge></Td>
                <Td>{manage && <button type="button" className="text-xs text-red-600 hover:underline" disabled={remove.isPending}
                  onClick={() => void ask(`Remove ${d.name} for ${d.supplier_name}?`).then((ok) => ok && remove.mutate(d.id))}>Remove</button>}</Td>
              </tr>
            ))}
          </Table>
        )}
      </Card>
      {adding && <AddDocument supplierId={supplier} onClose={() => setAdding(false)} />}
    </div>
  );
}

function AddDocument({ supplierId, onClose }: { supplierId: string; onClose: () => void }) {
  const { slug } = useWorkspace();
  const suppliers = useSuppliers(slug);
  const [f, setF] = useState({ supplier_id: supplierId, name: "", number: "", issued_on: "", expires_on: "" });
  const [file, setFile] = useState<File | null>(null);
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => setF((p) => ({ ...p, [k]: e.target.value }));
  const save = useMutation({
    mutationFn: async () => {
      const form = new FormData();
      Object.entries(f).forEach(([k, v]) => { if (v) form.append(k, v); });
      if (file) form.append("file", file);
      return sendForm(`/api/v1/w/${slug}/sourcing/documents/`, form);
    },
    onSuccess: () => { toast.success("Document added"); onClose(); },
  });
  return (
    <Modal open title="Add a supplier document" onClose={onClose}>
      <form className="space-y-3" onSubmit={(e) => { e.preventDefault(); save.mutate(); }}>
        <Field label="Supplier" error={fieldError(save.error, "supplier_id")}>
          <Select required value={f.supplier_id} onChange={set("supplier_id")}><option value="">Choose</option>{(suppliers.data?.results ?? []).map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</Select>
        </Field>
        <Field label="Document" error={fieldError(save.error, "name")}><Input required maxLength={150} value={f.name} onChange={set("name")} placeholder="e.g. Tax compliance certificate" list="supplier-doc-names" /></Field>
        <datalist id="supplier-doc-names">{["Tax compliance certificate", "Business permit", "Certificate of incorporation", "KEBS certificate", "Food handler's certificate", "Contract", "Insurance"].map((n) => <option key={n} value={n} />)}</datalist>
        <div className="grid gap-3 sm:grid-cols-3">
          <Field label="Number (optional)"><Input maxLength={80} value={f.number} onChange={set("number")} /></Field>
          <Field label="Issued on"><Input type="date" value={f.issued_on} onChange={set("issued_on")} /></Field>
          <Field label="Expires on" hint="Blank: doesn't expire" error={fieldError(save.error, "expires_on")}><Input type="date" value={f.expires_on} onChange={set("expires_on")} /></Field>
        </div>
        <Field label="File (optional)" hint="A scan or PDF of it."><input type="file" accept=".pdf,image/*" onChange={(e) => setFile(e.target.files?.[0] ?? null)} className="block text-sm" /></Field>
        <FormError error={save.error} />
        <div className="flex justify-end gap-2">
          <Button type="button" variant="secondary" onClick={onClose}>Cancel</Button>
          <Button type="submit" loading={save.isPending}>Add</Button>
        </div>
      </form>
    </Modal>
  );
}
