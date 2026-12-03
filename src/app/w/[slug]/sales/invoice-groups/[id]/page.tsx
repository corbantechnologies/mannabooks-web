"use client";

import { useMutation, useQuery } from "@tanstack/react-query";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useState } from "react";
import toast from "react-hot-toast";

import { ActionMenu } from "@/components/action-menu";
import { ask } from "@/components/confirm";
import { InvoiceGroupForm } from "@/components/invoice-group-form";
import { Badge, Button, Card, EmptyState, ErrorState, Field, FormError, Input, Modal, PageHeader, Select, Spinner, Table, Td, Textarea } from "@/components/ui";
import { api, fieldError, unwrap } from "@/lib/api/client";
import type { GroupInvoice, InvoiceGroup } from "@/lib/api/invoice-groups";
import { INVOICE_STATUS, METHODS, depositFor, useDepositAccounts } from "@/lib/api/sales";
import { fmt, fmtDate, todayIso } from "@/lib/format";
import { useWorkspace } from "@/lib/workspace";

/** One group: its invoices, what is still owed, and the one email and one payment for all of them. */
export default function InvoiceGroupPage() {
  const { slug, can } = useWorkspace();
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const path = { params: { path: { workspace: slug, id } } };
  const q = useQuery({
    queryKey: ["invoice-group", slug, id],
    queryFn: async () => unwrap(await api.GET("/api/v1/w/{workspace}/invoice-groups/{id}/", path)) as unknown as InvoiceGroup,
  });
  const [dialog, setDialog] = useState<"" | "add" | "pay" | "send" | "edit">("");
  const change = useMutation({
    mutationFn: async (body: { add?: string[]; remove?: string[] }) => unwrap(await api.POST("/api/v1/w/{workspace}/invoice-groups/{id}/invoices/", { ...path, body: body as never })),
    onSuccess: (_r, v) => { toast.success(v.add?.length ? "Added to the group" : "Taken out of the group"); void q.refetch(); }, onError: (e) => toast.error(e.message),
  });
  const close = useMutation({
    mutationFn: async (is_closed: boolean) => unwrap(await api.PATCH("/api/v1/w/{workspace}/invoice-groups/{id}/", { ...path, body: { is_closed } as never })),
    onSuccess: (_r, v) => { toast.success(v ? "Group closed" : "Group reopened"); void q.refetch(); }, onError: (e) => toast.error(e.message),
  });
  const remove = useMutation({
    mutationFn: async () => unwrap(await api.DELETE("/api/v1/w/{workspace}/invoice-groups/{id}/", path)),
    onSuccess: () => { toast.success("Group removed. The invoices are unchanged."); router.push(`/w/${slug}/sales/invoice-groups`); }, onError: (e) => toast.error(e.message),
  });
  if (q.isLoading) return <Spinner />;
  if (q.error || !q.data) return <ErrorState error={q.error} />;
  const g = q.data;
  const invoices = g.invoices ?? [];
  const owed = Number(g.balance_due ?? 0);
  const manage = can("invoices.create");
  return (
    <div className="w-full space-y-4">
      <Link href={`/w/${slug}/sales/invoice-groups`} className="text-sm text-stone-500 hover:underline">&larr; Invoice groups</Link>
      <PageHeader title={g.name}
        description={<>{g.customer_name}{g.reference ? ` · ${g.reference}` : ""}{g.is_closed ? " · closed" : ""}</>}
        actions={<ActionMenu primary label="Actions" actions={[
          { label: "Record a payment", onClick: () => setDialog("pay"), hidden: !(owed > 0 && can("payments.create")) },
          { label: "Add invoices", onClick: () => setDialog("add"), hidden: !manage },
          { label: "Send by email", onClick: () => setDialog("send"), hidden: !invoices.some((i) => i.status !== "draft") },
          { label: "Customer statement", href: `/w/${slug}/sales/customers/${g.customer_id}` },
          { label: "Change name or reference", onClick: () => setDialog("edit"), hidden: !manage },
          { label: g.is_closed ? "Reopen the group" : "Close the group", onClick: () => close.mutate(!g.is_closed), hidden: !manage },
          { label: "Remove the group", danger: true, hidden: !manage, onClick: () => void ask("Remove this group? The invoices stay exactly as they are.").then((ok) => ok && remove.mutate()) },
        ]} />} />
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <Tile label="Invoices" value={String(g.invoice_count)} />
        <Tile label={`Total (${g.currency})`} value={fmt(g.total ?? 0)} />
        <Tile label="Paid" value={fmt(Number(g.total ?? 0) - owed)} />
        <Tile label="Still to pay" value={fmt(owed)} strong={owed > 0} />
      </div>
      {g.notes && <p className="whitespace-pre-wrap text-sm text-stone-600">{g.notes}</p>}
      <Card>
        {invoices.length === 0 ? <EmptyState title="No invoices in this group yet">Use Add invoices to pick this customer&apos;s invoices.</EmptyState> : (
          <Table head={["Invoice", "Date", "Due", "Status", "Total", "Left to pay", ""]}>
            {invoices.map((i) => (
              <tr key={i.id}>
                <Td><Link href={`/w/${slug}/sales/${i.kind === "debit_note" ? "debit-notes" : "invoices"}/${i.id}`} className="font-mono text-xs font-medium hover:underline">{i.number || "Draft"}</Link></Td>
                <Td className="whitespace-nowrap">{fmtDate(i.issue_date)}</Td>
                <Td className="whitespace-nowrap">{fmtDate(i.due_date)}</Td>
                <Td><Badge tone={INVOICE_STATUS[i.status as keyof typeof INVOICE_STATUS]?.tone ?? "stone"}>{INVOICE_STATUS[i.status as keyof typeof INVOICE_STATUS]?.label ?? i.status}</Badge></Td>
                <Td className="tabular-nums">{fmt(i.total)}</Td>
                <Td className="tabular-nums">{fmt(i.balance_due)}</Td>
                <Td>{manage && <button type="button" className="text-xs text-stone-500 hover:text-red-600 hover:underline" disabled={change.isPending}
                  onClick={() => change.mutate({ remove: [i.id] })}>Take out</button>}</Td>
              </tr>
            ))}
          </Table>
        )}
      </Card>
      {dialog === "edit" && <InvoiceGroupForm group={g} onClose={() => setDialog("")} onSaved={() => void q.refetch()} />}
      {dialog === "add" && <AddInvoices group={g} onClose={() => setDialog("")} onAdd={(ids) => change.mutate({ add: ids }, { onSuccess: () => setDialog("") })} busy={change.isPending} error={change.error} />}
      {dialog === "pay" && <PayGroup group={g} onClose={() => setDialog("")} onDone={() => void q.refetch()} />}
      {dialog === "send" && <SendGroup group={g} onClose={() => setDialog("")} />}
    </div>
  );
}

