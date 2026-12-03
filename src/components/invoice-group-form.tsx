"use client";

import { useMutation, useQuery } from "@tanstack/react-query";
import { useState } from "react";
import toast from "react-hot-toast";

import { Button, Field, FormError, Input, Modal, Select, Textarea } from "@/components/ui";
import { api, fieldError, unwrap } from "@/lib/api/client";
import type { InvoiceGroup } from "@/lib/api/invoice-groups";
import { useCustomers } from "@/lib/api/sales";
import { useWorkspace } from "@/lib/workspace";

/** Start a group, or change its name and reference. `invoiceIds` go into a new group straight away. */
export function InvoiceGroupForm({ group, customerId, invoiceIds, onClose, onSaved }: {
  group?: InvoiceGroup; customerId?: string; invoiceIds?: string[]; onClose: () => void; onSaved?: (g: InvoiceGroup) => void;
}) {
  const { slug } = useWorkspace();
  const customers = useCustomers(slug);
  const [f, setF] = useState({ customer_id: group?.customer_id ?? customerId ?? "", name: group?.name ?? "", reference: group?.reference ?? "", notes: group?.notes ?? "" });
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => setF((p) => ({ ...p, [k]: e.target.value }));
  const save = useMutation({
    mutationFn: async () => {
      const g = (group
        ? unwrap(await api.PATCH("/api/v1/w/{workspace}/invoice-groups/{id}/", { params: { path: { workspace: slug, id: group.id } }, body: f as never }))
        : unwrap(await api.POST("/api/v1/w/{workspace}/invoice-groups/", { params: { path: { workspace: slug } }, body: f as never }))) as unknown as InvoiceGroup;
      if (!group && invoiceIds?.length) {
        unwrap(await api.POST("/api/v1/w/{workspace}/invoice-groups/{id}/invoices/", { params: { path: { workspace: slug, id: g.id } }, body: { add: invoiceIds } as never }));
      }
      return g;
    },
    onSuccess: (g) => { toast.success(group ? "Group saved" : "Group started"); onSaved?.(g); onClose(); },
  });
  return (
    <Modal open title={group ? "Change the group" : "New invoice group"} onClose={onClose}>
      <form className="space-y-3" onSubmit={(e) => { e.preventDefault(); save.mutate(); }}>
        <Field label="Customer" error={fieldError(save.error, "customer_id")}>
          <Select required value={f.customer_id} disabled={Boolean(customerId) || Boolean(group?.invoice_count)} onChange={set("customer_id")}>
            <option value="">Choose</option>{(customers.data?.results ?? []).map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </Select>
        </Field>
        <Field label="Name" error={fieldError(save.error, "name")}><Input required maxLength={150} value={f.name} onChange={set("name")} placeholder="e.g. Office fit-out, November deliveries, Room 12 stay" /></Field>
        <Field label="Their reference (optional)" hint="LPO, contract or booking number"><Input maxLength={80} value={f.reference} onChange={set("reference")} /></Field>
        <Field label="Notes (optional)"><Textarea rows={2} value={f.notes} onChange={set("notes")} /></Field>
        <FormError error={save.error} />
        <div className="flex justify-end gap-2">
          <Button type="button" variant="secondary" onClick={onClose}>Cancel</Button>
          <Button type="submit" loading={save.isPending}>{group ? "Save" : "Start the group"}</Button>
        </div>
      </form>
    </Modal>
  );
}

/** From an invoice: put it in one of the customer's open groups, or start a new group with it. */
export function AddToGroup({ invoiceId, customerId, currentGroupId, onClose, onDone }: {
  invoiceId: string; customerId: string; currentGroupId?: string | null; onClose: () => void; onDone: () => void;
}) {
  const { slug } = useWorkspace();
  const [choice, setChoice] = useState("");
  const [starting, setStarting] = useState(false);
  const groups = useQuery({
    queryKey: ["invoice-groups", slug, "customer", customerId],
    queryFn: async () => unwrap(await api.GET("/api/v1/w/{workspace}/invoice-groups/", {
      params: { path: { workspace: slug }, query: { customer: customerId, is_closed: false } as never },
    })) as unknown as { results: InvoiceGroup[] },
  });
  const save = useMutation({
    mutationFn: async () => {
      if (currentGroupId && currentGroupId !== choice) {
        unwrap(await api.POST("/api/v1/w/{workspace}/invoice-groups/{id}/invoices/", { params: { path: { workspace: slug, id: currentGroupId } }, body: { remove: [invoiceId] } as never }));
      }
      if (choice) unwrap(await api.POST("/api/v1/w/{workspace}/invoice-groups/{id}/invoices/", { params: { path: { workspace: slug, id: choice } }, body: { add: [invoiceId] } as never }));
    },
    onSuccess: () => { toast.success(choice ? "Added to the group" : "Taken out of the group"); onDone(); onClose(); },
  });
  if (starting) return <InvoiceGroupForm customerId={customerId} invoiceIds={[invoiceId]} onClose={onClose} onSaved={() => onDone()} />;
  const list = (groups.data?.results ?? []).filter((g) => g.id !== currentGroupId);
  return (
    <Modal open title={currentGroupId ? "Move to another group" : "Add to a group"} onClose={onClose}>
      <form className="space-y-3" onSubmit={(e) => { e.preventDefault(); save.mutate(); }}>
        <Field label="Group" hint="Only this customer's open groups. Changing the group changes no figures.">
          <Select value={choice} onChange={(e) => setChoice(e.target.value)}>
            <option value="">{currentGroupId ? "No group (take it out)" : "Choose"}</option>
            {list.map((g) => <option key={g.id} value={g.id}>{g.name}{g.reference ? ` (${g.reference})` : ""}</option>)}
          </Select>
        </Field>
        <button type="button" className="text-sm text-brand-700 hover:underline" onClick={() => setStarting(true)}>Start a new group with this invoice</button>
        <FormError error={save.error} />
        <div className="flex justify-end gap-2">
          <Button type="button" variant="secondary" onClick={onClose}>Cancel</Button>
          <Button type="submit" loading={save.isPending} disabled={!choice && !currentGroupId}>Save</Button>
        </div>
      </form>
    </Modal>
  );
}