function Tile({ label, value, strong }: { label: string; value: string; strong?: boolean }) {
  return <Card className="p-4"><p className="text-xs text-stone-500">{label}</p><p className={`break-words text-xl tabular-nums sm:text-2xl ${strong ? "font-semibold text-stone-900" : "text-stone-800"}`}>{value}</p></Card>;
}

function AddInvoices({ group, onClose, onAdd, busy, error }: { group: InvoiceGroup; onClose: () => void; onAdd: (ids: string[]) => void; busy: boolean; error: Error | null }) {
  const { slug } = useWorkspace();
  const [picked, setPicked] = useState<string[]>([]);
  const q = useQuery({
    queryKey: ["invoices-for-group", slug, group.customer_id],
    queryFn: async () => unwrap(await api.GET("/api/v1/w/{workspace}/invoices/", {
      params: { path: { workspace: slug }, query: { customer: group.customer_id, page_size: 200 } as never },
    })) as unknown as { results: (GroupInvoice & { group_id: string | null; group_name: string | null })[] },
  });
  const inGroup = new Set((group.invoices ?? []).map((i) => i.id));
  const rows = (q.data?.results ?? []).filter((i) => i.status !== "void" && !inGroup.has(i.id));
  return (
    <Modal open size="lg" title={`Add ${group.customer_name}'s invoices`} onClose={onClose}>
      {q.isLoading ? <Spinner /> : rows.length === 0 ? <p className="text-sm text-stone-600">Every invoice for this customer is in the group already.</p> : (
        <ul className="max-h-96 divide-y divide-stone-100 overflow-y-auto">
          {rows.map((i) => (
            <li key={i.id}>
              <label className="flex flex-wrap items-center gap-3 py-2 text-sm">
                <input type="checkbox" checked={picked.includes(i.id)} onChange={(e) => setPicked((p) => (e.target.checked ? [...p, i.id] : p.filter((x) => x !== i.id)))} />
                <span className="font-mono text-xs font-medium">{i.number || "Draft"}</span>
                <span className="text-stone-600">{fmtDate(i.issue_date)}</span>
                <span className="tabular-nums">{fmt(i.total)}</span>
                {Number(i.balance_due) > 0 && <span className="text-xs text-stone-500">{fmt(i.balance_due)} left</span>}
                {i.group_name && <span className="text-xs text-amber-700">moves from {i.group_name}</span>}
              </label>
            </li>
          ))}
        </ul>
      )}
      <FormError error={error} />
      <div className="mt-3 flex justify-end gap-2">
        <Button type="button" variant="secondary" onClick={onClose}>Cancel</Button>
        <Button loading={busy} disabled={!picked.length} onClick={() => onAdd(picked)}>Add {picked.length || ""}</Button>
      </div>
    </Modal>
  );
}

function PayGroup({ group, onClose, onDone }: { group: InvoiceGroup; onClose: () => void; onDone: () => void }) {
  const { slug } = useWorkspace();
  const deposits = useDepositAccounts(slug);
  const [f, setF] = useState({ amount: String(Number(group.balance_due ?? 0)), payment_date: todayIso(), method: "mpesa", deposit_account_id: "", reference: "" });
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => setF((p) => ({ ...p, [k]: e.target.value }));
  const methods = METHODS.filter((m) => m.value !== "voucher");
  const save = useMutation({
    mutationFn: async () => unwrap(await api.POST("/api/v1/w/{workspace}/invoice-groups/{id}/pay/", {
      params: { path: { workspace: slug, id: group.id } }, body: { ...f, deposit_account_id: f.deposit_account_id || depositFor(deposits.data, f.method) } as never,
    })),
    onSuccess: () => { toast.success("Payment recorded and spread over the invoices, oldest first"); onDone(); onClose(); },
  });
  return (
    <Modal open title={`Payment for ${group.name}`} onClose={onClose}>
      <form className="space-y-3" onSubmit={(e) => { e.preventDefault(); save.mutate(); }}>
        <p className="text-sm text-stone-600">It pays the oldest invoice first, then the next. Anything over what they owe stays as their credit.</p>
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label={`Amount (${group.currency})`} error={fieldError(save.error, "amount")}><Input required inputMode="decimal" value={f.amount} onChange={set("amount")} /></Field>
          <Field label="Date"><Input type="date" required value={f.payment_date} onChange={set("payment_date")} /></Field>
          <Field label="Method"><Select value={f.method} onChange={(e) => setF((p) => ({ ...p, method: e.target.value, deposit_account_id: "" }))}>{methods.map((m) => <option key={m.value} value={m.value}>{m.label}</option>)}</Select></Field>
          <Field label="Received into" error={fieldError(save.error, "deposit_account_id")}>
            <Select value={f.deposit_account_id || depositFor(deposits.data, f.method)} onChange={set("deposit_account_id")}>{deposits.data.map((a) => <option key={a.id} value={a.id}>{a.code} {a.name}</option>)}</Select>
          </Field>
        </div>
        <Field label="Reference" hint="M-Pesa code, bank reference or cheque number"><Input maxLength={60} value={f.reference} onChange={set("reference")} /></Field>
        <FormError error={save.error} />
        <div className="flex justify-end gap-2">
          <Button type="button" variant="secondary" onClick={onClose}>Cancel</Button>
          <Button type="submit" loading={save.isPending}>Record payment</Button>
        </div>
      </form>
    </Modal>
  );
}

function SendGroup({ group, onClose }: { group: InvoiceGroup; onClose: () => void }) {
  const { slug, context } = useWorkspace();
  const customer = useQuery({
    queryKey: ["customer", slug, group.customer_id],
    queryFn: async () => unwrap(await api.GET("/api/v1/w/{workspace}/customers/{id}/", { params: { path: { workspace: slug, id: group.customer_id } } })),
  });
  const [f, setF] = useState<{ to: string | null; cc: string; subject: string; message: string }>({
    to: null, cc: "", subject: `${group.name}: invoices from ${context.workspace.name}`, message: "",
  });
  const to = f.to ?? (customer.data as { email?: string } | undefined)?.email ?? "";
  const set = (k: "to" | "cc" | "subject" | "message") => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => setF((p) => ({ ...p, [k]: e.target.value }));
  const save = useMutation({
    mutationFn: async () => unwrap(await api.POST("/api/v1/w/{workspace}/invoice-groups/{id}/send/", { params: { path: { workspace: slug, id: group.id } }, body: { ...f, to } as never })),
    onSuccess: () => { toast.success("Sending: one email with every invoice attached"); onClose(); },
  });
  return (
    <Modal open title={`Email ${group.name}`} onClose={onClose}>
      <form className="space-y-3" onSubmit={(e) => { e.preventDefault(); save.mutate(); }}>
        <Field label="To" hint="Separate several with commas" error={fieldError(save.error, "to")}><Input required value={to} onChange={set("to")} /></Field>
        <Field label="Copy to (optional)"><Input value={f.cc} onChange={set("cc")} /></Field>
        <Field label="Subject"><Input required maxLength={200} value={f.subject} onChange={set("subject")} /></Field>
        <Field label="Message (optional)" hint="Above the list of invoices and the total still to pay."><Textarea rows={3} value={f.message} onChange={set("message")} /></Field>
        <FormError error={save.error} />
        <div className="flex justify-end gap-2">
          <Button type="button" variant="secondary" onClick={onClose}>Cancel</Button>
          <Button type="submit" loading={save.isPending}>Send</Button>
        </div>
      </form>
    </Modal>
  );
}
